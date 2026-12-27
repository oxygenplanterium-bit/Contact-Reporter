/* Owner's User Mode: read the database as one chosen person would, and never write anything.
   canRead follows the read rules in supabase.sql and docs/*.sql; it only ever narrows what the owner can already read. */
const ten = p => String(p || '').replace(/\D/g, '').slice(-10);
const seg = (p, i) => p.split('/')[i] || '';

export function makeRules(as, W) {
  const U = id => W.users[id] || {};
  const me = U(as);
  const ac = me.ac || {};
  const subsOn = String((W.settings || {}).on) === 'true';
  const pk = me.pk || (me.src === 'card' ? 'dc' : '');
  const ok = me.st === 'ok' && pk !== 'dc' && (!subsOn || Number(me.ex || 0) > Date.now());
  const has = k => ok && String(ac[k]) === 'true';
  const hasCm = () => ['cadd', 'casg', 'cimp', 'tgasg', 'shts'].some(has);
  const hasView = () => ['dash', 'logs', 'rep', 'grp', 'cts', 'sum', 'apr'].some(has) || hasCm();
  const captain = t => {
    if (!ok || t === as) return false;
    const u = U(t); if (u.st !== 'ok' || ten(u.ph).length < 10) return false;
    const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
    return Object.values(W.groups).some(g => (String(g.all) === 'true' || (g.to || []).includes(as)) &&
      Object.values(g.ct || {}).some(c => c && ten(c.p) === ten(u.ph) && String(c.tg || '').split(',').some(x => norm(x) && norm(x) === norm(me.n))));
  };
  const under = t => {
    const u = U(t); if (!ok || u.st !== 'ok') return false;
    const main = U(u.pm);
    return u.pm === as || u.sp === as || (String(main.mn) === 'true' && main.sp === as);
  };
  const sheet = s => W.att[s] || null;
  const attRead = s => {
    const d = sheet(s); if (!ok || !d) return false;
    const ob = d.ob || {};
    return d.co === as || ob.pr === as || ob.vp === as || ob.st === as || ['rd', 'au', 'mu'].some(k => [].concat(d[k] || []).includes(as) || !!(d[k] && d[k][as]));
  };
  const myPh = ten(me.ph);
  const mesCo = s => { const c = W.mescfg[s]; return !!(ok && c && (c.mc === as || (myPh.length === 10 && ten(c.mp) === myPh))); };
  const mesPart = (s, r, role) => {
    const q = W.mes[s + '/' + r]; if (!ok || myPh.length !== 10 || !q) return false;
    return (role !== 'c' && ten(q.m && q.m.ph) === myPh) || (role !== 'm' && ten(q.c && q.c.ph) === myPh);
  };
  const mesIn = s => ok && myPh.length === 10 && Object.keys(W.mes).some(k => seg(k, 0) === s && mesPart(s, seg(k, 1), 'any'));

  return function canRead(path, data) {
    const d = data || {}, top = seg(path, 1), a = seg(path, 2), b = seg(path, 3);
    if (path === 'cr/users/' + as || path === 'cr/settings' || path === 'cr/policy/' + as || path === 'cr/pay/' + as) return true;
    if (hasView() && ['users', 'log', 'g', 'online', 'removed'].includes(top)) return true;
    if (top === 'cats' && (ok || has('cats'))) return true;
    if (!ok) return false;
    if (top === 'pdfs' || top === 'sent') return true;
    if (top === 'online') return a === as;
    if (top === 'users') return captain(a) || under(a);
    if (top === 'log') return b === as || captain(b);
    if (top === 'g') { const to = Array.isArray(d.to) ? d.to : []; return String(d.all) === 'true' || to.includes(as) || to.some(t => captain(t) || under(t)); }
    if (top === 'att') return attRead(a) || d.co === as || mesCo(a);
    if (top === 'atw' || top === 'atm' || top === 'atc') return attRead(a);
    if (top === 'atq') return attRead(a) || path.slice(-37) === '_' + as;
    if (top === 'mescfg') return d.mc === as || mesCo(a) || mesIn(a);
    if (top === 'mes') return mesCo(a) || mesPart(a, b, 'any');
    if (top === 'mesa') return mesCo(a) || mesPart(a, b.split('_')[0], 'any');
    if (top === 'mesf') return mesCo(a) || mesPart(a, b, 'c');
    if (top === 'mesd') return mesCo(a) || mesPart(a, b, 'any');
    if (top === 'mesl') return mesCo(d.sid);
    return false;
  };
}

/* The owner's copy of the few records the rules depend on, refreshed every half minute. */
export function makeWorld(as, rawList, ownerId) {
  let at = 0, loading = null, rules = null, world = null;
  const map = async prefix => { const m = {}; (await rawList(prefix)).forEach(x => { m[x.path.slice(prefix.length)] = x.data || {}; }); return m; };
  async function load() {
    const [users, att, mescfg, mes, groups, top] = await Promise.all([map('cr/users/'), map('cr/att/'), map('cr/mescfg/'), map('cr/mes/'), map('cr/g/'), rawList('cr/settings')]);
    world = { users, att, mescfg, mes, groups, settings: (top[0] && top[0].data) || {} };
    rules = makeRules(as, world); at = Date.now();
    window.crPreview.world = world;
    window.crPreview.people = Object.keys(users).filter(id => id !== ownerId() && users[id].st === 'ok' && users[id].n && (users[id].pk || (users[id].src === 'card' ? 'dc' : '')) !== 'dc')
      .map(id => [id, users[id].n]).sort((x, y) => x[1].localeCompare(y[1]));
    window.dispatchEvent(new Event('crpreview'));
  }
  return async function get() {
    if (!rules || Date.now() - at > 30000) {
      loading = loading || load().finally(() => { loading = null; });
      if (!rules) await loading; else loading.catch(() => {});
    }
    return { canRead: rules, world };
  };
}
