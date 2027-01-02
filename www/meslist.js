/* MES: the Regional Office list (Excel) turned into messages for each coordinator and each member. */
(function(){
  var ROLES=[['pr','President',1],['mt','Mentor Coordinator',2],['vp','Vice President',3],['ga','Growth Ambassador',4],['me','MES Coordinator',5],['rn','Renewal Coordinator',6],['gd','Growth DC',7]];
  var tidy=function(s){ return String(s==null?'':s).replace(/\s+/g,' ').trim(); };
  var same=function(s){ return tidy(s).toLowerCase().replace(/[.\s]+/g,' ').trim(); };

  /* ---- reading the Excel file, merged cells included ---- */
  async function unzip(buf){
    var v=new DataView(buf), u=new Uint8Array(buf), e=-1, i, out={}, td=new TextDecoder();
    for(i=u.length-22;i>=0&&i>u.length-70000;i--) if(v.getUint32(i,true)===0x06054b50){ e=i; break; }
    if(e<0) throw new Error('zip');
    var n=v.getUint16(e+10,true), p=v.getUint32(e+16,true);
    for(i=0;i<n;i++){ var meth=v.getUint16(p+10,true), size=v.getUint32(p+20,true), nl=v.getUint16(p+28,true), xl=v.getUint16(p+30,true), cl=v.getUint16(p+32,true), off=v.getUint32(p+42,true), name=td.decode(u.subarray(p+46,p+46+nl));
      p+=46+nl+xl+cl; if(!/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(name)) continue;
      var at=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true), raw=u.subarray(at,at+size);
      out[name]=meth===0?td.decode(raw):td.decode(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
    return out;
  }
  function cellAt(ref){ var m=/^([A-Z]+)(\d+)$/.exec(ref||''); if(!m) return null; var c=0; for(var i=0;i<m[1].length;i++) c=c*26+m[1].charCodeAt(i)-64; return {r:+m[2]-1,c:c-1}; }
  async function grid(buf){
    var z=await unzip(buf), P=new DOMParser(), all=function(n,t){ return Array.prototype.slice.call(n.getElementsByTagName(t)); };
    var ss=z['xl/sharedStrings.xml']?all(P.parseFromString(z['xl/sharedStrings.xml'],'text/xml'),'si').map(function(si){ return all(si,'t').map(function(t){ return t.textContent; }).join(''); }):[];
    var key=Object.keys(z).filter(function(k){ return /worksheets/.test(k); }).sort(function(a,b){ return a.length-b.length||a.localeCompare(b); })[0]; if(!key) throw new Error('sheet');
    var doc=P.parseFromString(z[key],'text/xml'), g=[];
    all(doc,'c').forEach(function(c){ var at=cellAt(c.getAttribute('r')); if(!at||at.r>2000) return; var t=c.getAttribute('t'), v=c.getElementsByTagName('v')[0], s=v?v.textContent:'';
      if(t==='s') s=ss[+s]||''; else if(t==='inlineStr') s=all(c,'t').map(function(x){ return x.textContent; }).join('');
      (g[at.r]=g[at.r]||[])[at.c]=tidy(s); });
    all(doc,'mergeCell').forEach(function(m){ var p=String(m.getAttribute('ref')||'').split(':'), a=cellAt(p[0]), b=cellAt(p[1]); if(!a||!b||b.r>2000) return; var val=(g[a.r]||[])[a.c]||'';
      for(var r=a.r;r<=b.r;r++) for(var c=a.c;c<=b.c;c++){ g[r]=g[r]||[]; if(!g[r][c]) g[r][c]=val; } });
    return g;
  }
  function readList(g){
    var h=-1, nc=-1, rc=-1, title='';
    for(var r=0;r<g.length&&h<0;r++){ var row=g[r]||[]; nc=-1; rc=-1; for(var c=0;c<row.length;c++){ var x=String(row[c]||''); if(nc<0&&/name/i.test(x)) nc=c; else if(rc<0&&/\b(rr|rm)\b|form/i.test(x)) rc=c; } if(nc>=0&&rc>=0) h=r; else if(!title){ title=row.filter(Boolean)[0]||''; } }
    if(h<0) throw new Error('columns');
    var pc=-1; (g[h]||[]).forEach(function(x,c){ if(pc<0&&c!==nc&&c!==rc&&/phone|mobile|whats ?app|contact *(no|num)|\bph\b/i.test(String(x||''))) pc=c; });
    var phoneIn=function(v){ var t=tidy(v); if(/^\d+(\.\d+)?e\+?\d+$/i.test(t)) t=String(Number(t)); t=t.replace(/\D/g,''); return t.length>=10?t.slice(-10):''; };
    var rows=[], left=[];
    for(var i=h+1;i<g.length;i++){ var n=tidy((g[i]||[])[nc]); if(!n) continue; var m=/^(RR|RM)\s*-?\s*([1-7])$/i.exec(tidy((g[i]||[])[rc])); if(m) { var row_={n:n,code:m[1].toUpperCase()+m[2],no:+m[2]}, ph_=pc<0?'':phoneIn((g[i]||[])[pc]); if(ph_) row_.ph=ph_; rows.push(row_); } else left.push(n); }
    if(!rows.length) throw new Error('empty');
    return {title:title,rows:rows,left:left};
  }

  /* the coordinator message; words in { } are filled in for each coordinator */
  var TPL='Hi {name}\n\nList Of Members To Be Interviewed By {role} - {code}\n\n{list}\n\nMeeting Appointments Shall Be Scheduled Very Soon With List Of Members\n\nA Free Time Scheduler Link Has Been Shared Below To You And The Member To Select The Preferred Times To Schedule A Meeting Between Both\n\nA Free Time Link Is Shared Below\nThe Free Time Scheduler Link :\n{links}\n\nPlease Open The Free Time Scheduler Link And Mark Your Preferred Times Or Select The Time Slots Shared By Us To Fix The Appointments To Both Of You\n\nThank You For Your Support\n{mes}\nMES Coordinator';

  /* the member message: the member's own free time link, and no form link */
  var MTPL='Hi {name}\n\nMeeting Appointments Shall Be Scheduled Very Soon With The Coordinator\n\nA Free Time Link Is Shared To You Below Please Open The Link And Select Your Preferred Time Slots Or Scheduled Time Slots Given By Us To Fix The Appointment With The Coordinator\n\nThe Free Time Scheduler Link :\n{link}\n\n{role}\n{coordinator}';

  /* the request screen messages: one common form link for the member and the coordinator, no free time link */
  var RQM='Hi {name}\n\nYour Meeting Is With The {role}, {coordinator}\n\nA Form Link Is Shared Below. The {role} Will Choose Who Fills The {code} Form. If It Is You, Fill It, Sign It And Tick Submit (Member). If Not, Read It And Only Tick Submit (Member)\n\nThe Form Link :\n{link}\n\nThank You For Your Support\n{mes}\nMES Coordinator';
  var RQC='Hi {name}\n\nYour Meeting Is With The Member, {member}\n\nA Form Link Is Shared Below. Please Open The Link And Choose Who Fills The {code} Form. The One Who Fills It Signs And Ticks Submit, The Other Only Reads It And Ticks. Your Box Is {submit}\n\nThe Form Link :\n{link}\n\nThank You For Your Support\n{mes}\nMES Coordinator';

  window.MesGrid=grid; /* the Renewal Tracker reads its Excel file the same way */
  window.MesList=function(C){
    var H=C.H, el=C.el, btn=C.btn, card=C.card, line=C.line, ten=C.ten;
    var key=function(){ return 'crAt|meslist|'+H.uid(); };
    var L=null, owner='';
    function load(){ if(owner!==H.uid()){ owner=H.uid(); L=null; try{ L=JSON.parse(localStorage.getItem(key())||'null'); if(L) delete L.making; }catch(e){} } return L; }
    function keep(){ try{ if(L) localStorage.setItem(key(),JSON.stringify(L)); else localStorage.removeItem(key()); }catch(e){} }
    function sheet(){ return C.S.d.sheets[L.sid]||{}; }
    function contacts(){ return (H.contacts?H.contacts():[])||[]; }
    /* everyone who can be picked: the chapter first, then saved contacts */
    function pool(){ var out=C.people(L.sid).slice(), seen={}; out.forEach(function(p){ seen[ten(p.ph)]=1; });
      contacts().forEach(function(c){ var p=ten(c.ph); if(p.length===10&&!seen[p]&&c.n){ seen[p]=1; out.push({n:c.n,ph:c.ph,role:c.bc||'No chapter'}); } });
      return out; }
    function numberOf(name){ var k=same(name), find=function(l){ var m={}; l.forEach(function(p){ if(same(p.n)===k&&ten(p.ph).length===10) m[ten(p.ph)]=p.ph; }); var f=Object.keys(m); return f.length===1?m[f[0]]:f.length?'?':''; };
      var a=find(C.people(L.sid)); if(a) return a==='?'?'':a; a=find(contacts()); return a==='?'?'':a; }
    function memberPhone(m){ return m.ph||numberOf(m.n); }
    function holders(k){
      if(L.who&&L.who[k]) return [L.who[k]];
      var sh=sheet(), out=[];
      (Array.isArray(sh.rl)?sh.rl:[]).forEach(function(r){ if(r.k!==k) return; (r.m||[]).forEach(function(p){ if(!p.n) return; var a=(sh.mem||{})[p.id]||(sh.pool||{})[p.id]||{}, c=contacts().filter(function(z){ return z.id===p.id; })[0]||{};
        out.push({n:p.n,ph:ten(a.ph).length===10?a.ph:(ten(c.ph).length===10?c.ph:numberOf(p.n))}); }); });
      if(!out.length&&k==='me'){ var cfg=C.S.d.cfg[L.sid]||{}; if(ten(cfg.mp).length===10){ var q=pool().filter(function(p){ return ten(p.ph)===ten(cfg.mp); })[0]; out.push({n:cfg.mn||(q&&q.n)||'MES Coordinator',ph:cfg.mp}); } }
      return out; }
    function codes(no){ var rm=no>=4||L.rows.some(function(m){ return m.code==='RM'+no; }); return rm?'RR'+no+' And RM'+no:'RR'+no; }
    function group(no){ return L.rows.filter(function(m){ return m.no===no; }).sort(function(a,b){ return (a.code.slice(0,2)==='RM')-(b.code.slice(0,2)==='RM'); }); }
    /* coordinators first, then members, in the order of the roles */
    function queue(){ var out=[];
      ROLES.forEach(function(r){ if(!group(r[2]).length) return; var hs=holders(r[0]); if(!hs.length) out.push({id:'c|'+r[0],who:'No '+r[1]+' chosen',sub:r[1],role:r,coord:true,ph:'',msg:'',none:true});
        hs.forEach(function(p){ out.push({id:'c|'+r[0]+'|'+ten(p.ph),who:p.n,sub:r[1],role:r,coord:true,ph:ten(p.ph).length===10?p.ph:'',msg:''}); }); });
      ROLES.forEach(function(r){ group(r[2]).forEach(function(m){ var has=holders(r[0]).length>0; out.push({id:'m|'+m.n+'|'+m.code,who:m.n,sub:'Member \u2022 '+m.code,role:r,m:m,ph:memberPhone(m),msg:'',wait:!has}); }); });
      return out; }
    function ready(x){ return !!x.ph&&!x.wait&&!x.none; }
    function draft(o,shown){ var p=el('div','',o); p.style.cssText='white-space:pre-wrap;background:#dcf8c6;color:#14251b;border-radius:10px;padding:8px 10px;font-size:.82rem;margin-top:6px;text-transform:none'+(shown?'':';display:none'); return p; }

    /* ---- the RR / RM form links: one for the member and one for the coordinator, both on the same form ---- */
    var BASE='https://oxygenplanterium-bit.github.io/Contact-Reporter/rr.html?t=';
    var ed=null, ST={sid:'',at:0,rows:[],busy:false};
    var label=function(no){ return no===4?'Submit (Growth Ambassador)':no===7?'Submit (Growth DC)':'Submit (Coordinator)'; };
    var rowKey=function(x){ return same(x.n)+'|'+x.code; };
    var formOf=function(x){ var id=x.code.toLowerCase(); return window.RRForms&&window.RRForms.def(id)?id:''; };
    /* ---- the coordinator message and its free time links ---- */
    var FL={}, flRun=null, making=false, TRIED={};
    var base=function(kind){ return {c:TPL,m:MTPL,rqm:RQM,rqc:RQC}[kind]; };
    function tplKey(kind){ return 'crAt|meslist|'+({c:'tpl',m:'mtpl'}[kind]||kind)+'|'+H.uid(); }
    function tpl(kind){ try{ return localStorage.getItem(tplKey(kind))||base(kind); }catch(e){ return base(kind); } }
    function setTpl(kind,t){ try{ if(t==null||t===base(kind)) localStorage.removeItem(tplKey(kind)); else localStorage.setItem(tplKey(kind),t); }catch(e){ H.toast('This phone is out of space'); } }
    var kindOf=function(x){ return x.coord?'c':'m'; };
    /* the waiting meeting request of one member with this coordinator */
    /* mobile numbers decide who is who; spelling matters only when a number is missing */
    function isSame(p,n,ph){ return ten(ph).length===10&&ten(p.ph).length===10?ten(p.ph)===ten(ph):same(p.n)===same(n); }
    function reqOf(m,coord,cph){ var list=C.waiting(L.sid), mph=memberPhone(m);
      return list.filter(function(q){ return isSame(q.m,m.n,mph)&&isSame(q.c,coord,cph); })[0]; }
    function memberReq(x){ return holders(x.role[0]).map(function(p){ return reqOf(x.m,p.n,p.ph); }).filter(Boolean)[0]; }
    function needed(x){
      if(x.none) return [];
      if(x.coord) return group(x.role[2]).map(function(m){ return reqOf(m,x.who,x.ph); }).filter(Boolean).map(function(q){ return {q:q,side:'c',k:q.key+'|c'}; });
      var q=memberReq(x); return q?[{q:q,side:'m',k:q.key+'|m'}]:[]; }
    function pending(x){ return !C.preview()&&(making&&!x.none||needed(x).some(function(n){ return FL[n.k]===undefined; })); }
    /* one run at a time; a second caller waits for the same run */
    function freeLinks(){ if(!flRun) flRun=makeLinks().then(function(){ flRun=null; },function(){ flRun=null; }); return flRun; }
    /* member and coordinator pairs that have both numbers but no waiting request */
    function unmade(){ var out=[]; if(L.noMake) return out; ROLES.forEach(function(r){ holders(r[0]).forEach(function(c){ group(r[2]).forEach(function(m){ var mp=memberPhone(m), k=L.sid+'|'+ten(mp)+'|'+ten(c.ph);
      if(ten(mp).length!==10||ten(c.ph).length!==10||ten(mp)===ten(c.ph)||TRIED[k]||reqOf(m,c.n,c.ph)) return;
      if(!out.some(function(z){ return z.k===k; })) out.push({k:k,m:{n:m.n,ph:mp},c:{n:c.n,ph:c.ph}}); }); }); }); return out; }
    async function makeLinks(){
      if(!L||C.preview()) return;
      var miss=unmade();
      if(miss.length){ making=true; miss.forEach(function(z){ TRIED[z.k]=1; });
        var ok=false; try{ ok=await C.ensure(L.sid,miss); }catch(e){}
        making=false; if(!ok) miss.forEach(function(z){ delete TRIED[z.k]; }); if(!L) return; }
      var todo=[]; queue().forEach(function(x){ needed(x).forEach(function(n){ if(FL[n.k]===undefined&&!todo.some(function(z){ return z.k===n.k; })) todo.push(n); }); });
      if(!todo.length){ if(miss.length&&!ed) C.redraw(); return; }
      for(var i=0;i<todo.length;i++){ try{ FL[todo[i].k]=await C.link(todo[i].q,todo[i].side)||''; }catch(e){ FL[todo[i].k]=''; } }
      if(!ed) C.redraw();
    }
    function fillMember(t,name,role,coord,link){
      if(t.indexOf('{link}')<0) t+='\n\nThe Free Time Scheduler Link :\n{link}';
      var map={name:name,role:role,coordinator:coord,link:link};
      return t.replace(/\{(name|role|coordinator|link)\}/g,function(a,k){ return map[k]; });
    }
    function fill(x,t){
      var g=group(x.role[2]), mes=holders('me').map(function(p){ return p.n; }).join(', ');
      var list=g.map(function(m,i){ return ('0'+(i+1)).slice(-Math.max(2,String(i+1).length))+'. '+m.n+' - '+m.code; }).join('\n');
      var free=g.map(function(m){ var q=x.none?null:reqOf(m,x.who,x.ph); return m.n+' :\n'+((q&&FL[q.key+'|c'])||'Link Will Be Shared Soon'); }).join('\n\n');
      if(t.indexOf('{links}')<0) t+='\n\nThe Free Time Scheduler Link :\n{links}';
      var map={name:x.none?'Coordinator':x.who,role:x.role[1],code:codes(x.role[2]),list:list,links:free,mes:mes};
      if(!mes) t=t.split('{mes}\n').join('');
      return t.replace(/\{(name|role|code|list|links|mes)\}/g,function(a,k){ return map[k]; });
    }
    function words(x){
      if(x.coord) return fill(x,tpl('c'));
      var q=memberReq(x), who=q?q.c.n:holders(x.role[0]).map(function(p){ return p.n; }).join(', ');
      return fillMember(tpl('m'),x.m.n,x.role[1],who,(q&&FL[q.key+'|m'])||'Link Will Be Shared Soon'); }
    function whole(x){ return words(x); }
    /* ---- forms sent back ---- */
    async function status(sid,force){
      if(C.preview()||!H.rpc||ST.busy||(!force&&ST.sid===sid&&Date.now()-ST.at<30000)) return;
      ST.busy=true; var rows=ST.sid===sid?ST.rows:[];
      try{ rows=await H.rpc('mf_status',{p_sid:sid})||[]; }catch(e){ if(force) H.toast('Not loaded. Check your internet, and that the MES Form Links script has been run.'); }
      var changed=ST.sid!==sid||JSON.stringify(rows)!==JSON.stringify(ST.rows); ST={sid:sid,at:Date.now(),rows:rows,busy:false}; if(changed&&!ed) C.redraw();
    }
    function openBack(r,after){
      var k='mf-'+r.doc, a=Object.assign({},r.ans||{}); a.sig=a.sig||a.msig||a.osig||''; if(!a.name) a.name=r.n;
      try{ localStorage.setItem('crRR|'+k+'|'+r.form,JSON.stringify(a)); }catch(e){ H.toast('This phone is out of space for the form'); return; }
      try{ window.RRForms.set(r.form,r.def?JSON.parse(r.def):null); }catch(e){}
      window.RRForms.open(r.form,{uid:function(){ return k; },save:function(b,n,sh){ return Promise.resolve(H.pdfSave(b,n,sh)).then(function(ok){ if(ok&&after) after(); return ok; }); },role:'rc',ticks:{m:r.m?1:0,x:r.x?1:0},boxes:[['m','Submit (Member)'],['x',r.label||'Submit (Coordinator)']]});
    }
    /* the MES Coordinator fills a form: take it (or hand it back), then fill and save it into the same one record */
    var NOSQL='Not done. Check your internet, and that the new MES Form Links script has been run.';
    async function own(sid,r,on){
      if(C.preview()) return H.toast('View only: nothing is changed while viewing as someone else');
      try{ if(!await H.rpc('mf_own',{p_sid:sid,p_doc:r.doc,p_on:on})) H.toast('Someone has already submitted this form'); }catch(e){ H.toast(NOSQL); }
      back(sid,true); status(sid,true);
    }
    function fillOwn(sid,r){
      if(C.preview()) return H.toast('View only: nothing is changed while viewing as someone else');
      var k='mfs-'+r.doc, key='crRR|'+k+'|'+r.form;
      try{ if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({name:r.n,chap:C.chName(sid),iv:r.coord||''})); }catch(e){ H.toast('This phone is out of space for the form'); return; }
      try{ window.RRForms.set(r.form,r.def?JSON.parse(r.def):null); }catch(e){}
      window.RRForms.open(r.form,{uid:function(){ return k; },role:'s',ticks:{},boxes:[['s','Save The Form (MES Coordinator)']],need:[],
        save:function(b,n,sh){ return H.pdfSave(b,n,sh); },
        submit:async function(F){ var body={}; Object.keys(F).forEach(function(f){ if(f.charAt(0)!=='_'&&F[f]!=null&&F[f]!=='') body[f]=F[f]; });
          try{ if(await H.rpc('mf_fill',{p_sid:sid,p_doc:r.doc,p_ans:body})) H.toast('Form saved'); else H.toast('Not saved: someone has already submitted this form'); }
          catch(e){ H.toast('Not saved. What you typed stays on this phone. Check your internet and try again.'); }
          back(sid,true); status(sid,true); }});
    }
    function red(b,solid){ [['background',solid?'#9B1C1C':'#fff'],['color',solid?'#fff':'#9B1C1C'],['border','2px solid #9B1C1C']].forEach(function(p){ b.style.setProperty(p[0],p[1],'important'); }); return b; }
    /* deleting a form: its links stop working and its answers go, and this phone forgets the old links */
    async function drop(sid,list,ask){
      if(C.preview()) return H.toast('View only: nothing is deleted while viewing as someone else');
      if(!confirm(ask+' Their form links will stop working and any answers will be erased. This cannot be undone.')) return;
      try{ await H.rpc('mf_del',{p_sid:sid,p_docs:list.map(function(r){ return r.doc; })}); }
      catch(e){ H.toast('Not deleted. Check your internet, and that the MES Form Delete script has been run.'); return; }
      load(); if(L&&L.rlinks){ list.forEach(function(r){ delete L.rlinks[rowKey(r)]; }); keep(); }
      var gone=function(r){ return !list.some(function(d){ return d.doc===r.doc; }); };
      if(ST.sid===sid) ST.rows=ST.rows.filter(gone); if(BACK[sid]&&BACK[sid].rows) BACK[sid].rows=BACK[sid].rows.filter(gone);
      if(C.dropped) C.dropped(); H.toast(list.length===1?'Form deleted':list.length+' forms deleted'); C.redraw();
    }
    function received(w,sid){
      status(sid); if(ST.sid!==sid||!ST.rows.length) return;
      var got=ST.rows.filter(function(r){ return r.m||r.x||r.s; });
      var c=card(el('b','','Forms Received Back'));
      if(!got.length) c.append(line('No forms received yet.'));
      got.forEach(function(r){ var box=el('div'); box.style.cssText='border-top:1px solid var(--line,#ddd);padding:8px 0';
        box.append(el('b','',r.n+' \u2022 '+r.code)); if(r.s) box.append(line('Filled by the MES Coordinator'));
        box.append(line((r.m?'\u2713':'\u2715')+' Member   '+(r.x?'\u2713':'\u2715')+' '+String(r.label||'').replace(/^Submit \(|\)$/g,'')));
        box.append(btn('Open '+r.code+' Form',function(){ openBack(r); }),red(btn('Delete',function(){ drop(sid,[r],'Delete the form of '+r.n+'?'); }),false)); c.append(box); });
      if(got.length) c.append(red(btn('Delete All',function(){ drop(sid,got,'Delete all '+got.length+' received forms?'); }),true));
      c.append(btn('Check Again',function(){ status(sid,true); })); w.append(c);
    }

    /* push notifications for the Regional List: off until switched on, so the list can be tried safely */
    var pushKey=function(){ return 'crAt|meslist|push|'+H.uid(); };
    function pushOn(){ try{ return localStorage.getItem(pushKey())==='1'; }catch(e){ return false; } }
    var about=false, WHO={sid:'',at:0,on:null,busy:false,old:false};
    function phones(){ return queue().filter(ready).map(function(x){ return ten(x.ph); }); }
    async function who(){
      if(!L||C.preview()||WHO.busy||(WHO.sid===L.sid&&Date.now()-WHO.at<60000)) return;
      var sid=L.sid, list=phones(); if(!list.length) return; WHO.busy=true;
      var on=null, old=false; try{ var r=await H.fn({action:'who',sid:sid,phones:list}); on={}; ((r&&r.on)||[]).forEach(function(p){ on[p]=1; }); }catch(e){ old=true; }
      WHO={sid:sid,at:Date.now(),on:on,busy:false,old:old}; if(!ed) C.redraw();
    }
    function pushed(x){ return !!(L.got&&L.got[ten(x.ph)]); }
    function appState(x){
      if(pushed(x)) return 'Push Sent \u2713';
      if(WHO.sid!==L.sid||!WHO.on) return '';
      if(!WHO.on[ten(x.ph)]) return 'No App Or Notifications Off: Use WhatsApp';
      return pushOn()?'Has App \u2022 Will Get A Push':'Has App \u2022 Push Is Switched Off'; }
    function pushSwitch(){
      var on=pushOn(), c=el('div'); c.style.cssText='background:#1F4D36;color:#F4EBD0;border-radius:16px;padding:14px;margin:10px 0';
      var r=el('div'); r.style.cssText='display:flex;align-items:center;gap:10px';
      var name=el('b','','Push Notifications'); name.style.cssText='flex:1;color:#F4EBD0';
      var look='width:auto;margin:0;min-height:40px;border-radius:999px;border:2px solid #F4EBD0;font-weight:800;';
      var i=btn('i',function(){ about=!about; C.redraw(); }); i.setAttribute('aria-label','About this switch'); i.style.cssText=look+'min-width:40px;padding:0;background:transparent;color:#F4EBD0';
      var t=btn(on?'ON':'OFF',function(){ if(C.preview()) return H.toast('View only'); try{ localStorage.setItem(pushKey(),on?'0':'1'); }catch(e){ H.toast('This phone is out of space'); } C.redraw(); }); t.setAttribute('role','switch'); t.setAttribute('aria-checked',on); t.setAttribute('aria-label','Push Notifications'); t.style.cssText=look+'min-width:76px;padding:0 12px;background:'+(on?'#F4EBD0':'transparent')+';color:'+(on?'#1F4D36':'#F4EBD0');
      r.append(name,i,t);
      var s=el('div','',on?'App users get the message automatically.':'Testing: no Regional List push goes to anyone.'); s.style.cssText='margin-top:8px;font-size:.85rem';
      c.append(r,s);
      if(about){ var m=el('div','','OFF: upload and check the list safely. ON: members and coordinators who have the app with notifications on get a push. Everyone else stays on your WhatsApp list.'); m.style.cssText='margin-top:6px;font-size:.8rem'; c.append(m); }
      return c; }
    function linksOf(x){ return needed(x).filter(function(n){ return FL[n.k]; }).map(function(n){ return {label:x.coord?'Free Time Link For '+n.q.m.n:'Open My Free Time Link',url:FL[n.k]}; }); }
    async function notify(){
      if(!L||C.preview()||!pushOn()) return;
      var items=queue().filter(ready).map(function(x){ return {ph:ten(x.ph),title:x.coord?'MES: Members To Interview':'MES: Meeting Appointment',body:whole(x),short:'Hi '+x.who+', '+(x.coord?'your member list is ready.':'your meeting is being scheduled.')+' Tap to open.',links:linksOf(x)}; });
      if(!items.length) return;
      var mine=L; mine.note='Sending app notifications...'; keep(); C.redraw();
      try{ var r=await H.fn({action:'list',sid:mine.sid,items:items}); mine.got=mine.got||{}; ((r&&r.got)||[]).forEach(function(p){ mine.got[p]=1; });
        mine.note='App notifications sent to '+((r&&r.people)||0)+' of '+items.length+'. Others do not have the app or notifications on.'; mine.noteOk=true; }
      catch(e){ mine.note='App notifications did not go. The notification function in Supabase may need its update.'; mine.noteOk=false; }
      if(L===mine){ keep(); C.redraw(); }
    }
    function sendPush(){ freeLinks().then(notify); }

    /* read a Regional File and keep it on this phone */
    async function take(file,sids){ var d=readList(await grid(await file.arrayBuffer())), t=same(d.title).replace(/ chapter$/,'');
      var sid=sids.filter(function(s){ return same(C.chName(s)).replace(/ chapter$/,'')===t; })[0];
      L={sid:sid||sids[0],matched:!!sid,title:d.title,got:{},file:file.name,rows:d.rows,left:d.left,who:{},sent:{},step:'check'}; ed=null; keep(); }
    function why(e){ return e&&e.message==='columns'?'No NAME and RR columns were found in this file.':e&&e.message==='empty'?'No member with an RR or RM number was found.':'This file could not be read. Save it as .xlsx and try again.'; }
    /* the phone's file picker, straight from a button */
    function pick(sids,done){ var f=el('input'); f.type='file'; f.accept='.xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; f.style.display='none';
      f.onchange=async function(){ var file=f.files&&f.files[0]; f.remove(); if(!file) return; load(); H.toast('Reading...');
        try{ await take(file,sids); H.toast('File added. Tap Upload File For MES to see the list.'); done(); }catch(e){ H.toast(why(e)); } };
      document.body.append(f); f.click(); }

    function upload(w,sids){
      var c=card(el('b','','Upload Regional List'),line('Excel file (.xlsx) with a NAME column and an RR / RM column.'));
      var f=el('input'); f.type='file'; f.accept='.xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; f.setAttribute('aria-label','Choose the Excel file');
      var er=line(''); er.setAttribute('aria-live','polite');
      f.addEventListener('change',async function(){ var file=f.files&&f.files[0]; if(!file) return; er.textContent='Reading...';
        try{ await take(file,sids); C.redraw(); window.scrollTo(0,0); }catch(e){ er.textContent=why(e); } });
      c.append(f,er); w.append(c);
    }

    /* one member to a row, inside grid lines */
    function members(g){
      if(!g.length) return line('No Member Assigned');
      var all=el('div'), box=el('div','ms-tb');
      g.forEach(function(m,i){ var r=el('div','ms-tr'); r.append(el('span','',(i<9?'0':'')+(i+1)+'.'),el('span','',m.n),el('span','',m.code)); box.append(r); });
      all.append(line(g.length+' Member'+(g.length===1?'':'s')),box); return all; }

    function check(w,sids){
      var head=card(el('b','',L.title||'Regional List'),line(L.rows.length+' members found in '+L.file));
      if(sids.length>1){ var s=C.select(sids.map(function(x){ return [x,C.chName(x)]; }),L.sid); s.onchange=function(){ L.sid=s.value; L.matched=true; L.who={}; keep(); C.redraw(); }; head.append(C.field('Chapter',s)); }
      else head.append(line('Chapter: '+C.chName(L.sid)));
      if(!L.matched&&sids.length>1) head.append(line('Please check that the chapter is right.'));
      w.append(head);
      ROLES.forEach(function(r){ var g=group(r[2]), hs=holders(r[0]), c=card(el('b','',r[1]+' \u2022 '+codes(r[2])),members(g));
        c.append(C.picker('Coordinator',C.chName(L.sid)+': '+r[1],hs.length?hs.map(function(p){ return p.n; }).join(', '):'',pool(),[],function(v){ var p=v.p; L.who[r[0]]={n:p.n,ph:p.ph}; keep(); C.redraw(); })); w.append(c); });
      var miss=L.rows.filter(function(m){ return !memberPhone(m); });
      if(miss.length){ var mc=card(el('b','','Number Not Found ('+miss.length+')'),line('Pick each person once. Nothing goes to them until you do.'));
        miss.forEach(function(m){ mc.append(C.picker(m.n+' \u2022 '+m.code,'Number For '+m.n,'',pool(),[],function(v){ m.ph=v.p.ph; keep(); C.redraw(); })); }); w.append(mc); }
      if(L.left.length) w.append(card(el('b','','Without An RR / RM Number'),line(L.left.join(', ')+'. No message is made for them.')));
      w.append(pushSwitch());
      w.append(btn(pushOn()?'Looks Right: Notify And Make Messages':'Looks Right: Make Messages Only',function(){ L.step='send'; delete L.noMake; keep(); C.redraw(); window.scrollTo(0,0); sendPush(); },'primary'));
      w.append(btn('Remove This List',function(){ L=null; keep(); C.redraw(); }));
    }

    function box(x,key){
      key=key||x.id;
      var c=el('div'), bub='white-space:pre-wrap;overflow-wrap:anywhere;background:#dcf8c6;color:#14251b;border:2px solid #1F4D36;border-radius:10px;padding:10px 12px;font-size:.85rem;text-transform:none';
      if(ed&&ed.id===key){
        var t=el('textarea'); t.value=ed.t; t.setAttribute('aria-label','Message'); t.style.cssText=bub+';display:block;width:100%;box-sizing:border-box;min-height:240px;margin:0';
        var kind=kindOf(x), start=tpl(kind);
        var save=btn('Save',function(){ setTpl(kind,t.value); ed=null; t.blur(); C.redraw(); H.toast('Message Saved'); },'primary'); save.hidden=ed.t===start;
        t.oninput=function(){ ed.t=t.value; save.hidden=t.value===start; };
        c.append(t,line('Words in { } are filled in by the app. Saving changes it for all '+(x.coord?'coordinators.':'members.')),save,btn('Cancel',function(){ ed=null; t.blur(); C.redraw(); }));
      } else {
        var wrap=el('div'); wrap.style.position='relative';
        var p=el('div','',whole(x)); p.style.cssText=bub+';padding-top:52px';
        var pen=btn('\u270E Edit',function(){ ed={id:key,t:tpl(kindOf(x))}; C.redraw(); },'small'); pen.style.cssText='position:absolute;top:6px;right:6px;width:auto;margin:0;min-height:38px;border-radius:999px;padding:4px 14px;background:#1F4D36;color:#F4EBD0;border:2px solid #F4EBD0';
        wrap.append(p,pen); c.append(wrap);
        if(tpl(kindOf(x))!==base(kindOf(x))) c.append(line('\u2713 Your edited message is saved.'),btn('Back To Original Message',function(){ setTpl(kindOf(x),null); C.redraw(); }));
      }
      return c; }

    /* who they are, one to a row */
    function missing(miss){ var box=el('div','ms-tb');
      Object.keys(miss).forEach(function(k,i){ var z=miss[k], r=el('div'); r.style.cssText='padding:8px 10px;border-top:'+(i?'1px solid #1F4D36':'0');
        r.append(el('b','',(i<9?'0':'')+(i+1)+'. '+z.n+' \u2022 '+z.code),line('With '+z.co.join(', '))); box.append(r); });
      return box; }

    var msgs=false, opened={};
    function send(w){
      var q=queue();
      var open=function(x){ if(C.preview()) return H.toast('View only: nothing is sent while viewing as someone else'); if(pending(x)) return H.toast('Still getting the free time links'); C.wa(x.ph,whole(x)); L.sent[x.id]=Date.now(); L.cur=''; keep(); C.redraw(); };
      w.append(pushSwitch());
      if(L.note||pushOn()){ var n=card(el('b','','App Notifications'),line(L.note||'Not sent yet.')); if(pushOn()&&!L.noteOk) n.append(btn('Send App Notifications',sendPush)); w.append(n); }
      if(WHO.old&&WHO.sid===L.sid) w.append(card(line('Who has the app cannot be shown. Check your internet, and that the notification function in Supabase is updated.')));
      freeLinks(); who();
      var miss={}; q.forEach(function(x){ if(x.coord&&!x.none) group(x.role[2]).forEach(function(m){ if(!reqOf(m,x.who,x.ph)){ var k=same(m.n)+'|'+m.code, z=miss[k]||(miss[k]={n:m.n,code:m.code,co:[]}); if(z.co.indexOf(x.who)<0) z.co.push(x.who); } }); }); var noReq=Object.keys(miss).length;
      if(noReq&&!making) w.append(card(el('b','','Free Time Links'),line(noReq+(noReq===1?' member has':' members have')+' no waiting meeting request with their coordinator, so there is no free time link for them yet.'),missing(miss),btn('Make Requests From This List',function(){ C.makeRequests(); },'primary')));
      if(Object.keys(FL).some(function(k){ return FL[k]===''; })) w.append(card(line('Some free time links could not be made. Check your internet.'),btn('Try The Links Again',function(){ Object.keys(FL).forEach(function(k){ if(!FL[k]) delete FL[k]; }); C.redraw(); })));
      var cards=[], finished=0, total=0;
      q.filter(function(x){ return !x.coord&&x.ph; }).forEach(function(x){ total++; /* members without a phone number get no card */
        var cs=q.filter(function(c){ return c.coord&&c.role===x.role&&!c.none; }), mr=memberReq(x), co=cs.filter(function(c){ return mr&&isSame(mr.c,c.who,c.ph); })[0]||cs.filter(ready)[0]||cs[0];
        var done=!!(L.sent[x.id]&&co&&L.sent[co.id]); if(done) finished++;
        var top=el('button','ms-r'), shown=!!opened[x.id], n=el('b','',(shown?'\u25BE ':'\u25B8 ')+x.who); n.style.flex='1'; top.append(n,el('span','ms-tag',done?'\u2713 Sent':'Waiting'));
        /* tapping the name opens the card with both messages */
        top.type='button'; top.setAttribute('aria-expanded',String(shown)); top.onclick=function(){ if(opened[x.id]) delete opened[x.id]; else opened[x.id]=1; ed=null; C.redraw(); };
        [['background','transparent'],['color','inherit'],['border','0'],['padding','0'],['margin','0'],['width','100%'],['text-align','left'],['min-height','44px'],['box-shadow','none']].forEach(function(z){ top.style.setProperty(z[0],z[1],'important'); });
        var two=el('div'); two.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:12px';
        var make=function(label,item,none){ var can=item&&ready(item), was=can&&L.sent[item.id], wait=can&&!was&&pending(item);
          var bt=btn(was?'\u2713 Sent To '+label:!can?none:wait?'Getting Link...':'Send Message To '+label,function(){ open(item); },'primary');
          bt.disabled=!!(was||!can||wait); bt.style.cssText+=';width:100%;margin:0;min-height:52px'+(bt.disabled?';background:#E2E4E3;color:#45504A;border:2px solid #C4CAC6;opacity:1':''); two.append(bt); };
        make('Member',x,'No Number'); make('Coordinator',co,co?'No Coordinator Number':'No Coordinator');
        var c=card(top,line('With '+(co&&!co.none?co.who:'No Coordinator')+' \u2022 '+C.chName(L.sid)+' \u2022 '+x.m.code),two);
        [x,co].forEach(function(it){ if(!it||!ready(it)) return; var st=appState(it); if(pushed(it)) st='\u2713 Push sent'+(st?'. '+st:''); if(st) c.append(line(it.who+': '+st)); });
        if(shown){ c.append(el('b','','Message To Member: '+x.who),box(x,'open|'+x.id+'|m'));
          if(co&&!co.none) c.append(el('b','','Message To Coordinator: '+co.who),box(co,'open|'+x.id+'|c'));
          else c.append(line('No coordinator is chosen, so there is no coordinator message yet.')); }
        if(L.sent[x.id]||(co&&L.sent[co.id])) c.append(btn('Send Again',function(){ delete L.sent[x.id]; if(co) delete L.sent[co.id]; keep(); C.redraw(); },'small'));
        if(done){ c.style.cssText+=';background:#D9DDDA;color:#45504A;border-color:#9AA39D'; [].forEach.call(c.querySelectorAll('b,.ms-m'),function(e){ e.style.color='#45504A'; }); }
        cards.push(c); });
      var head=card(el('b','',finished+' of '+total+' members done'),line('Press send in WhatsApp, then come back here.'));
      var first=[q.filter(function(x){ return !x.coord&&ready(x); })[0],q.filter(function(x){ return x.coord&&ready(x); })[0]].filter(Boolean);
      head.append(btn(msgs?'Hide The Messages':'View Or Edit The Messages',function(){ msgs=!msgs; ed=null; C.redraw(); },'small'));
      if(msgs) first.forEach(function(x){ head.append(line((x.coord?'Coordinator':'Member')+' Message \u2022 Example For '+x.who),box(x)); });
      w.append(head); cards.forEach(function(c){ w.append(c); });
      received(w,L.sid);
      /* side by side, inset the same as the other wide buttons */
      var pair=el('div'); pair.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;padding:0 12px';
      [btn('Check Or Change The List',function(){ L.step='check'; ed=null; keep(); C.redraw(); window.scrollTo(0,0); },'ms-big'),
       btn('Upload A New List',function(){ if(!confirm('Remove this list from the phone and upload another?')) return; L=null; ed=null; keep(); C.redraw(); },'ms-big')].forEach(function(x){ x.style.cssText+=';width:100%;margin:0;white-space:normal'; pair.append(x); });
      w.append(pair);
    }

    /* one meeting for each member on the list, with the coordinator for their RR / RM number */
    function requests(sids){ load(); if(!L||sids.indexOf(L.sid)<0) return null; var rows=[];
      ROLES.forEach(function(r){ var h=holders(r[0])[0]; group(r[2]).forEach(function(m){ rows.push({m:{n:m.n,ph:memberPhone(m)},c:h?{n:h.n,ph:h.ph}:null,code:m.code,role:r[1]}); }); });
      return {sid:L.sid,rows:rows}; }

    /* the common form link of one meeting request: the member's code comes from the Regional List on this phone */
    async function formInfo(q){
      load();
      var out={link:'',code:'RR / RM',role:'Coordinator',submit:'Submit (Coordinator)',mes:'',note:''};
      if(!L||L.sid!==q.sid){ out.note='No form link: upload your Regional List on this phone first.'; return out; }
      out.mes=holders('me').map(function(p){ return p.n; }).join(', ');
      var x=L.rows.filter(function(y){ return isSame(q.m,y.n,memberPhone(y)); })[0];
      if(!x){ out.note='No form link: '+q.m.n+' is not in your Regional List.'; return out; }
      var role=ROLES.filter(function(r){ return r[2]===x.no; })[0];
      out.code=x.code; out.role=role?role[1]:'Coordinator'; out.submit=label(x.no);
      var id=formOf(x); if(!id){ out.note='No form link: there is no '+x.code+' form yet.'; return out; }
      if(C.preview()||!H.rpc){ out.note='No form link while viewing as someone else.'; return out; }
      var mine=L, k=rowKey(x), got=mine.rlinks&&mine.rlinks[k];
      if(!got||!got.m||!got.x){
        var d=window.RRForms.def(id);
        try{ var res=await H.rpc('mf_make',{p_sid:mine.sid,p_rows:[{key:k,form:id,n:x.n,code:x.code,coord:q.c.n,ch:C.chName(mine.sid),label:label(x.no),msk:d.member?'sig':'msig',xsk:d.member?'osig':'sig',def:H.formDef?H.formDef(id):''}]}); got=res&&res[k]; }catch(e){ got=null; }
        if(!got||!got.m||!got.x){ out.note='Form link could not be made. Run the new MES Form Links script in Supabase and check your internet.'; out.retry=true; return out; }
        mine.rlinks=mine.rlinks||{}; mine.rlinks[k]=got; if(L===mine) keep();
      }
      /* each person has their own link to the one form, so each can tick only their own box */
      out.row={n:x.n,code:x.code}; out.linkM=BASE+got.m; out.linkX=BASE+got.x; out.link=out.linkX; return out;
    }

    /* the uploaded Regional List kept on this phone: what it is, clearing it, and not remaking requests that were just deleted */
    function file(){ load(); return L?{name:L.file||'Regional List',rows:(L.rows||[]).length}:null; }
    function clearFile(){ load(); L=null; ed=null; FL={}; TRIED={}; keep(); }
    function stopMaking(){ load(); if(L){ L.noMake=true; keep(); } }
    /* forms sent back, for the request cards on Home: kept chapter by chapter */
    var BACK={};
    function back(sid,force){ var b=BACK[sid]||(BACK[sid]={at:0,rows:null,busy:false});
      if(!C.preview()&&H.rpc&&!b.busy&&(force||Date.now()-b.at>30000)){ b.busy=true;
        H.rpc('mf_status',{p_sid:sid}).then(function(rows){ rows=rows||[]; var ch=JSON.stringify(rows)!==JSON.stringify(b.rows); b.rows=rows; b.busy=false; b.at=Date.now(); if(ch||force) C.changed(); },
          function(){ b.busy=false; b.at=Date.now(); if(force) H.toast('Not loaded. Check your internet, and that the MES Form Links script has been run.'); }); }
      return b.rows; }
    return { pick:pick, received:function(w,sids){ load(); received(w,sids[0]); }, back:back, own:own, fillOwn:fillOwn, openBack:openBack, file:file, clearFile:clearFile, stopMaking:stopMaking, formInfo:formInfo, tpl:tpl, setTpl:setTpl, base:base, requests:requests, view:function(w,sids){ load(); if(L&&sids.indexOf(L.sid)<0) L=null;
        w.append(el('h2','','Regional List'));
        if(!sids.length){ w.append(card(line('Set up a chapter sheet first.'))); return; }
        if(!L){ upload(w,sids); received(w,sids[0]); } else if(L.step==='send') send(w); else check(w,sids); },
      read:async function(buf){ return readList(await grid(buf)); } };
  };
})();
