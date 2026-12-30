// Supabase Edge Function "daily-reminder". Every morning, sends each person the two counts shown on their Today card.
// Set up with docs/DAILY_REMINDER.sql. Turn OFF "Verify JWT" for this function: it checks its own secret instead.
// Uses the same phone registrations (push_subs, push_keys) and the same FCM_SERVICE_ACCOUNT secret as "mes-push".
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const OWNER = 'oxygenplanterium@gmail.com';
const APP = 'https://oxygenplanterium-bit.github.io/Contact-Reporter/';

/* ---- counting (same rules as the Today card) ---- */
const VIEW = ['dash', 'logs', 'rep', 'grp', 'cts', 'sum', 'apr', 'cadd', 'casg', 'cimp', 'tgasg', 'shts'];
const ten = (p: any) => String(p || '').replace(/\D/g, '').slice(-10);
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

export function message(n: { contacts: number; prospects: number }) {
  return n.contacts + ' Contact' + (n.contacts === 1 ? '' : 's') + ' Not Called Yet Today\n' + n.prospects + ' Prospect' + (n.prospects === 1 ? '' : 's') + ' Not Called Yet';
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
      if (s.kind === 'web') await webpush.sendNotification(s.sub, JSON.stringify({ title, body, url: APP }), { TTL: 43200, urgency: 'high' });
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

Deno.serve(async (req) => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  try {
    const { data: secret } = await db.from('daily_cron').select('key').eq('id', 1).maybeSingle();
    if (!secret || req.headers.get('x-cron-key') !== secret.key) return reply({ error: 'Not allowed' }, 401);
    const b = await req.json().catch(() => ({}));
    const now = Date.now(), day = istDay(now), test = b.test === true;

    const subs = await all('push_subs', 'endpoint,user_id,kind,sub', 'endpoint');
    const ids = [...new Set<string>(subs.map((s) => s.user_id))];
    const docs: Record<string, any> = {};
    for (const like of ['cr/users/%', 'cr/g/%', 'cr/log/%', 'cr/settings']) for (const r of await all('docs', 'path,data', 'path', like)) docs[r.path] = r.data;
    let ownerId = '';
    for (const id of ids) {
      const { data } = await db.auth.admin.getUserById(id);
      if (String(data?.user?.email || '').toLowerCase() === OWNER) { ownerId = id; break; }
    }

    // Settings -> Access -> Daily Reminder: switched off, or unticked people
    const rem = obj(obj(docs['cr/settings']).rem), off = obj(rem.off);
    if (!test && rem.on === false) return reply({ skipped: 'Daily Reminder is off' });

    // once a day, even if the schedule is run twice
    if (!test) {
      const { error } = await db.from('daily_sent').insert({ day });
      if (error) return reply({ skipped: 'Already sent for ' + day });
    }
    const n = counts(docs, test ? ids.filter((id) => id === ownerId) : ids.filter((id) => !off[id]), ownerId, now);
    let people = 0, phones = 0;
    for (const [id, c] of Object.entries(n)) {
      const sent = await deliver(subs.filter((s) => s.user_id === id), 'BNI - HDB', message(c));
      if (sent) { people++; phones += sent; }
    }
    if (!test) await db.from('daily_sent').update({ people, phones }).eq('day', day);
    return reply({ day, test, people, phones });
  } catch (_e) {
    return reply({ error: 'Failed' }, 500);
  }
});
