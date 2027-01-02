/* Network first, falls back to the cached app shell when offline. Only touches its own caches. */
var C='contactreporter-shell-__BUILD__';
var FILES=['./','syncfoot.js?v=__BUILD__','points.js?v=__BUILD__','ideas.js?v=__BUILD__','card-engine.js?v=__BUILD__','card-editor.js?v=__BUILD__','attendance.js?v=__BUILD__','access.js?v=__BUILD__','chsheet.js?v=__BUILD__','cream.js?v=__BUILD__','cream.js','rrforms.js?v=__BUILD__','rrreplace.js?v=__BUILD__','rrpdf.js?v=__BUILD__','meslist.js?v=__BUILD__','mes.js?v=__BUILD__','renlist.js?v=__BUILD__','renrecv.js?v=__BUILD__','trackers.js?v=__BUILD__','renew-config.js','platform.js?v=__BUILD__','preview.js?v=__BUILD__','update.js?v=__BUILD__','listwin.js?v=__BUILD__','viewdir.js?v=__BUILD__','listwin.js','mycard.html','syncfoot.js','card-engine.js','card-editor.js','mycard.js','dancecard.html','dancecard.js','dc-app.js','dance-icon-192.png','files/benefits-of-joining-bni.pdf','files/benefits-of-joining-bni-4-languages.pdf'];
self.addEventListener('install',function(e){ e.waitUntil(caches.open(C).then(function(c){ return Promise.all(FILES.map(function(f){ return c.add(new Request(f,{cache:'no-store'})).catch(function(){}); })); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener('activate',function(e){ e.waitUntil(caches.keys().then(function(k){ return Promise.all(k.filter(function(n){ return n.indexOf('contactreporter-shell-')===0 && n!==C; }).map(function(n){ return caches.delete(n); })); }).then(function(){ return self.clients.claim(); })); });
/* appointment notifications, shown even when the app is closed */
self.addEventListener('push',function(e){ var d={}; try{ d=e.data.json(); }catch(x){}
  e.waitUntil(self.registration.showNotification(d.title||'Meeting Enrollment',{body:d.body||'',icon:'icon-192.png',data:{url:d.url||'./'}})); });
self.addEventListener('notificationclick',function(e){ e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){ return l.length?l[0].focus():self.clients.openWindow('./'); })); });
self.addEventListener('fetch',function(e){
  var r=e.request; if(r.method!=='GET'||new URL(r.url).origin!==location.origin) return;
  var check=/[?&]_=/.test(r.url);
  var net=fetch(r,{cache:'no-store'}).then(function(res){ if(res.ok&&!check){ var c=res.clone(); caches.open(C).then(function(ch){ ch.put(r,c); }); } return res; });
  var saved=function(){ return caches.match(r).then(function(m){ return m||((r.mode==='navigate'&&!/mes\.html/.test(r.url))||check?caches.match('./'):undefined); }); };
  /* weak internet: after 2.5 seconds open the copy saved on the phone */
  var slow=new Promise(function(ok){ setTimeout(function(){ saved().then(function(m){ if(m) ok(m); }); },2500); });
  e.respondWith(Promise.race([net.catch(function(){ return saved().then(function(m){ return m||Response.error(); }); }),slow]));
});
