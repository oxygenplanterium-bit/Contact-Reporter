// Supabase Edge Function "app-push". Sends the notifications chosen in Settings -> Push Notifications.
// Set up with docs/APP_PUSH.sql. Turn OFF "Verify JWT" for this function: it checks its own secret instead.
// Uses the same phone registrations (push_subs, push_keys) and the same FCM_SERVICE_ACCOUNT secret as "mes-push".
// The 9:00 AM Daily Reminder is still sent by "daily-reminder".
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const OWNER = 'oxygenplanterium@gmail.com';
const APP = 'https://oxygenplanterium-bit.github.io/Contact-Reporter/';

const ten = (p: any) => String(p || '').replace(/\D/g, '').slice(-10);
/* ---- counting (same rules as the Today card) ---- */
const VIEW = ['dash', 'logs', 'rep', 'grp', 'cts', 'sum', 'apr', 'cadd', 'casg', 'cimp', 'tgasg', 'shts'];
const norm = (s: any) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const tags = (s: any) => String(s || '').split(/[,;\n]+/).map(norm).filter(Boolean);
const obj = (x: any) => (x && typeof x === 'object' ? x : {});

export function istDay(ms: number) { return new Date(ms + 19800000).toISOString().slice(0, 10); }

// docs: { path: data } for cr/users, cr/g, cr/log and cr/settings
export function counts(docs: Record<string, any>, ids: string[], ownerId: string, now: number) {
  const day = istDay(now), settings = obj(docs['cr/settings']);
  const users: Record<string, any> = {}, groups: Record<string, any> = {}, logs: [string, string, any][] = [];
  for (const [path, data] of Object.entries(docs)) {
    const p = path.split('/');
    if (p[1] === 'users') users[p[2]] = obj(data);
    else if (p[1] === 'g') groups[p[2]] = obj(data);
    else if (p[1] === 'log' && p[3]) logs.push([p[2], p[3], obj(data)]);
  }
  const sheets: Record<string, string> = {};
  for (const e of Object.values<any>(obj(settings.sheets))) if (e && e.n) sheets[norm(e.n)] = e.ch === 'r' || e.ch === 'k' ? e.ch : '';
  const chOf = (u: any, depth = 0): string[] => {
    if (u && u.ac && u.ac.both === true) return ['r', 'k'];
    const c = (u && u.chs) || {}, o = ['r', 'k'].filter((x) => c[x] === true);
    if (o.length) return o;
    const L = u && (u.pm || u.sp) && depth < 3 ? users[u.pm || u.sp] : null;
    return L ? chOf(L, depth + 1) : ['r'];
  };
  const assigned = (g: any, gid: string, uid: string) => gid !== 'none' && (g.all || (g.to || []).indexOf(uid) >= 0);
  const out: Record<string, { contacts: number; prospects: number }> = {};
  for (const uid of ids) {
    const owner = uid === ownerId, me = users[uid];
    if (!owner) {
      if (!me || me.st !== 'ok' || (me.pk || (me.src === 'card' ? 'dc' : '')) === 'dc') continue;
      if (settings.on === true && !(Number(me.ex) > now)) continue;
    }
    const seesAll = owner || VIEW.some((k) => me.ac && me.ac[k] === true);
    // Captains: people whose number is in my contacts, tagged with my name. Their prospects show in my list.
    const captains = new Set<string>(), myName = norm(me && me.n);
    if (!owner && myName) {
      const phones = new Set<string>();
      for (const g of Object.values<any>(groups)) {
        if (!(g.all || (g.to || []).indexOf(uid) >= 0)) continue;
        for (const c of Object.values<any>(obj(g.ct))) if (c && tags(c.tg).includes(myName) && ten(c.p).length === 10) phones.add(ten(c.p));
      }
      for (const [id, u] of Object.entries<any>(users)) if (id !== uid && u.st === 'ok' && phones.has(ten(u.ph))) captains.add(id);
    }
    // contacts
    const list = new Map<string, any>();
    for (const [gid, g] of Object.entries<any>(groups)) {
      if (!owner && !assigned(g, gid, uid)) continue;
      for (const [id, c] of Object.entries<any>(obj(g.ct))) {
        if (!c || !c.n) continue;
        const had = list.get(id);
        if (!had || (!had.g && gid !== 'none')) list.set(id, { c, g: gid === 'none' ? '' : gid });
      }
    }
    const mine = owner ? [] : chOf(me);
    const inMyChapter = (it: any) => {
      if (owner) return true;
      let chs = tags(it.c.tg).map((t) => sheets[t]).filter(Boolean);
      if (!chs.length) {
        const g = it.g ? groups[it.g] : null;
        if (!g || g.all || !(g.to || []).length) chs = ['r', 'k'];
        else chs = g.to.flatMap((id: string) => { const u = seesAll || id === uid || captains.has(id) ? users[id] : null; return !u || !u.n ? ['r', 'k'] : chOf(u); });
      }
      return chs.some((x) => mine.includes(x));
    };
    const called = new Set<string>();
    for (const [d, who, data] of logs) if (d === day && who === uid) for (const e of Object.values<any>(obj(data.cl))) if (e && e.c && (!e.sid || e.sid === uid)) called.add(e.c);
    let contacts = 0;
    for (const [id, it] of list) if (String(it.c.p || '').replace(/[^\d+]/g, '') && !called.has(id) && inMyChapter(it)) contacts++;
    // follow-up prospects
    const seen = logs.filter(([, who]) => seesAll || who === uid || captains.has(who));
    const pros: Record<string, any> = {}, calls: any[] = [];
    for (const [, , data] of seen) {
      for (const [id, e] of Object.entries<any>(obj(data.pr))) if (e && e.n && (!pros[id] || (e.up || 0) > (pros[id].up || 0))) pros[id] = e;
      for (const q of Object.values<any>(obj(data.pc))) if (q && q.p) calls.push(q);
    }
    // prospects the owner shared with me (Who Can See This Prospect)
    if (!owner) for (const [path, sh] of Object.entries<any>(docs)) {
      if (!path.startsWith('cr/g/_pros/') || (obj(sh).to || []).indexOf(uid) < 0) continue;
      for (const [id, e] of Object.entries<any>(obj(sh.pr))) if (e && e.n && !pros[id]) pros[id] = e;
      for (const q of Object.values<any>(obj(sh.pc))) if (q && q.p && q.sid !== uid && !seen.some(([, who]) => who === q.sid)) calls.push(q);
    }
    calls.sort((a, b) => a.t - b.t);
    let prospects = 0;
    for (const [id, e] of Object.entries<any>(pros)) {
      const mineCalls = calls.filter((q) => q.p === id);
      if (mineCalls.some((q) => istDay(q.t) === day)) continue;
      // paid, joined or dropped prospects need no follow-up
      const chosen = mineCalls.filter((q) => (q.rt || 0) > ((e.ra !== undefined ? e.ra : e.up) || 0) && q.r);
      if (['Has Made Payment On', 'Joined', 'Dropped'].includes(chosen.length ? chosen[chosen.length - 1].r : e.res)) continue;
      const since = e.fa !== undefined ? e.fa : e.up;
      const dated = mineCalls.filter((q) => (q.rt || 0) > (since || 0) && q.nf);
      let base = e.fu || '';
      if (!dated.length && e.fa === undefined && mineCalls.some((q) => q.nf && q.nf === e.fu)) {
        const first = mineCalls.find((q) => q.pf !== undefined);
        if (first) base = first.pf;
      }
      if ((dated.length ? dated[dated.length - 1].nf : base) === day) prospects++;
    }
    out[uid] = { contacts, prospects };
  }
  return out;
}

async function keys() {
  let { data } = await db.from('push_keys').select('pub,priv').eq('id', 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await db.from('push_keys').upsert({ id: 1, pub: k.publicKey, priv: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true });
    data = (await db.from('push_keys').select('pub,priv').eq('id', 1).single()).data;
  }
  return data!;
}

const b64 = (x: ArrayBuffer | string) => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function fcmToken(sa: any) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const jwt = unsigned + '.' + b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  return (await r.json()).access_token as string;
}

async function deliver(subs: any[], title: string, body: string) {
  const k = await keys();
  webpush.setVapidDetails('mailto:' + OWNER, k.pub, k.priv);
  const raw = Deno.env.get('FCM_SERVICE_ACCOUNT');
  let sa: any = null, bearer = '', sent = 0;
  for (const s of subs) {
    try {
      if (s.kind === 'web') await webpush.sendNotification(s.sub, JSON.stringify({ title, body, url: APP }), { TTL: 86400, urgency: 'high' });
      else {
        if (!raw) continue;
        if (!sa) { sa = JSON.parse(raw); bearer = await fcmToken(sa); }
        const r = await fetch('https://fcm.googleapis.com/v1/projects/' + sa.project_id + '/messages:send', { method: 'POST', headers: { Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: { token: s.endpoint, notification: { title, body }, android: { priority: 'HIGH' } } }) });
        if (!r.ok) throw { statusCode: r.status };
      }
      sent++;
    } catch (e: any) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) await db.from('push_subs').delete().eq('endpoint', s.endpoint);
    }
  }
  return sent;
}

// Supabase returns at most 1000 rows at a time
async function all(table: string, columns: string, order: string, like?: string) {
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(columns).order(order).range(from, from + 999);
    if (like) q = q.like('path', like);
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows;
  }
}

async function doc(path: string): Promise<any> {
  const { data } = await db.from('docs').select('data').eq('path', path).maybeSingle();
  return data ? data.data : null;
}
async function under(prefix: string) {
  const out: Record<string, any> = {};
  for (const r of await all('docs', 'path,data', 'path', prefix + '%')) out[r.path] = r.data;
  return out;
}

/* who is who: approved users, the owner, and each chapter's people */
async function people() {
  const users: Record<string, any> = {};
  for (const [path, u] of Object.entries(await under('cr/users/'))) users[path.split('/')[2]] = obj(u);
  const subs = await all('push_subs', 'user_id', 'endpoint');
  const ids = new Set<string>([...Object.keys(users), ...subs.map((s) => s.user_id)]);
  let ownerId = '';
  for (const id of [...ids].filter((i) => !users[i] || users[i].st === 'ok')) {
    const { data } = await db.auth.admin.getUserById(id);
    if (String(data?.user?.email || '').toLowerCase() === OWNER) { ownerId = id; break; }
  }
  const pn = obj(obj(await doc('cr/settings')).pn);
  const approved = [...new Set<string>([...Object.keys(users).filter((i) => users[i].st === 'ok'), ownerId].filter(Boolean))];
  return { users, ownerId, pn, approved };
}
type P = Awaited<ReturnType<typeof people>>;
const phoneOf = (p: P, id: string) => ten(p.users[id]?.ph);

/* ticked in Settings. Until something is saved only the owner gets it (nobody for the absent notice). */
function ticked(p: P, kind: string, id: string) {
  const v = obj(p.pn[kind]);
  if (v.on === false) return false;
  if (!v.to) return kind !== 'absent' && id === p.ownerId;
  const ph = phoneOf(p, id);
  return v.to[id] === true || (ph.length === 10 && v.to['p' + ph] === true);
}
const chosen = (p: P, kind: string) => p.approved.filter((id) => ticked(p, kind, id));

/* a chapter's people: on the sheet by number, a role holder, or its MES Coordinator */
function inChapter(p: P, id: string, sheet: any, cfg: any) {
  if (id === p.ownerId) return true;
  const s = obj(sheet), c = obj(cfg), ph = phoneOf(p, id);
  if (c.mc === id || (ph.length === 10 && ten(c.mp) === ph)) return true;
  if (s.co === id || [s.au, s.mu].some((a) => (a || []).includes(id)) || Object.values(obj(s.ob)).includes(id)) return true;
  if ((Array.isArray(s.rl) ? s.rl : []).some((r: any) => (r.m || []).some((m: any) => m.u === id))) return true;
  return ph.length === 10 && [s.mem, s.pool].some((o) => Object.values<any>(obj(o)).some((m) => m && ten(m.ph) === ph));
}
const isMc = (p: P, id: string, cfg: any) => obj(cfg).mc === id || (phoneOf(p, id).length === 10 && ten(obj(cfg).mp) === phoneOf(p, id));

/* saved for the bell in the app, then sent to the phones */
async function tell(ids: string[], title: string, body: string) {
  let sent = 0;
  for (const id of [...new Set(ids)]) {
    const old = await doc('cr/pushin/' + id);
    const list = [{ at: Date.now(), title, body, links: [], q: true }, ...((old && old.list) || [])].slice(0, 30);
    await db.from('docs').upsert({ path: 'cr/pushin/' + id, data: { list }, updated_at: new Date().toISOString() });
    const { data: subs } = await db.from('push_subs').select('endpoint,kind,sub').eq('user_id', id);
    sent += await deliver(subs || [], title, body);
  }
  return sent;
}
/* true only the first time a key is seen */
async function first(key: string) {
  const { error } = await db.from('push_once').insert({ key });
  return !error;
}
const dayName = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const clock = (t: string) => { const h = Number(t.slice(0, 2)); return (h % 12 || 12) + t.slice(2) + (h < 12 ? ' AM' : ' PM'); };

/* ---- something was just saved ---- */
async function onChange(path: string, was: any, now: any) {
  const part = path.split('/'), kind = part[1], p = await people();
  const old = obj(was), v = obj(now);
  if (kind === 'users') {
    const id = part[2], u = p.users[id];
    if (!u || u.st !== 'pending') return 0;
    return tell(chosen(p, 'signup').filter((i) => i !== id), 'New User Sign-up', (u.n || 'Someone') + (u.ph ? ' (' + u.ph + ')' : '') + ' has signed up and is waiting for approval.');
  }
  if (kind === 'pay') {
    const id = part[2];
    return tell(chosen(p, 'claim').filter((i) => i !== id), 'Payment Claim', (p.users[id]?.n || 'A user') + ' has sent a payment claim.');
  }
  if (kind === 'atq') {
    const sid = part[2], from = part[3].slice(11), ask = ['sa', 'ga', 'sg'].filter((k) => v[k] && v[k] !== old[k]);
    if (!ask.length) return 0;
    const sheet = await doc('cr/att/' + sid), cfg = await doc('cr/mescfg/' + sid);
    const ids = chosen(p, 'askgive').filter((i) => i !== from && inChapter(p, i, sheet, cfg));
    return tell(ids, ask[0] === 'sg' ? 'New Give' : 'New Ask', (v.n || 'A member') + ': ' + String(v[ask[0]]).slice(0, 300));
  }
  if (kind === 'mesa') {
    const sid = part[2], cut = part[3].lastIndexOf('_'), rid = part[3].slice(0, cut), side = part[3].slice(cut + 1);
    const q = await doc('cr/mes/' + sid + '/' + rid);
    if (!q || q.st !== 'wait' || !v.at || !q.m || !q.c) return 0;
    const other = await doc('cr/mesa/' + sid + '/' + rid + '_' + (side === 'm' ? 'c' : 'm'));
    const cfg = await doc('cr/mescfg/' + sid), from = ten(q[side]?.ph);
    const near = (i: string) => (i === p.ownerId || isMc(p, i, cfg) || [ten(q.m.ph), ten(q.c.ph)].filter((x) => x.length === 10).includes(phoneOf(p, i))) && !(from.length === 10 && phoneOf(p, i) === from);
    const both = other && other.at ? chosen(p, 'free2').filter(near) : [];
    let sent = both.length ? await tell(both, 'Both Have Sent Free Times', q.m.n + ' and ' + q.c.n + ' have both sent free times.') : 0;
    const one = chosen(p, 'free1').filter((i) => near(i) && !both.includes(i));
    sent += await tell(one, 'Free Time Received', q[side].n + ' (' + (side === 'm' ? 'Member' : 'Coordinator') + ') has sent free times for the meeting ' + q.m.n + ' with ' + q.c.n + '.');
    return sent;
  }
  if (kind === 'mfa') {
    const d = part[2], who = ['m', 'x', 's'].find((k) => v[k] && !old[k]);
    if (!who) return 0;
    const { data } = await db.from('docs').select('data').like('path', 'cr/mfl/%').eq('data->>doc', d).limit(1);
    const l = obj(data?.[0]?.data), sid = String(l.sid || '');
    if (!sid) return 0;
    const sheet = await doc('cr/att/' + sid), cfg = await doc('cr/mescfg/' + sid);
    const by = who === 'm' ? 'the Member' : who === 'x' ? 'the Coordinator' : 'the MES Coordinator';
    const ids = chosen(p, 'forms').filter((i) => inChapter(p, i, sheet, cfg) && !(who === 's' && isMc(p, i, cfg)));
    return tell(ids, (l.code || 'RR / RM') + ' Form Received', (l.n || 'A member') + ': form filled by ' + by + '.');
  }
  if (kind === 'rfs') {
    const sid = String(v.sid || ''), sheet = await doc('cr/att/' + sid);
    const name = sheet?.mem?.[v.mid]?.n || (await doc('cr/rfl/' + part[2]))?.n || 'A member';
    return tell(chosen(p, 'renform').filter((i) => inChapter(p, i, sheet, null)), 'Renewal Form Received', name + ' has submitted the renewal form.');
  }
  return 0;
}

/* ---- every 15 minutes: the ones that depend on the time ---- */
async function tick() {
  const now = Date.now(), day = istDay(now), hour = new Date(now + 19800000).getUTCHours();
  const back = (n: number) => istDay(now - n * 86400000);
  const p = await people(), sheets = await under('cr/att/'), cfgs = await under('cr/mescfg/');
  let sent = 0;

  /* absent: 15 minutes after the sheet was last saved, so a wrong tap can be put right first */
  if (obj(p.pn.absent).on !== false && p.pn.absent) {
    const weeks = await under('cr/atw/');
    for (const [path, w] of Object.entries<any>(weeks)) {
      const [, , sid, date] = path.split('/');
      if (date < back(3) || date > day || !w || !w.rec || now - (w.sv || 0) < 15 * 60000) continue;
      const sheet = obj(sheets['cr/att/' + sid]);
      for (const [mid, r] of Object.entries<any>(w.rec)) {
        if (!r || r.a !== 'Absent' || (w.rm && w.rm[mid])) continue;
        const ph = ten(sheet.mem?.[mid]?.ph || sheet.pool?.[mid]?.ph);
        if (ph.length !== 10) continue;
        const ids = p.approved.filter((i) => phoneOf(p, i) === ph && ticked(p, 'absent', i));
        if (!ids.length || !(await first('abs|' + sid + '|' + date + '|' + mid))) continue;
        const total = Object.entries<any>(weeks).filter(([k, x]) => { const s = k.split('/'); return s[2] === sid && s[3] >= back(182) && s[3] <= date && x?.rec?.[mid]?.a === 'Absent' && !x?.rm?.[mid]; }).length;
        sent += await tell(ids, 'You Were Marked Absent', 'You were absent on ' + dayName(date) + '. Total absents in the last 6 months: ' + total + '.');
      }
    }
  }

  /* meeting reminders */
  for (const [path, q] of Object.entries<any>(await under('cr/mes/'))) {
    if (!q || q.st !== 'fixed' || !q.slot || !q.m || !q.c) continue;
    const [d, t] = String(q.slot).split('|'), left = Date.parse(d + 'T' + t + ':00+05:30') - now;
    const when = left > 0 && left <= 3600000 ? 'h' : left > 23 * 3600000 && left <= 24 * 3600000 ? 'd' : '';
    if (!when) continue;
    const cfg = cfgs['cr/mescfg/' + path.split('/')[2]];
    const phones = [q.m.ph, q.c.ph].map(ten).filter((x) => x.length === 10);
    const ids = chosen(p, 'meetrem').filter((i) => i === p.ownerId || isMc(p, i, cfg) || phones.includes(phoneOf(p, i)));
    if (!ids.length || !(await first('meet|' + when + '|' + path + '|' + q.slot))) continue;
    sent += await tell(ids, when === 'h' ? 'Meeting Within The Hour' : 'Meeting Tomorrow', q.m.n + ' with ' + q.c.n + ' on ' + dayName(d) + ' at ' + clock(t) + '.');
  }

  /* morning: follow-ups and renewals */
  if (hour >= 9 && hour < 12) {
    const due: string[] = [];
    for (const id of chosen(p, 'follow')) if (await first('follow|' + day + '|' + id)) due.push(id);
    if (due.length) {
      const docs: Record<string, any> = {};
      for (const pre of ['cr/users/', 'cr/g/', 'cr/log/', 'cr/settings']) Object.assign(docs, await under(pre));
      for (const [id, c] of Object.entries(counts(docs, due, p.ownerId, now))) if (c.prospects) sent += await tell([id], 'Follow-Ups Due Today', 'You have ' + c.prospects + ' follow-up' + (c.prospects === 1 ? '' : 's') + ' to call today.');
    }
    for (const [path, main] of Object.entries<any>(await under('cr/trk/'))) {
      const [, , sid, doc_] = path.split('/');
      if (doc_ !== 'main') continue;
      const sheet = obj(sheets['cr/att/' + sid]);
      const rc = (Array.isArray(sheet.rl) ? sheet.rl : []).filter((r: any) => r.k === 'rn').flatMap((r: any) => (r.m || []).map((m: any) => m.u));
      for (const [mid, x] of Object.entries<any>(obj(main?.ren))) {
        const date = x?.rg?.due;
        if (!date || x.s === 'Renewed') continue;
        const days = Math.round((Date.parse(date) - Date.parse(day)) / 86400000);
        if (days !== 30 && days !== 7) continue;
        const ids = chosen(p, 'rendue').filter((i) => i === p.ownerId || rc.includes(i));
        if (!ids.length || !(await first('ren|' + sid + '|' + mid + '|' + days + '|' + date))) continue;
        sent += await tell(ids, 'Renewal Due In ' + days + ' Days', (sheet.mem?.[mid]?.n || 'A member') + (sheet.n ? ' (' + sheet.n + ')' : '') + ' is due for renewal in ' + days + ' days.');
      }
    }
  }

  /* 8 PM on a meeting day (a week or two after the last marked meeting) with nothing marked */
  if (hour >= 20) {
    const weeks = await under('cr/atw/');
    for (const [path, sheet] of Object.entries<any>(sheets)) {
      const sid = path.split('/')[2];
      const marked = (w: any) => Object.values<any>(obj(w?.rec)).some((r) => r && r.a);
      const done = Object.keys(weeks).filter((k) => k.split('/')[2] === sid && marked(weeks[k])).map((k) => k.split('/')[3]).sort();
      const last = done.filter((d) => d < day).pop();
      if (!last || done.includes(day)) continue;
      const gap = Math.round((Date.parse(day) - Date.parse(last)) / 86400000);
      if (gap !== 7 && gap !== 14) continue;
      const s = obj(sheet), heads = [s.co, ...(s.au || []), ...(s.mu || [])];
      const ids = chosen(p, 'attmiss').filter((i) => i === p.ownerId || heads.includes(i));
      if (!ids.length || !(await first('att|' + sid + '|' + day))) continue;
      sent += await tell(ids, 'Attendance Not Marked', (s.n ? s.n + ': ' : '') + 'today\u2019s meeting attendance is not marked yet.');
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  try {
    const { data: secret } = await db.from('daily_cron').select('key').eq('id', 1).maybeSingle();
    if (!secret || req.headers.get('x-cron-key') !== secret.key) return reply({ error: 'Not allowed' }, 401);
    const b = await req.json().catch(() => ({}));
    return reply({ sent: b.path ? await onChange(String(b.path), b.old, b.new) : await tick() });
  } catch (_e) {
    return reply({ error: 'Failed' }, 500);
  }
});
