/* Meeting Enrollment System (MES): the MES Coordinator brings a member and a coordinator of one chapter to a common time, then collects the interview form. */
window.Mes=function(H){
  var BASE='https://oxygenplanterium-bit.github.io/Contact-Reporter/';
  var MODES=['Google Meet','Zoom','WhatsApp Call Link','Phone Conference Call','Meet In Person'];
  var FIELDS=[['bn','Business Name'],['bc','Business Category'],['yr','Years In Business'],['ref','Ideal Referral'],['goals','Goals For Next 6 Months'],['remarks',"Coordinator's Remarks"]];
  var S={root:null,pg:{v:'home'},d:null,draft:{},busy:false,timer:0};
  function el(t,c,x){ var e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; }
  function css(){ if(document.getElementById('mesCss')) return; var s=el('style'); s.id='mesCss'; s.textContent='html .ms .btn.ms-big,html .ms-c .btn.ms-big{min-height:52px!important;font-size:1rem!important;font-weight:700!important;border-radius:14px!important;box-sizing:border-box}html .ms>.btn.ms-out{margin-left:12px!important;margin-right:12px!important;width:auto!important;align-self:stretch}html .ms .ms-c:has(>.btn.ms-big){padding-left:11px!important;padding-right:11px!important}.ms .ms-num{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;text-align:center}.ms .ms-num b{display:block;font-size:1.8rem}.ms .rr-title{background:#1F4D36;color:#F4EBD0;font-weight:800;font-size:1.15rem;border-radius:0;padding:14px}html .ms .rr-forms,html .ms-c.rr-forms{border:2px solid #1F4D36!important;box-shadow:none!important;overflow:hidden}html .ms .rr-forms>.rr-title,html .ms-c.rr-forms>.rr-title{margin:-10px -12px 4px!important}html .ms .rr-forms .btn:not(.rr-up),html .ms-c.rr-forms .btn:not(.rr-up){text-align:left!important;justify-content:flex-start!important}html .ms .rr-forms .btn,html .ms-c.rr-forms .btn{min-height:48px!important;font-size:1rem!important;font-weight:700!important;border:2px solid #1F4D36!important;background:#F4EBD0!important;color:#1F4D36!important;border-radius:12px!important}html .ms .rr-forms .btn.rr-up,html .ms-c.rr-forms .btn.rr-up{background:#1F4D36!important;color:#F4EBD0!important;border-color:#F4EBD0!important;box-shadow:0 0 0 2px #1F4D36!important;margin:2px 0}.rr-upd{display:flex;gap:8px;align-items:center;justify-content:space-between;font-size:.85rem;overflow-wrap:anywhere}html .ms .rr-forms .rr-upd .btn{min-height:40px!important;font-size:.85rem!important}html dialog.rr-dlg{max-height:88vh;overflow:auto;padding:16px!important;box-sizing:border-box}html dialog.rr-dlg h2{margin:0 0 4px}.rr-dlg>*{flex:0 0 auto}.rr-dlg select,.rr-dlg textarea{width:100%;box-sizing:border-box;min-height:48px;font-size:16px}.rr-mut{font-size:.92rem;opacity:.8;overflow-wrap:anywhere}.rr-ch{border:1.5px solid var(--line,#ccc);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px}html dialog .rr-tick{display:flex!important;flex-direction:row!important;gap:10px;align-items:center;justify-content:flex-start}html dialog .rr-tick input{width:24px!important;height:24px;min-height:0;flex:0 0 24px;margin:0}.rr-old{text-decoration:line-through;opacity:.75;overflow-wrap:anywhere}.rr-warn{border:2px solid #B3121B;border-radius:12px;padding:10px;font-size:.92rem}html .ms{display:flex;flex-direction:column;gap:12px!important}html .ms>*{margin-top:0!important;margin-bottom:0!important}html .ms .ms-c{gap:12px!important}.ms{display:flex;flex-direction:column;gap:8px}.ms-c{border:1px solid var(--line,#ddd);border-radius:12px;padding:10px 12px;background:var(--card,#fff);display:flex;flex-direction:column;gap:6px}.ms-r{display:flex;justify-content:space-between;align-items:center;gap:8px}.ms-m{font-size:.82rem;opacity:.75}.ms-tag{border-radius:99px;padding:2px 9px;font-size:.75rem;font-weight:700;background:#f5ecd0;color:#1b4332;white-space:nowrap}.ms-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ms button.btn,.ms a.btn{margin:0;min-height:40px;text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center}.ms button.ms-on{background:#f5ecd0;color:#1b4332;border:2px solid #1b4332;font-weight:700}.ms input,.ms select,.ms textarea{width:100%;box-sizing:border-box;margin:0;text-transform:none}.ms label{display:flex;flex-direction:column;gap:3px;font-size:.82rem;margin:0}.ms input[type=date],.ms input[type=datetime-local]{-webkit-appearance:none;appearance:none;display:block;min-width:0;max-width:100%;min-height:44px}.ms-l{font-size:.82rem}.ms .ms-pk input[type=time]{display:flex;align-items:center;justify-content:center;height:44px;line-height:normal}.ms .ms-pk input[type=time]::-webkit-date-and-time-value{margin:0;width:100%;text-align:center;line-height:42px}.ms-sg{border:1.5px solid var(--line,#1f4d36);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:6px}.ms-tb{--g:#8fb39d;color:#1f5c3a;font-weight:600;font-size:.95rem;border:1px solid var(--g);border-radius:8px;overflow:hidden}[data-theme="dark"] .ms-tb{--g:#3f6b50;color:#8fd6a8}.ms-tr{display:grid;grid-template-columns:2.7em minmax(0,1fr) 3.4em}.ms-tr+.ms-tr{border-top:1px solid var(--g)}.ms-tr>span{padding:7px 6px;white-space:nowrap}.ms-tr>span:nth-child(2){white-space:normal;overflow-wrap:anywhere}.ms-tr>span+span{border-left:1px solid var(--g)}.ms-tr>span:last-child{text-align:center}.ms-tr3{grid-template-columns:2.7em minmax(0,1fr) 7em}.ms .ms-tr3>span{font-size:.86rem}.ms .ms-tr3>span:last-child{white-space:normal;text-align:left}.ms-sl{display:grid;grid-template-columns:1.6em minmax(0,1.25fr) minmax(0,1fr);gap:6px;align-items:center}.ms-pk{position:relative;min-width:0}.ms .ms-g .ms-pk input{padding:0 2px}.ms .ms-g .ms-pk input::-webkit-calendar-picker-indicator{position:absolute;left:0;top:0;width:100%;height:100%;margin:0;padding:0;opacity:0}.ms-pk>span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;opacity:.55;font-size:.85rem}.ms-pk>span[hidden]{display:none}.ms .ms-pk input{min-height:44px;min-width:0}.ms .ms-pk input:has(+span:not([hidden])):not(:focus){color:transparent}.ms .ms-pk input:has(+span:not([hidden])):not(:focus)::-webkit-datetime-edit{color:transparent}.ms input[type=time]{-webkit-appearance:none;appearance:none;display:block;max-width:100%;text-align:center}'; document.head.append(s); }
  function btn(t,f,c){ var b=el('button','btn'+(c?' '+c:''),t); b.type='button'; b.onclick=f; return b; }
  function card(){ var c=el('div','ms-c'); [].forEach.call(arguments,function(x){ if(x) c.append(x); }); return c; }
  function line(t){ return el('div','ms-m',t); }
  function ten(p){ return String(p||'').replace(/\D/g,'').slice(-10); }
  function full(p){ var d=String(p||'').replace(/\D/g,''); return d.length===10?'91'+d:d; }
  function rnd(n){ var a=new Uint8Array(n), o=''; crypto.getRandomValues(a); for(var i=0;i<n;i++) o+='abcdefghijklmnopqrstuvwxyz0123456789'[a[i]%36]; return o; }
  function iso(d){ return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
  function dname(s){ var p=String(s).split('-'); return new Date(+p[0],p[1]-1,+p[2]).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}); }
  function tname(t){ var h=+t.slice(0,2); return (h%12||12)+':'+t.slice(3)+' '+(h<12?'AM':'PM'); }
  function slotName(k){ var p=String(k).split('|'); return dname(p[0])+', '+tname(p[1]||'00:00'); }
  function field(label,node){ var l=el('label'); l.append(el('span','',label),node); return l; }
  /* meeting times run from 6 AM to 9 PM; a phone's clock picker cannot be limited, so this is checked on submit */
  function inHours(t){ t=String(t).slice(0,5); return t>='06:00'&&t<='21:00'; }
  var HOURS_MSG='Pick a time between 6:00 AM and 9:00 PM';
  /* on the request form a date can be today or up to two days ahead */
  function lastDay(){ return iso(new Date(Date.now()+2*864e5)); }
  function input(v,type){ var i=el('input'); i.type=type||'text'; i.value=v||''; i.maxLength=300; return i; }
  function select(opts,v){ var s=el('select'); opts.forEach(function(o){ var e=el('option','',o[1]); e.value=o[0]; s.append(e); }); if(v!=null) s.value=v; return s; }
  function openUrl(u){ try{ if(/^https:/.test(u)) window.open(u,'_blank','noopener'); else location.href=u; }catch(e){ copy(u); } }
  function copy(t){ try{ navigator.clipboard.writeText(t).then(function(){ H.toast('Copied'); },function(){ window.prompt('Copy this',t); }); }catch(e){ window.prompt('Copy this',t); } }
  function wa(ph,msg){ openUrl('https://wa.me/'+full(ph)+'?text='+encodeURIComponent(msg)); }

  /* ---- data, with a copy on the phone so it opens at once ---- */
  var PARTS={cfg:'cr/mescfg/',req:'cr/mes/',av:'cr/mesa/',form:'cr/mesf/',own:'cr/mesd/',link:'cr/mesl/',sheets:'cr/att/'};
  function ckey(){ return 'crAt|mes|'+H.uid(); }
  function cached(){ try{ return JSON.parse(localStorage.getItem(ckey())||'null'); }catch(e){ return null; } }
  function keep(){ try{ var c=Object.assign({},S.d,{form:{},own:{}}); localStorage.setItem(ckey(),JSON.stringify(c)); }catch(e){} }
  /* each set of data is fetched on its own: the screen opens as soon as the meetings are in, and a slow or failed set never blocks the rest */
  var WAIT=30000, BUSY=null;
  function limit(p){ return new Promise(function(ok,no){ var t=setTimeout(function(){ no(new Error('timeout')); },WAIT); p.then(function(v){ clearTimeout(t); ok(v); },function(e){ clearTimeout(t); no(e); }); }); }
  function show(){ if(S.root&&S.root.isConnected&&!typing()) draw(); }
  function load(){ var u=H.uid(); if(BUSY&&BUSY.u===u) return BUSY.p;
    var got={}, bad={}, changed=false, job={u:u};
    var each=Object.keys(PARTS).map(function(k){ return limit(H.list(PARTS[k])).then(function(v){ if(H.uid()!==u) return; got[k]=v||{};
        if(!S.d){ if(!got.cfg||!got.req) return; S.d=Object.assign({cfg:{},req:{},av:{},form:{},own:{},link:{},sheets:{}},got); }
        else if(JSON.stringify(S.d[k])!==JSON.stringify(got[k])) S.d[k]=got[k]; else return;
        changed=true; S.err=''; show(); },function(){ bad[k]=1; }); });
    job.p=Promise.all(each).then(function(){ if(BUSY===job) BUSY=null; if(H.uid()!==u) return false; if(bad.cfg||bad.req) throw new Error('not loaded'); S.err=''; if(S.d){ keep(); if(!bad.av&&!bad.link) setTimeout(askAgain,0); } return changed; });
    BUSY=job; return job.p; }
  function typing(){ var a=document.activeElement; return (a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))||!!document.querySelector('dialog[open]'); }
  function refresh(force){ return load().then(function(ch){ if((ch||force)&&S.root&&S.root.isConnected&&(force||!typing())) draw(); },function(){ S.err=S.d?'Weak internet. Showing the copy saved on this phone.':'Could not load. Check your internet.'; show(); }); }
  async function save(path,data){ var ok=false; try{ ok=await H.put(path,data,{}); }catch(e){} if(!ok) H.toast('Not saved. Check your internet.'); return ok; }

  /* ---- who am I ---- */
  function isMc(sid){ var c=S.d.cfg[sid], me=ten(H.myPhone()); return !!c&&(c.mc===H.uid()||(me.length===10&&ten(c.mp)===me)); }
  function boss(sid){ return H.isOwner()||isMc(sid); }
  function myRoles(q){ var me=ten(H.myPhone()), o=[]; if(me&&ten(q.m&&q.m.ph)===me) o.push('m'); if(me&&ten(q.c&&q.c.ph)===me) o.push('c'); return o; }
  function mySids(){ return Object.keys(S.d.cfg).filter(boss); }
  function chName(sid){ return (S.d.cfg[sid]&&S.d.cfg[sid].ch)||(S.d.sheets[sid]&&S.d.sheets[sid].n)||'Chapter'; }
  function reqs(){ return Object.keys(S.d.req).map(function(k){ var p=k.split('/'); return Object.assign({key:k,sid:p[0],rid:p[1]},S.d.req[k]); }).filter(function(q){ return q.m&&q.c&&(boss(q.sid)||myRoles(q).length); }).sort(function(a,b){ return (b.at||0)-(a.at||0); }); }
  function av(q,r){ return S.d.av[q.key+'_'+r]||{}; }
  /* a time entry starting with '=' is one exact date and time slot; when there are any, only those are offered */
  function offered(q,d){ var all=q.times||[], only=all.filter(function(t){ return t.charAt(0)==='='; });
    return all.filter(function(t){ return t.charAt(0)!=='='&&(!only.length||only.indexOf('='+d+'|'+t)>=0); }); }
  /* a new date and times someone picked are kept as 'New:date|time,...' in the suggestion */
  function fresh(a){ return /^New:/.test(a.sug||'')?a.sug.slice(4).split(',').filter(function(k){ return /^\d{4}-\d\d-\d\d\|\d\d:\d\d$/.test(k); }):[]; }
  function chosen(a){ return (a.slots||[]).concat(fresh(a)).filter(function(x,i,l){ return l.indexOf(x)===i; }); }
  function said(a){ return /^New:/.test(a.sug||'')?'':a.sug||''; }
  function common(q){ var a=chosen(av(q,'m')), b=chosen(av(q,'c')), extra=fresh(av(q,'m')).concat(fresh(av(q,'c'))); return a.filter(function(x){ var p=x.split('|'); return b.indexOf(x)>=0&&(extra.indexOf(x)>=0||(q.dates||[]).indexOf(p[0])>=0&&offered(q,p[0]).indexOf(p[1])>=0); }).sort(); }
  /* both have answered and nothing matches */
  function noMatch(q){ return q.st==='wait'&&!!av(q,'m').at&&!!av(q,'c').at&&!common(q).length; }
  var ASK={m:'Your Time Slots Didn\u2019t Match The Time Slots With Your Coordinator So A Request To Please Submit The Form Once More With New Time Slots',
    c:'Your Time Slots Didn\u2019t Match The Time Slots With Your Member So A Request To Please Submit The Form Once More With New Time Slots'};
  /* asks both once for each round: both must have answered again since the last time they were asked. Only the MES Coordinator or owner sends. */
  var ASKING={};
  function askAgain(){ if(window.crPreview||!S.d) return;
    reqs().forEach(function(q){ if(!boss(q.sid)||!noMatch(q)) return; var last=q.nmAt||0; if(av(q,'m').at<=last||av(q,'c').at<=last) return;
      var tag=q.key+'|'+av(q,'m').at+'|'+av(q,'c').at; if(ASKING[tag]) return; ASKING[tag]=true;
      var items=['m','c'].filter(function(r){ return ten(q[r].ph).length===10; }).map(function(r){ return {ph:ten(q[r].ph),title:'MES: New Time Slots Needed',body:ASK[r]}; });
      /* their links stay the same and get a fresh 14 days */
      Object.keys(S.d.link).forEach(function(t){ var l=S.d.link[t]; if(l.sid===q.sid&&l.rid===q.rid&&l.r!=='d') save('cr/mesl/'+t,{at:Date.now()}); });
      H.fn({action:'list',kind:'slots',sid:q.sid,items:items}).then(function(res){ var patch={nmAt:Date.now(),nmN:(res&&res.people)||0}; return save('cr/mes/'+q.key,patch).then(function(ok){ if(ok){ Object.assign(S.d.req[q.key]||{},patch); keep(); show(); } }); }).catch(function(){ delete ASKING[tag]; }); }); }
  function formOf(q){ return S.d.form[q.key]||{}; }
  function status(q){ if(q.st==='cancel') return 'Cancelled'; if(q.st==='done') return 'Done'; var f=formOf(q).st; if(f==='sub') return 'Forms In'; if(f==='back') return 'Correction';
    if(q.st==='fixed') return (av(q,'m').resched||av(q,'c').resched)?'Action':'Fixed'; if(av(q,'m').none||av(q,'c').none) return 'Action'; if(common(q).length) return 'Find Slot'; if(noMatch(q)) return q.nmAt?'New Times Asked':'Action'; return (fresh(av(q,'m')).length||fresh(av(q,'c')).length)?'Action':'Waiting'; }

  /* ---- chapter people ---- */
  function people(sid){ var sh=S.d.sheets[sid]||{}, seen={}, out=[], roles={};
    (Array.isArray(sh.rl)?sh.rl:[]).forEach(function(r){ (r.m||[]).forEach(function(p){ if(p.n) roles[String(p.n).toLowerCase()]=r.n; }); });
    [sh.mem,sh.pool].forEach(function(o){ Object.keys(o||{}).forEach(function(i){ var p=o[i]; if(!p||!p.n||ten(p.ph).length<10||seen[ten(p.ph)]) return; seen[ten(p.ph)]=1; out.push({n:p.n,ph:p.ph,role:roles[String(p.n).toLowerCase()]||''}); }); });
    return out.sort(function(a,b){ return String(a.n).localeCompare(String(b.n)); }); }

  /* everyone who holds a role in this chapter, with all their roles */
  function coords(sid){ var sh=S.d.sheets[sid]||{}, cts=H.contacts?H.contacts():[], seen={}, out=[];
    (Array.isArray(sh.rl)?sh.rl:[]).forEach(function(r){ (r.m||[]).forEach(function(p){ if(!p.n) return; var key=String(p.n).toLowerCase(), x=seen[key];
      if(!x){ var a=(sh.mem||{})[p.id]||(sh.pool||{})[p.id]||{}, c=cts.filter(function(z){ return z.id===p.id; })[0]||cts.filter(function(z){ return String(z.n).toLowerCase()===key; })[0]||{}; x=seen[key]={n:p.n,ph:ten(a.ph).length===10?a.ph:(c.ph||''),roles:[]}; out.push(x); }
      if(x.roles.indexOf(r.n)<0) x.roles.push(r.n); }); });
    return out.sort(function(a,b){ return String(a.n).localeCompare(String(b.n)); }); }
  /* the same search window as the Member Picker in Attendance Tracker */
  var AT=null;
  function picker(label,title,shown,list,extra,onPick){ if(!AT) AT=window.Attendance(H);
    var b=btn(shown||'Member Picker',function(){ AT.pick(title,(extra||[]).concat(list.map(function(p){ return {id:ten(p.ph),n:p.n,bc:p.roles?p.roles.join(', '):(p.role||'Member'),p:p}; })),onPick); }); b.setAttribute('aria-label',label);
    var w=el('div','ms'); w.append(el('span','ms-l',label),b); return w; }

  /* ---- the Regional Office list ---- */
  var ML=null;
  function listSids(){ return H.isOwner()?Object.keys(S.d.sheets).filter(function(k){ return S.d.sheets[k]&&S.d.sheets[k].n; }):mySids(); }
  /* a Regional List message carries a free time link, so a missing meeting request is made first: no suggested times, each person picks their own */
  async function ensureReqs(sid,pairs){ if(window.crPreview) return false; await load(); if(!S.d||!boss(sid)) return false; var made=0;
    for(var i=0;i<pairs.length;i++){ var p=pairs[i];
      var have=reqs().some(function(q){ return q.sid===sid&&q.st!=='cancel'&&ten(q.m.ph)===ten(p.m.ph)&&ten(q.c.ph)===ten(p.c.ph); });
      if(have) continue;
      if(!await save('cr/mes/'+sid+'/'+rnd(10),{m:p.m,c:p.c,dates:[],times:[],len:'15',st:'wait',at:Date.now()})) return false; made++; }
    if(made){ await load(); H.toast(made+(made===1?' meeting request made':' meeting requests made')); }
    return true; }
  function mlist(){ if(!ML) ML=window.MesList({ensure:ensureReqs,waiting:function(sid){ return reqs().filter(function(q){ return q.sid===sid&&q.st==='wait'; }); },link:function(q,side){ return linkFor(q,side); },makeRequests:function(){ S.draft.nr=null; go('new'); window.scrollTo(0,0); },H:H,S:S,el:el,btn:btn,card:card,line:line,ten:ten,select:select,field:field,picker:picker,people:people,chName:chName,wa:wa,preview:function(){ return !!window.crPreview; },redraw:function(){ if(S.root&&S.root.isConnected&&(S.pg.v==='list'||(S.pg.v==='home'&&S.regOpen))) draw(); },dropped:function(){ FI={}; },changed:function(){ if(S.pg.v==='home'&&!document.querySelector('dialog[open]')) show(); }}); return ML; }
  function regional(w){ mlist().view(w,listSids()); }

  /* ---- phone notifications ---- */
  var PN={state:'',asked:false};
  function native(){ var c=window.Capacitor; return !!(c&&c.isNativePlatform&&c.isNativePlatform()); }
  function nplug(){ var c=window.Capacitor; return native()&&c.isPluginAvailable&&c.isPluginAvailable('PushNotifications')?c.Plugins.PushNotifications:null; }
  function webOk(){ return !native()&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window; }
  function bytes(s){ var r=atob((s+'==='.slice((s.length+3)%4)).replace(/-/g,'+').replace(/_/g,'/')), a=new Uint8Array(r.length); for(var i=0;i<r.length;i++) a[i]=r.charCodeAt(i); return a; }
  async function webOn(){ var k=(await H.fn({action:'key'})).key, reg=await navigator.serviceWorker.ready, s=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(k)});
    await H.fn({action:'sub',kind:'web',endpoint:s.endpoint,sub:s.toJSON()}); }
  async function nativeOn(P,ask){ var p=await (ask?P.requestPermissions():P.checkPermissions()); if(p.receive!=='granted') return false;
    await new Promise(function(ok,no){ P.addListener('registration',function(t){ H.fn({action:'sub',kind:'fcm',endpoint:t.value}).then(ok,no); }); P.addListener('registrationError',no); P.register(); setTimeout(no,15000); }); return true; }
  /* the switch: off is remembered on this phone, so the app does not switch it back on by itself */
  var offKey=function(){ return 'crAt|mes|pushoff|'+H.uid(); };
  function isOff(){ try{ return localStorage.getItem(offKey())==='1'; }catch(e){ return false; } }
  async function turnOff(){ try{ localStorage.setItem(offKey(),'1'); }catch(e){}
    try{ var P=nplug(); if(P){ await P.unregister(); } else { var reg=await navigator.serviceWorker.ready, s=await reg.pushManager.getSubscription(); if(s) await s.unsubscribe(); }
      PN.state=''; H.toast('Notifications are off'); }catch(e){ try{ localStorage.removeItem(offKey()); }catch(x){} H.toast('Could not turn off. Please try again.'); }
    draw(); }
  async function turnOn(ask){ if(!ask&&isOff()) return; if(ask){ try{ localStorage.removeItem(offKey()); }catch(e){} } try{ var P=nplug(); if(P){ if(!(await nativeOn(P,ask))){ if(ask) H.toast('Allow notifications in phone settings'); return; } }
      else { if((ask?await Notification.requestPermission():Notification.permission)!=='granted'){ if(ask) H.toast('Allow notifications in phone settings'); return; } await webOn(); }
      PN.state='on'; if(ask) H.toast('Notifications are on'); draw(); }catch(e){ if(ask) H.toast('Could not turn on. Notification setup may be incomplete.'); } }
  /* collapsed to its title until tapped; the switch stays in view */
  function pushCard(){ var can=!!(nplug()||webOk()), on=PN.state==='on', open=!!S.notiOpen;
    if(can&&!PN.asked){ PN.asked=true; turnOn(false); } /* already allowed on this phone: keep it linked to this login */
    var top=el('div','ms-r'), t=el('button','',(open?'\u25BE ':'\u25B8 ')+'Phone Notifications'); t.type='button'; t.setAttribute('aria-expanded',String(open)); t.style.cssText='flex:1;min-width:0;min-height:44px;border:0;background:transparent;color:inherit;font:inherit;font-weight:800;font-size:1.05rem;text-align:left;padding:0';
    t.onclick=function(){ S.notiOpen=!open; draw(); };
    var sw=btn(on?'ON':'OFF',function(){ if(window.crPreview) return H.toast('View only'); sw.disabled=true; if(on) turnOff(); else turnOn(true).then(draw); }); sw.setAttribute('role','switch'); sw.setAttribute('aria-checked',String(on)); sw.setAttribute('aria-label','Phone Notifications'); sw.disabled=!can;
    sw.style.cssText='width:76px;flex:none;margin:0;min-height:40px;border-radius:999px';
    [['background',on?'#1F4D36':'#E2E4E3'],['color',on?'#F4EBD0':'#45504A'],['border','2px solid '+(on?'#1F4D36':'#C4CAC6')]].forEach(function(p){ sw.style.setProperty(p[0],p[1],'important'); });
    top.append(t,sw); var c=card(top); if(!open) return c;
    if(!can){ c.append(line(native()?'Install the latest Android app to get notifications.':'On iPhone, open this app in Safari, tap Share, then Add To Home Screen, and open it from there.')); return c; }
    if(on) c.append(line('On for this phone.'),btn('My Notifications',function(){ inbox(true); }),btn('Send Test Notification',function(){ H.fn({action:'test'}).then(function(r){ H.toast(r&&r.sent?'Test sent':'No phone is registered yet'); },function(){ H.toast('Could not send'); }); },'ms-big'));
    else c.append(line('Get your 9:00 AM call reminder and appointment news, even with the app closed.'));
    return c; }

  /* asked once each time the app opens, until this phone has notifications on. The phone itself needs the Allow tap. */
  async function askPush(){ if(window.crPreview||isOff()||(!nplug()&&!webOk())||document.getElementById('msPush')) return;
    try{ var P=nplug(), ok=P?(await P.checkPermissions()).receive==='granted':Notification.permission==='granted'; if(ok){ await turnOn(false); return; } }catch(e){}
    css(); var o=el('div','ms'); o.id='msPush'; o.setAttribute('role','dialog'); o.setAttribute('aria-label','Turn On Notifications');
    o.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;flex-direction:column;justify-content:center;padding:22px';
    var go_=btn('Turn On',async function(){ go_.disabled=true; await turnOn(true); go_.disabled=false; if(PN.state==='on') o.remove(); },'primary');
    o.append(card(el('b','','Turn On Notifications'),el('div','','Get your 9:00 AM call reminder, meeting requests and fixed appointments, even with the app closed.'),go_,line('Your phone will ask you to tap Allow.'),btn('Not Now',function(){ o.remove(); },'small'))); document.body.append(o); }

  /* ---- screens ---- */
  function draw(){ var r=S.root; if(!r) return; var y=window.scrollY; r.textContent=''; var w=el('div','ms'); r.append(w);
    if(!S.d){ var c=card(line(S.err||(S.slow?'Slow internet. Still trying...':'Opening...'))); if(S.err||S.slow) c.append(btn('Try Again',function(){ BUSY=null; S.err=''; S.slow=false; draw(); refresh(true); },'primary')); w.append(c); return; }
    if(S.err) w.append(line(S.err));
    var v=S.pg.v; if((v==='new'||v==='forms'||v==='rep'||v==='list')&&!may(v)){ S.pg={v:'home'}; v='home'; } if(v!=='home'&&v!=='new'&&v!=='forms'&&v!=='rep') w.append(btn('\u2190 Back',function(){ S.pg={v:'home'}; draw(); },'small'));
    if(v==='list') regional(w); else if(v==='setup') setup(w); else if(v==='new') newReq(w); else if(v==='edit') editReq(w); else if(v==='req') reqView(w); else if(v==='forms') forms(w); else if(v==='rep') reportPage(w); else home(w);
    window.scrollTo(0,y); }
  function may(f){ return !H.allow||H.allow(f); }
  function go(v,id){ S.pg={v:v,id:id}; draw(); window.scrollTo(0,0); }

  function home(w){ w.append(el('h2','','Meeting Enrollment System'));
    var list=reqs();
    var lists=may('list')&&!!(mySids().length||(H.isOwner()&&listSids().length)), f=lists?mlist().file():null;
    if(lists){ var shown=!!f&&!!S.regOpen;
      var two=el('div'); two.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:12px';
      var up=btn('Upload File For MES',function(){ if(mlist().file()){ S.regOpen=!S.regOpen; if(S.regOpen) S.reqOpen=false; draw(); } else mlist().pick(listSids(),function(){ S.regOpen=false; draw(); }); },'primary ms-big'); if(f) up.setAttribute('aria-expanded',String(shown));
      var rl=btn('Request List',function(){ S.reqOpen=!S.reqOpen; if(S.reqOpen) S.regOpen=false; draw(); },'primary ms-big'); rl.setAttribute('aria-expanded',String(!!S.reqOpen));
      [up,rl].forEach(function(x){ x.style.cssText+=';width:100%;margin:0;min-height:56px'; two.append(x); });
      w.append(two,line(f?'Uploaded: '+f.name+' ('+f.rows+' members).':'No file uploaded.'));
      if(shown){ var box=el('div','ms'); w.append(box); mlist().view(box,listSids()); }
      else if(!f) mlist().received(w,listSids()); /* forms already sent back stay reachable */ }
    /* the request list opens from its button; people without the buttons see it straight away */
    if(!lists||S.reqOpen){
    if(!list.length) w.append(card(line(mySids().length?'No meeting requests yet.':(H.isOwner()?'Start with Set Up MES Coordinators.':'No meeting has been requested for you yet.'))));
    var mine=list.filter(function(q){ return boss(q.sid); }), old=S.pick||{}; S.pick={}; mine.forEach(function(q){ if(old[q.key]) S.pick[q.key]=1; });
    var picked=function(){ return mine.filter(function(q){ return S.pick[q.key]; }); };
    var tick=function(label,on,set){ var i=el('input'); i.type='checkbox'; i.checked=on; i.disabled=!!S.deleting; i.setAttribute('aria-label',label); i.style.cssText='width:24px;height:24px;flex:none;accent-color:#1F4D36';
      i.onclick=function(e){ e.stopPropagation(); }; i.onkeydown=function(e){ e.stopPropagation(); }; i.onchange=function(){ set(i.checked); draw(); }; return i; };
    if(mine.length){ var all=el('label'); all.style.cssText='display:flex;flex-direction:row;justify-content:flex-start;padding-left:14px;gap:10px;align-items:center;min-height:44px;font-weight:800';
      all.append(tick('Select all requests',picked().length===mine.length,function(on){ S.pick={}; if(on) mine.forEach(function(q){ S.pick[q.key]=1; }); }),el('span','','Select All')); w.append(all); }
    S.open=S.open||{};
    list.forEach(function(q){ var top=el('div','ms-r'), open=!!S.open[q.key];
      if(boss(q.sid)) top.append(tick('Select request of '+q.m.n,!!S.pick[q.key],function(on){ if(on) S.pick[q.key]=1; else delete S.pick[q.key]; }));
      var t=el('button','',(open?'\u25BE ':'\u25B8 ')+q.m.n); t.type='button'; t.setAttribute('aria-expanded',String(open)); t.style.cssText='flex:1;min-width:0;min-height:44px;border:0;background:transparent;color:inherit;font:inherit;font-weight:800;font-size:1.05rem;text-align:left;padding:0';
      t.onclick=function(){ if(open) delete S.open[q.key]; else S.open[q.key]=1; draw(); };
      top.append(t,el('span','ms-tag',cardTag(q)));
      var c=card(top); if(open) details(c,q); w.append(c); });
    if(mine.length){ var k=picked().length;
      var ds=btn('Delete Selected ('+k+')',function(){ delMany(picked(),'Delete '+picked().length+' selected? Their forms and free time links are deleted too. This cannot be undone.'); },'ms-big'); ds.disabled=!k||!!S.deleting;
      var da=btn(S.deleting?'Deleting...':'Delete All Requests',function(){ delMany(mine.slice(),'Delete all '+mine.length+' requests? All forms and free time links are deleted too. This cannot be undone.'); },'ms-big'); da.disabled=!!S.deleting;
      ds.style.cssText+=';border:2px solid #9B1C1C;color:#9B1C1C;background:#fff'; da.style.cssText+=';border:2px solid #9B1C1C;color:#fff;background:#9B1C1C';
      w.append(ds,da); }
    }
    if(lists){ var cf=btn('Clear The Uploaded File',function(){ if(!confirm('Clear the uploaded file? The list and its messages are removed from this phone. Meeting requests stay.')) return; mlist().clearFile(); S.regOpen=false; H.toast('File cleared'); draw(); },'ms-big ms-out'); cf.disabled=!f; w.append(cf); }
    w.append(pushCard()); }

  function canReport(){ return !!(H.isOwner()||mySids().length); }
  function reportPage(w){ w.append(el('h2','','Report'));
    if(H.isOwner()) w.append(btn('Set Up MES Coordinators',function(){ go('setup'); },'ms-big ms-out'));
    var rows=reqs().filter(function(q){ return boss(q.sid); });
    if(!canReport()||!rows.length){ w.append(card(line('Make a meeting request first, then its report appears here.'))); return; }
    var n=el('div','ms-num'), count=function(v,t){ var d=el('div'); d.append(el('b','',String(v)),el('span','',t)); n.append(d); };
    count(rows.length,'Requests'); count(rows.filter(function(q){ return q.st==='fixed'; }).length,'Fixed'); count(rows.filter(function(q){ return q.st!=='fixed'&&q.st!=='done'&&q.st!=='cancel'; }).length,'Waiting');
    w.append(card(el('b','','Summary Report'),n,btn('Download PDF',function(){ report('pdf'); },'ms-big'),btn('Download Excel (CSV)',function(){ report('csv'); },'primary ms-big'))); }

  /* the Forms card, with each saved file in its own card below it */
  function askName(title,start,done){ var d=el('dialog','ms-dlg'), i=el('input'), er=el('div','ms-m'); i.type='text'; i.value=start; i.maxLength=60; i.setAttribute('aria-label','File name'); i.style.cssText='min-height:44px;width:100%;box-sizing:border-box;font:inherit;text-transform:none';
    var save=btn('Save',function(){ var v=i.value.replace(/\s+/g,' ').trim(); if(!v){ er.textContent='Type a name for this file.'; return; } d.close(); done(v); },'primary'), no=btn('Cancel',function(){ d.close(); });
    d.append(card(el('b','',title),i,er,save,no)); d.style.cssText='border:0;padding:0;background:transparent;color:inherit;width:min(92vw,380px)'; d.addEventListener('close',function(){ d.remove(); }); document.body.append(d); H.openDlg(d); }
  function forms(w,F,again,swap){ F=F||H.forms; if(!F) return; var draw2=again||draw; var edit=F.canEdit(), list=F.list(), c=card(el('div','rr-title','Forms')); c.classList.add('rr-forms');
    if(edit){ var fi=el('input'); fi.type='file'; fi.accept='.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,image/jpeg,image/png,image/webp'; fi.hidden=true;
      var up=btn(S.upBusy?'Uploading...':'Upload File',function(){ fi.value=''; fi.click(); },'primary rr-up'); up.disabled=!!S.upBusy;
      fi.onchange=function(){ var f=fi.files&&fi.files[0]; if(!f) return;
        /* a Word file replaces one of the RR or RM forms; a PDF can do that or be kept as a file; pictures are kept as files */
        var replace=function(){ window.RRReplace.start(H,F,f,function(){ if(again) again(); else if(S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')) draw(); }); };
        if(/\.docx$/i.test(f.name)){ replace(); return; }
        if(!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(f.type)){ H.toast('Only Word (.docx), PDF Or Picture Files Can Be Uploaded'); return; } if(f.size>20*1024*1024){ H.toast('This file is larger than 20 MB'); return; }
        var keep=function(){ askName('Name This File',f.name.replace(/\.[^.]+$/,'').slice(0,60),async function(n){ S.upBusy=true; draw2(); var ok=await F.add(n,f); S.upBusy=false; H.toast(ok?'File saved':'Could not upload. Check your internet and try again.'); draw2(); }); };
        if(f.type!=='application/pdf'){ keep(); return; }
        var d=el('dialog','ms ms-dlg rr-dlg'); document.body.append(d); d.addEventListener('close',function(){ d.remove(); }); H.openDlg(d);
        d.append(el('h2','','What Should This PDF Do?'),el('div','rr-mut',f.name),
          btn(swap||'Replace An RR Or RM Form',function(){ d.close(); replace(); },'primary'),btn('Add As A File',function(){ d.close(); keep(); }),btn('Cancel',function(){ d.close(); })); };
      c.append(up,fi); }
    var grp='';
    F.builtIn().forEach(function(x){ if(x.group!==grp){ grp=x.group; c.append(el('b','',grp)); } c.append(btn(x.label,function(){ F.openBuiltIn(x.id); }));
      var r=F.current(x.id); if(!r) return; var row=el('div','rr-upd'); row.append(el('span','','Updated From '+r.file));
      if(edit){ var back=btn('Restore Original',async function(){ if(back.textContent!=='Sure? Tap Again'){ back.textContent='Sure? Tap Again'; return; } back.disabled=true; if(!(await F.restore(x.id))){ back.disabled=false; H.toast('Not Saved. Check Your Internet And Try Again.'); return; } draw2(); }); row.append(back); }
      c.append(row); });
    w.append(c);
    list.forEach(function(x){ var meta=[x.ty==='application/pdf'?'PDF':'Image', x.sz?Math.max(1,Math.round(x.sz/1024))+' KB':'', x.at?new Date(x.at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):''].filter(Boolean).join(' \u2022 ');
      var nm=el('b','',x.t); nm.style.cssText='overflow-wrap:anywhere;text-transform:none';
      var g=el('div','ms-g'); if(!edit) g.style.gridTemplateColumns='1fr';
      g.append(btn('Open',function(){ openUrl(x.u); }));
      if(edit){ g.append(btn('Rename',function(){ askName('Rename File',x.t,async function(n){ if(!(await F.rename(x.id,n))) H.toast('Not saved. Check your internet.'); }); }));
        var del=btn('Delete',async function(){ if(del.textContent!=='Sure?'){ del.textContent='Sure?'; return; } del.disabled=true; if(!(await F.remove(x.id))){ del.disabled=false; H.toast('Not deleted. Check your internet.'); } }); g.append(del); }
      w.append(card(nm,line(meta),g)); }); }
  function report(kind){ var head=['Chapter','Member','Coordinator','Status','Meeting','Method','Did Not Join'], rows=reqs().filter(function(q){ return boss(q.sid); }).map(function(q){ return [chName(q.sid),q.m.n,q.c.n,status(q),q.slot?slotName(q.slot):'',q.mode||'',q.ns||'']; });
    if(kind==='pdf') return H.pdf('Meeting Enrollment Summary',rows.map(function(x,i){ return [(i+1)+'. '+x[1]+' with '+x[2],head.map(function(h,j){ return x[j]?h+': '+x[j]:''; }).filter(Boolean).join('  |  ')]; }),'MES-Summary.pdf');
    var csv=[head].concat(rows).map(function(x){ return x.map(function(c){ c=String(c); if(/^[=+\-@]/.test(c)) c="'"+c; return '"'+c.replace(/"/g,'""')+'"'; }).join(','); }).join('\r\n');
    H.file(new TextEncoder().encode('\ufeff'+csv),'MES-Summary.csv','text/csv'); }

  function setup(w){ w.append(el('h2','','MES Set Up')); var users=H.usersPh(), ids=Object.keys(S.d.sheets).filter(function(k){ return S.d.sheets[k]&&S.d.sheets[k].n; });
    if(!ids.length) w.append(card(line('Create a chapter in Attendance Tracker first.')));
    ids.forEach(function(sid){ var cur=S.d.cfg[sid]||{}, ps=people(sid), k='su'+sid;
      var suggested=ps.filter(function(p){ return /mes\s*co/i.test(p.role); })[0];
      var D=S.draft[k]; if(!D){ var have=ten(cur.mp), inCh=ps.some(function(p){ return ten(p.ph)===have; });
        D=S.draft[k]={pick:have&&inCh?have:(suggested?ten(suggested.ph):'')}; }
      var chosen=ps.filter(function(p){ return ten(p.ph)===D.pick; })[0];
      var c=card(el('b','',S.d.sheets[sid].n),picker('MES Coordinator',S.d.sheets[sid].n+': MES Coordinator',chosen?chosen.n:'',ps,[{id:'',n:'Not Chosen',bc:''}],function(q){ D.pick=q.id; draw(); }));
      if(cur.mn) c.append(line('Saved: '+cur.mn));
      c.append(btn('Save',async function(){ var who=ps.filter(function(p){ return ten(p.ph)===D.pick; })[0]||{n:'',ph:''};
        var u=who.ph?users.filter(function(x){ return ten(x[2])===ten(who.ph); })[0]:null;
        if(await save('cr/mescfg/'+sid,{mc:u?u[0]:'',mn:who.n,mp:who.ph,ch:S.d.sheets[sid].n,at:Date.now()})){ delete S.draft[k]; H.toast(!who.n||u?'Saved':'Saved. Ask them to sign up with this phone number.'); refresh(true); } },'primary')); w.append(c); }); }

  function editReq(w){ var q=reqs().filter(function(x){ return x.key===S.pg.id; })[0]; if(!q||!H.isOwner()){ w.append(card(line('This request cannot be edited.'))); return; } newReq(w,q); }
  /* up to five exact slots; a row with nothing in it is ignored */
  function slotCard(D){ var c=card(el('b','','5 Convenient Slots'),line('Fill at least one slot. Only these slots are suggested.'));
    D.slots.forEach(function(s,i){ var r=el('div','ms-sl'); r.append(el('b','',(i+1)+'.'));
      var box=el('div','ms-pk'), x=input(s.d,'date'), ph=el('span','','Pick Date'); x.setAttribute('aria-label','Slot '+(i+1)+' date'); ph.hidden=!!s.d; x.onchange=x.oninput=function(){ s.d=x.value; ph.hidden=!!x.value; }; box.append(x,ph);
      var tb=el('div','ms-pk'), t=input(s.t,'time'), th=el('span','','Pick Time'); t.min='06:00'; t.max='21:00'; t.setAttribute('aria-label','Slot '+(i+1)+' time'); th.hidden=!!s.t; t.onchange=t.oninput=function(){ s.t=t.value; th.hidden=!!t.value; }; tb.append(t,th); r.append(box,tb); c.append(r); });
    return c; }
  function offer(D,old){ var full=D.slots.filter(function(s){ return s.d&&s.t; });
    if(D.slots.some(function(s){ return !s.d!==!s.t; })){ H.toast('Each slot needs both a date and a time'); return null; }
    /* an older request made without exact slots keeps its dates and times when none are filled */
    if(!full.length){ if(old&&!(old.times||[]).some(function(t){ return t.charAt(0)==='='; })) return {dates:old.dates||[],times:old.times||[]}; H.toast('Fill at least one slot'); return null; }
    if(full.some(function(s){ return !inHours(s.t); })){ H.toast(HOURS_MSG); return null; }
    var today=iso(new Date()), dates=[], times=[];
    if(full.some(function(s){ return s.d<today; })){ H.toast('A slot date is in the past'); return null; }
    var keys=full.map(function(s){ return s.d+'|'+s.t.slice(0,5); }).sort().filter(function(k,i,a){ return a.indexOf(k)===i; });
    keys.forEach(function(k){ var p=k.split('|'); if(dates.indexOf(p[0])<0) dates.push(p[0]); if(times.indexOf(p[1])<0) times.push(p[1]); }); times.sort(); keys.forEach(function(k){ times.push('='+k); });
    return {dates:dates,times:times}; }
  function lengthCard(D){ var len=select([['15','15 Minutes'],['30','30 Minutes'],['45','45 Minutes'],['60','60 Minutes']],D.len); len.onchange=function(){ D.len=len.value; };
    return card(field('Meeting Length',len)); }

  /* every member on the Regional list gets a request of their own */
  function fromList(w,D,list,chapter){ var have={};
    reqs().forEach(function(q){ if(q.sid===D.sid&&q.st!=='cancel') have[ten(q.m.ph)]=1; });
    var todo=[], rows=list.rows.map(function(x){ var why=!x.c?'No coordinator':ten(x.m.ph).length<10?'No number':ten(x.c.ph).length<10?'No coordinator number':ten(x.m.ph)===ten(x.c.ph)?'Is the coordinator':have[ten(x.m.ph)]?'Already requested':'';
      if(!why){ todo.push(x); have[ten(x.m.ph)]=1; } return {x:x,why:why}; });
    var c=card(el('b','','Requests From Regional List'),line('One request for each member, with their coordinator. '+list.rows.length+' members.')), tb=el('div','ms-tb');
    (D.all?rows:rows.slice(0,7)).forEach(function(o,i){ var r=el('div','ms-tr ms-tr3'), who=el('span','',o.why||o.x.c.n); if(o.why) who.style.color='#a32d2d';
      r.append(el('span','',(i<9?'0':'')+(i+1)+'.'),el('span','',o.x.m.n+' - '+o.x.code),who); tb.append(r); });
    c.append(tb); if(rows.length>7) c.append(btn(D.all?'Show Less':'Show All '+rows.length+' Members',function(){ D.all=!D.all; draw(); }));
    if(rows.length>todo.length) c.append(line((rows.length-todo.length)+' will be skipped. The reason is shown against each name. Numbers and coordinators can be picked in the Regional List.'));
    var go_=btn(todo.length?'Save And Submit ('+todo.length+' Request'+(todo.length===1?'':'s')+')':'No New Requests To Make',async function(){
      if(window.crPreview) return H.toast('View only');
      var o=offer(D); if(!o||!todo.length) return; go_.disabled=true; var made=0;
      for(var i=0;i<todo.length;i++){ go_.textContent='Saving '+(i+1)+' of '+todo.length+'...'; if(!await save('cr/mes/'+D.sid+'/'+rnd(10),{m:todo[i].m,c:todo[i].c,dates:o.dates,times:o.times,len:D.len,st:'wait',at:Date.now()})) break; made++; }
      await load().catch(function(){}); if(made===todo.length){ S.draft.nr=null; H.toast(made+' requests made'); go('home'); } else { H.toast(made+' of '+todo.length+' saved. Tap again for the rest.'); draw(); } },'primary');
    if(!todo.length) go_.disabled=true;
    w.append(chapter,c,lengthCard(D),slotCard(D),go_,btn('Make One Request Instead',function(){ D.single=true; draw(); })); }

  function newReq(w,old){ w.append(el('h2','',old?'Edit Meeting Request':'New Meeting Request')); var sids=old?[old.sid]:mySids(), dk=old?'ed'+old.key:'nr', D=S.draft[dk];
    if(!D){ if(old) D=S.draft[dk]={sid:old.sid,m:'keep',c:'keep',len:String(old.len||'15'),slots:(old.times||[]).filter(function(t){ return t.charAt(0)==='='; }).map(function(t){ var p=t.slice(1).split('|'); return {d:p[0],t:p[1]}; })};
      else D=S.draft[dk]={sid:sids[0],m:'',c:'',len:'15',slots:[]}; }
    while(D.slots.length<5) D.slots.push({d:'',t:''});
    var list=!old&&window.MesList?mlist().requests(sids):null;
    if(list&&!D.seen){ D.seen=true; D.sid=list.sid; }
    if(sids.indexOf(D.sid)<0) D.sid=sids[0];
    var ch=select(sids.map(function(k){ return [k,chName(k)]; }),D.sid); ch.disabled=!!old; ch.onchange=function(){ D.sid=ch.value; D.m=D.c=D.mwho=D.cwho=''; draw(); };
    var ps=people(D.sid), cl=coords(D.sid);
    function who(label,k){ var list=k==='c'?cl:ps, sel=list.filter(function(p){ return ten(p.ph)===D[k]&&(!D[k+'who']||p.n===D[k+'who']); })[0];
      var c=card(picker(label,chName(D.sid)+': '+label,D[k]==='other'?'Type Name And Phone':(D[k]==='keep'?old[k].n:(sel?sel.n:'')),list,k==='m'?[{id:'other',n:'Type Name And Phone',bc:''}]:[],function(q){ D[k]=q.id; D[k+'who']=q.p?q.n:''; if(q.p&&q.id.length<10){ D[k]=''; H.toast('No phone number is saved for '+q.n); } draw(); }));
      if(k==='c'&&!cl.length) c.append(line('No coordinators yet. Add them under Chapter Role Models.'));
      if(D[k]==='other'){ var n=input(D[k+'n']), p=input(D[k+'p'],'tel'); n.oninput=function(){ D[k+'n']=n.value; }; p.oninput=function(){ D[k+'p']=p.value; }; c.append(field('Name',n),field('Phone',p)); } return c; }
    if(list&&list.sid===D.sid&&!D.single) return fromList(w,D,list,card(field('Chapter',ch)));
    if(may('list')&&list&&list.sid===D.sid) w.append(btn('Use The Regional List',function(){ D.single=false; draw(); }));
    w.append(card(field('Chapter',ch)),who('Member','m'),who('Interviewing Coordinator','c'),lengthCard(D),slotCard(D),
      btn(old?'Save Changes':'Create Request',async function(){ function pick(k){ if(D[k]==='keep') return old[k]; if(D[k]==='other') return {n:String(D[k+'n']||'').trim(),ph:String(D[k+'p']||'').trim()}; var p=(k==='c'?cl:ps).filter(function(x){ return ten(x.ph)===D[k]&&(!D[k+'who']||x.n===D[k+'who']); })[0]; return p?{n:p.n,ph:p.ph}:{n:'',ph:''}; }
        var m=pick('m'), c=pick('c');
        if(!m.n||!c.n||ten(m.ph).length<10||ten(c.ph).length<10) return H.toast('Choose the member and coordinator, with 10 digit phones');
        if(ten(m.ph)===ten(c.ph)) return H.toast('Member and coordinator must be different people');
        var o=offer(D,old); if(!o) return; var dates=o.dates, times=o.times;
        if(old) return saveEdit(old,{m:m,c:c,len:D.len},dates,times,dates.join()===(old.dates||[]).join(),dk);
        var rid=rnd(10), path=D.sid+'/'+rid; if(await save('cr/mes/'+path,{m:m,c:c,dates:dates,times:times,len:D.len,st:'wait',at:Date.now()})){ S.draft.nr=null; await load().catch(function(){}); go('req',path); } },'primary')); }

  /* A new person, new dates or new times reopen the request. A replaced person's free times and links are removed;
     a replaced member's forms and details go too. */
  async function saveEdit(old,next,dates,times,sameDates,dk){
    var newM=ten(next.m.ph)!==ten(old.m.ph), newC=ten(next.c.ph)!==ten(old.c.ph);
    var reopen=newM||newC||!sameDates||times.join()!==(old.times||[]).join()||old.st==='cancel';
    if(newM&&!confirm('Change the member? The old member\u2019s times, forms and links will be deleted.')) return;
    if(!newM&&reopen&&old.st==='fixed'&&!confirm('The fixed appointment will be removed so you can fix it again. Continue?')) return;
    var patch={m:next.m,c:next.c,len:next.len,times:times}; if(!sameDates) patch.dates=dates; if(reopen){ patch.st='wait'; patch.slot=''; patch.link=''; patch.ns=''; }
    if(!await save('cr/mes/'+old.key,patch)) return;
    var gone=[]; if(newM) gone.push('cr/mesa/'+old.key+'_m','cr/mesf/'+old.key,'cr/mesd/'+old.key); if(newC) gone.push('cr/mesa/'+old.key+'_c');
    Object.keys(S.d.link).forEach(function(t){ var l=S.d.link[t]; if(l.rid===old.rid&&l.sid===old.sid&&((newM&&l.r!=='c')||(newC&&l.r==='c'))) gone.push('cr/mesl/'+t); });
    for(var i=0;i<gone.length;i++) await H.del(gone[i]);
    if(reopen){ var rs=['m','c'].filter(function(r){ return av(old,r).resched&&!(r==='m'?newM:newC); }); for(var j=0;j<rs.length;j++) await save('cr/mesa/'+old.key+'_'+rs[j],{resched:false}); }
    delete S.draft[dk]; delete S.draft['fix'+old.key]; delete S.draft[old.key+'_m']; delete S.draft[old.key+'_c']; if(newM) delete S.draft['f'+old.key];
    await load().catch(function(){}); H.toast('Changes saved'); go('req',old.key); }

  /* a link that opens in any browser with no login */
  async function linkFor(q,r){ var found=Object.keys(S.d.link).filter(function(t){ var l=S.d.link[t]; return l.sid===q.sid&&l.rid===q.rid&&l.r===r&&Date.now()-l.at<13*864e5; })[0];
    if(found) return BASE+'mes.html?t='+found;
    var t=rnd(32), l={sid:q.sid,rid:q.rid,r:r,at:Date.now()}; if(!await save('cr/mesl/'+t,l)) return ''; S.d.link[t]=l; return BASE+'mes.html?t='+t; }
  /* the green message box on a request: one common form link for member and coordinator */
  var rqEd=null, rqLink={};
  function msgBox(q,r){
    var p=q[r], k=q.key+'_'+r, kind=r==='m'?'rqm':'rqc', c=el('div','ms'), info=null;
    var bub='white-space:pre-wrap;overflow-wrap:anywhere;background:#dcf8c6;color:#14251b;border:2px solid #1F4D36;border-radius:10px;padding:10px 12px;font-size:.85rem;text-transform:none';
    function whole(){
      var t=mlist().tpl(kind); if(t.indexOf('{link}')<0) t+='\n\nThe Form Link :\n{link}';
      var map={name:p.n,member:q.m.n,coordinator:q.c.n,role:info.role,code:info.code,submit:info.submit,mes:info.mes,link:(r==='m'?info.linkM:info.linkX)||'Link Will Be Shared Soon'};
      if(!info.mes) t=t.split('{mes}\n').join('');
      return t.replace(/\{(name|member|coordinator|role|code|submit|mes|link)\}/g,function(a,x){ return map[x]; });
    }
    function paint(){
      c.textContent='';
      if(!info){ c.append(line('Getting the message ready...')); return; }
      if(rqEd&&rqEd.k===k){
        var t=el('textarea'), start=mlist().tpl(kind); t.value=rqEd.t; t.setAttribute('aria-label','Message'); t.style.cssText=bub+';display:block;width:100%;box-sizing:border-box;min-height:220px;margin:0';
        var save=btn('Save',function(){ mlist().setTpl(kind,t.value); rqEd=null; t.blur(); paint(); H.toast('Message Saved'); },'primary'); save.hidden=rqEd.t===start;
        t.oninput=function(){ rqEd.t=t.value; save.hidden=t.value===start; };
        c.append(t,line('Words in { } are filled in by the app. Saving changes it for all '+(r==='m'?'members.':'coordinators.')),save,btn('Cancel',function(){ rqEd=null; t.blur(); paint(); })); return; }
      var wrap=el('div'); wrap.style.position='relative';
      var bubble=el('div','',whole()); bubble.style.cssText=bub+';padding-top:52px';
      var pen=btn('\u270E Edit',function(){ rqEd={k:k,t:mlist().tpl(kind)}; paint(); },'small'); pen.style.cssText='position:absolute;top:6px;right:6px;width:auto;margin:0;min-height:38px;border-radius:999px;padding:4px 14px;background:#1F4D36;color:#F4EBD0;border:2px solid #F4EBD0';
      wrap.append(bubble,pen); c.append(wrap);
      if(mlist().tpl(kind)!==mlist().base(kind)) c.append(btn('Back To Original Message',function(){ mlist().setTpl(kind,null); paint(); }));
      if(info.note) c.append(line(info.note)); if(info.retry) c.append(btn('Try Form Link Again',start_));
      if(!info.link) return;
      var more=el('div','ms'); more.hidden=true;
      more.append(btn('SMS',function(){ openUrl('sms:+'+full(p.ph)+'?body='+encodeURIComponent(whole())); }),btn('Email',function(){ openUrl('mailto:?subject='+encodeURIComponent('Meeting form')+'&body='+encodeURIComponent(whole())); }),btn('Copy Message',function(){ copy(whole()); }));
      c.append(btn('Send On WhatsApp',function(){ if(window.crPreview) return H.toast('View only: nothing is sent while viewing as someone else'); wa(p.ph,whole()); },'primary'),btn('Other Ways To Send',function(){ more.hidden=!more.hidden; }),more);
    }
    /* member and coordinator ask at the same moment, so one request serves both */
    function start_(){
      info=null; paint();
      if(!rqLink[q.key]) rqLink[q.key]=mlist().formInfo(q).then(function(x){ delete rqLink[q.key]; return x; },function(){ delete rqLink[q.key]; return {link:'',code:'RR / RM',role:'Coordinator',submit:'Submit (Coordinator)',mes:'',note:'Form link could not be made.',retry:true}; });
      rqLink[q.key].then(function(x){ info=x; paint(); });
    }
    if(!window.MesList){ c.append(line('The message could not be loaded. Close and reopen the app.')); return c; }
    start_(); return c; }
  function askCard(q,r){ var p=q[r], a=av(q,r), got=a.at?(a.none?'Says none of the times suit':chosen(a).length+(chosen(a).length===1?' free time received':' free times received')):'No times received yet';
    var c=card(el('b','',(r==='m'?'Member: ':'Coordinator: ')+p.n),line(got),said(a)?line('Suggests: '+said(a)):null);
    c.append(msgBox(q,r),btn('I Called: Enter Times Myself',function(){ times.hidden=!times.hidden; })); var times=slotPick(q,r,false); times.hidden=true; c.append(times); return c; }
  /* your own date: today up to 5 days after the request was made; every other date is greyed out */
  function ownLast(q){ return q.at?iso(new Date(+q.at+5*864e5)):[lastDay()].concat(q.dates||[]).sort().pop(); }
  function calendar(box,sel,last){ box.textContent=''; var today=iso(new Date()), end=last<today?today:last, y=+today.slice(0,4), mo=+today.slice(5,7)-1;
    var two=function(n){ return ('0'+n).slice(-2); };
    while(y+'-'+two(mo+1)<=end.slice(0,7)){
      var head=el('b','',new Date(y,mo,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'})); head.style.textAlign='center'; box.append(head);
      var g=el('div'); g.style.cssText='display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center'; ['Mo','Tu','We','Th','Fr','Sa','Su'].forEach(function(w){ g.append(el('small','',w)); });
      for(var e=(new Date(y,mo,1).getDay()+6)%7;e>0;e--) g.append(el('i'));
      for(var n=1,max=new Date(y,mo+1,0).getDate();n<=max;n++) (function(k,n){
        var b=el('button','',String(n)), off=k<today||k>last, on=sel.d===k; b.type='button'; b.disabled=off; b.setAttribute('aria-pressed',on); b.setAttribute('aria-label',dname(k)+(off?', not available':''));
        b.style.cssText='min-height:42px;width:100%;margin:0;padding:0;border-radius:10px;font-weight:800;border:2px solid '+(off?'#E2E4E3':'#1F4D36')+';background:'+(off?'#E2E4E3':on?'#1F4D36':'#fff')+';color:'+(off?'#8C938F':on?'#F4EBD0':'#1F4D36');
        b.onclick=function(){ sel.d=on?'':k; calendar(box,sel,last); }; g.append(b); })(y+'-'+two(mo+1)+'-'+two(n),n);
      box.append(g); if(++mo>11){ mo=0; y++; }
    }
    if(last<today) box.append(line('The dates for your own time have passed. Tap a suggested time.')); }
  function slotPick(q,r,self){ var k=q.key+'_'+r, old=av(q,r), c=el('div','ms'), sel=S.draft[k];
    if(!sel){ var f=fresh(old); sel=S.draft[k]={s:(old.slots||[]).slice(),d:f.length?f[0].split('|')[0]:'',t:f.map(function(x){ return x.split('|')[1]; })}; while(sel.t.length<5) sel.t.push(''); }
    function pk(type,val,label,aria,set){ var box=el('div','ms-pk'), x=input(val,type), ph=el('span','',label); x.setAttribute('aria-label',aria); ph.hidden=!!val; x.onchange=x.oninput=function(){ set(x.value); ph.hidden=!!x.value; }; box.append(x,ph); return box; }
    var last=ownLast(q), day=el('div','ms'); calendar(day,sel,last);
    c.append(el('b','','Pick A Date'),day,el('b','','Pick Free Times'));
    var tg=el('div','ms-g'); sel.t.forEach(function(v,n){ var box=pk('time',v,'Time '+(n+1),'Own time '+(n+1),function(x){ sel.t[n]=x; }); box.firstChild.min='06:00'; box.firstChild.max='21:00'; tg.append(box); }); c.append(tg);
    var box=el('div','ms-sg'), exact=(q.times||[]).some(function(t){ return t.charAt(0)==='='; });
    box.append(el('b','','Suggested Time'),line('From the MES Coordinator. Tap any that suit.'));
    function chip(to,key,text){ var b=btn(text,function(){ var i=sel.s.indexOf(key); if(i<0) sel.s.push(key); else sel.s.splice(i,1); b.setAttribute('aria-pressed',b.classList.toggle('ms-on')); }); b.setAttribute('aria-pressed',sel.s.indexOf(key)>=0); if(sel.s.indexOf(key)>=0) b.classList.add('ms-on'); to.append(b); }
    (q.dates||[]).forEach(function(d){ if(exact) return offered(q,d).forEach(function(t){ chip(box,d+'|'+t,dname(d)+', '+tname(t)); });
      box.append(line(dname(d))); var g=el('div','ms-g'); offered(q,d).forEach(function(t){ chip(g,d+'|'+t,tname(t)); }); box.append(g); });
    c.append(box);
    var send=async function(none){ var t=sel.t.filter(Boolean).map(function(x){ return x.slice(0,5); }).sort().filter(function(x,i,a){ return a.indexOf(x)===i; }), sug='';
      if(sel.d||t.length){ if(!sel.d||!t.length) return H.toast('Pick both a date and at least one time'); if(sel.d<iso(new Date())) return H.toast('That date is in the past'); if(sel.d>last) return H.toast('Pick a date that is not greyed out'); if(!t.every(inHours)) return H.toast(HOURS_MSG); sug='New:'+t.map(function(x){ return sel.d+'|'+x; }).join(','); }
      var slots=none?[]:sel.s, same=slots.filter(function(x){ return sug.slice(4).split(',').indexOf(x)>=0; })[0];
      if(same) return H.toast(dname(same.split('|')[0])+', '+tname(same.split('|')[1])+' is picked twice. Change one of the two.');
      if(!none&&!slots.length&&!sug) return H.toast('Tap a suggested time or pick your own');
      if(await save('cr/mesa/'+k,{slots:slots,none:none&&!sug,resched:false,sug:sug,at:Date.now()})){ delete S.draft[k]; H.toast('Saved'); refresh(true); } };
    c.append(btn(self?'Submit':'Save Times',function(){ send(false); },'primary'),btn(self?'None Of These Suit Me':'None Suit Them',function(){ send(true); })); return c; }

  function reqView(w){ var q=reqs().filter(function(x){ return x.key===S.pg.id; })[0]; if(!q){ w.append(card(line('This request is no longer here.'))); return; }
    var roles=myRoles(q), b=boss(q.sid), st=status(q);
    var top=el('div','ms-r'); top.append(el('b','',q.m.n+' with '+q.c.n),el('span','ms-tag',st)); w.append(card(top,line(chName(q.sid)+' \u2022 '+q.len+' minutes')));
    if(H.isOwner()){ var row=el('div','ms-r'); if(q.st!=='done') row.append(btn('Edit Request',function(){ delete S.draft['ed'+q.key]; go('edit',q.key); })); row.append(btn('Delete Request',function(){ delReq(q); })); w.append(row); }
    if(q.st==='wait'){
      roles.forEach(function(r){ w.append(card(el('b','','Mark Your Free Time'),slotPick(q,r,true))); });
      if(b){ if(roles.indexOf('m')<0) w.append(askCard(q,'m')); if(roles.indexOf('c')<0) w.append(askCard(q,'c')); fixCard(w,q); }
      else if(!roles.length) w.append(card(line('Waiting for the MES Coordinator.'))); }
    if(q.st==='fixed'||q.st==='done') apptCard(w,q,roles,b);
    if(b&&q.st!=='cancel') timesCard(w,q);
    if(q.st!=='cancel'){ if(b||roles.indexOf('c')>=0) formCard(w,q,roles,b); if(roles.indexOf('m')>=0||b) detailsCard(w,q,roles,b); }
    if(b){ if(q.st!=='cancel'&&q.st!=='done') w.append(card(btn('Cancel Meeting',function(){ if(confirm('Cancel this meeting?')) save('cr/mes/'+q.key,{st:'cancel'}).then(function(){ refresh(true); }); })));
      if(!H.isOwner()) w.append(btn('Delete Request',function(){ delReq(q); },'small')); } }
  /* a request goes with its answers, forms and free time links; the list on this phone then stops remaking requests */
  async function wipe(q){ var paths=['cr/mes/'+q.key,'cr/mesa/'+q.key+'_m','cr/mesa/'+q.key+'_c','cr/mesf/'+q.key,'cr/mesd/'+q.key]; Object.keys(S.d.link).forEach(function(t){ if(S.d.link[t].rid===q.rid) paths.push('cr/mesl/'+t); }); for(var i=paths.length-1;i>=0;i--) await H.del(paths[i]); }
  async function delReq(q){ if(!confirm('Delete this request and its forms for good?')) return; mlist().stopMaking(); await wipe(q); await load().catch(function(){}); go('home'); }
  async function delMany(l,ask){ if(S.deleting||!l.length||!confirm(ask)) return; S.deleting=true; mlist().stopMaking(); draw(); var n=0;
    try{ for(;n<l.length;n++) await wipe(l[n]); }catch(e){}
    S.deleting=false; S.pick={}; await load().catch(function(){}); H.toast(n<l.length?'Not all requests were deleted. Check your internet and try again.':n+(n===1?' request deleted':' requests deleted')); draw(); }
  /* each person's free times on their own, and a button for the ones both chose; for the owner and the MES Coordinator */
  function timesCard(w,q){ var a=av(q,'m'), b=av(q,'c'), c=card(el('b','','Free Time Slots'));
    function chips(list){ var g=el('div'); g.style.cssText='display:flex;flex-wrap:wrap;gap:6px'; list.slice().sort().forEach(function(s){ var x=el('span','ms-tag',slotName(s)+(q.slot===s?' (Fixed)':'')); if(q.slot===s) x.style.cssText='background:#2E8B57;color:#fff'; g.append(x); }); return g; }
    [['Member',q.m,a],['Coordinator',q.c,b]].forEach(function(p){ var v=p[2], h=el('b','',p[0]+': '+p[1].n); c.append(h);
      if(!v.at) c.append(line('No times received')); else if(v.none) c.append(line('None of the times suit')); else c.append(chips(chosen(v)));
      if(said(v)) c.append(line('Suggests: '+said(v))); });
    var both=chosen(a).filter(function(x){ return chosen(b).indexOf(x)>=0; }), box=el('div','ms'), k='mt'+q.key;
    box.append(el('b','','Matching For Both'),both.length?chips(both):line('No time matches for both.'));
    box.hidden=!S.draft[k];
    var t=btn(box.hidden?'Show Matching Time Slots':'Hide Matching Time Slots',function(){ box.hidden=!box.hidden; S.draft[k]=!box.hidden; t.textContent=box.hidden?'Show Matching Time Slots':'Hide Matching Time Slots'; },'primary');
    c.append(t,box); w.append(c); }
  function clash(q,slot){ var at=function(s){ return +new Date(s.replace('|','T')); }, a=at(slot), mine=[ten(q.m.ph),ten(q.c.ph)], msg='';
    Object.keys(S.d.req).forEach(function(k){ var x=S.d.req[k]; if(msg||k===q.key||!x.slot||x.st!=='fixed'&&x.st!=='done'||!x.m||!x.c) return; var b=at(x.slot);
      if(!(a<b+x.len*60000&&b<a+q.len*60000)) return; var who=[x.m,x.c].filter(function(p){ return mine.indexOf(ten(p.ph))>=0; })[0];
      if(who) msg=who.n+' already has a meeting at '+slotName(x.slot)+'. Choose another time.'; });
    return msg; }
  function noMatchCard(w,q){ var asked=q.nmAt&&q.nmAt>=Math.min(av(q,'m').at,av(q,'c').at), c=card(el('b','','No Common Time'),
      line(asked?'Member and coordinator have been asked to submit again. Their same links are open for new time slots.':'Their same links are open for new time slots. Ask both to submit again.'));
    c.append(line(asked?'Notified on '+new Date(q.nmAt).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true})+(q.nmN<2?'. App notification reached '+(q.nmN||0)+' of 2.':''):'App notification not sent yet.'));
    ['m','c'].forEach(function(r){ var p=q[r], u='', b=btn('WhatsApp '+p.n,function(){ if(!u) return H.toast('Preparing the link. Tap again.'); wa(p.ph,ASK[r]+': '+u); },'primary'); c.append(b); if(!window.crPreview) linkFor(q,r).then(function(x){ u=x; }); });
    w.append(c); }
  function fixCard(w,q){ var found=common(q);
    if(!found.length){ if(noMatch(q)) return noMatchCard(w,q); w.append(card(el('b','','Common Times'),line('A time shows here once both have sent a time that matches.'))); return; }
    var k='fix'+q.key, D=S.draft[k]||(S.draft[k]={slot:'',mode:MODES[0],link:''}), c=card(el('b','','Common Times'));
    if(found.indexOf(D.slot)<0) D.slot='';
    var s=select([['','Choose']].concat(found.map(function(x){ return [x,slotName(x)]; })),D.slot); s.onchange=function(){ D.slot=s.value; }; c.append(field('Meeting Time',s));
    var md=select(MODES.map(function(m){ return [m,m]; }),D.mode); md.onchange=function(){ D.mode=md.value; }; var ln=input(D.link); ln.oninput=function(){ D.link=ln.value; };
    c.append(field('How Will You Meet?',md),field('Paste Link Or Place',ln),btn('Fix Appointment',function(){ return fixMeeting(q,D,k); },'primary')); w.append(c); }
  async function fixMeeting(q,D,k){ var slot=D.slot; if(!slot) return H.toast('Choose the meeting time'); var busy=clash(q,slot); if(busy) return H.toast(busy);
    if(await save('cr/mes/'+q.key,{st:'fixed',slot:slot,mode:D.mode,link:D.link.trim(),fby:H.uid()})){ delete S.draft[k]; refresh(true); H.fn({action:'notify',sid:q.sid,rid:q.rid}).then(function(r){ if(r&&r.sent) H.toast('Notification sent to '+r.sent+(r.sent===1?' phone':' phones')); }).catch(function(){}); } }

  /* the open part of a request card on Home: who has sent free times, the common slots, and fixing one */
  function details(c,q){ c.append(line('With '+q.c.n+' \u2022 '+chName(q.sid)));
    if(q.st==='fixed'||q.st==='done'){ if(q.slot) c.append(el('b','','Meeting Fixed'),line(slotName(q.slot)+(q.mode?' \u2022 '+q.mode:''))); if(boss(q.sid)&&q.slot) formSteps(c,q); }
    else if(q.st==='wait'&&boss(q.sid)){
      [['m','Member'],['c','Coordinator']].forEach(function(p){ var v=av(q,p[0]), t=line(v.at?'\u2713 Link Received From '+p[1]+': '+q[p[0]].n+(v.none?' (None of the times suit)':''):'Waiting For '+p[1]+': '+q[p[0]].n); if(v.at) t.style.fontWeight='800'; c.append(t); if(said(v)) c.append(line('Suggests: '+said(v))); });
      var found=common(q);
      if(found.length){ var k='fix'+q.key, D=S.draft[k]||(S.draft[k]={slot:'',mode:MODES[0],link:''});
        if(found.indexOf(D.slot)<0) D.slot=found.length===1?found[0]:'';
        c.append(el('b','','Common Slots ('+found.length+')'));
        found.forEach(function(x){ var on=D.slot===x, b=btn(slotName(x),function(){ D.slot=x; draw(); }); b.setAttribute('aria-pressed',String(on)); if(on) b.style.cssText+=';background:#1F4D36;color:#F4EBD0'; c.append(b); });
        var md=select(MODES.map(function(m){ return [m,m]; }),D.mode); md.onchange=function(){ D.mode=md.value; }; var ln=input(D.link); ln.oninput=function(){ D.link=ln.value; };
        var fx=btn('Fix Meeting',function(){ return fixMeeting(q,D,k); },'primary'); fx.disabled=!D.slot; c.append(field('How Will You Meet?',md),field('Paste Link Or Place',ln),fx); }
      else if(noMatch(q)){ [['m','Member'],['c','Coordinator']].forEach(function(p){ var l=chosen(av(q,p[0])).sort(); if(l.length) c.append(line(p[1]+' chose: '+l.map(slotName).join('; '))); }); noMatchCard(c,q); } }
    c.append(btn('Open Full Request',function(){ go('req',q.key); })); }
  /* after the meeting is fixed: send the forms with the reminder, see them come back, download and finish */
  var FI={};
  function reminder(q,r){ var other=r==='m'?q.c.n:q.m.n, call=/call|meet|zoom/i.test(q.mode||'');
    return 'Reminder: '+(call?'Video Call':'Meeting')+'\n'+slotName(q.slot)+', With '+other+(q.mode?'\n'+q.mode:'')+(q.link?'\n'+(call?'Join: ':'Place: ')+q.link:''); }
  function requestText(q,r,info){ var t=mlist().tpl(r==='m'?'rqm':'rqc'); if(t.indexOf('{link}')<0) t+='\n\nThe Form Link :\n{link}';
    var map={name:q[r].n,member:q.m.n,coordinator:q.c.n,role:info.role,code:info.code,submit:info.submit,mes:info.mes,link:r==='m'?info.linkM:info.linkX};
    if(!info.mes) t=t.split('{mes}\n').join('');
    return t.replace(/\{(name|member|coordinator|role|code|submit|mes|link)\}/g,function(a,x){ return map[x]; })+'\n\n'+reminder(q,r); }
  function grey(b){ b.disabled=true; [['background','#E2E4E3'],['color','#45504A'],['border','2px solid #C4CAC6'],['opacity','1']].forEach(function(p){ b.style.setProperty(p[0],p[1],'important'); }); }
  async function patch(q,data){ if(window.crPreview) return H.toast('View only: nothing is changed while viewing as someone else'); if(await save('cr/mes/'+q.key,data)){ Object.assign(S.d.req[q.key]||{},data); keep(); draw(); } }
  function formSteps(c,q){ if(!window.MesList) return; var info=FI[q.key];
    if(!info){ info=FI[q.key]={wait:true}; mlist().formInfo(q).then(function(x){ FI[q.key]=x; show(); },function(){ FI[q.key]={note:'Form link could not be made.',retry:true}; show(); }); }
    var sent=q.fsent||{};
    if(q.st==='fixed'){
      var two=el('div'); two.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:12px';
      [['m','Member'],['c','Coordinator']].forEach(function(p){ var r=p[0], was=!!sent[r], ready=!!info.linkM&&ten(q[r].ph).length===10;
        var b=btn(was?'\u2713 Forms Sent To '+p[1]:info.wait?'Getting Link...':'Send The Forms To '+p[1],function(){
          if(window.crPreview) return H.toast('View only: nothing is sent while viewing as someone else');
          wa(q[r].ph,requestText(q,r,info)); var f=Object.assign({},q.fsent); f[r]=Date.now(); patch(q,{fsent:f,fx:info.row}); },'primary');
        b.style.cssText+=';width:100%;margin:0;min-height:52px'; if(was||!ready) grey(b); two.append(b); });
      c.append(two);
      if(info.note&&!(sent.m&&sent.c)) c.append(line(info.note)); if(info.retry) c.append(btn('Try Form Link Again',function(){ delete FI[q.key]; draw(); }));
      if(sent.m||sent.c) c.append(btn('Send Again',function(){ patch(q,{fsent:{}}); },'small'));
    }
    var mine=mesSteps(c,q,info);
    var x=q.fx; if(!x||!(sent.m||sent.c)) return;
    var row=formRow(q);
    [['m','m','Member'],['x','c','Coordinator']].forEach(function(p){ if(!sent[p[1]]) return; var got=row&&row[p[0]], t=line(mine?(got?'\u2713 Submit Ticked By ':'Waiting For Submit Tick From ')+p[2]+': '+q[p[1]].n:got?'\u2713 Forms : '+x.code+' Received From '+p[2]+': '+q[p[1]].n:'Waiting For Forms From '+p[2]+': '+q[p[1]].n); if(got) t.style.fontWeight='800'; c.append(t); });
    if(!(row&&row.m&&row.x)){ c.append(btn('Check For Forms',function(){ mlist().back(q.sid,true); },'small')); return; }
    c.append(btn(q.fgot?'Download Filled Forms (PDF) Again':'Download Filled Forms (PDF)',function(){ mlist().openBack(row,function(){ if(!q.fgot) patch(q,{fgot:Date.now()}); }); },'primary'),line('The form opens. Tap Save PDF in it.'));
    var fin=btn(q.st==='done'?'\u2713 Process Finished':'Finish The Process',function(){ if(confirm('Finish this process?')) patch(q,{st:'done',fin:Date.now()}); });
    if(q.st==='done'||!q.fgot) grey(fin); c.append(fin); }
  /* the MES Coordinator's own choice to fill the one form. True once the MES Coordinator has filled it. */
  function mesSteps(c,q,info){ var x=q.fx||info.row; if(!x) return false; var row=formRow(q,x);
    if(!row){ if(!info.looked){ info.looked=true; mlist().back(q.sid,true); } return false; }
    if(row.s){ var t=line('\u2713 '+x.code+' Filled By The MES Coordinator'); t.style.fontWeight='800'; c.append(t);
      if(!(row.m&&row.x)) c.append(btn('View And Download The Form',function(){ mlist().openBack(row); }));
      return true; }
    if(row.m||row.x) return false;
    if(row.by!=='s'){ c.append(btn('I Will Fill It',function(){ mlist().own(q.sid,row,true); })); return false; }
    c.append(line('You are filling this form. The Member and Coordinator wait until you save it.'),btn('Open And Fill The Form',function(){ mlist().fillOwn(q.sid,row); },'primary'),btn('Hand It Back',function(){ mlist().own(q.sid,row,false); },'small'));
    return false; }
  function formRow(q,x){ x=x||q.fx; if(!x) return null; var low=function(s){ return String(s||'').trim().toLowerCase(); };
    return (mlist().back(q.sid)||[]).filter(function(r){ return low(r.n)===low(x.n)&&r.code===x.code; })[0]||null; }
  /* the tag on a home card */
  function cardTag(q){ var s=status(q); if(q.st==='fixed'&&q.fsent&&q.fsent.m&&q.fsent.c&&boss(q.sid)&&window.MesList){ var row=formRow(q); return row&&row.m&&row.x?'Forms In':'Forms Sent'; } if(q.st!=='wait'||s==='Forms In'||s==='Correction') return s; if(common(q).length) return 'Choose Slot'; var a=!!av(q,'m').at, b=!!av(q,'c').at; if(a&&b) return q.nmAt?'New Times Asked':'No Match'; return a||b?'1 Of 2 Links':s; }

  function invite(q){ return 'Meeting fixed: '+q.m.n+' with '+q.c.n+' on '+slotName(q.slot)+' ('+q.len+' minutes). '+q.mode+(q.link?': '+q.link:''); }
  function ics(q){ var p=q.slot.split(/[-|:]/).map(Number), a=new Date(p[0],p[1]-1,p[2],p[3],p[4]), z=function(d){ return d.toISOString().replace(/[-:]|\.\d{3}/g,''); }, t=function(s){ return String(s||'').replace(/([\\,;])/g,'\\$1').replace(/\r?\n/g,' '); };
    var v=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Oxygen Planterium//MES//EN','BEGIN:VEVENT','UID:'+q.rid+'@mes','DTSTAMP:'+z(new Date()),'DTSTART:'+z(a),'DTEND:'+z(new Date(+a+q.len*60000)),'SUMMARY:'+t('Meeting: '+q.m.n+' and '+q.c.n),'DESCRIPTION:'+t(invite(q)),'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:Meeting','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
    H.file(new TextEncoder().encode(v),'Meeting.ics','text/calendar'); }
  function apptCard(w,q,roles,b){ var mc=S.d.cfg[q.sid]||{}, c=card(el('b','','Appointment: '+slotName(q.slot)),line(q.mode+(q.link&&!/^https?:/i.test(q.link)?': '+q.link:'')));
    [[q.m.n,q.m.ph,'Member'],[q.c.n,q.c.ph,'Coordinator'],[mc.mn,mc.mp,'MES Coordinator']].forEach(function(p){ if(!p[0]) return; var r=el('div','ms-r'), t=el('div'); t.append(el('b','',p[0]),line(p[2])); r.append(t); if(ten(p[1]).length===10){ var a=el('a','btn small','Call'); a.href='tel:+'+full(p[1]); r.append(a); } c.append(r); });
    var url=/^https:\/\//i.test(q.link||'')?q.link:(/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(q.link||'')?'https://'+q.link:'');
    if(url) c.append(btn('Join Video Call',function(){ openUrl(url); },'primary'));
    /* the method or link of a fixed appointment can be changed without touching its time */
    if(b&&q.st==='fixed'){ var k='md'+q.key, D=S.draft[k]||(S.draft[k]={mode:q.mode||MODES[0],link:q.link||''});
      var md=select(MODES.map(function(m){ return [m,m]; }),D.mode); md.onchange=function(){ D.mode=md.value; }; var ln=input(D.link); ln.placeholder='Paste here'; ln.oninput=function(){ D.link=ln.value; };
      c.append(el('b','','Change How You Will Meet'),field('How Will You Meet?',md),field('Paste Link Or Place',ln),btn('Save Meeting Method',async function(){ if(await save('cr/mes/'+q.key,{mode:D.mode,link:D.link.trim()})){ delete S.draft[k]; H.toast('Saved'); refresh(true); } },'primary')); }
    c.append(btn('Add To Phone Calendar',function(){ ics(q); }));
    if(b){ [['Member',q.m],['Coordinator',q.c]].forEach(function(p){ c.append(btn('Invite '+p[0]+' On WhatsApp',function(){ wa(p[1].ph,invite(q)); }),btn('Send '+p[0]+' A Reminder',function(){ wa(p[1].ph,'Reminder. '+invite(q)); })); }); }
    roles.forEach(function(r){ var a=av(q,r); if(q.st==='fixed') c.append(a.resched?line('You have asked to reschedule.'):btn('Ask To Reschedule',function(){ save('cr/mesa/'+q.key+'_'+r,{resched:true,at:Date.now()}).then(function(){ refresh(true); }); })); });
    if(b){ ['m','c'].forEach(function(r){ if(av(q,r).resched) c.append(line(q[r].n+' asks to reschedule.')); });
      if(q.st==='fixed') c.append(btn('Reschedule',async function(){ if(!confirm('Collect free times again?')) return; if(await save('cr/mes/'+q.key,{st:'wait',slot:'',link:'',fsent:{},fgot:0})){ await H.del('cr/mesa/'+q.key+'_m'); await H.del('cr/mesa/'+q.key+'_c'); delete S.draft['fix'+q.key]; refresh(true); } }));
      var ns=select([['','Everyone Joined'],[q.m.n,q.m.n+' Did Not Join'],[q.c.n,q.c.n+' Did Not Join']],q.ns||''); ns.onchange=function(){ save('cr/mes/'+q.key,{ns:ns.value}).then(function(){ refresh(true); }); }; c.append(field('Attendance',ns)); }
    w.append(c); }
  function shrink(file,done){ var img=new Image(), u=URL.createObjectURL(file); img.onload=function(){ var k=Math.min(1,1100/Math.max(img.width,img.height)), cv=el('canvas'); cv.width=img.width*k; cv.height=img.height*k; cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height); URL.revokeObjectURL(u); done(cv.toDataURL('image/jpeg',.6)); }; img.onerror=function(){ H.toast('Could not read that photo'); }; img.src=u; }
  function formCard(w,q,roles,b){ var f=formOf(q), k='f'+q.key, D=S.draft[k]||(S.draft[k]=Object.assign({},f.f,{photo:f.photo||''})), edit=(roles.indexOf('c')>=0||b)&&f.st!=='sub'&&f.st!=='ok', c=card(el('b','','Member Interview Form'));
    c.append(line(!f.st?'Not filled yet':f.st==='sub'?'Submitted by '+(f.by||''):f.st==='back'?'Sent back for correction: '+(f.note||''):f.st==='ok'?'Approved':'Draft saved'));
    FIELDS.forEach(function(x){ var i=el(x[0]==='remarks'||x[0]==='goals'?'textarea':'input'); i.value=D[x[0]]||''; i.maxLength=600; i.readOnly=!edit; i.oninput=function(){ D[x[0]]=i.value; }; c.append(field(x[1],i)); });
    if(D.photo){ var im=el('img'); im.src=D.photo; im.alt='Paper form'; im.style.maxWidth='100%'; c.append(im); }
    var put=async function(st,note){ var data={f:{},photo:D.photo||'',st:st,note:note||'',by:st==='sub'?H.name():(f.by||H.name()),at:Date.now()}; FIELDS.forEach(function(x){ data.f[x[0]]=D[x[0]]||''; });
      if(await save('cr/mesf/'+q.key,data)){ if(b&&(st==='ok')) await save('cr/mes/'+q.key,{st:'done'}); delete S.draft[k]; H.toast('Saved'); refresh(true); } };
    if(edit){ var ph=input('','file'); ph.accept='image/*'; ph.onchange=function(){ if(ph.files[0]) shrink(ph.files[0],function(d){ D.photo=d; draw(); }); };
      c.append(field('Upload Photo Of Paper Form',ph),btn('Save Draft',function(){ put('draft'); }),btn('Submit To MES Coordinator',function(){ put('sub'); },'primary')); }
    if(b&&(f.st==='sub'||f.st==='ok')){ var lines=FIELDS.map(function(x){ return [x[1],(f.f||{})[x[0]]||'-']; });
      c.append(btn('Download PDF',function(){ H.pdf('Member Interview: '+q.m.n,lines,'Interview-'+q.m.n.replace(/[^A-Za-z0-9]+/g,'-')+'.pdf'); },'primary'),btn('Share On WhatsApp',function(){ wa('', 'Interview of '+q.m.n+'\n'+lines.map(function(x){ return x[0]+': '+x[1]; }).join('\n')); }));
      if(f.st==='sub') c.append(btn('Send Back For Correction',function(){ var n=prompt('What should be corrected?'); if(n) put('back',n); }),btn('Approve And Close',function(){ put('ok'); },'primary')); }
    w.append(c); }
  function detailsCard(w,q,roles,b){ var o=S.d.own[q.key]||{}, c=card(el('b','',b&&roles.indexOf('m')<0?"Member's Own Details":'My Details'));
    if(o.at) FIELDS.slice(0,5).forEach(function(x){ if((o.f||{})[x[0]]) c.append(line(x[1]+': '+o.f[x[0]])); });
    else c.append(line('Not sent yet.'));
    if(roles.indexOf('m')>=0){ var k='d'+q.key, D=S.draft[k]||(S.draft[k]=Object.assign({},o.f)), box=el('div','ms'); box.hidden=true; FIELDS.slice(0,5).forEach(function(x){ var i=input(D[x[0]]); i.oninput=function(){ D[x[0]]=i.value; }; box.append(field(x[1],i)); }); box.append(btn('Send My Details',async function(){ if(await save('cr/mesd/'+q.key,{f:D,at:Date.now()})){ H.toast('Sent'); refresh(true); } },'primary')); c.append(btn('Fill My Details',function(){ box.hidden=!box.hidden; }),box); }
    if(b&&roles.indexOf('m')<0) c.append(btn('Send Member A Link To Fill Details',function(){ linkFor(q,'d').then(function(u){ if(u) wa(q.m.ph,'Hello '+q.m.n+', please fill your details for our meeting: '+u); }); }));
    w.append(c); }

  /* "Appointment Fixed" alert for the member, the coordinator and the MES Coordinator, on any screen of the app */
  var AL={busy:false};
  /* messages that came with a push notification: tapping it opens the app, and they show here with their links */
  var IN={at:0,busy:false};
  async function inbox(always){ var u=H.uid(); if(!u||window.crPreview||IN.busy||(!always&&(Date.now()-IN.at<15000||document.visibilityState!=='visible'||typing()||document.querySelector('dialog[open]')))) return; IN.busy=true; IN.at=Date.now();
    try{ var r=await H.fn({action:'inbox'}), list=(r&&r.list)||[], key='crAt|mesin|'+u, seen=0; try{ seen=+localStorage.getItem(key)||0; }catch(e){}
      var show=always?list:list.filter(function(m){ return m.at>seen&&!m.q; });
      if(H.uid()!==u||(!always&&(typing()||document.querySelector('dialog[open]')))) return;
      if(!show.length){ if(always) H.toast('No messages yet'); return; }
      css(); var box=H.dlg('dlgMesInbox'), d=box[0], b=box[1], w=el('div','ms'); b.textContent=''; b.append(el('h2','','Notifications'),w);
      show.forEach(function(m){ var t=el('div','',m.body); t.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;background:#dcf8c6;color:#14251b;border:2px solid #1F4D36;border-radius:10px;padding:10px 12px;font-size:.85rem;text-transform:none';
        var c=card(el('b','',m.title),t); (m.links||[]).forEach(function(l){ c.append(btn(l.label,function(){ openUrl(l.url); },'primary')); }); w.append(c); });
      w.append(btn('Close',function(){ try{ localStorage.setItem(key,String(list[0].at)); }catch(e){} d.close(); })); H.openDlg(d);
    }catch(e){ if(always) H.toast('Could not load the messages'); }finally{ IN.busy=false; } }
  async function alerts(){ var u=H.uid(); if(!u||AL.busy||document.visibilityState!=='visible'||typing()) return; AL.busy=true;
    try{ var r=await Promise.all([H.list('cr/mescfg/'),H.list('cr/mes/')]); if(H.uid()!==u||typing()) return;
      var cfg=r[0]||{}, req=r[1]||{}, me=ten(H.myPhone()), mine=function(p){ return me.length===10&&ten(p)===me; }, key='crAt|mesal|'+u, seen={};
      try{ seen=JSON.parse(localStorage.getItem(key)||'{}'); }catch(e){}
      var items=Object.keys(req).map(function(k){ return Object.assign({key:k,sid:k.split('/')[0]},req[k]); }).filter(function(q){ var c=cfg[q.sid]||{};
        if(q.st!=='fixed'||!q.slot||!q.m||!q.c||q.fby===u||seen[q.key+'|'+q.slot]) return false;
        if(new Date(q.slot.replace('|','T'))<new Date()) return false;
        return mine(q.m.ph)||mine(q.c.ph)||c.mc===u||mine(c.mp); });
      if(!items.length) return; css(); var box=H.dlg('dlgMesFixed'), d=box[0], b=box[1], w=el('div','ms'); b.append(el('h2','','Appointment Fixed'),w);
      items.forEach(function(q){ var c=card(el('b','',q.m.n+' with '+q.c.n),el('div','',slotName(q.slot)+' \u2022 '+q.len+' minutes'),line(q.mode+(q.link&&!/^https?:/i.test(q.link)?': '+q.link:'')));
        if(/^https:/i.test(q.link||'')) c.append(btn('Join Video Call',function(){ openUrl(q.link); },'primary'));
        c.append(btn('Open Request',async function(){ d.close(); if(S.u!==u){ S.u=u; S.d=null; S.draft={}; } try{ if(!S.d) S.d=cached(); await load(); }catch(e){} S.pg={v:'req',id:q.key}; H.openMes(); })); w.append(c); seen[q.key+'|'+q.slot]=1; });
      w.append(btn('OK',function(){ d.close(); })); H.openDlg(d); try{ localStorage.setItem(key,JSON.stringify(seen)); }catch(e){}
    }catch(e){}finally{ AL.busy=false; } }

  /* the four header buttons: which screens this person has, and which one is showing */
  window.MesTabs={ state:function(){ if(!S.d) return {page:S.pg.v,add:false,rep:false}; return {page:S.pg.v,add:mySids().length>0&&may('new'),rep:canReport()&&may('rep'),forms:may('forms')}; }, go:function(v){ go(v); } };
  return { formsCard:function(box,F,again){ css(); box.classList.add('ms'); forms(box,F,again,'Replace A Renewal Form'); }, askPush:askPush, inbox:inbox, alerts:alerts, redraw:function(){ if(S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')) draw(); }, mount:function(root){ css(); S.root=root; var u=H.uid(); if(S.u!==u){ S.u=u; S.d=null; S.draft={}; S.pg={v:'home'}; PN={state:'',asked:false}; } if(!S.d) S.d=cached(); draw(); refresh(); if(!S.d) setTimeout(function(){ if(!S.d&&!S.err){ S.slow=true; show(); } },8000);
    if(!S.timer) S.timer=setInterval(function(){ if(S.root&&S.root.isConnected&&document.visibilityState==='visible') refresh(); },20000); } };
};
