/* MES: the Regional Office list (Excel) turned into messages for each coordinator and each member. */
(function(){
  var ROLES=[['pr','President',1],['mt','Mentor Coordinator',2],['vp','Vice President',3],['ga','Growth Ambassador',4],['me','MES Coordinator',5],['rn','Renewal Coordinator',6],['gd','Growth DC',7]];
  var F1='Meeting Appointments Shall Be Scheduled Very Soon With List Of Members\n\nA Link Will Be Shared Very Soon To Select Your Preferred Free Schedule Time To Fix The Appointment With The Members', F2='Meeting Appointments Shall Be Scheduled Very Soon With The Coordinator\n\nA Link Will Be Shared To You Very Soon To Select Your Matching Schedule Time To Fix The Appointment With The Coordinator';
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
    var rows=[], left=[];
    for(var i=h+1;i<g.length;i++){ var n=tidy((g[i]||[])[nc]); if(!n) continue; var m=/^(RR|RM)\s*-?\s*([1-7])$/i.exec(tidy((g[i]||[])[rc])); if(m) rows.push({n:n,code:m[1].toUpperCase()+m[2],no:+m[2]}); else left.push(n); }
    if(!rows.length) throw new Error('empty');
    return {title:title,rows:rows,left:left};
  }

  window.MesGrid=grid; /* the Renewal Tracker reads its Excel file the same way */
  window.MesList=function(C){
    var H=C.H, el=C.el, btn=C.btn, card=C.card, line=C.line, ten=C.ten;
    var key=function(){ return 'crAt|meslist|'+H.uid(); };
    var L=null, owner='';
    function load(){ if(owner!==H.uid()){ owner=H.uid(); L=null; try{ L=JSON.parse(localStorage.getItem(key())||'null'); }catch(e){} } return L; }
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
    function listText(role){ var g=group(role[2]); return 'List Of Members To Be Interviewed By '+role[1]+' - '+codes(role[2])+'\n\n'+(g.length?g.map(function(m,i){ return ('0'+(i+1)).slice(-Math.max(2,String(i+1).length))+'. '+m.n+' - '+m.code; }).join('\n'):'01. No Member Assigned')+'\n\n'+F1; }
    function memberText(role){ var hs=holders(role[0]); return F2+'\n\n'+role[1]+'\n'+(hs.length?hs.map(function(p){ return p.n; }).join(', '):''); }
    /* coordinators first, then members, in the order of the roles */
    function queue(){ var out=[];
      ROLES.forEach(function(r){ var hs=holders(r[0]); if(!hs.length) out.push({id:'c|'+r[0],who:'No '+r[1]+' chosen',sub:r[1],role:r,coord:true,ph:'',msg:listText(r),none:true});
        hs.forEach(function(p){ out.push({id:'c|'+r[0]+'|'+ten(p.ph),who:p.n,sub:r[1],role:r,coord:true,ph:ten(p.ph).length===10?p.ph:'',msg:listText(r)}); }); });
      ROLES.forEach(function(r){ group(r[2]).forEach(function(m){ var has=holders(r[0]).length>0; out.push({id:'m|'+m.n+'|'+m.code,who:m.n,sub:'Member \u2022 '+m.code,role:r,m:m,ph:memberPhone(m),msg:memberText(r),wait:!has}); }); });
      return out; }
    function ready(x){ return !!x.ph&&!x.wait&&!x.none; }
    function draft(o,shown){ var p=el('div','',o); p.style.cssText='white-space:pre-wrap;background:#dcf8c6;color:#14251b;border-radius:10px;padding:8px 10px;font-size:.82rem;margin-top:6px;text-transform:none'+(shown?'':';display:none'); return p; }

    async function notify(){
      if(!L||C.preview()) return;
      var items=queue().filter(ready).map(function(x){ return {ph:ten(x.ph),title:x.coord?'MES: Members To Interview':'MES: Meeting Appointment',body:x.msg}; });
      if(!items.length) return;
      var mine=L; mine.note='Sending app notifications...'; keep(); C.redraw();
      try{ var r=await H.fn({action:'list',sid:mine.sid,items:items}); mine.note='App notifications sent to '+((r&&r.people)||0)+' of '+items.length+'. Others do not have the app or notifications on.'; mine.noteOk=true; }
      catch(e){ mine.note='App notifications did not go. The notification function in Supabase may need its update.'; mine.noteOk=false; }
      if(L===mine){ keep(); C.redraw(); }
    }

    function upload(w,sids){
      var c=card(el('b','','Upload Regional List'),line('Excel file (.xlsx) with a NAME column and an RR / RM column.'));
      var f=el('input'); f.type='file'; f.accept='.xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; f.setAttribute('aria-label','Choose the Excel file');
      var er=line(''); er.setAttribute('aria-live','polite');
      f.addEventListener('change',async function(){ var file=f.files&&f.files[0]; if(!file) return; er.textContent='Reading...';
        try{ var d=readList(await grid(await file.arrayBuffer())), t=same(d.title).replace(/ chapter$/,'');
          var sid=sids.filter(function(s){ return same(C.chName(s)).replace(/ chapter$/,'')===t; })[0];
          L={sid:sid||sids[0],matched:!!sid,title:d.title,file:file.name,rows:d.rows,left:d.left,who:{},sent:{},step:'check'}; keep(); C.redraw(); window.scrollTo(0,0); }
        catch(e){ er.textContent=e&&e.message==='columns'?'No NAME and RR columns were found in this file.':e&&e.message==='empty'?'No member with an RR or RM number was found.':'This file could not be read. Save it as .xlsx and try again.'; } });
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
      w.append(btn('Looks Right: Notify And Make Messages',function(){ L.step='send'; keep(); C.redraw(); window.scrollTo(0,0); notify(); },'primary'));
      w.append(btn('Remove This List',function(){ L=null; keep(); C.redraw(); }));
    }

    function send(w){
      var q=queue(), can=q.filter(ready), done=can.filter(function(x){ return L.sent[x.id]; }).length, next=can.filter(function(x){ return !L.sent[x.id]; })[0];
      var open=function(x){ if(C.preview()) return H.toast('View only: nothing is sent while viewing as someone else'); C.wa(x.ph,x.msg); L.sent[x.id]=Date.now(); keep(); C.redraw(); };
      var n=card(el('b','','App Notifications'),line(L.note||'Not sent yet.')); if(!L.noteOk) n.append(btn('Send App Notifications',notify)); w.append(n);
      var top=card(el('b','','WhatsApp: '+done+' of '+can.length+' opened'));
      if(next){ top.append(btn('Send Next: '+next.who,function(){ open(next); },'primary'),line('Press send in WhatsApp, then come back here.'),draft(next.msg,true)); }
      else top.append(line(can.length?'All messages have been opened in WhatsApp.':'No message is ready. Go back and pick the numbers.'));
      w.append(top);
      var lc=card(el('b','','All Messages'),line('Tap one to open it again.'));
      q.forEach(function(x){ var row=el('div','ms-r'); row.style.cssText+=';padding:8px 0;border-top:1px solid var(--line,#ddd)';
        var a=el('span','',x.who+' \u2022 '+x.sub), b=el('span','ms-tag',!ready(x)?(x.ph&&!x.none?'No Coordinator':'No Number'):L.sent[x.id]?'\u2713 Opened':'Waiting'); row.append(a,b);
        if(ready(x)){ row.style.cursor='pointer'; row.setAttribute('role','button'); row.tabIndex=0; row.onclick=function(){ open(x); }; row.onkeydown=function(e){ if(e.key==='Enter') open(x); }; }
        lc.append(row); });
      w.append(lc);
      w.append(btn('Check Or Change The List',function(){ L.step='check'; keep(); C.redraw(); window.scrollTo(0,0); }));
      w.append(btn('Upload A New List',function(){ if(!confirm('Remove this list from the phone and upload another?')) return; L=null; keep(); C.redraw(); }));
    }

    /* one meeting for each member on the list, with the coordinator for their RR / RM number */
    function requests(sids){ load(); if(!L||sids.indexOf(L.sid)<0) return null; var rows=[];
      ROLES.forEach(function(r){ var h=holders(r[0])[0]; group(r[2]).forEach(function(m){ rows.push({m:{n:m.n,ph:memberPhone(m)},c:h?{n:h.n,ph:h.ph}:null,code:m.code,role:r[1]}); }); });
      return {sid:L.sid,rows:rows}; }

    return { requests:requests, view:function(w,sids){ load(); if(L&&sids.indexOf(L.sid)<0) L=null;
        w.append(el('h2','','Regional List'));
        if(!sids.length){ w.append(card(line('Set up a chapter sheet first.'))); return; }
        if(!L) upload(w,sids); else if(L.step==='send') send(w); else check(w,sids); },
      read:async function(buf){ return readList(await grid(buf)); } };
  };
})();
