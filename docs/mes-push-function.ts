// Supabase Edge Function "mes-push". Sends appointment notifications to the member, the coordinator and the MES Coordinator.
// Android app notifications also need the secret FCM_SERVICE_ACCOUNT (the whole Firebase service account JSON).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const OWNER = 'oxygenplanterium@gmail.com';
const APP = 'https://oxygenplanterium-bit.github.io/Contact-Reporter/';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const ten = (p: unknown) => String(p || '').replace(/\D/g, '').slice(-10);

async function doc(path: string): Promise<any> {
  const { data } = await db.from('docs').select('data').eq('path', path).maybeSingle();
  return data ? data.data : null;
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

/* Settings -> Push Notifications: Appointment Fixed, New Time Slots Needed and Free Time Link go to everyone except the unticked */
async function wanted(kind: string, ids: string[]) {
  const v = ((await doc('cr/settings'))?.pn || {})[kind] || {}, off = v.off || {};
  if (kind !== 'links' && v.on === false) return [];
  const out: string[] = [];
  for (const id of ids) { const ph = ten((await doc('cr/users/' + id))?.ph); if (!off[id] && !off['p' + ph]) out.push(id); }
  return out;
}
/* kept for the bell in the app */
async function note(id: string, item: Record<string, unknown>) {
  const old = await doc('cr/pushin/' + id);
  await db.from('docs').upsert({ path: 'cr/pushin/' + id, data: { list: [{ at: Date.now(), ...item }, ...((old && old.list) || [])].slice(0, 30) }, updated_at: new Date().toISOString() });
}

async function send(userIds: string[], title: string, body: string) {
  if (!userIds.length) return 0;
  const { data: subs } = await db.from('push_subs').select('endpoint,kind,sub').in('user_id', userIds);
  const k = await keys();
  webpush.setVapidDetails('mailto:' + OWNER, k.pub, k.priv);
  const raw = Deno.env.get('FCM_SERVICE_ACCOUNT');
  let sa: any = null, bearer = '', sent = 0;
  for (const s of subs || []) {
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    const { data: auth } = await db.auth.getUser(token);
    const user = auth && auth.user;
    if (!user) return reply({ error: 'Sign in again' }, 401);
    const owner = String(user.email || '').toLowerCase() === OWNER;
    const me = await doc('cr/users/' + user.id);
    if (!owner && !(me && me.st === 'ok')) return reply({ error: 'Not approved' }, 403);
    const b = await req.json();

    if (b.action === 'key') return reply({ key: (await keys()).pub });
    if (b.action === 'sub') {
      const kind = b.kind === 'fcm' ? 'fcm' : 'web', endpoint = String(b.endpoint || '');
      if (!endpoint || endpoint.length > 1000 || (kind === 'web' && !/^https:\/\//.test(endpoint))) return reply({ error: 'Bad subscription' }, 400);
      const { error } = await db.from('push_subs').upsert({ endpoint, user_id: user.id, kind, sub: kind === 'web' ? b.sub : null, updated_at: new Date().toISOString() });
      return error ? reply({ error: 'Not saved' }, 500) : reply({ ok: true });
    }
    if (b.action === 'test') return reply({ sent: await send([user.id], 'Test Notification', 'Notifications are working on this phone.') });
    if (b.action === 'inbox') {
      /* the signed-in person's own last few MES messages, shown inside the app */
      const box = await doc('cr/pushin/' + user.id);
      return reply({ list: (box && box.list) || [] });
    }
    if (b.action === 'list' || b.action === 'who') {
      /* the Regional Office list: tell each coordinator and member on the app. Owner or that chapter's MES Coordinator only. */
      const sid = String(b.sid || '');
      if (!/^\w+$/.test(sid)) return reply({ error: 'Bad request' }, 400);
      const cfg = (await doc('cr/mescfg/' + sid)) || {};
      const isMc = cfg.mc === user.id || (ten(me && me.ph).length === 10 && ten(cfg.mp) === ten(me && me.ph));
      if (!owner && !isMc) return reply({ error: 'Only the MES Coordinator or the owner' }, 403);
      const { data: users } = await db.from('docs').select('path,data').like('path', 'cr/users/%');
      if (b.action === 'who') {
        /* which of these numbers have the app with notifications on */
        const want = new Set<string>((Array.isArray(b.phones) ? b.phones : []).slice(0, 200).map(ten).filter((p: string) => p.length === 10));
        const mine = (users || []).filter((u: any) => u.data && u.data.st === 'ok' && want.has(ten(u.data.ph))).map((u: any) => ({ id: u.path.split('/')[2], ph: ten(u.data.ph) }));
        const { data: subs } = mine.length ? await db.from('push_subs').select('user_id').in('user_id', mine.map((m) => m.id)) : { data: [] as any[] };
        const has = new Set<string>((subs || []).map((s: any) => s.user_id));
        return reply({ on: [...new Set(mine.filter((m) => has.has(m.id)).map((m) => m.ph))] });
      }
      let people = 0, sent = 0;
      const got: string[] = [];
      for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, 120)) {
        const ph = ten(it && it.ph);
        if (ph.length !== 10) continue;
        const kind = b.kind === 'slots' || b.kind === 'links' ? b.kind : /New Time Slots/.test(String(it.title)) ? 'slots' : 'links';
        const ids = await wanted(kind, (users || []).filter((u: any) => ten(u.data && u.data.ph) === ph && u.data.st === 'ok').map((u: any) => u.path.split('/')[2]));
        const title = String(it.title || 'MES').slice(0, 80);
        /* keep the full message, with this app's own links only, so a tap on the notification can show it */
        const links = (Array.isArray(it.links) ? it.links : []).slice(0, 30).filter((l: any) => l && String(l.url || '').startsWith(APP)).map((l: any) => ({ label: String(l.label || 'Open Link').slice(0, 80), url: String(l.url).slice(0, 500) }));
        for (const id of ids) await note(id, { title, body: String(it.body || '').slice(0, 6000), links });
        const n = await send(ids, title, String(it.short || it.body || '').slice(0, 1500));
        if (n) { people++; sent += Number(n) || 0; got.push(ph); }
      }
      return reply({ people, sent, got });
    }
    if (b.action === 'notify') {
      const sid = String(b.sid || ''), rid = String(b.rid || '');
      if (!/^\w+$/.test(sid) || !/^\w+$/.test(rid)) return reply({ error: 'Bad request' }, 400);
      const cfg = (await doc('cr/mescfg/' + sid)) || {};
      const isMc = cfg.mc === user.id || (ten(me && me.ph).length === 10 && ten(cfg.mp) === ten(me && me.ph));
      if (!owner && !isMc) return reply({ error: 'Only the MES Coordinator or the owner' }, 403);
      const q = await doc('cr/mes/' + sid + '/' + rid);
      if (!q || q.st !== 'fixed' || !q.slot) return reply({ error: 'No fixed appointment' }, 400);
      const phones = [q.m && q.m.ph, q.c && q.c.ph, cfg.mp].map(ten).filter((p) => p.length === 10);
      const { data: users } = await db.from('docs').select('path,data').like('path', 'cr/users/%');
      const ids = new Set<string>((users || []).filter((u: any) => phones.includes(ten(u.data && u.data.ph))).map((u: any) => u.path.split('/')[2]));
      if (cfg.mc) ids.add(cfg.mc);
      const [d, t] = String(q.slot).split('|'), h = Number(String(t).slice(0, 2));
      const when = new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) + ', ' + (h % 12 || 12) + String(t).slice(2) + (h < 12 ? ' AM' : ' PM');
      const to = await wanted('fixed', [...ids]), text = q.m.n + ' with ' + q.c.n + ' on ' + when;
      for (const id of to) await note(id, { title: 'Appointment Fixed', body: text, links: [], q: true });
      return reply({ sent: await send(to, 'Appointment Fixed', text) });
    }
    return reply({ error: 'Unknown action' }, 400);
  } catch (_e) {
    return reply({ error: 'Failed' }, 500);
  }
});
