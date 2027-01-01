/* Platform layer: replaces the Claude artifact runtime (window.claude) with
   Supabase (Auth + database) and native file saving, so the same app code runs as an Android app. */
import { createClient } from '@supabase/supabase-js';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL } from './config.js';
import { cached, clearCache, storedUser } from './cache.js';
import { makeWorld } from './preview.js';


const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: (...a) => window.fetch(...a) }, auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage, storageKey: 'sb-contactreporter-auth' } });

/* ---------- helpers ---------- */
function mapErr(e) {
  const msg = String((e && e.message) || e || 'error'), x = new Error(msg);
  if (/not_found/.test(msg)) x.code = 'not_found';
  else if (e && (e.code === '42501' || /row-level security|permission denied/i.test(msg))) x.code = 'revoked';
  else if (/fetch|network|timeout|failed/i.test(msg)) x.code = 'unavailable';
  else x.code = (e && e.code) || 'error';
  return x;
}
/* One refresh at a time: a slow database must not collect a pile of the same request. A timer tick is skipped while
   one is running; a live change that arrives meanwhile is fetched once afterwards. After 60 s a stuck one is given up on. */
function oneAtATime(fn) {
  let at = 0, again = false;
  const run = async changed => {
    if (at && Date.now() - at < 60000) { if (changed === true) again = true; return; }
    const mine = at = Date.now(); again = false;
    try { await fn(); }
    finally { if (at === mine) { at = 0; if (again) run(); } }
  };
  return run;
}
window.crOne = oneAtATime;
function snapOf(row) { return { exists: !!row, data: () => row ? JSON.parse(JSON.stringify(row)) : undefined }; }
async function fetchDoc(path) {
  const r = await sb.from('docs').select('data').eq('path', path).maybeSingle();
  if (r.error) throw mapErr(r.error);
  return r.data ? r.data.data : null;
}
const listeners = {};   /* path -> Set of {ok, err} */
async function refresh(path) {
  const ls = listeners[path]; if (!ls || !ls.size) return;
  try { const d = await fetchDoc(path); ls.forEach(l => l.ok(snapOf(d))); }
  catch (e) { ls.forEach(l => l.err && l.err(e)); }
}

const db = {
  /* list documents whose path starts with prefix; with a field, only that part of each document is fetched */
  async list(prefix, field) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const sel = field ? 'path, v:data->' + field : 'path, data';
      const r = await sb.from('docs').select(sel).like('path', prefix + '%').order('path').range(from, from + 999);
      if (r.error) throw mapErr(r.error);
      (r.data || []).forEach(x => out.push({ path: x.path, data: field ? { [field]: x.v } : x.data }));
      if (!r.data || r.data.length < 1000) break;
    }
    return out;
  },
  /* call cb(list) now and whenever a document under the prefix changes; returns a stop function */
  watch(prefix, cb) {
    let dead = false;
    const run = oneAtATime(async () => { try { const l = await db.list(prefix); if (!dead) cb(l); } catch (e) {} });
    run();
    const timer = setInterval(run, 6000);
    const ch = sb.channel('watch-' + prefix + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
        const path = (p.new && p.new.path) || (p.old && p.old.path) || '';
        if (path.indexOf(prefix) === 0) run(true);
      })
      .subscribe();
    return () => { dead = true; clearInterval(timer); sb.removeChannel(ch); };
  },
  async rpc(name, args) {
    if (name !== 'approve_user' && name !== 'reject_user' && name !== 'rf_mine' && name !== 'rf_submit' && name !== 'mf_make' && name !== 'mf_status' && name !== 'mf_del' && name !== 'mf_own' && name !== 'mf_fill') throw new Error('not allowed');
    const r = await sb.rpc(name, args || {});
    if (r.error) throw mapErr(r.error);
    return r.data;
  },
  doc(path) {
    return {
      get: async () => snapOf(await fetchDoc(path)),
      set: async d => {
        const r = await sb.from('docs').upsert({ path, data: d, updated_at: new Date().toISOString() });
        if (r.error) throw mapErr(r.error);
        refresh(path);
      },
      update: async d => {
        const r = await sb.rpc('patch_doc', { p_path: path, p_patch: d });
        if (r.error) throw mapErr(r.error);
        refresh(path);
      },
      delete: async () => {
        const r = await sb.from('docs').delete().eq('path', path);
        if (r.error) throw mapErr(r.error);
        refresh(path);
      },
      onSnapshot: (ok, err) => {
        const l = { ok, err };
        (listeners[path] = listeners[path] || new Set()).add(l);
        let dead = false;
        const run = oneAtATime(async () => {
          try { const d = await fetchDoc(path); if (!dead) ok(snapOf(d)); }
          catch (e) { if (!dead && err) err(e); }
        });
        run();
        const timer = setInterval(run, 20000);
        const ch = sb.channel('doc-' + path + '-' + Math.random().toString(36).slice(2))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'path=eq.' + path }, p => {
            if (dead) return;
            if (p.eventType === 'DELETE') ok(snapOf(null)); else if (p.new && p.new.data) ok(snapOf(p.new.data)); else run(true);
          })
          .subscribe(st => { if (st === 'SUBSCRIBED') run(true); });
        return () => { dead = true; clearInterval(timer); listeners[path].delete(l); sb.removeChannel(ch); };
      },
      acquire: async o => {
        const r = await sb.rpc('acquire_lock', { p_path: path, p_holder: (o && o.holder) || 'viewer', p_ttl: (o && o.ttlMs) || 20000 });
        return { acquired: !r.error && r.data === true };
      }
    };
  }
};

/* ---------- sign-in and sign-up ---------- */
/* A phone number is turned into a private e-mail style login name, so people only ever type their phone number and a password.
   The address is never mailed: accounts must be created with e-mail confirmation switched off (see docs/SETUP.md). */
const OWNER_BASE = OWNER_EMAIL.split('@');
function phoneDigits(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 11 && d[0] === '0') d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return d;
}
function loginName(v) {
  v = String(v || '').trim();
  return v.indexOf('@') >= 0 ? v.toLowerCase() : OWNER_BASE[0] + '+' + phoneDigits(v) + '@' + OWNER_BASE[1];
}
let current = null;
const ready = new Promise(resolve => {
  const style = document.createElement('style');
  style.textContent = '#loginBox{position:fixed;inset:0;z-index:99999;background:#f4f8f4;display:none;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;overflow:auto}#loginBox form{background:#fff;border:1px solid #cfe0cf;border-radius:14px;padding:20px;width:100%;max-width:360px;display:grid;gap:12px}#loginBox h1{font-size:1.2rem;margin:0;color:#1f6b34}#loginBox input{font:inherit;font-size:16px;padding:12px;border:1px solid #9bb59b;border-radius:10px}#loginBox button{font:inherit;padding:12px;border-radius:10px;border:1px solid #2a7f3e;background:#2a7f3e;color:#fff;font-weight:600}#loginBox button.alt{background:#fff;color:#1f6b34}#loginMsg{color:#b3261e;font-size:.9rem;min-height:1.2em;margin:0}#loginBox small{color:#5a6b5a}#loginTheme{position:absolute;top:max(14px,env(safe-area-inset-top));right:14px;padding:6px 12px !important;background:transparent !important;color:#1f6b34 !important;font-size:.85rem}html[data-theme=dark] #loginBox{background:#0F1713}html[data-theme=dark] #loginBox form{background:#1A2620;border-color:#2C3D33}html[data-theme=dark] #loginBox h1{color:#6DBE6F}html[data-theme=dark] #loginBox input{background:#111A15;color:#E9F1EB;border-color:#2C3D33}html[data-theme=dark] #loginBox button{background:#6DBE6F;border-color:#6DBE6F;color:#0B1A10}html[data-theme=dark] #loginBox button.alt,html[data-theme=dark] #loginTheme{background:transparent !important;color:#6DBE6F !important;border-color:#6DBE6F}html[data-theme=dark] #loginBox small{color:#9DB1A4}html[data-theme=dark] #loginMsg{color:#FF9381}';
  document.head.appendChild(style);
  const box = document.createElement('div'); box.id = 'loginBox';
  box.innerHTML = '<button type="button" id="loginTheme"></button><form id="loginForm" novalidate><h1 id="loginTitle">Launch Reporter</h1>' +
    '<input id="loginName" type="text" autocomplete="name" placeholder="Your name" hidden>' +
    '<input id="loginEmail" type="text" inputmode="text" autocomplete="username" placeholder="Phone number or owner email" autocapitalize="none">' +
    '<input id="loginPass" type="password" autocomplete="current-password" placeholder="Password">' +
    '<input id="loginPass2" type="password" autocomplete="new-password" placeholder="Type the password again" hidden>' +
    '<p id="loginMsg" role="alert"></p><button type="submit" id="loginGo">Sign in</button>' +
    '<button type="button" class="alt" id="loginSwap">Create new account</button>' +
    '<small id="loginNote">New here? Create an account with your phone number. The owner approves it before you can use the app.</small></form>';
  const themeNow = () => document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  const themeSync = () => { box.querySelector('#loginTheme').textContent = themeNow() === 'dark' ? 'Light Mode' : 'Dark Mode'; };
  box.querySelector('#loginTheme').addEventListener('click', () => { const n = themeNow() === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', n); try { localStorage.setItem('crTheme', n); } catch (e) {} themeSync(); window.dispatchEvent(new Event('crtheme')); });
  themeSync();
  const attach = () => document.body.appendChild(box);
  if (document.body) attach(); else document.addEventListener('DOMContentLoaded', attach);
  const q = id => box.querySelector(id);
  const msg = t => { q('#loginMsg').textContent = t; };
  let mode = 'in';
  const setMode = m => {
    mode = m; msg('');
    q('#loginName').hidden = q('#loginPass2').hidden = m !== 'up';
    q('#loginGo').textContent = m === 'up' ? 'Create account' : 'Sign in';
    q('#loginSwap').textContent = m === 'up' ? 'I already have an account' : 'Create new account';
    q('#loginEmail').placeholder = m === 'up' ? 'Phone number' : 'Phone number or owner email';
    q('#loginPass').autocomplete = m === 'up' ? 'new-password' : 'current-password';
    q('#loginNote').hidden = m === 'up';
  };
  q('#loginSwap').addEventListener('click', () => setMode(mode === 'up' ? 'in' : 'up'));
  const bad = e => /fetch|network/i.test(e.message) ? 'No internet connection.' : null;
  q('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); msg('');
    const who = q('#loginEmail').value.trim(), pass = q('#loginPass').value;
    if (!who) { msg('Enter your phone number.'); return; }
    if (who.indexOf('@') < 0 && phoneDigits(who).length < 10) { msg('Enter a valid 10 digit phone number.'); return; }
    if (!pass) { msg('Enter your password.'); return; }
    if (mode === 'up') {
      const nm = q('#loginName').value.trim().replace(/\s+/g, ' ');
      if (who.indexOf('@') >= 0) { msg('Use your phone number to create an account.'); return; }
      if (!nm) { msg('Enter your name.'); return; }
      if (pass.length < 6) { msg('The password needs at least 6 characters.'); return; }
      if (pass !== q('#loginPass2').value) { msg('The two passwords do not match.'); return; }
      const r = await sb.auth.signUp({ email: loginName(who), password: pass, options: { data: { name: nm, phone: phoneDigits(who) } } });
      if (r.error) { msg(bad(r.error) || (/registered|exists/i.test(r.error.message) ? 'This phone number already has an account. Tap "I already have an account".' : 'Could not create the account. ' + r.error.message)); return; }
      if (!r.data.session) { msg('Account created, but sign in is not switched on yet. Please tell the owner.'); }
      return;
    }
    const r = await sb.auth.signInWithPassword({ email: loginName(who), password: pass });
    if (r.error) msg(bad(r.error) || 'Wrong phone number or password.');
  });
  let first = true;
  const onSession = sess => {
    /* weak or no internet: the saved sign-in stays valid until the server itself ends it */
    const kept = sess || storedUser();
    current = kept ? kept.user : null;
    if (current) { box.style.display = 'none'; if (first) { first = false; resolve(current); } addSignOut(); }
    else box.style.display = 'flex';
  };
  if (storedUser()) onSession(storedUser());
  sb.auth.onAuthStateChange((ev, sess) => { if (ev === 'SIGNED_OUT') clearCache(); onSession(sess); });
  sb.auth.getSession().then(r => onSession(r.data && r.data.session));
});
function addSignOut() {
  const acts = document.querySelector('.acts'); if (!acts || document.getElementById('signOutBtn')) return;
  const b = document.createElement('button'); b.className = 'btn'; b.id = 'signOutBtn'; b.textContent = 'Sign out';
  b.addEventListener('click', async () => { if (window.crPreview) return window.crPreview.exit(); try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {} location.reload(); });
  acts.appendChild(b);
}

const user = {
  canEdit: async () => !!current && (current.email || '').toLowerCase() === OWNER_EMAIL,
  can: async () => !!current,
  id: async () => current ? current.id : null,
  me: async () => current ? { name: (current.user_metadata && current.user_metadata.name) || (current.email || '').split('@')[0], phone: (current.user_metadata && current.user_metadata.phone) || '' } : null
};

/* ---------- saving files ---------- */
function toBase64(buf) {
  const u = new Uint8Array(buf); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
const WhatsAppShare = registerPlugin('WhatsAppShare');
const downloads = {
  /* Android app only: opens WhatsApp straight on one person's chat with the file attached. */
  async toWhatsApp(o) {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return { status: 'unsupported' };
    try {
      const w = await Filesystem.writeFile({ path: o.filename, data: toBase64(o.data), directory: Directory.Cache });
      await WhatsAppShare.send({ path: w.uri, jid: String(o.phone || '').replace(/\D/g, ''), mime: o.mime || 'application/pdf' });
      return { status: 'saved' };
    } catch (e) { return { status: 'unsupported', reason: String((e && (e.message || e.code)) || e || '') }; }
  },
  async save(o) {
    const name = o.filename || 'file', isStr = typeof o.data === 'string';
    if (Capacitor.isNativePlatform()) {
      try {
        const w = await Filesystem.writeFile(isStr
          ? { path: name, data: o.data, directory: Directory.Cache, encoding: Encoding.UTF8 }
          : { path: name, data: toBase64(o.data), directory: Directory.Cache });
        await Share.share({ title: name, url: w.uri, dialogTitle: 'Save or share ' + name });
      } catch (e) {
        if (e && /cancel/i.test(String(e.message || e))) { const x = new Error('declined'); x.code = 'declined'; throw x; }
        throw e;
      }
      return { status: 'saved' };
    }
    const mimeOf = n => /\.pdf$/i.test(n) ? 'application/pdf' : /\.vcf$/i.test(n) ? 'text/vcard' : /\.png$/i.test(n) ? 'image/png' : /\.webp$/i.test(n) ? 'image/webp' : /\.jpe?g$/i.test(n) ? 'image/jpeg' : 'application/json';
    const type0 = mimeOf(name);
    try {
      const file = new File([o.data], name, { type: type0 });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return { status: 'saved' }; }
    } catch (e) { if (e && e.name === 'AbortError') { const x = new Error('declined'); x.code = 'declined'; throw x; } }
    const blob = new Blob([o.data], { type: type0 });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return { status: 'saved' };
  }
};

/* Public PDF storage (bucket "pdfs"): only the owner can add or remove; anyone with the link can open. */
const files = {
  upload: async (name, data) => {
    const ct = (data && data.type) || (/\.pdf$/i.test(name) ? 'application/pdf' : 'application/octet-stream');
    const ext = ct === 'application/pdf' ? 'pdf' : ct === 'image/png' ? 'png' : ct === 'image/webp' ? 'webp' : 'jpg';
    const path = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
    const r = await sb.storage.from('pdfs').upload(path, data, { contentType: ct, upsert: false });
    if (r.error) throw mapErr(r.error);
    return { path, url: sb.storage.from('pdfs').getPublicUrl(path).data.publicUrl };
  },
  remove: async path => { const r = await sb.storage.from('pdfs').remove([path]); if (r.error) throw mapErr(r.error); }
};

/* Category contacts form: the secret code in the form link, and the replies people sent back (owner only). */
window.crForms = {
  async key(ch) {
    await ready; const fid = ch === 'k' ? 2 : 1;
    let r = await sb.from('form_secret').select('k').eq('id', fid).maybeSingle();
    if (r.error) throw mapErr(r.error);
    if (r.data && r.data.k && r.data.k.length <= 12) return r.data.k;
    const al = 'abcdefghjkmnpqrstuvwxyz23456789'; let k = ''; const rb = crypto.getRandomValues(new Uint8Array(10)); for (let i = 0; i < 10; i++) k += al[rb[i] % al.length];
    const w = await sb.from('form_secret').upsert({ id: fid, k });
    if (w.error) throw mapErr(w.error);
    return k;
  },
  async publish(cats, ch) {
    await ready;
    const r = await sb.from('form_secret').update({ cats }).eq('id', ch === 'k' ? 2 : 1);
    if (r.error) throw mapErr(r.error);
    return true;
  },
  async list() {
    await ready;
    const r = await sb.from('cat_forms').select('id,at,name,data,sender,sender_name').order('at', { ascending: false }).limit(200);
    if (r.error) throw mapErr(r.error);
    return r.data || [];
  },
  async remove(id) {
    await ready;
    const r = await sb.from('cat_forms').delete().eq('id', id);
    if (r.error) throw mapErr(r.error);
    return true;
  }
};

window.crFn = (name, body) => sb.functions.invoke(name, { body }).then(r => { if (r.error) throw r.error; return r.data; });

/* ---------- owner's User Mode: the chosen person's view, read only ---------- */
const PV = window.crPreview;
const isOwnerNow = () => !!current && (current.email || '').toLowerCase() === OWNER_EMAIL;
const viewOnly = () => { window.dispatchEvent(new Event('crviewonly')); const e = new Error('view only'); e.code = 'preview'; return e; };
let see = null, rawList = null;
if (PV) {
  const raw = { list: db.list, doc: db.doc, watch: db.watch };
  rawList = prefix => raw.list(prefix);
  see = makeWorld(PV.id, rawList, () => current && current.id);
  db.list = async (prefix, field) => {
    const { canRead } = await see();
    const l = await raw.list(prefix);
    const out = l.filter(x => canRead(x.path, x.data));
    return field ? out.map(x => ({ path: x.path, data: { [field]: (x.data || {})[field] } })) : out;
  };
  db.rpc = async () => { throw viewOnly(); };
  const snapFor = async (path, s) => { const { canRead } = await see(); return s.exists && canRead(path, s.data()) ? s : snapOf(null); };
  db.doc = path => {
    const d = raw.doc(path);
    /* the app's own background notes (online dot, policy record) are skipped quietly; anything else says it is view only */
    const write = async () => { if (/^cr\/(online|policy)\//.test(path) || path === 'cr/users/' + PV.id && !(await d.get()).exists) return; throw viewOnly(); };
    return {
      get: async () => snapFor(path, await d.get()),
      set: write, update: write, delete: write,
      onSnapshot: (ok, err) => { let n = 0; return d.onSnapshot(s => { const mine = ++n; snapFor(path, s).then(x => { if (mine === n) ok(x); }, err); }, err); },
      acquire: async () => ({ acquired: false })
    };
  };
  user.canEdit = async () => false;
  user.id = async () => PV.id;
  user.me = async () => { const { world } = await see(); const u = world.users[PV.id] || {}; return { name: u.n || '', phone: u.ph || '' }; };
  files.upload = files.remove = async () => { throw viewOnly(); };
  window.crForms.key = window.crForms.publish = window.crForms.remove = async () => { throw viewOnly(); };
  const forms = window.crForms.list;
  window.crForms.list = async () => { const { world } = await see(); const u = world.users[PV.id] || {}; const all = String((u.ac || {}).cats) === 'true'; return (await forms()).filter(f => all || f.sender === PV.id); };
  window.crFn = async () => { throw viewOnly(); };
}

window.claude = {
  signOut: async () => { if (PV) return PV.exit(); try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {} location.reload(); },
  use: async n => {
    if (n === 'db') { await ready; return db; }
    if (n === 'user') { await ready; return user; }
    if (n === 'downloads') return downloads;
    if (n === 'files') { await ready; return files; }
    return null;
  }
};

/* Digital visiting card: save, read, photos (bucket "cards", own folder only) and the owner's card list. */
window.crCards = {
  async save(data, live) { await ready; const r = await sb.rpc('save_card', { p_data: data, p_live: live !== false }); if (r.error) throw mapErr(r.error); return r.data; },
  async mine() { await ready; const d = await cached('card:' + current.id, async () => { const r = await sb.rpc('my_card'); if (r.error) throw mapErr(r.error); return r.data || null; }); try { if (d && d.code) localStorage.setItem('dcMyCode', d.code); } catch (e) {} return d; },
  async list() { await ready; return cached('cards:' + current.id, async () => { const r = await sb.rpc('list_cards'); if (r.error) throw mapErr(r.error); return r.data || []; }); },
  async setLive(uid, live) { await ready; const r = await sb.rpc('set_card_live', { p_uid: uid, p_live: !!live }); if (r.error) throw mapErr(r.error); return true; },
  async upload(blob, ext) {
    await ready; const u = await sb.auth.getUser(); const id = u && u.data && u.data.user && u.data.user.id; if (!id) throw new Error('Sign in again');
    const rb = crypto.getRandomValues(new Uint8Array(6)); let k = ''; for (let i = 0; i < 6; i++) k += rb[i].toString(16).padStart(2, '0');
    const path = id + '/' + Date.now().toString(36) + k + '.' + (ext || 'jpg');
    const r = await sb.storage.from('cards').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
    if (r.error) throw mapErr(r.error);
    return { path, url: sb.storage.from('cards').getPublicUrl(path).data.publicUrl };
  },
  async remove(path) { await ready; await sb.storage.from('cards').remove([path]); return true; }
};

/* Only the owner can look as someone else. */
if (PV) {
  ready.then(() => { if (!isOwnerNow()) PV.exit('user'); });
  /* the card of the person being viewed: their public card, if they have one switched on */
  window.crCards.mine = async () => {
    await ready;
    const l = await sb.rpc('list_cards'); if (l.error) throw mapErr(l.error);
    const c = (l.data || []).find(x => x.uid === PV.id); if (!c) return null;
    const r = await sb.rpc('get_card', { p_code: c.code }); if (r.error) throw mapErr(r.error);
    return r.data ? { code: c.code, live: c.live, data: r.data } : null;
  };
  window.crCards.save = window.crCards.setLive = window.crCards.upload = window.crCards.remove = async () => { throw viewOnly(); };
  window.crCards.list = async () => [];
}
