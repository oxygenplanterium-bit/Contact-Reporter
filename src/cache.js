/* Copy of server data kept on this phone, so screens open without waiting and still work with weak or no internet. */
const DB = 'crExtra';
let opened = null;
const open = () => opened || (opened = new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const get = k => open().then(d => new Promise(res => { const q = d.transaction('k').objectStore('k').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); })).catch(() => undefined);
const set = (k, v) => open().then(d => { d.transaction('k', 'readwrite').objectStore('k').put(v, k); }).catch(() => {});
export const clearCache = () => open().then(d => { d.transaction('k', 'readwrite').objectStore('k').clear(); }).catch(() => {});
/* Ask the server first; if it is slow or unreachable, answer from the phone's copy. The copy is refreshed whenever the server replies. */
export async function cached(key, run, wait = 2500) {
  const old = await get(key);
  const net = run().then(v => { set(key, v); return v; });
  if (old === undefined) return net;
  net.catch(() => {});
  if (!navigator.onLine) return old;
  return Promise.race([net.catch(() => old), new Promise(res => setTimeout(() => res(old), wait))]);
}
export function storedUser() {
  try { const s = JSON.parse(localStorage.getItem('sb-contactreporter-auth') || 'null'); return (s && s.user) ? s : null; } catch (e) { return null; }
}
