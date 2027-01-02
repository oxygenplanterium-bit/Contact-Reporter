/* Settings -> Access: choose who (everyone, groups, people), then what (apps and their screens), then Save Access. window.AccessScreen(H) returns {mount(root)}.
   It only writes what is chosen; nothing changes by opening it. */
window.AccessScreen=function(H){
  var S={view:'give',mode:'',grp:{},ppl:{},want:{},exp:{},only:false,q:'',who:'',open:{},sec:{},undo:[],note:'',busy:false,rem:null,remNote:''}, root=null, remRoot=null;
  var APPS=[['cr','Launch Reporter'],['at','Attendance Tracker'],['mes','Meeting Enrollment System'],['dc','My Digital Card'],['gt','Growth Tracker'],['rt','Renewal Tracker'],['gg','Go Green Tracker'],['dn','Dance Card']];
  var TRKS=['gt','rt','gg','dn'], LIVE_APPS=['cr','at','mes','dc'].concat(TRKS), ATS=[['tw','This Week'],['hi','History'],['su','Summary'],['me','Medical']];
  /* Launch Reporter permissions that are on or off: v = it is for seeing, e = it is for changing */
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
    if(TRKS.indexOf(key)>=0) return Number(o[key]||0);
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
    d.ok={}; people.forEach(function(p){ d.ok[p.id]=1; });
    return d;
  }
  var LBL=['Off','View','Edit'];
  /* f = [key, label, choices]. Perms are Launch Reporter's on/off permissions; the rest are screens inside an app */
  var FEATS={ cr:PERMS.map(function(x){ return ['perm:'+x[0],x[1],x[2]==='e'?[0,2]:[0,1]]; }).concat([['pros','Add Prospect',[0,1]]]),
    at:ATS.map(function(x){ return [x[0],x[1],[0,1,2]]; }),
    mes:[['new','New Request',[0,1]],['forms','Interview Forms',[0,1]],['rep','Report',[0,1]],['list','Regional List',[0,1]]],
    dc:[['edit','Edit Card And Design',[0,1]],['share','Share',[0,1]]] };
  var TRKN={gt:['Growth Tracker','Power Teams','Visitor Tracker','Summary And Targets'],rt:['Renewal Tracker','Due List','Follow-Ups','Summary'],gg:['Go Green','Scorecard','Action Plan','Summary And Targets'],dn:['Dance Card','Schedule','GAINS Profile','Summary']};
  TRKS.forEach(function(k){ FEATS[k]=TRKN[k].map(function(n,i){ return [String(i),n,[0,1,2]]; }); });
  var ONOFF={'mes':1,'dc':1,'cr':1};
  var PRIME='#1F4D36', CREAM='#F4EBD0';
  function apps(){ return APPS.filter(function(a){ return a[0]!=='dc'||H.dcOn(); }); }
  function appName(k){ return APPS.filter(function(a){ return a[0]===k; })[0][1]; }
  function featOf(key){ var q=key.split('|'); return FEATS[q[0]].filter(function(f){ return f[0]===q[1]; })[0]; }
  function keyName(key){ return key.indexOf('|')<0?appName(key):appName(key.split('|')[0])+' \u2022 '+featOf(key)[1]; }
  function word(key,v){ if(key.indexOf('|')>0){ var q=key.split('|'); if((ONOFF[q[0]]&&featOf(key)[2].length===2)) return v>0?'On':'Off'; } return LBL[v]; }
  function roles(){ return [['su','SuperUsers',D.su],['cp','Captains',D.cp],['us','Users',D.us],['co','Coordinators',D.coords.filter(function(x){ return x.login&&D.ok[x.login]; })]].map(function(r){ return {id:r[0],n:r[1],ids:r[2].map(function(x){ return x.login; })}; }); }
  function chaps(){ return H.chapters().map(function(c){ return {id:'ch:'+c.id,n:c.n,ids:c.ids}; }).sort(byName); }
  function picked(){
    var has={};
    if(S.mode==='all') D.people.forEach(function(p){ has[p.id]=1; });
    if(S.mode==='grp') roles().concat(chaps()).forEach(function(g){ if(S.grp[g.id]) g.ids.forEach(function(i){ has[i]=1; }); });
    if(S.mode==='ppl') Object.keys(S.ppl).forEach(function(i){ has[i]=1; });
    return D.people.filter(function(p){ return has[p.id]; });
  }
  function whoText(ps){
    if(S.mode==='all') return 'Everyone ('+ps.length+' People)';
    if(S.mode==='grp') return roles().concat(chaps()).filter(function(g){ return S.grp[g.id]; }).map(function(g){ return g.n; }).join(', ')+' ('+ps.length+' People)';
    return ps.length<4?ps.map(nameOf).join(', '):ps.length+' People';
  }
  function nameOf(p){ var c=D.contacts.filter(function(x){ return x.login===p.id; })[0]; return (c&&c.n)||p.n; }
  function own(p){ return (H.accCfg().ppl||{})[p.id]||{}; }
  /* what a person has today for an app or one feature of it */
  function now(p,key){
    if(key.indexOf('|')<0) return level(p,key);
    var q=key.split('|'), app=q[0], f=q[1], o=own(p);
    if(f.indexOf('perm:')===0) return p.ac[f.slice(5)]===true?featOf(key)[2][1]:0;
    if(f==='pros') return sees(p,H.pdef())?1:0;
    if(app==='at') return level(p,f);
    var a=level(p,app), v=o['f_'+app+'_'+f];
    if(a===0) return 0;
    if(v===undefined) return a===null?null:(FEATS[app][0][2].length===2&&ONOFF[app]?1:a);
    return TRKS.indexOf(app)>=0&&a!==null?Math.min(a,Number(v)):Number(v);
  }
  function nowText(ps,key){ var seen=[]; ps.forEach(function(p){ var v=now(p,key); if(seen.indexOf(v)<0) seen.push(v); }); if(seen.length!==1) return 'Now: Mixed'; return seen[0]===null?'Now: Automatic':'Now: '+word(key,seen[0]); }
  function covered(p,d){ return !!((d.su&&p.g==='su')||(d.cp&&p.g==='cp')||(d.us&&p.g==='us')||(d.co&&p.co.length)); }
  function sees(p,d){ return !(d.x&&d.x[p.id])&&(!!(d.u&&d.u[p.id])||covered(p,d)); }

  /* one person's change for the chosen items; want = {app or app|feature: 0,1,2} */
  function change(p,want){
    var o=own(p), c={id:p.id,ppl:{},ac:{},dc:undefined,had:!!(H.accCfg().ppl||{})[p.id]};
    var set=function(k,to){ var from=o[k]===undefined?null:o[k]; if(to===null&&from===null) return; c.ppl[k]={to:to,from:from}; };
    var setApp=function(a,v){ set(a,v); if(a==='at'&&v>0) ATS.forEach(function(x){ set(x[0],v); }); if(a==='dc') c.dc={to:v>0,from:p.dc===undefined?null:p.dc}; };
    Object.keys(FEATS).forEach(function(app){
      var av=want[app], fs=FEATS[app], chosen=fs.filter(function(f){ return want[app+'|'+f[0]]!==undefined; });
      if(av===undefined&&!chosen.length) return;
      var trk=TRKS.indexOf(app)>=0;
      /* choosing the whole app replaces what was set on its screens before */
      if(av!==undefined){ setApp(app,av); if(trk||app==='mes'||app==='dc') fs.forEach(function(f){ set('f_'+app+'_'+f[0],null); }); }
      var top=0; chosen.forEach(function(f){ top=Math.max(top,want[app+'|'+f[0]]); });
      var base=av!==undefined?av:level(p,app);
      /* a screen switched on for someone who does not have the app opens just that screen */
      if(top>0&&av!==0&&base!==null&&(base===0||(trk&&top>base))){
        setApp(app,app==='cr'?1:top);
        if(app!=='cr') fs.forEach(function(f){ if(want[app+'|'+f[0]]!==undefined) return; if(app==='at') set(f[0],base); else if(av!==undefined||o['f_'+app+'_'+f[0]]===undefined) set('f_'+app+'_'+f[0],base?(app==='mes'||app==='dc'?1:base):0); });
      }
      chosen.forEach(function(f){ var v=want[app+'|'+f[0]];
        if(f[0].indexOf('perm:')===0){ var n=f[0].slice(5), to=v>0?true:null, from=p.ac[n]===true?true:null; if(to!==from) c.ac[n]={to:to,from:from}; }
        else if(f[0]==='pros') return;
        else if(app==='at') set(f[0],v);
        else set('f_'+app+'_'+f[0],v); });
    });
    return c;
  }
  async function save(){
    if(S.busy) return; D=data(); var ps=picked(), keys=Object.keys(S.want); if(!ps.length||!keys.length) return;
    var only=S.only&&S.mode!=='all', has={}; ps.forEach(function(p){ has[p.id]=1; });
    var rest=only?D.people.filter(function(p){ return !has[p.id]; }):[], take={}; keys.forEach(function(k){ if(S.want[k]>0) take[k]=0; });
    var list=keys.map(function(k){ return keyName(k)+': '+word(k,S.want[k]); }).join('\n');
    if(S.mode==='all'&&!window.confirm('This changes access for EVERYONE ('+ps.length+' people):\n\n'+list+'\n\nSave?')) return;
    if(only&&rest.length&&Object.keys(take).length&&!window.confirm('Only For Them: '+rest.length+' other people will lose access. Their names are listed in red above Save Access.\n\nSave?')) return;
    var changes=ps.map(function(p){ return change(p,S.want); }).concat(rest.map(function(p){ return change(p,take); }));
    var d=H.pdef(), to={u:{},x:{}}, from={u:{},x:{}}, prosN=0;
    var pd=function(m,id,val){ var cur=d[m]&&d[m][id]?true:null; if(cur!==val){ to[m][id]=val; from[m][id]=cur; prosN++; } };
    var pros=function(p,v){ if(v>0){ if(!covered(p,d)) pd('u',p.id,true); pd('x',p.id,null); } else { pd('u',p.id,null); pd('x',p.id,covered(p,d)?true:null); } };
    if(S.want['cr|pros']!==undefined){ ps.forEach(function(p){ pros(p,S.want['cr|pros']); }); if(take['cr|pros']!==undefined) rest.forEach(function(p){ pros(p,0); }); }
    S.busy=true; S.note='Saving...'; draw();
    var ok=await H.write(changes,'to'); if(ok&&prosN) ok=await H.savePdef(to); S.busy=false;
    S.undo.push({ch:changes,pd:prosN?from:null});
    if(ok){ S.note='Saved For '+ps.length+(ps.length===1?' Person.':' People.'); S.want={}; S.only=false; } else S.note='Not all of it was saved. Check your internet, then tap Undo or save again.';
    draw();
  }
  async function undo(){ if(S.busy||!S.undo.length) return; S.busy=true; var u=S.undo[S.undo.length-1], ok=await H.write(u.ch,'from'); if(ok&&u.pd) ok=await H.savePdef(u.pd); S.busy=false; if(ok){ S.undo.pop(); S.note='Last change undone.'; } else S.note='Not saved. Check your internet.'; draw(); }

  /* ---- one person's screens, shown under each app in More Options ---- */
  function featRows(host,id,app,redo){
    D=data(); var p=D.people.filter(function(x){ return x.id===id; })[0]; if(!p) return;
    FEATS[app].forEach(function(f){
      var key=app+'|'+f[0], v=now(p,key), rw=document.createElement('div'), lb=document.createElement('span'), g=document.createElement('div');
      rw.className='at-r'; rw.style.cssText+=';padding:7px 0 7px 12px;border-top:1px solid #eee;gap:8px;color:#666'; lb.textContent=f[1];
      g.className='at-t'; g.style.cssText='display:flex;gap:4px;flex:none';
      f[2].forEach(function(n){ var two=f[2].length===2, b=document.createElement('button'); b.type='button'; b.className='btn small'; b.textContent=two?(n?'On':'Off'):['Hidden','View','Edit'][n];
        b.style.cssText='min-height:34px;padding:0 9px;font-size:.72rem;min-width:52px'; var on=v!==null&&(two?(v>0)===(n>0):v===n); b.setAttribute('aria-pressed',on); b.setAttribute('aria-label',f[1]+' '+b.textContent);
        b.onclick=async function(){ var ok=true;
          if(key==='cr|pros'){ var d=H.pdef(), to={u:{},x:{}}; if(n>0){ if(!covered(p,d)) to.u[p.id]=true; to.x[p.id]=null; } else { to.u[p.id]=null; to.x[p.id]=covered(p,d)?true:null; } ok=await H.savePdef(to); }
          else { var want={}; want[key]=n; ok=await H.write([change(p,want)],'to'); }
          if(!ok) H.toast('Not saved. Check your internet.'); redo(); };
        g.append(b); });
      rw.append(lb,g); host.append(rw); });
  }

  async function setAppFor(id,app,v,redo){ D=data(); var p=D.people.filter(function(x){ return x.id===id; })[0]; if(!p) return; var want={}; want[app]=v; if(!(await H.write([change(p,want)],'to'))) H.toast('Not saved. Check your internet.'); redo(); }

  /* ---- screen pieces ---- */
  function box(on,can,label,fn){ var c=document.createElement('input'); c.type='checkbox'; paint(c,'width:22px;height:22px;min-height:0;margin:0;flex:none;accent-color:#1F4D36'); c.checked=on; if(on) c.setAttribute('checked',''); c.disabled=!can; c.setAttribute('aria-label',label); c.addEventListener('change',function(){ fn(c.checked); }); return c; }
  function pill(text,on,fn,css){ var b=button(text,'min-height:44px;margin:0;padding:4px 8px;border-radius:10px;font:800 13px system-ui,sans-serif;border:2px solid '+PRIME+';background:'+(on?PRIME:'#ffffff')+';color:'+(on?'#ffffff':PRIME)+(css?';'+css:''),fn); b.setAttribute('aria-pressed',on?'true':'false'); return b; }
  function grid(){ return el('div','display:grid;grid-template-columns:1fr 1fr;gap:6px'); }
  function card(title){ var c=el('section','border:2px solid #1F4D36;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px'); if(title) c.append(el('b','font-size:15px;color:var(--ink,#111)',title)); return c; }
  function small(t){ return el('span','display:block;font-size:11px;font-weight:700;opacity:.75;color:var(--ink,#111)',t); }
  function tick(name,on,fn,sub,can){ var l=el('label','display:flex;align-items:center;gap:10px;min-height:48px;margin:0;border-top:1px solid var(--line,#ccc);color:var(--ink,#111)'), t=el('span','flex:1;min-width:0;font-size:14px;font-weight:700;color:var(--ink,#111)',name); if(sub) t.append(small(sub)); l.append(box(on,can!==false,name,function(v){ fn(v); S.note=''; draw(); }),t); return l; }
  function seg(key,choices){ var g=el('span','display:flex;gap:3px;flex:none'); g.setAttribute('role','group'); g.setAttribute('aria-label',keyName(key));
    choices.forEach(function(v){ g.append(pill(word(key,v),S.want[key]===v,function(){ if(S.want[key]===v) delete S.want[key]; else S.want[key]=v; S.note=''; draw(); },'min-width:44px;min-height:38px;padding:0 4px;font-size:12px;border-width:1px')); }); return g; }
  function whoCard(){
    var a=card('1. Who?'), g=grid();
    [['all','Everyone'],['grp','Groups'],['ppl','People']].forEach(function(x){ g.append(pill(x[1],S.mode===x[0],function(){ S.mode=x[0]; S.note=''; draw(); })); });
    g.append(pill('Clear',false,function(){ S.mode=''; S.grp={}; S.ppl={}; S.want={}; S.only=false; S.q=''; S.note=''; draw(); })); a.append(g);
    if(S.mode==='grp'){
      var one=function(x){ a.append(tick(x.n,!!S.grp[x.id],function(v){ if(v) S.grp[x.id]=1; else delete S.grp[x.id]; },x.ids.length+' With App Login',x.ids.length>0)); if(S.grp[x.id]){ var in_={}; x.ids.forEach(function(i){ in_[i]=1; }); a.append(plist(x.n,D.people.filter(function(p){ return in_[p.id]; }),false,x.id)); } };
      a.append(el('b','font-size:14px;color:var(--ink,#111)','Roles')); roles().forEach(one);
      a.append(el('b','font-size:14px;color:var(--ink,#111)','Chapters'));
      var ch=chaps(), usable=ch.filter(function(x){ return x.ids.length; });
      if(usable.length) a.append(tick('Select All Chapters',usable.every(function(x){ return S.grp[x.id]; }),function(v){ usable.forEach(function(x){ if(v) S.grp[x.id]=1; else delete S.grp[x.id]; }); }));
      ch.forEach(one); if(!ch.length) a.append(small('No chapters yet.'));
    }
    if(S.mode==='ppl'){
      var s=el('input','width:100%;min-height:44px;margin:0;border-radius:10px;border:2px solid #1F4D36;padding:0 10px;background:#ffffff;color:#13231A;font:700 16px system-ui,sans-serif'); s.type='search'; s.placeholder='Search Name'; s.value=S.q; s.setAttribute('value',S.q); s.setAttribute('aria-label','Search name');
      var list=el('div','max-height:260px;overflow-y:auto;display:flex;flex-direction:column;-webkit-overflow-scrolling:touch'); list.setAttribute('data-list','1');
      var fill=function(){ list.textContent=''; var q=S.q.toLowerCase();
        D.people.map(function(p){ return {p:p,n:nameOf(p)}; }).sort(byName).filter(function(x){ return x.n.toLowerCase().indexOf(q)>=0; }).forEach(function(x){ list.append(tick(x.n,!!S.ppl[x.p.id],function(v){ if(v) S.ppl[x.p.id]=1; else delete S.ppl[x.p.id]; })); });
        D.contacts.filter(function(c){ return !c.login&&c.n.toLowerCase().indexOf(q)>=0; }).forEach(function(c){ list.append(tick(c.n,false,function(){},'No App Login: Link A Login First',false)); }); };
      s.addEventListener('input',function(){ S.q=s.value; s.setAttribute('value',S.q); fill(); }); fill(); a.append(s,list);
    }
    return a;
  }
  function whatCard(ps){
    var b=card('2. What Can They Use?'), g=grid();
    [['All Apps: View',1],['All Apps: Edit',2],['All Apps: Off',0]].forEach(function(x){ g.append(pill(x[0],false,function(){ S.want={}; apps().forEach(function(a){ S.want[a[0]]=x[1]; }); S.note=''; draw(); })); }); b.append(g);
    apps().forEach(function(a){
      var k=a[0], open=!!S.exp[k], r=el('div','display:flex;align-items:center;gap:8px;border-top:1px solid var(--line,#ccc);min-height:52px');
      var o=button('','flex:1;min-width:0;text-align:left;border:0;background:transparent;margin:0;padding:4px 0;color:var(--ink,#111);font:800 14px system-ui,sans-serif',function(){ S.exp[k]=!open; draw(); }); o.setAttribute('aria-expanded',String(open));
      o.append(el('span','display:block;color:var(--ink,#111)',(open?'\u25bc ':'\u25b6 ')+a[1]),small(nowText(ps,k))); r.append(o,seg(k,[0,1,2])); b.append(r);
      if(!open) return;
      FEATS[k].forEach(function(f){ var key=k+'|'+f[0], fr=el('div','display:flex;align-items:center;gap:8px;border-top:1px solid var(--line,#ccc);min-height:48px;padding-left:14px'), t=el('span','flex:1;min-width:0;font-size:13px;font-weight:700;color:var(--ink,#111)',f[1]); t.append(small(nowText(ps,key))); fr.append(t,seg(key,f[2])); b.append(fr); });
      if(TRKS.indexOf(k)>=0) b.append(small('Others can open this only after the Tracker Access script is run once in Supabase.'));
    });
    return b;
  }
  function plist(title,ps,red,key){
    var d=el('div','border:2px solid '+(red?'#c0392b':PRIME)+';border-radius:12px;padding:6px 10px;max-height:230px;overflow-y:auto;-webkit-overflow-scrolling:touch'); d.setAttribute('data-plist',key||(red?'lose':'get'));
    d.append(el('b','display:block;padding:4px 0;font-size:13px;color:var(--ink,#111)',title+' ('+ps.length+')'));
    ps.map(nameOf).sort(function(a,b){ return a.localeCompare(b); }).forEach(function(n,i){ d.append(el('div','border-top:1px solid var(--line,#ccc);padding:7px 0;font-size:13px;font-weight:700;color:var(--ink,#111)',(i+1)+'. '+n)); });
    return d;
  }
  function saveCard(ps){
    var c=card('3. Check And Save'), keys=Object.keys(S.want);
    if(S.mode!=='all') c.append(tick('Only For Them',S.only,function(v){ S.only=v; },'Also switches the View and Edit choices above to Off for everyone else'));
    c.append(el('b','font-size:13px;color:var(--ink,#111)','Who: '+whoText(ps)));
    if(!keys.length) c.append(small('Choose Off, View or Edit for at least one app or feature.'));
    keys.forEach(function(k){ c.append(el('div','font-size:13px;color:var(--ink,#111)',keyName(k)+': '+word(k,S.want[k]))); });
    c.append(plist('Will Get These Choices',ps));
    if(S.only&&S.mode!=='all'){
      var has={}; ps.forEach(function(p){ has[p.id]=1; });
      var rest=D.people.filter(function(p){ return !has[p.id]; }), lost=keys.filter(function(k){ return S.want[k]>0; });
      if(rest.length&&lost.length) c.append(el('b','font-size:13px;color:var(--ink,#111)','These People Will Lose: '+lost.map(keyName).join(', ')),plist('Will Lose Access',rest,true));
    }
    var can=keys.length>0&&!S.busy, s=pill('Save Access',true,save,'width:100%;min-height:50px;font-size:15px;opacity:'+(can?1:.4)); s.disabled=!can; c.append(s);
    return c;
  }
  function checkCard(){
    var c=card('Who Do You Want To Check?');
    D.people.map(function(p){ return {p:p,n:nameOf(p)}; }).sort(byName).forEach(function(x){
      var p=x.p, open=S.who===p.id; c.append(pill(x.n,open,function(){ S.who=open?'':p.id; draw(); }));
      if(!open) return;
      apps().forEach(function(a){ var k=a[0], v=level(p,k), r=el('div','display:flex;justify-content:space-between;gap:8px;border-top:1px solid var(--line,#ccc);padding:6px 0 2px;color:var(--ink,#111);font-size:13px;font-weight:800');
        r.append(el('span','color:var(--ink,#111)',a[1]),el('span','color:var(--ink,#111)',v===null?'Automatic':LBL[v])); c.append(r);
        if(v===0) return;
        var on=FEATS[k].filter(function(f){ var n=now(p,k+'|'+f[0]); return n>0; }).map(function(f){ return f[1]+(f[2].length>2?' ('+LBL[now(p,k+'|'+f[0])]+')':''); });
        if(on.length) c.append(small(on.join(', '))); });
      c.append(pill('Change Access For This Person',false,function(){ S.view='give'; S.mode='ppl'; S.ppl={}; S.ppl[p.id]=1; S.want={}; S.only=false; S.note=''; draw(); }));
    });
    if(!D.people.length) c.append(small('No one with an app login yet.'));
    return c;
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
    var r=remDraft();
    var body=el('div','display:flex;flex-direction:column;gap:8px'), top=el('div','display:flex;align-items:center;justify-content:space-between;gap:8px'); body.setAttribute('data-rem','1');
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
    return body;
  }

  /* Push Notifications: who gets each one. Kept in settings.pn = { kind:{ on, to:{login:true} } } */
  var PNK=[['signup','New User Sign-up','New User Sign-up','Ravi Kumar (90000 00015) has signed up and is waiting for approval.','Launch Reporter'],
    ['daily','Daily Reminder - 9:00 AM','Good Morning','You have 12 contacts to call and 3 follow-ups today.','Launch Reporter',''],
    ['claim','Payment Claim Received','Payment Claim','Ravi Kumar has sent a payment claim.','Launch Reporter',''],
    ['follow','Follow-Up Due Today','Follow-Ups Due Today','You have 3 follow-ups to call today.','Launch Reporter'],
    ['attmiss','Attendance Not Marked','Attendance Not Marked','This week\u2019s meeting attendance is not marked yet.','Attendance Tracker'],
    ['askgive','New Asks And Gives','New Ask','Meena Hegde is looking for a printing vendor.','Attendance Tracker',''],
    ['absent','Absent, With Total Absents (To The Member)','You Were Marked Absent','You were absent on 2 Jan. Total absents in the last 6 months: 3.','Attendance Tracker'],
    ['free1','Free Time Form Received','Free Time Received','Neha Joshi (Member) has sent free times for the meeting with Anil Kulkarni.','Meeting Enrollment System'],
    ['free2','Free Times Received From Both','Both Have Sent Free Times','Neha Joshi and Anil Kulkarni have both sent free times. Open to fix the meeting.','Meeting Enrollment System'],
    ['forms','RR / RM Form Received','RM-2 Form Received','Meena Hegde (Member) filled the RM-2 form with Rahul Naik.','Meeting Enrollment System'],
    ['fixed','Appointment Fixed','Appointment Fixed','Neha Joshi with Anil Kulkarni on Mon, 4 Jan, 11 AM.','Meeting Enrollment System',''],
    ['slots','New Time Slots Needed','MES: New Time Slots Needed','Your time slots did not match. Please submit the form once more.','Meeting Enrollment System',''],
    ['links','Free Time Link Sent (Regional List)','Your Free Time Link','Open the link and pick your free times.','Meeting Enrollment System',''],
    ['meetrem','Meeting Reminder (1 Day And 1 Hour Before)','Meeting In 1 Hour','Neha Joshi with Anil Kulkarni at 11 AM today.','Meeting Enrollment System'],
    ['rendue','Renewal Due In 30 And 7 Days','Renewal Due In 7 Days','Vinod Rao (Grandeur) is due for renewal in 7 days.','Renewal Tracker'],
    ['renform','Renewal Form Received','Renewal Form Received','Vinod Rao has submitted the renewal form.','Renewal Tracker']];
  /* opt-out kinds keep who gets them today: everyone, until unticked. 'daily' is stored where the 9:00 AM sender already reads it (settings.rem). */
  var PNOUT={daily:1,fixed:1,slots:1,links:1};
  function pnDraft(){ if(S.pn) return S.pn; var s=H.pn()||{}, o={};
    PNK.forEach(function(k){ var id=k[0], v=(id==='daily'?H.rem():s[id])||{}, inv=!!PNOUT[id], map=Object.assign({},(inv?v.off:v.to)||{});
      if(!inv&&!v.to&&id!=='absent') map[H.me()]=true;
      o[id]={on:id==='links'?v.on===true:v.on!==false,map:map,inv:inv}; });
    return o; }
  function pnIs(v,u){ return v.inv?!v.map[u]:!!v.map[u]; }
  function pnPut(v,u,val){ if(!!val!==v.inv) v.map[u]=true; else delete v.map[u]; }
  function pnGroups(id){ var g=[['me','Me (Owner)',[{login:H.me(),n:'Owner (You)'}],'Owner'],['su','SuperUsers',D.su,'SuperUser'],['cp','Captains',D.cp,'Captain'],['us','Users',D.us,'User'],['co','Coordinators',D.coords.filter(function(x){ return x.login; }),'Coordinator']]; if(id!=='daily') g.push(['mb','Chapter Members',S.pnM||[],'Member']); return g; }
  function pnChange(fn){ var r=pnDraft(); fn(r); S.pn=r; S.pnNote='Not saved yet.'; drawPn(); }
  async function pnSave(){
    if(S.busy) return; var r=pnDraft(), old=H.pn()||{}, patch={}, rem=null;
    PNK.forEach(function(k){ var id=k[0], v=r[id], key=v.inv?'off':'to', was=((id==='daily'?H.rem():old[id])||{})[key]||{}, m={};
      Object.keys(was).forEach(function(u){ if(!v.map[u]) m[u]=null; }); Object.keys(v.map).forEach(function(u){ if(v.map[u]) m[u]=true; });
      var e={on:v.on}; e[key]=m; if(id==='daily') rem=e; else patch[id]=e; });
    S.busy=true; var ok=false; try{ ok=await H.savePn(patch)&&await H.saveRem(rem); }catch(e){} S.busy=false;
    if(ok){ S.pn=null; S.pnNote='Saved.'; } else S.pnNote='Not saved. Check your internet.'; drawPn();
  }
  function pnCard(){
    var r=pnDraft(), ink='color:var(--ink,#111);', body=el('div','display:flex;flex-direction:column;gap:12px');
    body.append(el('b','font-size:13px;'+ink,'Choose who receives which notification'));
    if(!S.pnM){ S.pnM=[]; H.pnMembers().then(function(m){ S.pnM=m; drawPn(); }); }
    var tabs=el('div','display:grid;grid-template-columns:1fr 1fr;gap:8px');
    [['k','By Notification'],['p','By Person']].forEach(function(t){ var on=(S.pnTab||'k')===t[0]; var b=button(t[1],'min-height:46px;margin:0;border-radius:12px;border:2px solid #1F4D36;font:800 14px system-ui,sans-serif;background:'+(on?'#1F4D36':'#ffffff')+';color:'+(on?'#F4EBD0':'#1F4D36'),function(){ S.pnTab=t[0]; drawPn(); }); b.setAttribute('aria-pressed',String(on)); tabs.append(b); });
    body.append(tabs);
    if((S.pnTab||'k')==='p') pnPeople(body,r,ink); else {
    var app='';
    PNK.forEach(function(k){
      if(k[4]!==app){ app=k[4]; body.append(el('b','font-size:14px;margin-top:4px;'+ink,app)); }
      var id=k[0], v=r[id], o=S.pnOpen===id, seen={}; pnGroups(id).forEach(function(g){ g[2].forEach(function(x){ if(pnIs(v,x.login)) seen[x.login]=1; }); }); var n=Object.keys(seen).length;
      var wrap=el('div','border:2px solid #1F4D36;border-radius:12px;overflow:hidden'), h=button('','width:100%;min-height:52px;margin:0;display:flex;align-items:center;gap:8px;text-align:left;border:0;border-radius:0;padding:8px 12px;background:#1F4D36;color:#F4EBD0;font:800 14px system-ui,sans-serif',function(){ S.pnOpen=o?'':id; drawPn(); });
      var tt=el('span','flex:1;min-width:0;color:#F4EBD0',k[1]); if(k[5]) tt.append(el('span','display:block;font-size:11px;font-weight:600;color:#F4EBD0;opacity:.85',k[5])); h.append(tt,el('span','font-size:12px;color:#F4EBD0;white-space:nowrap',v.on?n+' ticked':'Off'),el('span','color:#F4EBD0',o?'\u25b2':'\u25bc')); h.setAttribute('aria-expanded',String(o)); wrap.append(h);
      if(o){
        var inner=el('div','padding:10px;display:flex;flex-direction:column;gap:10px'), top=el('div','display:flex;align-items:center;justify-content:space-between;gap:8px');
        var sw=button(v.on?'On':'Off','flex:none;min-width:80px;min-height:42px;margin:0;border-radius:21px;border:2px solid #1F4D36;font:800 14px system-ui,sans-serif;background:'+(v.on?'#1F4D36':'#ffffff')+';color:'+(v.on?'#F4EBD0':'#1F4D36'),function(){ pnChange(function(x){ x[id].on=!x[id].on; }); });
        sw.setAttribute('aria-pressed',String(v.on)); top.append(el('b','font-size:13px;'+ink,'Send This Notification'),sw); inner.append(top);
        var sample=el('div','border-radius:12px;padding:10px 12px;background:#E9F0EB;color:#12301F;font-size:13px;line-height:1.35');
        sample.append(el('div','font-weight:800',k[2]),el('div','',k[3])); inner.append(el('div','font-size:12px;font-weight:800;'+ink,'How it looks on the phone'),sample);
        if(v.on) pnGroups(id).forEach(function(g){
          var list=g[2], on=list.filter(function(x){ return pnIs(v,x.login); }).length, key='pn:'+id+':'+g[0], go=!!S.sec[key];
          var gw=el('div','border:1px solid #1F4D36;border-radius:10px;overflow:hidden'), gh=button('','width:100%;min-height:44px;margin:0;display:flex;align-items:center;gap:8px;text-align:left;border:0;border-radius:0;padding:8px 12px;background:transparent;'+ink+'font:800 13px system-ui,sans-serif',function(){ S.sec[key]=!go; drawPn(); });
          gh.append(el('span','flex:1',g[1]),el('span','font-size:12px',on+' of '+list.length),el('span','',go?'\u25b2':'\u25bc')); gh.setAttribute('aria-expanded',String(go)); gw.append(gh);
          if(go){ var gi=el('div','padding:0 10px 4px;display:flex;flex-direction:column');
            var line=function(label,checked,fn){ var l=el('label','display:flex;flex-direction:row;align-items:center;gap:10px;min-height:44px;margin:0;border-top:1px solid var(--line,#ccc);'+ink+'font-size:13px;font-weight:700'); l.append(box(checked,true,label,fn),el('span','flex:1;min-width:0',label)); gi.append(l); };
            var set=function(ids,val){ pnChange(function(x){ ids.forEach(function(i){ pnPut(x[id],i,val); }); }); };
            if(list.length>1) line('Select All',on===list.length,function(val){ set(list.map(function(x){ return x.login; }),val); });
            if(g[0]!=='me'){
              var by={}, of=(S.pnM&&S.pnM.by)||{}, NONE='Not In A Chapter Sheet'; list.forEach(function(x){ (x.ch||of[x.login]||[NONE]).forEach(function(c){ (by[c]=by[c]||[]).push(x); }); });
              Object.keys(by).sort(function(a,b){ return (a===NONE)-(b===NONE)||a.localeCompare(b); }).forEach(function(c){
                var ms=by[c], num=ms.filter(function(x){ return pnIs(v,x.login); }).length, ck=key+':'+c, up=!!S.sec[ck];
                var hd=el('div','display:flex;flex-direction:row;align-items:center;gap:10px;min-height:48px;border-top:1px solid var(--line,#ccc)');
                var all=box(num===ms.length,true,'Select everyone under '+c,function(val){ set(ms.map(function(x){ return x.login; }),val); }); all.indeterminate=num>0&&num<ms.length;
                var nm=button('','flex:1;min-width:0;min-height:44px;margin:0;display:flex;align-items:center;gap:8px;text-align:left;border:0;padding:0;background:transparent;'+ink+'font:800 13px system-ui,sans-serif',function(){ S.sec[ck]=!up; drawPn(); });
                nm.append(el('span','flex:1;min-width:0',c),el('span','font-size:12px;white-space:nowrap',num+' of '+ms.length),el('span','',up?'\u25b2':'\u25bc')); nm.setAttribute('aria-expanded',String(up)); hd.append(all,nm); gi.append(hd);
                if(up) ms.forEach(function(x){ line(x.n,pnIs(v,x.login),function(val){ set([x.login],val); }); gi.lastChild.style.setProperty('padding-left','30px','important'); });
              });
            } else list.forEach(function(x){ line(x.n,pnIs(v,x.login),function(val){ set([x.login],val); }); });
            if(!list.length) gi.append(el('div','font-size:12px;padding:8px 0;'+ink,'No one here yet.'));
            gw.append(gi); }
          inner.append(gw);
        });
        wrap.append(inner);
      }
      body.append(wrap);
    });
    }
    body.append(el('div','font-size:12px;opacity:.75;'+ink,'A phone gets it only if notifications are allowed on it.'),button('Save','width:100%;min-height:46px;margin:0;border-radius:12px;border:2px solid #1F4D36;background:#1F4D36;color:#F4EBD0;font:800 15px system-ui,sans-serif',pnSave));
    var note=el('div','font-size:12px;font-weight:800;text-align:center;'+ink,S.pnNote||''); note.setAttribute('aria-live','polite'); body.append(note);
    return body;
  }
  function pnPeople(body,r,ink){
    var seen={}, list=[];
    pnGroups('').forEach(function(g){ g[2].forEach(function(x){ if(!seen[x.login]){ seen[x.login]=1; list.push({id:x.login,n:x.n,role:g[3]}); } }); });
    var find=el('input','width:100%;min-height:44px;margin:0;box-sizing:border-box'); find.type='search'; find.placeholder='Search A Name'; find.setAttribute('aria-label','Search a name'); find.value=S.pnQ||''; body.append(find);
    var rows=[];
    list.forEach(function(x){
      var has=function(k){ return !(k[0]==='daily'&&x.role==='Member')&&pnIs(r[k[0]],x.id); }, mine=PNK.filter(function(k){ return !(k[0]==='daily'&&x.role==='Member'); }), ids=mine.filter(has).length, o=S.pnWho===x.id;
      var wrap=el('div','border:2px solid #1F4D36;border-radius:12px;overflow:hidden'), h=button('','width:100%;min-height:52px;margin:0;display:flex;align-items:center;gap:8px;text-align:left;border:0;border-radius:0;padding:8px 12px;background:#1F4D36;color:#F4EBD0;font:800 14px system-ui,sans-serif',function(){ S.pnWho=o?'':x.id; drawPn(); });
      var nm=el('span','flex:1;min-width:0;color:#F4EBD0',x.n); nm.append(el('span','display:block;font-size:11px;font-weight:600;color:#F4EBD0',x.role));
      h.append(nm,el('span','font-size:12px;color:#F4EBD0;white-space:nowrap',ids+' of '+mine.length),el('span','color:#F4EBD0',o?'\u25b2':'\u25bc')); h.setAttribute('aria-expanded',String(o)); wrap.append(h);
      if(o){ var inner=el('div','padding:0 10px 6px;display:flex;flex-direction:column'), app='';
        var line=function(label,checked,fn){ var l=el('label','display:flex;flex-direction:row;align-items:center;gap:10px;min-height:44px;margin:0;border-top:1px solid var(--line,#ccc);'+ink+'font-size:13px;font-weight:700'); l.append(box(checked,true,label,fn),el('span','flex:1;min-width:0',label)); inner.append(l); };
        var set=function(ks,val){ pnChange(function(d){ ks.forEach(function(k){ pnPut(d[k[0]],x.id,val); }); }); };
        line('Select All',ids===mine.length,function(val){ set(mine,val); });
        mine.forEach(function(k){ if(k[4]!==app){ app=k[4]; inner.append(el('b','font-size:13px;padding-top:10px;'+ink,app)); } line(k[1],has(k),function(val){ set([k],val); }); });
        wrap.append(inner); }
      rows.push([wrap,x.n.toLowerCase()]); body.append(wrap);
    });
    var filter=function(){ var t=(S.pnQ||'').trim().toLowerCase(); rows.forEach(function(w){ w[0].style.display=w[1].indexOf(t)>=0?'':'none'; }); };
    find.addEventListener('input',function(){ S.pnQ=find.value; filter(); }); filter();
  }
  var pnRoot=null;
  function drawPn(){ if(!pnRoot) return; D=data(); pnRoot.replaceChildren(pnCard()); }

  /* the Daily Reminder sits in its own Settings card */
  function drawRem(){ if(!remRoot) return; D=data(); var c=remCard(), old=remRoot.firstChild; if(!old||old.outerHTML!==c.outerHTML) remRoot.replaceChildren(c); }
  function draw(){
    drawRem(); if(!root) return; D=data();
    var old0=root.firstChild; if(S.view==='role'&&old0&&old0.getAttribute('data-view')==='role') return;
    var wrap=el('div','display:flex;flex-direction:column;gap:10px'), top=el('div','display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px'); wrap.setAttribute('data-view',S.view);
    top.append(pill('Give Access',S.view==='give',function(){ S.view='give'; draw(); }),pill('Check A Person',S.view==='check',function(){ S.view='check'; draw(); }),pill('Role Rules',S.view==='role',function(){ if(S.view==='role') return; S.view='role'; S.rp=H.rolePanel(); draw(); }));
    wrap.append(top);
    if(S.view==='check') wrap.append(checkCard());
    else if(S.view==='role') wrap.append(S.rp);
    else {
      wrap.append(whoCard()); var ps=S.mode?picked():[];
      if(ps.length) wrap.append(whatCard(ps),saveCard(ps));
      var n=el('div','font-size:13px;font-weight:800;text-align:center;color:var(--ink,#111)',S.note); n.setAttribute('aria-live','polite'); wrap.append(n);
      if(S.undo.length) wrap.append(pill('Undo Last Save',false,undo));
    }
    if(S.view!=='role') wrap.append(el('div','font-size:12px;opacity:.75;color:var(--ink,#111)','Owner always has full access. Nothing changes until you tap Save Access.'));
    /* swap in one step and only when something differs, so the page never shrinks and the scroll stays put */
    var old=root.firstChild, was=old&&old.querySelector('[data-list]'), top0=was?was.scrollTop:0, at={}; if(old) old.querySelectorAll('[data-plist]').forEach(function(x){ at[x.getAttribute('data-plist')]=x.scrollTop; }); if(!old||old.outerHTML!==wrap.outerHTML){ root.replaceChildren(wrap); var is=wrap.querySelector('[data-list]'); if(is) is.scrollTop=top0; wrap.querySelectorAll('[data-plist]').forEach(function(x){ x.scrollTop=at[x.getAttribute('data-plist')]||0; }); }
  }
  return { mount:function(r){ root=r; draw(); }, mountRem:function(r){ remRoot=r; drawRem(); }, mountPn:function(r){ pnRoot=r; drawPn(); }, refresh:draw, featRows:featRows, setAppFor:setAppFor };
};
