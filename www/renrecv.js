/* Renewal Tracker: Received Forms. The Owner (Renewal Coordinator) picks two committee members and the Growth DC for each member whose
   forms came in; each of them opens RF-2 inside their own app, signs and ticks Submit. Kept in cr/rfx/<sheet id>_<member id>. */
(function(){
  var NAMES={rf1:'Renewal Form - 1 (Assessment)',rf2:'Renewal Form - 2 (Self Appraisal)'}, TITLE={c1:'Committee Member 1',c2:'Committee Member 2',dc:'Growth DC'};
  function el(t,c,x){ var e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; }
  function css(){ if(document.getElementById('rxCss')) return; var s=el('style'); s.id='rxCss';
    s.textContent='.rx{display:flex;flex-direction:column;gap:8px}.rx-c{border:1px solid var(--line,#ddd);border-radius:14px;padding:10px 12px;background:var(--card,#fff);display:flex;flex-direction:column;gap:8px;min-width:0}.rx-h{font-size:1rem;font-weight:700;margin:6px 2px 0}.rx-m{font-size:.8rem;opacity:.72}'
    +'.rx-s{display:flex;gap:8px;align-items:center;justify-content:space-between;border:1px solid var(--line,#ddd);border-radius:10px;padding:6px 10px;font-weight:700;font-size:.85rem}.rx-s span{min-width:0;overflow-wrap:anywhere}html body .rx .rx-s .btn{width:auto!important;flex:none;min-height:36px!important;margin:0!important}'
    +'.rx-f{display:flex;flex-direction:column;gap:4px;font-weight:700;font-size:.8rem}.rx-f select{width:100%;min-height:48px;font-size:1rem;border-radius:12px;padding:6px 8px;box-sizing:border-box}html body .rx .btn{width:100%;min-height:48px!important;box-sizing:border-box;white-space:normal}#rxHome.rx{display:flex!important;margin:8px 0}html body .rx .btn.rx-off{opacity:.55;background:#D5D9D6!important;color:#3f4a44!important;border-color:#B9C0BB!important;box-shadow:none!important}';
    document.head.append(s); }
  function card(){ var c=el('div','rx-c'); for(var i=0;i<arguments.length;i++) if(arguments[i]) c.append(arguments[i]); return c; }
  function btn(t,f,c){ var b=el('button','btn small'+(c?' '+c:''),t); b.type='button'; b.onclick=f; return b; }
  function line(t){ return el('div','rx-m',t); }
  function fd(k){ var p=String(k||'').split('-'), d=new Date(+p[0],p[1]-1,+p[2]); return isNaN(d.getTime())?String(k||''):d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}); }
  var copy=function(o){ return JSON.parse(JSON.stringify(o||{})); };
  var has=function(c,f){ return !!(c&&c[f]&&c[f][f==='rf1'?'sig':'rms']); };
  function slot(c,k,remove){ var n=(c.who&&c.who[k]&&c.who[k].n)||'', done=!!(c.sub&&c.sub[k]), r=el('div','rx-s');
    r.append(el('span','',TITLE[k]+': '+(n?n+(done?' \u2022 Submitted \u2713':' \u2022 Submit Pending'):'Empty')));
    if(n&&remove){ var x=btn('Remove',function(){ if(done&&x.textContent!=='Tap Again To Remove'){ x.textContent='Tap Again To Remove'; return; } remove(k); }); r.append(x); } return r; }
  /* open one form. base is what the form holds now; the changed answers are what gets saved */
  function open(host,c,f,key,role,extra){
    var d=copy(c[f]), was=copy(d), uid='rx-'+role+'-'+key;
    try{ localStorage.setItem('crRR|'+uid+'|'+f,JSON.stringify(d)); }catch(e){ host.toast('This Phone Is Out Of Space For The Form'); return; }
    var def=null; try{ def=JSON.parse(JSON.parse(c.defs||'{}')[f]); }catch(e){}
    window.RRForms.set(f,def||host.def(f));
    var h={ uid:function(){ return uid; }, save:function(bytes,name,share){ return host.save(bytes,name,share); }, role:role, ticks:(c.sub||{})[f==='rf1'?'rf1':'rf2']||{} };
    var changed=function(D){ var p={}; Object.keys(D).forEach(function(k){ if(D[k]!==was[k]) p[k]=D[k]; }); Object.keys(was).forEach(function(k){ if(!(k in D)) p[k]=null; }); return p; };
    for(var k in extra) h[k]=k==='submit'?function(D){ extra.submit(changed(D)); }:extra[k];
    window.RRForms.open(f,h);
    var x=document.getElementById('dlgRR'); if(x&&extra.closed) x.addEventListener('close',function(){ var D=null; try{ D=JSON.parse(localStorage.getItem('crRR|'+uid+'|'+f)); }catch(e){} try{ localStorage.removeItem('crRR|'+uid+'|'+f); }catch(e){} if(D) extra.closed(changed(D)); });
  }
  /* what the form's tick boxes show: the member's box comes from the form itself, the others from the case */
  function ticks(c,f){ var s=c.sub||{}, t={m:has(c,f)?1:0}; if(f==='rf2') ['c1','c2','dc'].forEach(function(k){ t[k]=s[k]?1:0; }); return t; }
  function withTicks(c,f){ var o=Object.assign({},c,{sub:{}}); o.sub[f]=ticks(c,f); return o; }

  /* ---- the Owner's side, on the Summary tab ---- */
  window.RenRecv=function(C){
    var H=C.H, S=C.S, cases={}, loaded='', loadedAt=0, ready=null, busy=false;
    var host={ toast:function(t){ H.toast(t); }, save:function(b,n,s){ return H.pdfSave(b,n,s); }, def:function(f){ try{ return JSON.parse(JSON.parse(H.rfDefs())[f]); }catch(e){ return null; } } };
    var key=function(mid){ return S.sid+'_'+mid; };
    /* everyone on the chapter's Coordinators list, once each */
    function people(){ var sh=C.sheet(), out=[], seen={}; (Array.isArray(sh.rl)?sh.rl:[]).forEach(function(r){ (r.m||[]).forEach(function(p){ if(!p.n) return; var k=p.u||p.n; if(seen[k]){ if(r.k==='gd') seen[k].gd=1; return; } out.push(seen[k]={id:k,u:p.u||'',n:p.n,role:r.n,gd:r.k==='gd'?1:0}); }); }); return out; }
    async function load(force){ var sid=S.sid; if(busy||(!force&&loaded===sid&&Date.now()-loadedAt<30000)) return; busy=true;
      try{ var a=await Promise.all([H.list('cr/rfx/'),H.rfAccessReady()]); cases=a[0]||{}; ready=a[1]; }catch(e){} loaded=sid; loadedAt=Date.now(); busy=false; C.redraw(); }
    async function put(mid,patch,msg){ var k=key(mid), ok=false; try{ ok=await H.put('cr/rfx/'+k,patch,{}); }catch(e){}
      if(!ok){ H.toast(window.crPreview?'View only: nothing is saved.':'Not saved. Check your internet and try again.'); return false; }
      cases[k]=merge(cases[k],patch); if(msg) H.toast(msg); C.redraw(); return true; }
    function merge(a,b){ var r=Object.assign({},a||{}); Object.keys(b).forEach(function(k){ var v=b[k]; if(v===null) delete r[k]; else if(v&&typeof v==='object'&&!Array.isArray(v)) r[k]=merge(r[k]&&typeof r[k]==='object'?r[k]:{},v); else r[k]=v; }); return r; }
    /* bring the case up to date with what the member last sent; returns the patch, or null when nothing is new */
    function fresh(m,g,c){ var p={}, any=false, due=((C.rec(m.id).rg)||{}).due||C.rec(m.id).due||'';
      ['rf1','rf2'].forEach(function(f){ var F=g&&g[f]; if(!F||!F[f==='rf1'?'sig':'rms']) return; var at=F._sub||g.at, mark=f==='rf1'?'at1':'at2'; if(c&&c[mark]>=at) return;
        any=true; p[mark]=at; var v=copy(F); delete v._sub; delete v._bni;
        if(f==='rf2'){ ['c1','c2','dc'].forEach(function(k){ v[k+'s']=null; if(c&&c.who&&c.who[k]) v[k+'n']=c.who[k].n; else v[k+'n']=null; }); v.dcc=null; p.sub={c1:null,c2:null,dc:null}; }
        p[f]=v; });
      if(!c){ if(!any) return null; Object.assign(p,{sid:S.sid,mid:m.id,who:{},sub:{}}); }
      var d=H.rfDefs(), want={n:m.n,ch:C.sheet().n||'',due:due,defs:d};
      Object.keys(want).forEach(function(k){ if(!c||c[k]!==want[k]){ if(any||c){ p[k]=want[k]; any=true; } } });
      return any?p:null; }
    function strip(o){ if(!o||typeof o!=='object'||Array.isArray(o)) return o; var r={}; Object.keys(o).forEach(function(k){ if(o[k]!==null) r[k]=strip(o[k]); }); return r; }
    var syncing={};
    function sync(m,g){ var k=key(m.id), c=cases[k], p=fresh(m,g,c);
      /* the chapter's Growth DC is chosen at once, unless the Owner took them off */
      var dc=people().filter(function(x){ return x.gd&&x.u; })[0], cur=c||(p&&strip(p));
      if(dc&&cur&&!(cur.who&&cur.who.dc)&&!cur.dcOff&&!['c1','c2'].some(function(s){ return cur.who&&cur.who[s]&&cur.who[s].u===dc.u; })){ p=p||{}; p.who=Object.assign({},p.who,{dc:{u:dc.u,n:dc.n}}); if(cur.rf2||p.rf2){ p.rf2=Object.assign({},p.rf2,{dcn:dc.n}); } }
      if(!p||syncing[k]||window.crPreview) return; syncing[k]=1; put(m.id,c?p:strip(p)).then(function(){ setTimeout(function(){ delete syncing[k]; },5000); }); }
    function who(m,k,person){ var c=cases[key(m.id)], o={who:{},sub:{},rf2:{}};
      o.who[k]=person?{u:person.u,n:person.n}:null; o.sub[k]=null; o.rf2[k+'n']=person?person.n:null; o.rf2[k+'s']=null;
      if(k==='dc'){ o.rf2.dcc=null; o.dcOff=person?null:1; }
      put(m.id,o,person?person.n+' Is Now '+(k==='dc'?'The Growth DC':TITLE[k]):'Removed'); }
    function drop(label,first,list,val,off,fn){ var l=el('label','rx-f',label), s=el('select'), o=el('option','',first); o.value=''; s.append(o);
      list.forEach(function(x){ var e=el('option','',x.n+' \u2022 '+x.role+(x.u?'':' (No App Login)')); e.value=x.id; if(!x.u) e.disabled=true; s.append(e); });
      s.value=val; s.disabled=off; s.onchange=function(){ var p=list.filter(function(x){ return x.id===s.value; })[0]; s.blur(); fn(p); }; l.append(s); return l; }
    function view(m,f){ var k=key(m.id), c=cases[k]; if(!c||!c[f]){ H.toast('That Form Has Not Been Received Yet'); return; }
      open(host,withTicks(c,f),f,k,'rc',{closed:function(p){ if(!Object.keys(p).length) return; var o={}; o[f]=p; put(m.id,o,'Saved'); }}); }
    function received(m,g){ var c=cases[key(m.id)]; var w=card(el('b','',m.n),line((c&&c.due?'Renewal Due '+fd(c.due)+' \u2022 ':'')+'Forms Received'));
      if(!ready){ w.append(line('Run the Renewal Access script once in Supabase to share these forms.')); return w; }
      if(!c){ w.append(line('Getting The Forms Ready...')); return w; }
      var W=c.who||{}, P=people(), taken=function(x,but){ return ['c1','c2','dc'].some(function(k){ return k!==but&&W[k]&&W[k].u===x.u&&x.u; }); };
      ['c1','c2','dc'].forEach(function(k){ w.append(slot(c,k,function(k){ who(m,k,null); })); });
      var next=!W.c1?'c1':!W.c2?'c2':'';
      if(!has(c,'rf2')) w.append(line('Coordinators can be chosen once Renewal Form - 2 is received.'));
      else{ w.append(drop('Committee Members',next?'Select A Coordinator':'Both Committee Members Are Filled',P.filter(function(x){ return !taken(x); }),'',!next,function(p){ if(p) who(m,next,p); }));
        var cur=W.dc?P.filter(function(x){ return x.u===W.dc.u; })[0]:null;
        w.append(drop('Growth DC','Select The Growth DC',P.filter(function(x){ return !taken(x,'dc'); }),cur?cur.id:'',false,function(p){ who(m,'dc',p||null); })); }
      if(!P.length) w.append(line('No coordinators yet. Add them under Coordinators in Attendance Tracker.'));
      ['rf1','rf2'].forEach(function(f){ var b=btn('View / Edit '+NAMES[f],function(){ view(m,f); }); if(!has(c,f)){ b.disabled=true; b.className+=' rx-off'; } w.append(b); });
      return w; }
    /* got(id) is what the member sent through the link */
    function show(r,got){ css(); load();
      var box=el('div','rx'); box.append(el('div','rx-h','Received Forms'));
      var list=C.members().map(function(m){ return {m:m,g:got(m.id),c:cases[key(m.id)]}; }).filter(function(x){ var g=x.g; return x.c||(g&&((g.rf1&&g.rf1.sig)||(g.rf2&&g.rf2.rms))); });
      if(loaded===S.sid) list.forEach(function(x){ if(ready) sync(x.m,x.g); });
      list.forEach(function(x){ box.append(received(x.m,x.g)); });
      if(!list.length) box.append(card(line('No forms have been received yet.')));
      box.append(btn('Check Again',function(){ loaded=''; if(C.reload) C.reload(); load(true); }));
      r.append(box); }
    return { reset:function(){ cases={}; loaded=''; loadedAt=0; }, show:show, view:function(m,f,g){ css(); (async function(){ if(loaded!==S.sid) await load(true); var c=cases[key(m.id)], p=fresh(m,g,c);
          if(p&&ready&&!window.crPreview) await put(m.id,c?p:strip(p));
          if(cases[key(m.id)]) view(m,f); else { var v={sid:S.sid,defs:H.rfDefs(),sub:{}}; v[f]=g&&g[f]; open(host,withTicks(v,f),f,key(m.id),'rc',{closed:function(){}}); } })(); },
      reset:function(){ loaded=''; } };
  };

  /* ---- the committee member's and Growth DC's side, on their own app ---- */
  var mine=null, mineAt=0, mineFor='', asking=false;
  function paint(box,host){ box.textContent=''; if(!mine||!mine.length){ box.className=''; return; } css(); box.className='rx'; box.append(el('div','rx-h','Received Forms'));
    mine.forEach(function(c){ var k=c.slot, done=!!(c.sub&&c.sub[k]), me=(c.who&&c.who[k])||{};
      var w=card(el('b','',c.n),line((c.ch?c.ch+' \u2022 ':'')+'Renewal Due '+fd(c.due)+' \u2022 You Are '+(k==='dc'?'The Growth DC':TITLE[k])),slot(c,k));
      var one=btn('View '+NAMES.rf1,function(){ open(host,withTicks(c,'rf1'),'rf1',c.key,'view',{}); });
      if(k!=='c1'||!has(c,'rf1')){ one.disabled=true; one.className+=' rx-off'; }
      w.append(one,btn((done?'View ':'Open ')+NAMES.rf2,function(){
        var o=Object.assign({},c,{sub:{rf2:ticks(c,'rf2')}});
        open(host,o,'rf2',c.key,done?'view':k,{ need:k==='dc'?[['dcc','Comments'],['dcs','Signature']]:[[k+'s','Signature']], submit:async function(p){
          var r=''; try{ r=await host.rpc('rf_submit',{p_key:c.key,p_patch:p}); }catch(e){}
          if(r==='ok'){ host.toast('Submitted. Thank You.'); c.sub=Object.assign({},c.sub); c.sub[k]=Date.now(); c.rf2=Object.assign({},c.rf2,p); }
          else host.toast(r==='done'?'This Was Already Submitted.':r==='need'?'Please Add Your Signature Before Submitting.':'Not Submitted. Check Your Internet And Try Again.');
          mineAt=0; paint(box,host); } }); },done?'':'primary'));
      box.append(w); }); }
  window.RenMine=function(box,host){
    if(mineFor!==host.uid){ mineFor=host.uid; mine=null; mineAt=0; }
    paint(box,host);
    if(!asking&&Date.now()-mineAt>30000){ asking=true; host.rpc('rf_mine',{}).then(function(l){ asking=false; mineAt=Date.now(); var was=JSON.stringify(mine); mine=Array.isArray(l)?l:[]; if(JSON.stringify(mine)!==was&&box.isConnected) paint(box,host); else if(!box.isConnected&&JSON.stringify(mine)!==was&&host.redraw) host.redraw(); },function(){ asking=false; mineAt=Date.now(); }); } };
})();
