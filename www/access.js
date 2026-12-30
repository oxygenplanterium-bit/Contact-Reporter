/* Settings -> Access: in each app tick people from the lists, then tap Hide / View / Edit. window.AccessScreen(H) returns {mount(root)}.
   It only writes the access settings the app already has, and only for what is tapped; nothing changes by opening it. */
window.AccessScreen=function(H){
  var S={open:{},sec:{},tick:{},whole:{},added:{},sort:{},chap:{},pick:{},undo:[],note:'',noteApp:'',busy:false,rem:null,remNote:''}, root=null;
  var APPS=[['cr','Contact Reporter'],['at','Attendance Tracker'],['mes','Meeting Enrollment System'],['dc','My Digital Card'],['gt','Growth Tracker'],['rt','Renewal Tracker'],['gg','Go Green Tracker'],['dn','Dance Card']];
  var LIVE_APPS=['cr','at','mes','dc'], ATS=[['tw','This Week'],['hi','History'],['su','Summary'],['me','Medical']];
  /* Contact Reporter permissions that are on or off: v = it is for seeing, e = it is for changing */
  var PERMS=[['cts','All Contacts','v'],['logs','All Call Logs','v'],['grp','Group Call Logs Report','v'],['sum','Daily And Weekly Summary','v'],['dash','Dashboard','v'],['rep','Download Full Report','v'],['frm','Received Forms','v'],['both','View Both Chapters','v'],
    ['cadd','Add Contacts','e'],['cimp','Import Contacts','e'],['casg','Assign Contacts','e'],['tgasg','Assign Contacts By Tag','e'],['cats','Edit Categories','e'],['pdf','Add PDF Or JPG Files','e'],['apr','Approve New Users','e'],['shts','Sheets','e']];
  var LATER={cr:['Home','Today Card','My Conversion','Contacts Conversion','Contacts','Call Log','Prospects','Activity Alerts'],
    mes:['Meeting Requests','Interview Forms','Regional List','MES Coordinators'],dc:['My Card','Cards And NFC'],
    gt:['Growth Tracker','Power Teams','Visitor Tracker','Summary And Targets'],rt:['Renewal Tracker','Due List','Follow-Ups','Summary'],
    gg:['Go Green','Scorecard','Action Plan','Summary And Targets'],dn:['Dance Card','Schedule','GAINS Profile','Summary']};
  var WORD=['Hide','View','Edit'];
  /* !important: the app's own card and button colours must not paint over these */
  function paint(x,css){ x.style.cssText=css.split(';').filter(Boolean).map(function(d){ return d+' !important'; }).join(';'); }
  function el(t,css,text){ var x=document.createElement(t); if(css) paint(x,css); if(text!=null) x.textContent=text; return x; }
  function button(text,css,fn){ var b=el('button',css,text); b.type='button'; if(fn) b.addEventListener('click',fn); return b; }
  /* the level a person has today for one key, or null when the app decides it on its own */
  function level(p,key){
    if(key.indexOf('perm:')===0){ var k=key.slice(5), on=p.ac[k]===true; return on?(PERMS.filter(function(x){ return x[0]===k; })[0][2]==='e'?2:1):0; }
    var a=H.effFor(p.id), o=(H.accCfg().ppl||{})[p.id]||{};
    if(key==='mes'){ if(H.appOn('mes')===false) return 0; return o.mes===undefined?null:Number(o.mes); }
    if(key==='dc'){ if(!H.dcEff(p.id)) return 0; var d=a&&a.dc!==undefined?Number(a.dc):1; return d; }
    if((key==='cr'||key==='at')&&!H.appOn(key)) return 0;
    var base={cr:1,at:1,tw:1,hi:0,su:1,me:0}, v=a&&a[key]!==undefined?Number(a[key]):base[key];
    if(ATS.some(function(x){ return x[0]===key; })&&a&&a.at<1) return 0;
    return v;
  }
  function stateOf(keys,ps){ var seen=[]; ps.forEach(function(p){ keys.forEach(function(k){ var v=level(p,k); if(seen.indexOf(v)<0) seen.push(v); }); }); return seen.length===1?seen[0]:(seen.length?'mixed':null); }
  var SECTIONS=[['su','SuperUsers'],['cp','Captains'],['us','Users'],['ct','Contacts'],['co','Coordinators']];
  var SORTS=[['az','Alphabetical'],['ch','Sort By Chapter'],['co','Sort By Coordinators'],['us','Sort By Users'],['cp','Sort By Captains'],['su','Sort By SuperUsers']];
  var ROLE={su:'SuperUser',cp:'Captain',us:'User'};
  function byName(a,b){ return String(a.n).localeCompare(String(b.n)); }
  function map(o,app){ return o[app]||(o[app]={}); }
  /* everyone once per drawing. A person is known by their app login, or by the contact when they have none */
  var D=null;
  function data(){
    var people=H.people(), cts=H.contacts(), name={}, role={}, co={};
    cts.forEach(function(c){ if(c.login&&!name[c.login]) name[c.login]=c.n; });
    people.forEach(function(p){ role[p.id]=p.g; });
    var coords=H.coordinators().map(function(c){ var k=c.login||c.id; co[k]=1; return {k:k,n:c.n,login:c.login}; }).sort(byName);
    var contacts=cts.map(function(c){ var k=c.login||('ct:'+c.id); return {id:c.id,k:k,n:c.n,login:c.login,ch:c.ch,g:role[c.login]||'',co:!!(co[k]||co['co:'+c.login]||co['co:'+c.id])}; }).sort(byName);
    var d={people:people,contacts:contacts,coords:coords,byId:{}};
    ['su','cp','us'].forEach(function(g){ d[g]=people.filter(function(p){ return p.g===g; }).map(function(p){ return {k:p.id,n:name[p.id]||p.n,login:p.id}; }).sort(byName); });
    contacts.forEach(function(c){ d.byId[c.id]=c; });
    return d;
  }
  function ticked(app){ var t=S.tick[app]||{}; return D.people.filter(function(p){ return t[p.id]; }); }
  function addedList(app){ return (S.added[app]||[]).map(function(id){ return D.byId[id]; }).filter(Boolean); }
  /* tick or untick some people; contacts among them join or leave the app's Contacts list */
  function setTick(app,list,on,fromContacts){
    var t=map(S.tick,app), a=S.added[app]||[];
    list.forEach(function(x){ if(x.login){ if(on) t[x.login]=1; else delete t[x.login]; } });
    if(fromContacts){ var ids=list.filter(function(x){ return x.login; }).map(function(x){ return x.id; }); S.added[app]=on?a.concat(ids.filter(function(i){ return a.indexOf(i)<0; })):a.filter(function(i){ return ids.indexOf(i)<0; }); }
    S.note=''; draw();
  }
  function levelName(app,login){
    if(LIVE_APPS.indexOf(app)<0&&app!=='all') return 'Owner only';
    var p=D.people.filter(function(x){ return x.id===login; })[0]; if(!p) return 'No app login';
    var st=stateOf(app==='all'?allKeys():[app],[p]); return st==='mixed'?'Mixed':st===null?'Auto':WORD[st];
  }
  function allKeys(){ return ['cr','at','mes'].concat(H.dcOn()?['dc']:[]); }

  /* what one tap changes */
  function plan(scope,v){
    if(scope==='all') return LIVE_APPS.reduce(function(o,a){ var x=plan(a,v); Object.keys(x).forEach(function(k){ o[k]=x[k]; }); return o; },{});
    if(scope==='at'){ var o={at:v}; if(v>0) ATS.forEach(function(x){ o[x[0]]=v; }); return o; }
    var r={}; r[scope]=v; return r;
  }
  function say(app,text){ S.note=text; S.noteApp=app; }
  async function apply(app,scope,v,label){
    if(S.busy) return; D=data(); var ps=ticked(app); if(!ps.length){ H.toast('Tick at least one person first.'); return; }
    if(ps.length>1&&!window.confirm(WORD[v]+' '+label+' for '+ps.length+' ticked people?')) return;
    var p=plan(scope,v); if(p.dc!==undefined&&!H.dcOn()){ delete p.dc; } if(!Object.keys(p).length){ H.toast('My Digital Card is switched off for everyone.'); return; }
    var changes=ps.map(function(x){ var c={id:x.id,ppl:{},ac:{},dc:undefined,had:!!(H.accCfg().ppl||{})[x.id]}, o=(H.accCfg().ppl||{})[x.id]||{};
      Object.keys(p).forEach(function(k){ if(k.indexOf('perm:')===0){ var n=k.slice(5); c.ac[n]={to:p[k]>0?true:null,from:x.ac[n]===true?true:null}; }
        else { c.ppl[k]={to:p[k],from:o[k]===undefined?null:o[k]}; if(k==='dc') c.dc={to:p[k]>0,from:x.dc===undefined?null:x.dc}; } });
      return c; });
    S.busy=true; var ok=await H.write(changes,'to'); S.busy=false;
    if(ok){ S.undo.push(changes); say(app,WORD[v]+' set for '+ps.length+' in '+label+'.'); } else say(app,'Not saved. Check your internet.');
    draw();
  }
  async function undo(){ if(S.busy||!S.undo.length) return; S.busy=true; var c=S.undo[S.undo.length-1], ok=c.pd?await H.savePdef(c.pd.from):await H.write(c,'from'); S.busy=false; if(ok){ S.undo.pop(); S.note='Last change undone.'; } else S.note='Not saved. Check your internet.'; draw(); }

  function seg(app,scope,label,keys,allow){
    var ps=ticked(app), st=allow.length&&ps.length?stateOf(keys,ps):null, g=el('div','display:flex;gap:3px;flex:none'); g.setAttribute('role','group'); g.setAttribute('aria-label',label+' for ticked people');
    [0,1,2].forEach(function(v){ var on=st===v, col=v===0?'#8A2A1C':'#1F4D36', can=allow.indexOf(v)>=0&&ps.length>0;
      var b=button(WORD[v],'width:42px;min-height:36px;height:36px;padding:0;margin:0;border-radius:8px;font:800 12px system-ui,sans-serif;border:1px solid '+col+';background:'+(on?col:'#ffffff')+';color:'+(on?'#ffffff':col)+';opacity:'+(can?1:.3),can?function(){ apply(app,scope,v,label); }:null);
      b.disabled=!can; b.setAttribute('aria-pressed',on?'true':'false'); g.append(b); });
    return {el:g,mixed:st==='mixed'};
  }
  function row(app,scope,label,keys,allow,sub){
    var r=el('div','display:flex;align-items:center;gap:6px;border-top:1px solid var(--line,#ccc);padding:4px 8px 4px 12px'), t=el('span','flex:1;min-width:0;display:flex;flex-direction:column;color:var(--ink,#111)'), s=seg(app,scope,label,keys,allow);
    t.append(el('span','font-size:13px;font-weight:700',label)); var note=sub||(s.mixed?'Mixed':''); if(note) t.append(el('span','font-size:11px;opacity:.75',note));
    r.append(t,s.el); return r;
  }
  function picker(label,list,value,fn){ var s=el('select','width:100%;min-width:0;min-height:40px;margin:0'); s.setAttribute('aria-label',label); list.forEach(function(p){ var x=el('option',null,p[1]); x.value=p[0]; if(p[0]===(value||'')) x.setAttribute('selected',''); s.append(x); }); s.value=value||''; s.addEventListener('change',function(){ fn(s.value); }); return s; }
  function box(on,can,label,fn){ var c=document.createElement('input'); c.type='checkbox'; paint(c,'width:22px;height:22px;min-height:0;margin:0;flex:none;accent-color:#1F4D36'); c.checked=on; if(on) c.setAttribute('checked',''); c.disabled=!can; c.setAttribute('aria-label',label); c.addEventListener('change',function(){ fn(c.checked); }); return c; }
  function personRow(app,x,onTick,onRemove){
    var on=!!(x.login&&(S.tick[app]||{})[x.login]), r=el('div','display:flex;align-items:center;gap:8px;border-top:1px solid var(--line,#ccc)'), l=el('label','flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:44px;margin:0;color:var(--ink,#111)');
    l.append(box(on,!!x.login,x.n,onTick),el('span','flex:1;min-width:0;font-size:13px;font-weight:700',x.n)); r.setAttribute('data-k',x.k);
    r.append(l,el('span','flex:none;font-size:11px;font-weight:800;border:1px solid var(--line,#999);border-radius:8px;padding:2px 7px;color:var(--ink,#111)',x.login?levelName(app,x.login):'No app login'));
    if(onRemove){ var b=button('\u2715','flex:none;width:40px;min-height:40px;margin:0;padding:0;border:0;background:transparent;color:var(--warn,#8A2A1C);font-weight:800;font-size:16px',onRemove); b.setAttribute('aria-label','Remove '+x.n); r.append(b); }
    return r;
  }
  function contactsTop(app,body){
    var sort=S.sort[app]||'az';
    body.append(el('b','font-size:12px;color:var(--ink,#111);margin-top:4px','Sort Contacts'),picker('Sort contacts',SORTS,sort,function(v){ S.sort[app]=v; S.chap[app]=''; S.pick[app]=''; draw(); }));
    if(sort==='ch'){ var chs=H.chapters().map(function(c){ return [c.id,c.n]; }).sort(function(a,b){ return a[1].localeCompare(b[1]); });
      body.append(el('b','font-size:12px;color:var(--ink,#111);margin-top:4px','Choose Chapter'),picker('Choose chapter',[['','Choose A Chapter']].concat(chs),S.chap[app],function(v){ S.chap[app]=v; draw(); })); return; }
    var have=S.added[app]||[], rank=function(c){ return sort==='co'?(c.co?0:1):sort==='az'?0:(c.g===sort?0:1); };
    var list=D.contacts.filter(function(c){ return have.indexOf(c.id)<0; }).sort(function(a,b){ return rank(a)-rank(b)||byName(a,b); });
    var line=el('div','display:flex;gap:6px;margin-top:6px'), sel=picker('All contacts',[['','Choose A Contact']].concat(list.map(function(c){ return [c.id,c.n+(sort==='co'&&c.co?' \u00b7 Coordinator':sort!=='az'&&sort!=='co'&&ROLE[c.g]?' \u00b7 '+ROLE[c.g]:'')]; })),S.pick[app],function(v){ S.pick[app]=v; });
    line.append(sel,button('Add','flex:none;min-width:60px;min-height:40px;margin:0;border-radius:10px;border:2px solid #1F4D36;background:#F4EBD0;color:#1F4D36;font:800 13px system-ui,sans-serif',function(){
      var c=D.byId[sel.value]; if(!c){ H.toast('Choose a contact first.'); return; }
      var a=S.added[app]||(S.added[app]=[]); if(a.indexOf(c.id)<0) a.push(c.id); S.pick[app]=''; if(c.login) map(S.tick,app)[c.login]=1; else H.toast(c.n+' has no app login yet, so access cannot be set.'); draw(); }));
    body.append(line);
  }
  function section(app,sec){
    var k=sec[0], key=app+':'+k, open=!!S.sec[key], sort=S.sort[app]||'az', chap=S.chap[app]||'', inChap=k==='ct'&&sort==='ch';
    var list=k==='co'?D.coords:k!=='ct'?D[k]:inChap?D.contacts.filter(function(c){ return chap&&c.ch===chap; }):addedList(app);
    var t=S.tick[app]||{}, can=list.filter(function(x){ return x.login; }), n=can.filter(function(x){ return t[x.login]; }).length;
    var wrap=el('div','border:1px solid #1F4D36;border-radius:12px;overflow:hidden'), h=button('','width:100%;min-height:44px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;border:0;border-radius:0;padding:8px 12px;background:#1F4D36;color:#F4EBD0;font:800 14px system-ui,sans-serif',function(){ S.sec[key]=!open; draw(); });
    h.append(el('span','color:#F4EBD0',sec[1]+(k==='ct'&&!inChap?(list.length?' ('+list.length+')':''):inChap&&!chap?'':' ('+list.length+')')+(n?' \u00b7 '+n+' ticked':'')),el('span','color:#F4EBD0',open?'\u25b2':'\u25bc')); h.setAttribute('aria-expanded',String(open)); wrap.append(h);
    if(!open) return wrap;
    var body=el('div','padding:4px 10px 8px;display:flex;flex-direction:column');
    if(k==='ct') contactsTop(app,body);
    /* Select All in Contacts takes every contact, or every contact of the chosen chapter */
    var pool=k!=='ct'?can:(inChap?can:D.contacts.filter(function(c){ return c.login; }));
    if(!(inChap&&!chap)){
      var every=pool.length>0&&pool.every(function(x){ return t[x.login]&&(k!=='ct'||inChap||(S.added[app]||[]).indexOf(x.id)>=0); });
      var al=el('label','display:flex;align-items:center;gap:10px;min-height:44px;margin:0;color:var(--ink,#111);font-size:13px;font-weight:800');
      al.append(box(every,pool.length>0,'Select all in '+sec[1],function(on){ if(k!=='ct') map(S.whole,app)[k]=on; setTick(app,pool,on,k==='ct'); }),el('span',null,'Select All')); body.append(al);
    }
    list.forEach(function(x){ body.append(personRow(app,x,function(on){ setTick(app,[x],on,k==='ct'); },
      k==='ct'&&!inChap?function(){ S.added[app]=(S.added[app]||[]).filter(function(i){ return i!==x.id; }); if(x.login) delete map(S.tick,app)[x.login]; S.whole[app]={}; draw(); }:null)); });
    if(!list.length&&k!=='ct') body.append(el('div','font-size:12px;padding:6px 0;color:var(--ink,#111)','No one here yet.'));
    if(k==='ct'&&list.length&&list.some(function(x){ return !x.login; })) body.append(el('div','font-size:11px;opacity:.75;color:var(--ink,#111)','People without an app login cannot be given access yet.'));
    wrap.append(body); return wrap;
  }

  /* Add Prospect row: View = sees new prospects, Hide = does not. Kept in the same setting the Add Prospect form reads (pdef) */
  function covered(p,d){ return !!((d.su&&p.g==='su')||(d.cp&&p.g==='cp')||(d.us&&p.g==='us')||(d.co&&p.co.length)); }
  function sees(p,d){ return !(d.x&&d.x[p.id])&&(!!(d.u&&d.u[p.id])||covered(p,d)); }
  /* a whole group ticked with its Select All also switches that group, so people who join it later are included */
  function flags(app){ var w=S.whole[app]||{}; var t=S.tick[app]||{}; return ['su','cp','us','co'].filter(function(k){ return w[k]&&D.people.every(function(p){ return !(k==='co'?p.co.length:p.g===k)||t[p.id]; }); }); }
  async function applyPros(v){
    if(S.busy) return; D=data(); var ps=ticked('cr'), f=flags('cr'), d=H.pdef(); if(!ps.length){ H.toast('Tick at least one person first.'); return; }
    if(ps.length>1&&!window.confirm(WORD[v]+' Add Prospect for '+ps.length+' ticked people?')) return;
    var to={u:{},x:{}}, from={u:{},x:{}}, next=Object.assign({},d);
    var set=function(m,id,val){ var cur=d[m]&&d[m][id]?true:null; if(cur!==val){ to[m][id]=val; from[m][id]=cur; } };
    f.forEach(function(k){ var cur=d[k]?true:null, val=v?true:null; next[k]=val; if(cur!==val){ to[k]=val; from[k]=cur; } });
    ps.forEach(function(p){ if(v){ if(!covered(p,next)) set('u',p.id,true); set('x',p.id,null); } else { set('u',p.id,null); set('x',p.id,covered(p,next)?true:null); } });
    S.busy=true; var ok=await H.savePdef(to); S.busy=false;
    if(ok){ S.undo.push({pd:{to:to,from:from}}); say('cr',WORD[v]+' set for '+ps.length+' in Add Prospect.'); } else say('cr','Not saved. Check your internet.');
    draw();
  }
  function prosRow(){
    var d=H.pdef(), ps=ticked('cr'), seen=[];
    ps.forEach(function(p){ var v=sees(p,d)?1:0; if(seen.indexOf(v)<0) seen.push(v); });
    var st=seen.length===1?seen[0]:null, r=el('div','display:flex;align-items:center;gap:6px;border-top:1px solid var(--line,#ccc);padding:4px 8px 4px 12px'), t=el('span','flex:1;min-width:0;display:flex;flex-direction:column;color:var(--ink,#111)'), g=el('div','display:flex;gap:3px;flex:none');
    g.setAttribute('role','group'); g.setAttribute('aria-label','Add Prospect for ticked people');
    [0,1,2].forEach(function(v){ var on=st===v, col=v===0?'#8A2A1C':'#1F4D36', can=v<2&&ps.length>0;
      var b=button(WORD[v],'width:42px;min-height:36px;height:36px;padding:0;margin:0;border-radius:8px;font:800 12px system-ui,sans-serif;border:1px solid '+col+';background:'+(on?col:'#ffffff')+';color:'+(on?'#ffffff':col)+';opacity:'+(can?1:.3),can?function(){ applyPros(v); }:null);
      b.disabled=!can; b.setAttribute('aria-pressed',on?'true':'false'); g.append(b); });
    t.append(el('span','font-size:13px;font-weight:700','Add Prospect'),el('span','font-size:11px;opacity:.75',(seen.length>1?'Mixed \u00b7 ':'')+'View = sees new prospects'));
    r.append(t,g); return r;
  }

  function actions(app,label){
    var k=app, live=app==='all'||LIVE_APPS.indexOf(app)>=0, off=app==='dc'&&!H.dcOn(), ps=ticked(app);
    var b=el('div','border:2px solid #1F4D36;border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:6px;background:#F4EBD0;color:#1F4D36'), top=el('div','display:flex;align-items:center;justify-content:space-between;gap:6px');
    var s=seg(app,app,label,app==='all'?allKeys():[app],live&&!off?[0,1,2]:[]), tx=el('span','display:flex;flex-direction:column;min-width:0');
    tx.append(el('b','font-size:13px;color:#1F4D36',!live?'Owner only for now':off?'Switched off':ps.length?ps.length+' ticked':'Tick people above first'));
    if(s.mixed) tx.append(el('span','font-size:11px;color:#1F4D36','Mixed'));
    var w=el('div','background:#ffffff;border-radius:10px;padding:3px;flex:none'); w.append(s.el); top.append(tx,w); b.append(top);
    var nl=el('div','display:flex;align-items:center;justify-content:space-between;gap:8px'), n=el('span','font-size:12px;color:#1F4D36',S.noteApp===app?S.note:''); n.setAttribute('aria-live','polite'); nl.append(n);
    var right=el('span','display:flex;gap:6px;flex:none');
    var small='min-height:32px;margin:0;padding:0 10px;border-radius:9px;border:2px solid #1F4D36;background:#ffffff;color:#1F4D36;font:800 12px system-ui,sans-serif';
    if(ps.length) right.append(button('Clear Ticks',small,function(){ S.tick[app]={}; S.whole[app]={}; S.added[app]=[]; say(app,''); draw(); }));
    if(S.undo.length&&S.noteApp===app) right.append(button('Undo',small,undo));
    nl.append(right); if(n.textContent||right.childNodes.length) b.append(nl); return b;
  }

  /* Daily Reminder: who gets the 9:00 AM notification. Kept in settings.rem = { on, off:{login:true} } and read by the daily-reminder function */
  function remDraft(){ if(S.rem) return S.rem; var r=H.rem(); return {on:r.on!==false,off:Object.assign({},r.off||{})}; }
  function remChange(fn){ var r=S.rem||remDraft(); fn(r); S.rem=r; S.remNote='Not saved yet.'; draw(); }
  async function remSave(){
    if(S.busy) return; var r=remDraft(), old=H.rem().off||{}, off={};
    Object.keys(old).forEach(function(i){ if(!r.off[i]) off[i]=null; }); Object.keys(r.off).forEach(function(i){ off[i]=true; });
    S.busy=true; var ok=await H.saveRem({on:r.on,off:off}); S.busy=false;
    if(ok){ S.rem=null; S.remNote='Saved.'; } else S.remNote='Not saved. Check your internet.';
    draw();
  }
  function remCard(){
    var r=remDraft(), open=!!S.open.rem, sec=el('section','border:2px solid #1F4D36;border-radius:14px;overflow:hidden'), bar=el('div','background:#F4EBD0');
    var t=button('','width:100%;min-height:48px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;border:0;border-radius:0;background:transparent;color:#1F4D36;padding:6px 12px;font:800 14px system-ui,sans-serif',function(){ S.open.rem=!open; S.remNote=''; draw(); }); t.setAttribute('aria-expanded',String(open));
    t.append(el('span','color:#1F4D36','Daily Reminder - 9:00 AM'+(r.on?'':' \u00b7 Off')),el('span','color:#1F4D36',open?'\u25b2':'\u25bc')); bar.append(t); sec.append(bar); sec.setAttribute('data-rem','1');
    if(!open) return sec;
    var body=el('div','padding:8px;display:flex;flex-direction:column;gap:8px'), top=el('div','display:flex;align-items:center;justify-content:space-between;gap:8px');
    var sw=button(r.on?'On':'Off','flex:none;min-width:80px;min-height:42px;margin:0;border-radius:21px;border:2px solid #1F4D36;font:800 14px system-ui,sans-serif;background:'+(r.on?'#1F4D36':'#ffffff')+';color:'+(r.on?'#F4EBD0':'#1F4D36'),function(){ remChange(function(x){ x.on=!x.on; }); });
    sw.setAttribute('aria-pressed',String(r.on)); sw.setAttribute('aria-label','Send the reminder'); top.append(el('b','font-size:13px;color:var(--ink,#111)','Send The Reminder'),sw); body.append(top);
    if(!r.on) body.append(el('b','font-size:13px;color:var(--ink,#111)','The reminder is off. Nobody will get it.'));
    else {
      body.append(el('b','font-size:13px;color:var(--ink,#111)','Tick who should get it'));
      var all={};
      [['me','Me (Owner)',[{login:H.me(),n:'Owner (You)'}]],['su','SuperUsers',D.su],['cp','Captains',D.cp],['us','Users',D.us],['co','Coordinators',D.coords.filter(function(x){ return x.login; })]].forEach(function(g){
        var list=g[2], on=list.filter(function(x){ return !r.off[x.login]; }).length, key='rem:'+g[0], o=!!S.sec[key]; list.forEach(function(x){ all[x.login]=1; });
        var wrap=el('div','border:1px solid #1F4D36;border-radius:12px;overflow:hidden'), h=button('','width:100%;min-height:44px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;border:0;border-radius:0;padding:8px 12px;background:#1F4D36;color:#F4EBD0;font:800 14px system-ui,sans-serif',function(){ S.sec[key]=!o; draw(); });
        h.append(el('span','flex:1;color:#F4EBD0',g[1]),el('span','font-size:12px;color:#F4EBD0',on+' of '+list.length),el('span','color:#F4EBD0',o?'\u25b2':'\u25bc')); h.setAttribute('aria-expanded',String(o)); wrap.append(h);
        if(o){ var inner=el('div','padding:2px 10px 8px;display:flex;flex-direction:column');
          var line=function(label,checked,fn){ var l=el('label','display:flex;align-items:center;gap:10px;min-height:44px;margin:0;border-top:1px solid var(--line,#ccc);color:var(--ink,#111);font-size:13px;font-weight:700'); l.append(box(checked,true,label,function(v){ fn(v); }),el('span','flex:1;min-width:0',label)); inner.append(l); };
          var set=function(ids,v){ remChange(function(x){ ids.forEach(function(i){ if(v) delete x.off[i]; else x.off[i]=true; }); }); };
          if(list.length>1) line('Select All',on===list.length,function(v){ set(list.map(function(x){ return x.login; }),v); });
          list.forEach(function(x){ line(x.n,!r.off[x.login],function(v){ set([x.login],v); }); });
          if(!list.length) inner.append(el('div','font-size:12px;padding:8px 0;color:var(--ink,#111)','No one here yet.'));
          wrap.append(inner); }
        body.append(wrap);
      });
      var n=Object.keys(all).filter(function(i){ return !r.off[i]; }).length;
      body.append(el('b','font-size:13px;text-align:center;color:var(--ink,#111)',n+(n===1?' person is':' people are')+' ticked'),el('div','font-size:11px;opacity:.75;color:var(--ink,#111)','A phone gets it only if notifications are allowed on it.'));
    }
    body.append(button('Save','width:100%;min-height:46px;margin:0;border-radius:12px;border:2px solid #1F4D36;background:#1F4D36;color:#F4EBD0;font:800 15px system-ui,sans-serif',remSave));
    var note=el('div','font-size:12px;font-weight:800;text-align:center;color:var(--ink,#111)',S.remNote||''); note.setAttribute('aria-live','polite'); body.append(note);
    sec.append(body); return sec;
  }

  function draw(){
    if(!root) return; D=data();
    var wrap=el('div','display:flex;flex-direction:column;gap:8px');
    wrap.append(el('b','font-size:13px;color:var(--ink,#111)','Open an app, tick people, then tap Hide, View or Edit.'));
    wrap.append(remCard());
    [['all','All Apps']].concat(APPS).forEach(function(a){
      var k=a[0], open=!!S.open[k], n=ticked(k).length, sec=el('section','border:2px solid #1F4D36;border-radius:14px;overflow:hidden'), bar=el('div','background:#F4EBD0');
      var t=button('','width:100%;min-height:48px;margin:0;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;border:0;border-radius:0;background:transparent;color:#1F4D36;padding:6px 12px;font:800 14px system-ui,sans-serif',function(){ S.open[k]=!open; draw(); }); t.setAttribute('aria-expanded',String(open));
      t.append(el('span','color:#1F4D36',(k==='all'?a[1]:a[1]+' - App')+(n?' \u00b7 '+n+' ticked':'')),el('span','color:#1F4D36',open?'\u25b2':'\u25bc')); bar.append(t); sec.append(bar);
      if(open){
        var body=el('div','padding:8px;display:flex;flex-direction:column;gap:8px');
        SECTIONS.forEach(function(x){ body.append(section(k,x)); });
        body.append(actions(k,a[1])); sec.append(body);
        if(k==='at') ATS.forEach(function(x){ sec.append(row(k,x[0],x[1],[x[0]],[0,1,2])); });
        if(k==='cr') PERMS.forEach(function(x){ var key='perm:'+x[0]; sec.append(row(k,key,x[1],[key],x[2]==='e'?[0,2]:[0,1])); });
        (LATER[k]||[]).forEach(function(nm){ sec.append(row(k,'',nm,[],[],'Coming later')); });
        if(k==='cr') sec.append(prosRow());
      }
      wrap.append(sec);
    });
    wrap.append(el('div','font-size:12px;opacity:.75;color:var(--ink,#111)','Owner always has full access. Nothing changes until you tap a button.'));
    /* swap in one step and only when something differs, so the page never shrinks and the scroll stays put */
    var old=root.firstChild; if(old&&old.outerHTML===wrap.outerHTML) return; root.replaceChildren(wrap);
  }
  return { mount:function(r){ root=r; draw(); }, refresh:draw };
};
