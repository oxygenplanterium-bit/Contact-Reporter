/* Settings -> Access: choose who, then tap Hide / View / Edit. window.AccessScreen(H) returns {mount(root)}.
   It only writes the access settings the app already has, and only for what is tapped; nothing changes by opening it. */
window.AccessScreen=function(H){
  var S={who:'cp',person:'',sel:null,open:{},undo:[],note:'',busy:false}, root=null;
  var APPS=[['cr','Contact Reporter'],['at','Attendance Tracker'],['mes','Meeting Enrollment System'],['dc','My Digital Card'],['gt','Growth Tracker'],['rt','Renewal Tracker'],['gg','Go Green'],['dn','Dance Card']];
  var LIVE_APPS=['cr','at','mes','dc'], ATS=[['tw','This Week'],['hi','History'],['su','Summary'],['me','Medical']];
  /* Contact Reporter permissions that are on or off: v = it is for seeing, e = it is for changing */
  var PERMS=[['cts','All Contacts','v'],['logs','All Call Logs','v'],['grp','Group Call Logs Report','v'],['sum','Daily And Weekly Summary','v'],['dash','Dashboard','v'],['rep','Download Full Report','v'],['frm','Received Forms','v'],['both','View Both Chapters','v'],
    ['cadd','Add Contacts','e'],['cimp','Import Contacts','e'],['casg','Assign Contacts','e'],['tgasg','Assign Contacts By Tag','e'],['cats','Edit Categories','e'],['pdf','Add PDF Or JPG Files','e'],['apr','Approve New Users','e'],['shts','Sheets','e']];
  var LATER={cr:['Home','Today Card','My Conversion','Contacts Conversion','Contacts','Call Log','Prospects','Activity Alerts'],
    mes:['Meeting Requests','Interview Forms','Regional List','MES Coordinators'],dc:['My Card','Cards And NFC'],
    gt:['Growth Tracker','Power Teams','Visitor Tracker','Summary And Targets'],rt:['Renewal Tracker','Due List','Follow-Ups','Summary'],
    gg:['Go Green','Scorecard','Action Plan','Summary And Targets'],dn:['Dance Card','Schedule','GAINS Profile','Summary']};
  var GROUPS=[['all','Everyone'],['su','SuperUsers'],['cp','Captains'],['us','Users'],['co','Coordinators'],['ch','Chapters']];
  var WORD=['Hide','View','Edit'];
  /* !important: the app's own card and button colours must not paint over these */
  function paint(x,css){ x.style.cssText=css.split(';').filter(Boolean).map(function(d){ return d+' !important'; }).join(';'); }
  function el(t,css,text){ var x=document.createElement(t); if(css) paint(x,css); if(text!=null) x.textContent=text; return x; }
  function button(text,css,fn){ var b=el('button',css,text); b.type='button'; if(fn) b.addEventListener('click',fn); return b; }
  function inGroup(p,g){ return g==='all'||(g==='co'?p.co.length>0:p.g===g); }
  /* S.person is the value picked in the drop-down; S.sel is its {n, login}. login is '' when that person has no app login */
  function chosen(){ var all=H.people();
    if(S.who==='ch'){ var ids={}; H.chapters().forEach(function(c){ if(!S.person||'ch:'+c.id===S.person) c.ids.forEach(function(i){ ids[i]=1; }); }); return all.filter(function(p){ return ids[p.id]; }); }
    if(!S.person) return all.filter(function(p){ return inGroup(p,S.who); }); return all.filter(function(p){ return p.id===S.sel.login; }); }
  /* the drop-down follows the chip above it, names only, like Referred By */
  function oneList(){
    var all=H.people(), cts=H.contacts(), name={}, out;
    cts.forEach(function(c){ if(c.login&&!name[c.login]) name[c.login]=c.n; });
    var asLogin=function(p){ return {id:p.id,n:name[p.id]||p.n,login:p.id}; };
    if(S.who==='ch') return H.chapters().map(function(c){ return {id:'ch:'+c.id,n:c.n}; }).sort(function(a,b){ return a.n.localeCompare(b.n); });
    if(S.who==='all'){ out=cts.map(function(c){ return {id:'ct:'+c.id,n:c.n,login:c.login}; }).concat(all.filter(function(p){ return !name[p.id]; }).map(asLogin)); }
    else if(S.who==='co'){ out=H.coordinators(); }
    else out=all.filter(function(p){ return inGroup(p,S.who); }).map(asLogin);
    return out.sort(function(a,b){ return String(a.n).localeCompare(String(b.n)); });
  }
  function whoName(){ if(S.person) return S.sel.n; return GROUPS.filter(function(g){ return g[0]===S.who; })[0][1]; }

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
  /* what one tap changes */
  function plan(scope,v){
    if(scope==='all') return LIVE_APPS.reduce(function(o,a){ var x=plan(a,v); Object.keys(x).forEach(function(k){ o[k]=x[k]; }); return o; },{});
    if(scope==='at'){ var o={at:v}; if(v>0) ATS.forEach(function(x){ o[x[0]]=v; }); return o; }
    var r={}; r[scope]=v; return r;
  }
  async function apply(scope,v,label){
    if(S.busy) return; var ps=chosen(); if(!ps.length){ H.toast('Nobody in '+whoName()+' yet.'); return; }
    if(ps.length>1&&!window.confirm(WORD[v]+' '+label+' for '+ps.length+' people ('+whoName()+')?')) return;
    var p=plan(scope,v); if(p.dc!==undefined&&!H.dcOn()){ delete p.dc; } if(!Object.keys(p).length){ H.toast('My Digital Card is switched off for everyone.'); return; }
    var changes=ps.map(function(x){ var c={id:x.id,ppl:{},ac:{},dc:undefined,had:!!(H.accCfg().ppl||{})[x.id]}, o=(H.accCfg().ppl||{})[x.id]||{};
      Object.keys(p).forEach(function(k){ if(k.indexOf('perm:')===0){ var n=k.slice(5); c.ac[n]={to:p[k]>0?true:null,from:x.ac[n]===true?true:null}; }
        else { c.ppl[k]={to:p[k],from:o[k]===undefined?null:o[k]}; if(k==='dc') c.dc={to:p[k]>0,from:x.dc===undefined?null:x.dc}; } });
      return c; });
    S.busy=true; var ok=await H.write(changes,'to'); S.busy=false;
    if(ok){ S.undo.push(changes); S.note=WORD[v]+' set for '+whoName()+' in '+label+'.'; } else S.note='Not saved. Check your internet.';
    draw();
  }
  async function undo(){ if(S.busy||!S.undo.length) return; S.busy=true; var c=S.undo[S.undo.length-1], ok=c.pd?await H.savePdef(c.pd.from):await H.write(c,'from'); S.busy=false; if(ok){ S.undo.pop(); S.note='Last change undone.'; } else S.note='Not saved. Check your internet.'; draw(); }

  function seg(scope,label,keys,allow){
    var ps=chosen(), st=allow.length&&ps.length?stateOf(keys,ps):null, g=el('div','display:flex;gap:3px;flex:none'); g.setAttribute('role','group'); g.setAttribute('aria-label',label+' for '+whoName());
    [0,1,2].forEach(function(v){ var on=st===v, col=v===0?'#8A2A1C':'#1F4D36', can=allow.indexOf(v)>=0&&!(S.person&&!ps.length);
      var b=button(WORD[v],'width:42px;min-height:36px;height:36px;padding:0;margin:0;border-radius:8px;font:800 12px system-ui,sans-serif;border:1px solid '+col+';background:'+(on?col:'#ffffff')+';color:'+(on?'#ffffff':col)+';opacity:'+(can?1:.3),can?function(){ apply(scope,v,label); }:null);
      b.disabled=!can; b.setAttribute('aria-pressed',on?'true':'false'); g.append(b); });
    return {el:g,mixed:st==='mixed'};
  }
  function row(scope,label,keys,allow,sub,indent){
    var r=el('div','display:flex;align-items:center;gap:6px;border-top:1px solid var(--line,#ccc);padding:4px 8px 4px '+(indent?28:12)+'px'), t=el('span','flex:1;min-width:0;display:flex;flex-direction:column;color:var(--ink,#111)'), s=seg(scope,label,keys,allow);
    t.append(el('span','font-size:13px;font-weight:700',label)); var note=sub||(s.mixed?'Mixed':''); if(note) t.append(el('span','font-size:11px;opacity:.75',note));
    r.append(t,s.el); return r;
  }
  function chip(text,on,fn){ var b=button(text,'min-height:36px;height:36px;margin:0;padding:0 11px;border-radius:18px;border:2px solid #1F4D36;font:800 13px system-ui,sans-serif;background:'+(on?'#1F4D36':'#ffffff')+';color:'+(on?'#F4EBD0':'#1F4D36'),fn); b.setAttribute('aria-pressed',on?'true':'false'); return b; }
  function picker(label,first,list,value,fn){ var s=el('select','width:100%;min-height:40px;margin:0'); s.setAttribute('aria-label',label); var o=el('option',null,first); o.value=''; s.append(o); list.forEach(function(p){ var x=el('option',null,p.n); x.value=p.id; s.append(x); }); s.value=value||''; s.addEventListener('change',function(){ fn(s.value); }); return s; }

  /* Add Prospect row: View = sees new prospects, Hide = does not. Kept in the same setting the Add Prospect form reads (pdef) */
  var PG=['su','cp','us','co'];
  function covered(p,d){ return !!((d.su&&p.g==='su')||(d.cp&&p.g==='cp')||(d.us&&p.g==='us')||(d.co&&p.co.length)); }
  function sees(p,d){ return !(d.x&&d.x[p.id])&&(!!(d.u&&d.u[p.id])||covered(p,d)); }
  /* the group switches behind the chosen chip; none for one person or for chapters */
  function flags(){ return S.person||S.who==='ch'?[]:S.who==='all'?PG:[S.who]; }
  async function applyPros(v){
    if(S.busy) return; var ps=chosen(), f=flags(), d=H.pdef(); if(!ps.length&&!f.length){ H.toast('Nobody in '+whoName()+' yet.'); return; }
    if(ps.length>1&&!window.confirm(WORD[v]+' Add Prospect for '+ps.length+' people ('+whoName()+')?')) return;
    var to={u:{},x:{}}, from={u:{},x:{}}, next=Object.assign({},d);
    var set=function(m,id,val){ var cur=d[m]&&d[m][id]?true:null; if(cur!==val){ to[m][id]=val; from[m][id]=cur; } };
    f.forEach(function(k){ var cur=d[k]?true:null, val=v?true:null; next[k]=val; if(cur!==val){ to[k]=val; from[k]=cur; } });
    ps.forEach(function(p){ if(v){ if(!f.length) set('u',p.id,true); set('x',p.id,null); } else { set('u',p.id,null); set('x',p.id,covered(p,next)?true:null); } });
    S.busy=true; var ok=await H.savePdef(to); S.busy=false;
    if(ok){ S.undo.push({pd:{to:to,from:from}}); S.note=WORD[v]+' set for '+whoName()+' in Add Prospect.'; } else S.note='Not saved. Check your internet.';
    draw();
  }
  function prosRow(){
    var d=H.pdef(), ps=chosen(), f=flags(), seen=[];
    (ps.length?ps.map(function(p){ return sees(p,d)?1:0; }):f.map(function(k){ return d[k]?1:0; })).forEach(function(v){ if(seen.indexOf(v)<0) seen.push(v); });
    var st=seen.length===1?seen[0]:null, r=el('div','display:flex;align-items:center;gap:6px;border-top:1px solid var(--line,#ccc);padding:4px 8px 4px 12px'), t=el('span','flex:1;min-width:0;display:flex;flex-direction:column;color:var(--ink,#111)'), g=el('div','display:flex;gap:3px;flex:none');
    g.setAttribute('role','group'); g.setAttribute('aria-label','Add Prospect for '+whoName());
    [0,1,2].forEach(function(v){ var on=st===v, col=v===0?'#8A2A1C':'#1F4D36', can=v<2&&!(S.person&&!ps.length);
      var b=button(WORD[v],'width:42px;min-height:36px;height:36px;padding:0;margin:0;border-radius:8px;font:800 12px system-ui,sans-serif;border:1px solid '+col+';background:'+(on?col:'#ffffff')+';color:'+(on?'#ffffff':col)+';opacity:'+(can?1:.3),can?function(){ applyPros(v); }:null);
      b.disabled=!can; b.setAttribute('aria-pressed',on?'true':'false'); g.append(b); });
    t.append(el('span','font-size:13px;font-weight:700','Add Prospect'),el('span','font-size:11px;opacity:.75',(seen.length>1?'Mixed \u00b7 ':'')+'View = sees new prospects'));
    r.append(t,g); return r;
  }

  function draw(){
    if(!root) return;
    var wrap=el('div','display:flex;flex-direction:column;gap:8px'), top=el('div','display:flex;flex-direction:column;gap:6px;padding-bottom:8px;border-bottom:2px solid #1F4D36');
    top.append(el('b','font-size:16px;color:var(--ink,#111)','1. Choose Who'));
    var chips=el('div','display:flex;flex-wrap:wrap;gap:5px'); GROUPS.forEach(function(g){ chips.append(chip(g[1],!S.person&&S.who===g[0],function(){ S.who=g[0]; S.person=''; S.note=''; draw(); })); }); top.append(chips);
    var ol=oneList(); top.append(picker(S.who==='ch'?'Or choose one chapter':'Or choose one person',S.who==='ch'?'Or One Chapter':'Or One Person',ol,S.person,function(id){ S.person=id; S.sel=ol.filter(function(x){ return x.id===id; })[0]||null; S.note=''; draw(); }));
    var nl=el('div','display:flex;align-items:center;justify-content:space-between;gap:8px'), n=el('span','font-size:12px;color:var(--ink,#111)',S.note||(S.person&&!chosen().length?(S.who==='ch'?'Nobody in '+whoName()+' has an app login yet.':whoName()+' has no app login yet, so access cannot be set.'):'Buttons below apply to '+whoName()+' ('+chosen().length+').')); n.setAttribute('aria-live','polite'); nl.append(n);
    if(S.undo.length) nl.append(button('Undo','flex:none;min-height:34px;margin:0;padding:0 12px;border-radius:9px;border:2px solid #1F4D36;background:#ffffff;color:#1F4D36;font:800 13px system-ui,sans-serif',undo)); top.append(nl); wrap.append(top);
    wrap.append(el('b','font-size:15px;color:var(--ink,#111)','2. Tap Hide, View Or Edit'));
    var allKeys=['cr','at','mes'].concat(H.dcOn()?['dc']:[]), ab=el('div','display:flex;align-items:center;justify-content:space-between;gap:6px;background:#1F4D36;color:#F4EBD0;border-radius:12px;padding:8px 8px 8px 12px'), at=el('span','display:flex;flex-direction:column'), as=seg('all','All Apps',allKeys,[0,1,2]), w=el('div','background:#ffffff;border-radius:10px;padding:3px'); w.append(as.el); at.append(el('b','font-size:15px;color:#F4EBD0','All Apps'),el('span','font-size:11px;color:#F4EBD0',as.mixed?'Mixed':'One tap for all apps')); ab.append(at,w); wrap.append(ab);
    APPS.forEach(function(a){
      var k=a[0], live=LIVE_APPS.indexOf(k)>=0, off=k==='dc'&&!H.dcOn(), sec=el('section','border:1px solid #1F4D36;border-radius:12px;overflow:hidden'), hd=el('div','display:flex;align-items:center;gap:6px;background:#F4EBD0;padding:4px 8px 4px 4px'), open=!!S.open[k];
      var t=button('','flex:1;min-width:0;min-height:42px;margin:0;display:flex;align-items:center;gap:6px;text-align:left;border:0;background:transparent;color:#1F4D36;padding:0 4px;font:inherit',function(){ S.open[k]=!open; draw(); }); t.setAttribute('aria-expanded',String(open));
      var s=seg(k,a[1],[k],live&&!off?[0,1,2]:[]), tx=el('span','display:flex;flex-direction:column'); tx.append(el('b','font-size:14px;color:#1F4D36',a[1]));
      var note=!live?'Owner only for now':off?'Switched off':s.mixed?'Mixed':''; if(note) tx.append(el('span','font-size:11px;color:#1F4D36',note));
      t.append(el('span','width:14px;color:#1F4D36',open?'\u25bc':'\u25b6'),tx); hd.append(t,s.el); sec.append(hd);
      if(open){
        if(k==='at') ATS.forEach(function(x){ sec.append(row(x[0],x[1],[x[0]],[0,1,2])); });
        if(k==='cr') PERMS.forEach(function(x){ var key='perm:'+x[0]; sec.append(row(key,x[1],[key],x[2]==='e'?[0,2]:[0,1])); });
        (LATER[k]||[]).forEach(function(n){ sec.append(row('',n,[],[],'Coming later')); });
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
