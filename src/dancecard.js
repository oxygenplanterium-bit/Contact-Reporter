/* Dance Card app: sign-in and database. Same logins as the other apps; its own two tables (docs/DANCE_CARD.sql). */
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL } from './config.js';
import { storedUser } from './cache.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage, storageKey: 'sb-contactreporter-auth' } });
const OB = OWNER_EMAIL.split('@');
const digits = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '0') d = d.slice(1); if (d.length === 10) d = '91' + d; return d; };
const loginName = v => { v = String(v || '').trim(); return v.indexOf('@') >= 0 ? v.toLowerCase() : OB[0] + '+' + digits(v) + '@' + OB[1]; };
const must = r => { if (r.error) throw r.error; return r.data; };

window.dcApi = {
  user() { const s = storedUser(); return s && s.user; },
  isOwner(u) { return !!u && String(u.email || '').toLowerCase() === OWNER_EMAIL; },
  phoneOk(v) { return String(v).indexOf('@') >= 0 || digits(v).length >= 12; },
  async signIn(who, pass) { return sb.auth.signInWithPassword({ email: loginName(who), password: pass }); },
  async signUp(who, pass, nm) { return sb.auth.signUp({ email: loginName(who), password: pass, options: { data: { name: nm, phone: digits(who) } } }); },
  async signOut() { try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {} },
  async mine(uid) { return must(await sb.from('dc_cards').select('data, ok').eq('uid', uid).maybeSingle()); },
  async saveCard(uid, data) { must(await sb.from('dc_cards').upsert({ uid, data, updated_at: new Date().toISOString() })); },
  async members() { return must(await sb.rpc('dc_list')) || []; },
  async meets(uid) { return must(await sb.from('dc_meets').select('id, data').eq('uid', uid)) || []; },
  async saveMeet(uid, id, data) { must(await sb.from('dc_meets').upsert({ id, uid, data, updated_at: new Date().toISOString() })); },
  async delMeet(id) { must(await sb.from('dc_meets').delete().eq('id', id)); },
  async waiting() { return must(await sb.from('dc_cards').select('uid, data').eq('ok', false)) || []; },
  async approve(uid) { must(await sb.from('dc_cards').update({ ok: true }).eq('uid', uid)); },
  async remove(uid) { must(await sb.from('dc_cards').delete().eq('uid', uid)); }
};
