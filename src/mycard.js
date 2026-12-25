/* Digital Card only app. Same logins as the main app, but nothing in it mentions any other app. */
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL } from './config.js';
import { cached, clearCache, storedUser } from './cache.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: (...a) => window.fetch(...a) }, auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage, storageKey: 'sb-contactreporter-auth' } });
const OB = OWNER_EMAIL.split('@');
const digits = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '0') d = d.slice(1); if (d.length === 10) d = '91' + d; return d; };
const loginName = v => { v = String(v || '').trim(); return v.indexOf('@') >= 0 ? v.toLowerCase() : OB[0] + '+' + digits(v) + '@' + OB[1]; };
const mapErr = e => { const m = String((e && e.message) || e || 'error'), x = new Error(m); x.code = (e && e.code) || 'error'; return x; };

window.crCards = {
  async save(data, live) { const r = await sb.rpc('save_card', { p_data: data, p_live: live !== false }); if (r.error) throw mapErr(r.error); return r.data; },
  async mine() { const s = storedUser(); const d = await cached('card:' + (s && s.user.id), async () => { const r = await sb.rpc('my_card'); if (r.error) throw mapErr(r.error); return r.data || null; }); try { if (d && d.code) localStorage.setItem('dcMyCode', d.code); } catch (e) {} return d; },
  async upload(blob, ext) {
    const u = await sb.auth.getUser(); const id = u && u.data && u.data.user && u.data.user.id; if (!id) throw new Error('Sign in again');
    const rb = crypto.getRandomValues(new Uint8Array(6)); let k = ''; for (let i = 0; i < 6; i++) k += rb[i].toString(16).padStart(2, '0');
    const path = id + '/' + Date.now().toString(36) + k + '.' + (ext || 'jpg');
    const r = await sb.storage.from('cards').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
    if (r.error) throw mapErr(r.error);
    return { path, url: sb.storage.from('cards').getPublicUrl(path).data.publicUrl };
  },
  async remove(path) { await sb.storage.from('cards').remove([path]); return true; }
};
window.crAuth = {
  async signIn(who, pass) { return sb.auth.signInWithPassword({ email: loginName(who), password: pass }); },
  async signUp(who, pass, nm) { return sb.auth.signUp({ email: loginName(who), password: pass, options: { data: { name: nm, phone: digits(who) } } }); },
  async signOut() { try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {} await clearCache(); },
  async session() { if (storedUser()) return storedUser(); const r = await sb.auth.getSession(); return r.data && r.data.session; },
  onChange(fn) { sb.auth.onAuthStateChange((ev, s) => fn(s || storedUser())); },
  isOwner(user) { return !!user && String(user.email || '').toLowerCase() === OWNER_EMAIL; },
  phoneOk(v) { return String(v).indexOf('@') >= 0 || digits(v).length >= 12; },
  async myDoc(uid) { return cached('me:' + uid, async () => { const r = await sb.from('docs').select('data').eq('path', 'cr/users/' + uid).maybeSingle(); if (r.error) throw mapErr(r.error); return r.data ? r.data.data : null; }); },
  async createDoc(uid, n, ph) { const r = await sb.from('docs').insert({ path: 'cr/users/' + uid, data: { n: n || 'New user', ph: ph || '', st: 'pending', src: 'card', at: Date.now() } }); if (r.error) throw mapErr(r.error); return true; },
  async settings() { return cached('settings', async () => { const r = await sb.from('docs').select('data').eq('path', 'cr/settings').maybeSingle(); if (r.error) throw mapErr(r.error); return (r.data && r.data.data) || {}; }).catch(() => ({})); }
};
