/* Chapter Attendance Tracker. window.Attendance(H) returns {mount(root)}. H is supplied by index.html (data access, PDF, sharing). */
(function(){
'use strict';
var DEF=['Good','Humorous','Well Scripted','Needs To Improve','Needs Training'];
var ATT=['Present','Absent','Late','Substitute'], ASK=['Specific Ask','General Ask','No Ask'], GIVE=['Specific Give'];
function el(t,c,x){ var e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; }
function p2(n){ return (n<10?'0':'')+n; }
function today(){ var d=new Date(); return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
function fdate(k){ var q=String(k).split('-'), d=new Date(+q[0],+q[1]-1,+q[2]); if(isNaN(d.getTime())) return k; try{ return d.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}); }catch(e){ return k; } }
function sdate(k){ var q=String(k).split('-'); return q.length===3?q[2]+'/'+q[1]+'/'+q[0]:k; }
function norm(s){ return String(s||'').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu,' ').replace(/\s+/g,' ').trim(); }
function lev(a,b){ if(a===b) return 0; var m=a.length,n=b.length,p=[],i,j; if(!m||!n) return Math.max(m,n); for(j=0;j<=n;j++) p[j]=j; for(i=1;i<=m;i++){ var c=[i]; for(j=1;j<=n;j++) c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)); p=c; } return p[n]; }
function dm(a,b){ var r=Object.assign({},a); Object.keys(b).forEach(function(k){ var v=b[k]; if(v===null) delete r[k]; else if(v&&typeof v==='object'&&!Array.isArray(v)) r[k]=dm(r[k]&&typeof r[k]==='object'?r[k]:{},v); else r[k]=v; }); return r; }
function newId(){ return 'm'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36); }

/* ---- reading a weekly list (Excel, CSV, text, PDF) ---- */
var HDR=/^(s\.?\s?no\.?|sr\.?\s?no\.?|sl\.?\s?no\.?|serial(\s?no\.?)?|no\.?|name|names|member(s)?(\s?name)?|mobile(\s?no\.?)?|phone(\s?no\.?)?|contact(\s?no\.?)?|company|category|attendance|status|date|chapter|week.*|sr|sl|#)$/i;
function isName(s){ s=String(s||'').trim(); if(!/\p{L}{2,}/u.test(s)||HDR.test(s)||s.length>60) return false; return ((s.match(/\d/g)||[]).length)<=s.length/3; }
function namesFromRows(rows){ var out=[],seen={};
  rows.forEach(function(r){ var cells=r.map(function(c){ return String(c==null?'':c).trim(); }).filter(Boolean); if(!cells.length) return;
    if(HDR.test(cells[0])||(cells.length>1&&/^\d*$/.test(cells[0])&&HDR.test(cells[1]))) return;
    var nm=''; for(var i=0;i<cells.length;i++){ var c=cells[i].replace(/^\s*\d+[.)\-:]*\s+/,'').replace(/\s*[+\d][\d\s\-]{8,}$/,'').trim(); if(isName(c)){ nm=c; break; } }
    if(!nm) return; var k=norm(nm); if(seen[k]) return; seen[k]=1; out.push(nm); });
  return out; }
async function unzip(buf){ var u=new Uint8Array(buf), dv=new DataView(buf), n=u.length, e=-1, td=new TextDecoder(), out={};
  for(var i=n-22;i>=Math.max(0,n-66000);i--){ if(dv.getUint32(i,true)===0x06054b50){ e=i; break; } }
  if(e<0) throw new Error('zip'); var cnt=dv.getUint16(e+10,true), off=dv.getUint32(e+16,true);
  for(var k=0;k<cnt;k++){ if(dv.getUint32(off,true)!==0x02014b50) break;
    var meth=dv.getUint16(off+10,true), csz=dv.getUint32(off+20,true), nl=dv.getUint16(off+28,true), xl=dv.getUint16(off+30,true), cl=dv.getUint16(off+32,true), lo=dv.getUint32(off+42,true), name=td.decode(u.subarray(off+46,off+46+nl));
    off+=46+nl+xl+cl; if(!/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(name)) continue;
    var ds=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true), data=u.subarray(ds,ds+csz);
    if(meth===0) out[name]=data; else if(meth===8){ var r=new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))); out[name]=new Uint8Array(await r.arrayBuffer()); } }
  return out; }
async function xlsxRows(buf){ var z=await unzip(buf), td=new TextDecoder(), ss=[], P=new DOMParser();
  if(z['xl/sharedStrings.xml']){ var sd=P.parseFromString(td.decode(z['xl/sharedStrings.xml']),'text/xml'); [].forEach.call(sd.getElementsByTagName('si'),function(si){ var t=''; [].forEach.call(si.getElementsByTagName('t'),function(x){ if(!x.parentNode||x.parentNode.nodeName!=='rPh') t+=x.textContent; }); ss.push(t); }); }
  var names=Object.keys(z).filter(function(k){ return /worksheets\/sheet\d+\.xml$/.test(k); }).sort(function(a,b){ return parseInt(a.replace(/\D/g,''),10)-parseInt(b.replace(/\D/g,''),10); });
  if(!names.length) throw new Error('sheet'); var sh=P.parseFromString(td.decode(z[names[0]]),'text/xml'), rows=[];
  [].forEach.call(sh.getElementsByTagName('row'),function(r){ var cells=[]; [].forEach.call(r.getElementsByTagName('c'),function(c){ var t=c.getAttribute('t'), v=c.getElementsByTagName('v')[0], s='';
    if(t==='s'&&v) s=ss[parseInt(v.textContent,10)]||''; else if(t==='inlineStr') s=c.textContent; else if(v) s=v.textContent; cells.push(s); }); rows.push(cells); });
  return rows; }
function loadScript(src){ return new Promise(function(ok,no){ var s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=function(){ no(new Error('load')); }; document.head.append(s); }); }
async function pdfRows(buf){
  if(!window.pdfjsLib){ await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; }
  var pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(buf)}).promise, rows=[];
  for(var p=1;p<=pdf.numPages;p++){ var tc=await (await pdf.getPage(p)).getTextContent(), lines={};
    tc.items.forEach(function(it){ if(!String(it.str).trim()) return; var y=Math.round(it.transform[5]/4); (lines[y]=lines[y]||[]).push({x:it.transform[4],w:it.width||0,s:it.str}); });
    Object.keys(lines).map(Number).sort(function(a,b){ return b-a; }).forEach(function(y){ var its=lines[y].sort(function(a,b){ return a.x-b.x; }), cells=[], end=-1e9;
      its.forEach(function(it){ if(cells.length&&it.x-end<8) cells[cells.length-1]+=' '+it.s.trim(); else cells.push(it.s.trim()); end=it.x+it.w; }); rows.push(cells); }); }
  return rows; }
async function readList(file,pasted){
  if(pasted&&pasted.trim()) return namesFromRows(pasted.split(/\r?\n/).map(function(l){ return l.split(/[,\t;|]/); }));
  if(!file) throw new Error('none'); var n=file.name.toLowerCase(), buf=await file.arrayBuffer();
  if(/\.xlsx$|\.xlsm$/.test(n)) return namesFromRows(await xlsxRows(buf));
  if(/\.xls$/.test(n)) throw new Error('xls');
  if(/\.pdf$/.test(n)) return namesFromRows(await pdfRows(buf));
  return namesFromRows(new TextDecoder().decode(buf).split(/\r?\n/).map(function(l){ return l.split(/[,\t;|]/); })); }
function findMember(name,ms,used){ var q=norm(name), qs=q.split(' ').sort().join(' '), best='', bs=99;
  ms.forEach(function(m){ if(used[m.id]) return; var nm=norm(m.n), s=99; if(nm===q) s=0; else if(nm.split(' ').sort().join(' ')===qs) s=0.5; else if(q.length>=4&&nm.length>=4&&(nm.indexOf(q)>=0||q.indexOf(nm)>=0)) s=1; else { var d=lev(nm,q); if(d<=2&&Math.min(nm.length,q.length)>=6) s=2+d; else if(d<=1&&Math.min(nm.length,q.length)>=4) s=3; }
    if(s<bs){ bs=s; best=m.id; } });
  return bs<=4?best:''; }

/* ---- styles ---- */
function css(){ if(document.getElementById('atCss')) return; var s=document.createElement('style'); s.id='atCss';
  s.textContent='.at-w{display:flex;flex-direction:column;gap:8px}.at-c{border:1px solid var(--line,#ddd);border-radius:12px;padding:10px 12px;background:var(--card,#fff)}.at-r{display:flex;justify-content:space-between;align-items:center;gap:8px}'+
  '.at-g{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 2px}.at-ck{font:inherit;font-size:.82rem;min-height:36px;padding:4px 12px;border-radius:99px;border:1px solid var(--line,#bbb);background:var(--card,#fff);color:var(--ink,#111);cursor:pointer;touch-action:manipulation}'+
  '.at-ck[aria-pressed=true]{background:#1b4332;border-color:#1b4332;color:#fff}.at-ck.a[aria-pressed=true]{background:#a32d2d;border-color:#a32d2d}.at-ck.l[aria-pressed=true]{background:#854f0b;border-color:#854f0b}.at-ck.s[aria-pressed=true]{background:#185fa5;border-color:#185fa5}'+
  '.at-ck.akb{font-weight:700!important}.at-ck.akb:not([aria-pressed=true]){background:#F4EBD0!important;color:#1F4D36!important;border-color:#1F4D36!important;opacity:1}.at-lb.akl{color:#1F4D36!important;font-weight:700}:root:not([data-theme=light]) .at-lb.akl{color:#F4EBD0!important}'+
  '.at-lb{font-size:.76rem;color:var(--muted,#666);margin:6px 0 2px}.at-n{display:inline-flex;width:26px;height:26px;border-radius:50%;background:#1b4332;color:#fff;align-items:center;justify-content:center;font-size:.8rem;margin-right:8px;flex:none}'+
  '.at-dt{box-sizing:border-box;width:100%;max-width:100%;min-width:0;display:block;text-align:center;-webkit-appearance:none;appearance:none}.at-dt::-webkit-date-and-time-value{text-align:center;margin:0 auto}.at-vis{display:flex;flex-direction:column;gap:6px}.at-vf{display:flex;flex-direction:column;gap:6px}.at-vr{display:grid;grid-template-columns:2em minmax(0,1fr) auto 32px;gap:6px;align-items:center;border-top:1px solid var(--line,#ddd);padding:4px 0;font-size:.82rem;overflow-wrap:anywhere}.at-vr small{color:var(--muted,#666)}.at-vx{border:0;background:none;color:#a32d2d;font:inherit;min-height:32px;cursor:pointer}.at-ct .v{background:#f5ecd0;color:#1b4332}.at-ct{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;margin-top:10px;padding-top:10px;border-top:1px solid #e3e3e3}.at-ct>div{text-align:center;border-radius:8px;padding:6px 1px;font-size:.6rem}.at-ct b{display:block;font-size:1rem;font-weight:600}.at-ct .p{background:#e8f1ec;color:#1b4332}.at-ct .a{background:#fcebeb;color:#791f1f}.at-ct .l{background:#faeeda;color:#633806}.at-ct .s{background:#e6f1fb;color:#0c447c}.at-ct .m{background:#d6e6f7;color:#0c447c}.at-md{width:100%;min-height:44px;margin-top:8px;border-radius:12px;font-weight:600}.at-md[aria-pressed=true]{background:#185fa5!important;color:#fff!important;border-color:#185fa5!important}.at-md:disabled,.at-ck:disabled{opacity:.5}.at-pop{animation:atpop .5s}@keyframes atpop{0%{transform:scale(1.35)}100%{transform:scale(1)}}'+
  '.at-t{display:grid;grid-template-columns:1fr 1fr;gap:6px}.at-t>button{min-height:42px}.at-t button[aria-pressed=true]{background:#f5ecd0!important;color:#1b4332!important;border:1.5px solid #1b4332!important;font-weight:600}.at-sel{width:100%;min-height:40px}.at-b{display:inline-block;font-size:.72rem;padding:2px 8px;border-radius:99px;background:#e8f1ec;color:#1b4332}.at-b.n{background:#e6f1fb;color:#0c447c}.at-b.m{background:#faeeda;color:#633806}.at-in{width:100%;box-sizing:border-box;min-height:40px}.at-in[type=time]{-webkit-appearance:none;appearance:none;display:block;width:100%!important;max-width:100%;min-width:0;margin:0;text-align:center}.at-in[type=time]::-webkit-date-and-time-value{text-align:center;margin:0}.at-m{padding:7px 9px!important}.at-m .at-g{gap:4px;margin:2px 0 0}.at-m .at-ck{flex:1 1 auto;min-width:0;min-height:32px;padding:3px 3px;font-size:.72rem;white-space:nowrap}.at-m .at-lb{margin:3px 0 0;font-size:.68rem}.at-m .at-n{width:21px;height:21px;font-size:.72rem;margin-right:6px}.at-m .at-r>button{min-height:28px;padding:2px 9px;font-size:.72rem}.at-m .at-md{flex:none;width:100%;min-height:32px;margin-top:5px;border-radius:9px}.at-m .at-sel{min-height:32px;padding-top:2px;padding-bottom:2px;font-size:.8rem}.at-m .at-ct{margin-top:6px;padding-top:6px;gap:3px}.at-m .at-ct>div{padding:2px 1px;font-size:.56rem}.at-m .at-ct b{font-size:.82rem}.at-m textarea.at-in{min-height:52px}.at-row{display:grid;gap:5px;margin-top:2px}.at-row>.at-g{display:contents}.at-m .at-row .at-ck{width:100%;margin:0;min-height:40px;padding:2px 1px;border-radius:9px;font-size:.76rem;font-family:"Roboto Condensed",sans-serif-condensed,"Avenir Next Condensed","HelveticaNeue-Condensed","Arial Narrow","Liberation Sans Narrow",sans-serif;font-stretch:condensed;font-weight:500;line-height:1.15;white-space:pre;overflow:hidden}.at-m .at-row .s{order:2}.at-m .at-row .at-md{order:1}.at-ag{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:2px}.at-ag.three{grid-template-columns:repeat(3,minmax(0,1fr))}.at-peer{border-top:1px solid var(--line);margin-top:6px;padding-top:4px}.at-ic{display:flex;align-items:center;gap:8px;min-height:36px;font-weight:600;cursor:pointer}.at-ic input{width:20px;height:20px;margin:0;accent-color:#2E8B57}.at-can{margin-top:6px;padding:6px 10px;border-radius:8px;background:rgba(46,139,87,.14);font-size:.85rem}.at-m .at-ag.three .at-ck{min-height:30px;padding:1px 3px}.at-ag>div:not(.at-ab),.at-ag .at-g{display:contents}.at-ag .at-ab{grid-column:1/-1;order:2}.at-ag .at-ab:empty{display:none}.at-m .at-ag .at-ck{width:100%;margin:0;min-height:40px;padding:2px 3px;border-radius:9px;font-size:.76rem;line-height:1.15;white-space:normal;font-family:"Roboto Condensed",sans-serif-condensed,"Avenir Next Condensed","HelveticaNeue-Condensed","Arial Narrow","Liberation Sans Narrow",sans-serif;font-stretch:condensed}';
  document.head.append(s); }

window.Attendance=function(H){
  var S={sheets:{},sid:'',weeks:{},date:today(),view:'sheet',q:Promise.resolve(),stat:'',statEl:null,sumEl:null,tab:'from',imp:null,loadedSid:'',root:null,edit:null};
  function btn(t,f,c){ var b=el('button','btn small'+(c?' '+c:''),t); b.type='button'; b.addEventListener('click',f); return b; }
  function opts(){ var o=H.opts&&H.opts(); return (o&&o.length)?o:DEF; }
  function sheet(){ return S.sheets[S.sid]; }
  function sids(){ return Object.keys(S.sheets).filter(function(k){ return S.sheets[k]&&S.sheets[k].n; }).sort(function(a,b){ return String(S.sheets[a].n).localeCompare(String(S.sheets[b].n)); }); }
  function uid(){ return H.uid?H.uid():''; }
  function A0(){ return H.acc?H.acc():null; }
  function canMark(){ if(H.isOwner()) return true; var a=A0(); if(a) return a.tw>=2; var sh=sheet(); if(!sh||!uid()) return false; var au=sh.au||(sh.co?[sh.co]:[]); return au.indexOf(uid())>=0; }
  function canMed(){ if(H.isOwner()) return true; var a=A0(); if(a) return a.me>=2; var sh=sheet(); if(!sh||!uid()) return false; var o=sh.ob||{}, mu=sh.mu||[o.pr,o.vp,o.st]; return mu.indexOf(uid())>=0; }
  function viewMed(){ if(H.isOwner()) return true; var a=A0(); return a?a.me>=1:true; }
  function own(){ if(H.isOwner()) return false; var a=A0(); return a?!!a.own:true; }
  function tabOk(t){ if(H.isOwner()) return true; var a=A0(); if(!a) return t==='sheet'; if(t==='sheet') return a.tw>=1; if(t==='hist') return a.hi>=1&&!a.own; if(t==='sum') return a.su>=1; return false; }
  function pkey(p){ var d=String(p||'').replace(/\D/g,''); return d.length>=10?d.slice(-10):''; }
  function myIds(){ var sh=sheet(), k=pkey(H.myPhone&&H.myPhone()), o={}; if(!k||!sh) return o; var m=sh.mem||{}; Object.keys(m).forEach(function(i){ if(pkey(m[i]&&m[i].ph)===k) o[i]=1; }); return o; }
  function recOf(id){ var w=S.weeks[S.date]; return (w&&w.rec&&w.rec[id])||{}; }
  function members(date){ var sh=sheet(), w=S.weeks[date], arr=[]; if(!sh) return arr;
    if(w&&w.ord){ Object.keys(w.ord).forEach(function(id){ if(w.rm&&w.rm[id]) return; arr.push({id:id,n:(w.nm&&w.nm[id])||(sh.mem&&sh.mem[id]&&sh.mem[id].n)||'',o:w.ord[id]}); }); }
    else { var pv=null; Object.keys(S.weeks).filter(function(d){ return d<date&&S.weeks[d]&&S.weeks[d].ord; }).sort().forEach(function(d){ pv=S.weeks[d]; });
      Object.keys(sh.mem||{}).forEach(function(id){ var m=sh.mem[id]; if(!m||!m.n) return; arr.push({id:id,n:m.n,o:(pv&&pv.ord&&pv.ord[id]!=null)?pv.ord[id]:1e6+(m.o||0)}); }); }
    return arr.sort(function(a,b){ return (a.o-b.o)||String(a.n).localeCompare(String(b.n)); }); }
  function counts(date){ var c={Present:0,Absent:0,Late:0,Substitute:0,Medical:0,'Specific Ask':0,'General Ask':0,'No Ask':0,'Specific Give':0,done:0}, w=S.weeks[date]||{}, ms=members(date);
    ms.forEach(function(m){ var r=(w.rec&&w.rec[m.id])||{}; if(r.a) c[r.a]=(c[r.a]||0)+1; if(r.k) c[r.k]=(c[r.k]||0)+1; if(r.gv) c[r.gv]=(c[r.gv]||0)+1; if(r.a&&r.k) c.done++; }); c.total=ms.length; return c; }
  function stat(){ if(S.statEl) S.statEl.textContent=S.stat; }
  function sum(){ if(!S.sumEl) return; var c=counts(S.date); S.sumEl.textContent='Present '+c.Present+', Absent '+c.Absent+', Late '+c.Late+', Substitute '+c.Substitute+', Medical '+c.Medical+'. Specific Ask '+c['Specific Ask']+', General Ask '+c['General Ask']+', No Ask '+c['No Ask']+'. Specific Give '+c['Specific Give']+'. '+c.done+' of '+c.total+' fully marked.'; }
  function commit(patch){ var date=S.date, sid=S.sid, w=S.weeks[date];
    if(!w){ patch.ord=patch.ord||{}; patch.nm=patch.nm||{}; members(date).forEach(function(m,i){ if(patch.ord[m.id]===undefined) patch.ord[m.id]=i+1; if(patch.nm[m.id]===undefined) patch.nm[m.id]=m.n; }); }
    patch.sv=Date.now(); patch.by=H.name(); S.weeks[date]=dm(S.weeks[date]||{},patch); S.stat='Saving...'; stat();
    S.q=S.q.then(function(){ return H.put('cr/atw/'+sid+'/'+date,patch,{}); }).then(function(ok){ S.stat=ok?'All changes saved':(window.crPreview?'View only: nothing is saved.':'Not saved. Check your internet and try again.'); stat(); return ok; },function(){ S.stat=(window.crPreview?'View only: nothing is saved.':'Not saved. Check your internet and try again.'); stat(); return false; });
    return S.q; }
  function setRec(id,key,val){ var r={}; r[key]=val; var rc={}; rc[id]=r; commit({rec:rc}); sum(); }
  function maxOrd(){ var m=0; members(S.date).forEach(function(x){ if(x.o>m) m=x.o; }); return m; }
  async function loadWeeks(){ if(S.loadedSid===S.sid) return; var sid=S.sid; S.asks={}; S.conn={}; var shown=false, asks=Promise.all([loadAsks(sid),loadConn(sid)]).then(function(){ if(shown&&S.sid===sid&&S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')&&!/^(INPUT|TEXTAREA)$/.test((document.activeElement||{}).tagName)) draw(); }); try{ S.weeks=await H.list('cr/atw/'+sid+'/',function(m){ if(S.sid===sid&&S.loadedSid===sid&&S.root&&S.root.isConnected){ S.weeks=m; if(!(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.at-vf'))) draw(); } }); }catch(e){ S.weeks={}; } var late=true; await Promise.race([asks.then(function(){ late=false; }),new Promise(function(res){ setTimeout(res,150); })]); shown=late; S.loadedSid=sid; }
  /* a tracker tick lets the database send every chapter; Attendance still shows only the person's own */
  function ownOnly(m){ if(!H.narrow||!H.narrow()) return m; var out={}, me=uid(); Object.keys(m||{}).forEach(function(k){ if(myChapter(m[k])||((m[k]||{}).rd||[]).indexOf(me)>=0) out[k]=m[k]; }); return out; }
  async function loadSheets(){ try{ S.sheets=await H.list('cr/att/',function(m){ S.sheets=m=ownOnly(m); var k2=sids(); if(!S.sheets[S.sid]) S.sid=k2[0]||''; if(S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')) draw(); }); S.sheets=ownOnly(S.sheets); }catch(e){ S.sheets={}; } var k=sids(); if(!S.sheets[S.sid]) S.sid=k[0]||''; }

  /* ---- member Ask and Give ---- */
  var KINDS=[['Specific Ask','sa'],['General Ask','ga'],['Specific Give','sg']], AQ={};
  function kindOf(t){ var k=KINDS.filter(function(x){ return x[0]===t; })[0]; return k?k[1]:''; }
  function askOf(m,date,t){ var k=kindOf(t), sh=sheet(); if(!k||!sh||!S.asks) return ''; var c=(sh.mem&&sh.mem[m.id])||(sh.pool&&sh.pool[m.id])||{}, ph=pkey(c.ph); if(!ph) return ''; var best=null;
    Object.keys(S.asks).forEach(function(x){ var v=S.asks[x]; if(x.indexOf(date+'_')===0&&v&&v[k]&&pkey(v.ph)===ph&&(!best||(v.at||0)>(best.at||0))) best=v; }); return best?best[k]:''; }
  function askLines(m,date){ return KINDS.map(function(x){ var t=askOf(m,date,x[0]); return t?x[0]+': '+t:''; }).filter(Boolean); }
  async function loadAsks(sid){ try{ S.asks=await H.list('cr/atq/'+sid+'/',function(m){ if(S.sid===sid){ S.asks=m; if(S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')&&!/^(INPUT|TEXTAREA)$/.test((document.activeElement||{}).tagName)) draw(); } }); }catch(e){ S.asks={}; } }
  async function loadConn(sid){ try{ S.conn=await H.list('cr/atc/'+sid+'/',function(m){ if(S.sid===sid){ S.conn=m; if(S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')&&!/^(INPUT|TEXTAREA)$/.test((document.activeElement||{}).tagName)) draw(); } }); }catch(e){ S.conn={}; } }
  function nameByPh(ph,dflt){ var sh=sheet(), k=pkey(ph), n=''; if(sh&&k) [sh.mem,sh.pool].forEach(function(o){ Object.keys(o||{}).forEach(function(i){ if(!n&&o[i]&&pkey(o[i].ph)===k) n=o[i].n||''; }); }); return n||dflt||'Member'; }
  /* everyone else in this chapter who saved an ask or give for this meeting, each with "I Can Connect" boxes */
  function peersView(r){ var sh=sheet(), sid=S.sid, me=H.uid();
    var RG=[['7d','7 Days',7,0],['15d','15 Days',15,0],['1m','1 Month',0,1],['3m','3 Months',0,3],['6m','6 Months',0,6]], rg='7d'; try{ rg=localStorage.getItem('crAskRange')||'7d'; }catch(e){}
    var cur=RG.filter(function(x){ return x[0]===rg; })[0]||RG[0], cut=new Date(); cut.setHours(0,0,0,0); if(cur[2]) cut.setDate(cut.getDate()-cur[2]); else cut.setMonth(cut.getMonth()-cur[3]);
    var from=cut.getFullYear()+'-'+('0'+(cut.getMonth()+1)).slice(-2)+'-'+('0'+cut.getDate()).slice(-2); /* rolling window, counted back from today */
    var ids=Object.keys(S.asks||{}).filter(function(x){ var v=S.asks[x]; return x.slice(0,10)>from&&x.slice(11)!==me&&v&&KINDS.some(function(k){ return v[k[1]]; }); });
    var h=el('b','','All Users - '+((sh&&sh.n)||'')); h.style.cssText='display:block;margin:10px 2px 6px'; r.append(h);
    var rb=el('div'); rb.style.cssText='display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0 0 4px'; RG.forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',x===cur); b.style.cssText='min-height:32px;padding:2px 1px;margin:0;font-size:.7rem;white-space:nowrap'; if(x===cur) b.style.cssText+=';background:#f5ecd0;color:#1b4332;border:1.5px solid #1b4332;font-weight:700'; b.onclick=function(){ try{ localStorage.setItem('crAskRange',x[0]); }catch(e){} draw(); }; rb.append(b); }); r.append(rb);
    if(!ids.length){ r.append(el('div','at-c','No other member has saved an Ask or Give in the last '+cur[1].toLowerCase()+'.')); return; }
    ids.map(function(x){ var v=S.asks[x]; return {uid:x.slice(11),d:x.slice(0,10),v:v,n:nameByPh(v.ph,v.n)}; }).sort(function(a,b){ return b.d.localeCompare(a.d)||String(a.n).localeCompare(String(b.n)); }).forEach(function(p){
      var c=el('div','at-c at-m'), nm=el('div','',p.n); nm.style.fontWeight='600'; c.append(nm,el('div','at-lb',fdate(p.d))); var ckey=p.d+'_'+me, mine=((S.conn||{})[ckey]&&S.conn[ckey].to)||{};
      KINDS.forEach(function(k){ if(!p.v[k[1]]) return; var it=el('div','at-peer'); it.append(el('div','at-lb akl',k[0])); var tx=el('div','',p.v[k[1]]); tx.style.textTransform='none'; it.append(tx);
        var lb=el('label','at-ic'), cb=el('input'); cb.type='checkbox'; cb.checked=!!(mine[p.uid]&&mine[p.uid][k[1]]); lb.append(cb,document.createTextNode(k[1]==='sg'?'I Need To Get Connected':'I Can Connect'));
        cb.onchange=async function(){ var on=cb.checked, to={}, one={}; one[k[1]]=on; to[p.uid]=one; var pt={ph:String((H.myPhone&&H.myPhone())||''),n:H.name(),at:Date.now(),to:to}; cb.disabled=true; var ok=false; try{ ok=await H.put('cr/atc/'+sid+'/'+ckey,pt,{}); }catch(e){} cb.disabled=false;
          if(!ok){ cb.checked=!on; H.toast('Not saved. Check your internet.'); return; }
          S.conn=S.conn||{}; var d=S.conn[ckey]||(S.conn[ckey]={ph:pt.ph,n:pt.n,to:{}}); d.to=d.to||{}; d.to[p.uid]=Object.assign({},d.to[p.uid],one); mine=d.to; };
        it.append(lb); c.append(it); });
      /* the others' cards fold to name and date, by the switch or by tapping the name */
      var fk=sid+'|'+p.d+'|'+p.uid, shut=false; try{ shut=localStorage.getItem('crAllShut_'+sid)==='1'; }catch(e){} S.pf=S.pf||{}; if(S.pf[fk]!==undefined) shut=S.pf[fk];
      var car=el('span'), apply=function(){ [].slice.call(c.children,2).forEach(function(z){ z.style.display=shut?'none':''; }); car.textContent=shut?' \u25B8':' \u25BE'; nm.setAttribute('aria-expanded',!shut); };
      car.setAttribute('aria-hidden','true'); nm.append(car); nm.style.cursor='pointer'; nm.setAttribute('role','button'); nm.tabIndex=0; nm.onclick=function(){ shut=!shut; S.pf[fk]=shut; apply(); }; nm.onkeydown=function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); nm.onclick(); } }; apply();
            r.append(c); }); }
  function nextMeet(wk){ var ds=Object.keys(wk||{}).filter(function(d){ return wk[d]&&wk[d].ord; }).sort(), t=new Date(); if(!ds.length) return today(); var q=ds[ds.length-1].split('-'), w=new Date(+q[0],+q[1]-1,+q[2]).getDay(); t.setDate(t.getDate()+(w-t.getDay()+7)%7); return t.getFullYear()+'-'+p2(t.getMonth()+1)+'-'+p2(t.getDate()); }
  function askBox(host,sid,fixed,wk){ var st=AQ[sid]||(AQ[sid]={date:'',kind:'',draft:{},saved:null,msg:''}); var box=el('div'); host.append(box);
    var key=function(d){ return d+'_'+H.uid(); };
    var paint=function(){ box.textContent=''; var date=fixed||st.date||(st.date=nextMeet(wk));
      if(!fixed){ box.append(el('div','at-lb','Meeting Date')); var di=el('input','at-in at-dt'); di.type='date'; di.value=date; di.setAttribute('aria-label','Meeting date for my ask and give'); di.onchange=function(){ if(!di.value) return; st.date=di.value; st.msg=''; paint(); }; box.append(di); }
      var g=el('div','at-ag three'); g.style.marginTop='6px'; var own0=(st.saved&&st.saved[key(date)])||{};
      KINDS.forEach(function(x){ var b=el('button','at-ck akb',x[0]+(own0[x[1]]?' \u2022':'')); b.type='button'; b.setAttribute('aria-pressed',st.kind===x[1]); b.onclick=function(){ st.kind=st.kind===x[1]?'':x[1]; st.msg=''; paint(); }; g.append(b); }); box.append(g);
      if(st.kind){ var name=KINDS.filter(function(x){ return x[1]===st.kind; })[0][0], dk=date+'|'+st.kind, kind=st.kind; box.append(el('div','at-lb akl','My '+name));
        var ta=el('textarea','at-in'); ta.rows=3; ta.maxLength=500; ta.placeholder='Type here'; ta.style.textTransform='none'; ta.setAttribute('aria-label','My '+name); ta.disabled=!st.saved; ta.value=st.draft[dk]!==undefined?st.draft[dk]:(own0[kind]||''); ta.oninput=function(){ st.draft[dk]=ta.value; }; box.append(ta);
        var sv=btn('Save',async function(){ if(!st.saved) return; var v=ta.value.trim(), pt={ph:String((H.myPhone&&H.myPhone())||''),n:H.name(),at:Date.now()}; pt[kind]=v; sv.disabled=true; st.msg='Saving...'; var ok=false; try{ ok=await H.put('cr/atq/'+sid+'/'+key(date),pt,{}); }catch(e){} if(ok){ st.saved[key(date)]=Object.assign({},st.saved[key(date)],pt); delete st.draft[dk]; st.kind=''; st.msg='Saved'; } else st.msg=(window.crPreview?'View only: nothing is saved.':'Not saved. Check your internet and try again.'); paint(); },'primary'); sv.style.cssText+=';width:100%;min-height:44px;margin-top:8px'; box.append(sv); }
      KINDS.forEach(function(x){ if(!own0[x[1]]) return; var who=Object.keys(st.conn||{}).filter(function(k){ var v=st.conn[k]; return k.indexOf(date+'_')===0&&v&&v.to&&v.to[H.uid()]&&v.to[H.uid()][x[1]]; }).map(function(k){ return {n:nameByPh(st.conn[k].ph,st.conn[k].n),ph:String(st.conn[k].ph||'').replace(/\D/g,'')}; }); if(!who.length) return; var w=el('div','at-can'); w.append(el('b','',x[0]+': '+who.length+(x[1]==='sg'?' Need To Get Connected':' Can Connect You'))); who.forEach(function(p,i){ var row=el('div'); row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;padding-top:6px;border-top:1px solid rgba(46,139,87,.45)'; var nm=el('span'); nm.style.cssText='flex:1 1 auto;min-width:0;overflow-wrap:anywhere'; nm.append(el('span','at-n',String(i+1)),document.createTextNode(p.n)); row.append(nm); if(p.ph.length>=10){ var a=el('a','','\uD83D\uDCDE Call'); a.href='tel:'+(p.ph.length===10?'+91':'+')+p.ph; a.setAttribute('aria-label','Call '+p.n); a.style.cssText='flex:none;display:inline-flex;align-items:center;min-height:32px;padding:0 14px;border-radius:9px;background:#1f7a3a;color:#fff;font-weight:700;text-decoration:none'; row.append(a); } w.append(row); }); box.append(w); });
      var msg=el('div','at-lb',st.fail?'Could not load your entries: '+st.fail:st.msg); msg.style.textTransform='none'; msg.setAttribute('aria-live','polite'); box.append(msg); if(st.fail){ var rb=btn('Try Again',function(){ st.retry(); }); rb.style.width='100%'; box.append(rb); } };
    var load=function(left){ H.list('cr/atq/'+sid+'/',function(m){ st.saved=m||{}; if(box.isConnected&&!st.kind) paint(); }).then(function(m){ st.saved=m||{}; st.fail=''; if(box.isConnected) paint(); },function(e){ if(left>0){ setTimeout(function(){ load(left-1); },2000); return; } st.fail=String((e&&e.message)||e||'').slice(0,120)||'unknown error'; if(box.isConnected) paint(); }); };
    var gotConn=function(m){ st.conn=m||{}; if(box.isConnected&&!st.kind) paint(); };
    H.list('cr/atc/'+sid+'/',gotConn).then(gotConn,function(){});
    st.retry=function(){ st.fail=''; paint(); load(2); };
    paint(); load(2); }

  /* ---- visitors a member invited ----
     Those the coordinator adds are kept with the week (rec.vis); those members add for themselves are kept in their own entry (cr/atq), the only place they may write. rec.vx hides one the coordinator removed. */
  function memPh(id){ var sh=sheet(), c=(sh.mem&&sh.mem[id])||(sh.pool&&sh.pool[id])||{}; return pkey(c.ph); }
  function visitorsOf(id){ var p=per(), t=new Date(), cut=p?new Date(t.getFullYear(),t.getMonth()-p,t.getDate()):null, ph=memPh(id), found={}, gone={}, me=H.uid();
    var inWin=function(d){ if(d===S.date) return true; if(d>today()) return false; if(!cut) return true; var q=d.split('-'); return new Date(+q[0],+q[1]-1,+q[2])>cut; };
    var add=function(vid,v,d,by){ if(v&&v.n&&inWin(d)) found[vid]={id:vid,v:v,d:d,by:by}; };
    Object.keys(S.weeks).forEach(function(d){ var r=S.weeks[d]&&S.weeks[d].rec&&S.weeks[d].rec[id]; if(!r) return; Object.keys(r.vis||{}).forEach(function(k){ add(k,r.vis[k],d,''); }); Object.keys(r.vx||{}).forEach(function(k){ gone[k]=1; }); });
    if(ph) Object.keys(S.asks||{}).forEach(function(x){ var a=S.asks[x]; if(a&&a.vis&&pkey(a.ph)===ph) Object.keys(a.vis).forEach(function(k){ add(k,a.vis[k],x.slice(0,10),x.slice(11)||me); }); });
    return Object.keys(found).filter(function(k){ return !gone[k]; }).map(function(k){ return found[k]; }).sort(function(a,b){ return a.d.localeCompare(b.d)||(a.v.at||0)-(b.v.at||0); }); }
  async function ownVisit(date,vid,val){ var key=date+'_'+H.uid(), one={}; one[vid]=val; var pt={ph:String((H.myPhone&&H.myPhone())||''),n:H.name(),vis:one}, ok=false;
    try{ ok=await H.put('cr/atq/'+S.sid+'/'+key,pt,{}); }catch(e){} if(ok){ S.asks=S.asks||{}; S.asks[key]=dm(S.asks[key]||{},pt); } else H.toast(window.crPreview?'View only: nothing is saved.':'Not saved. Check your internet and try again.'); return ok; }
  function visitBox(m,mayAdd,onCount){ var box=el('div','at-vis'); S.vo=S.vo||{};
    var paint=function(){ box.textContent=''; var list=visitorsOf(m.id), key=S.sid+'|'+m.id, st=S.vo[key]||(S.vo[key]={open:false,n:'',p:'',b:''});
      if(!mayAdd&&!list.length) return; box.append(el('div','at-lb','Visitors'));
      if(mayAdd){ var ob=btn('+ Add Visitor',function(){ st.open=!st.open; paint(); }); ob.setAttribute('aria-expanded',st.open); ob.style.cssText+=';width:100%;margin:0'; box.append(ob); }
      if(mayAdd&&st.open){ var f=el('div','at-vf'); [['n','Visitor Name','text',60],['p','Phone Number (Optional)','tel',20],['b','Business Name (Optional)','text',80]].forEach(function(x){ var i=el('input','at-in'); i.type=x[2]; i.maxLength=x[3]; i.placeholder=x[1]; i.setAttribute('aria-label',x[1]+' for '+m.n); i.value=st[x[0]]; i.oninput=function(){ st[x[0]]=i.value; }; f.append(i); });
          var sv=btn('Save Visitor',async function(){ var n=st.n.replace(/\s+/g,' ').trim(); if(!n) return H.toast('Enter the visitor name');
            var vid='v'+newId().slice(1), v={n:n,p:st.p.trim(),b:st.b.trim(),at:Date.now()}, ok; sv.disabled=true;
            if(canMark()){ var one={}; one[vid]=v; var rc={}; rc[m.id]={vis:one}; ok=await commit({rec:rc}); } else ok=await ownVisit(S.date,vid,v);
            sv.disabled=false; if(ok){ S.vo[key]={open:false,n:'',p:'',b:''}; st=S.vo[key]; H.toast('Visitor saved'); paint(); onCount(); } },'primary'); sv.style.cssText+=';width:100%;min-height:44px;margin:0'; f.append(sv); box.append(f); }
      list.forEach(function(x,i){ var row=el('div','at-vr'), who=el('div'), more=[x.v.p,x.v.b].filter(Boolean).join(' \u2022 '); who.append(el('div','',x.v.n)); if(more) who.append(el('small','',more));
        row.append(el('b','',(i<9?'0':'')+(i+1)),who,el('span','',sdate(x.d).slice(0,5)));
        /* a member may remove only what they added themselves */
        if(canMark()||x.by===H.uid()){ var rm=el('button','at-vx','\u2715'); rm.type='button'; rm.setAttribute('aria-label','Remove visitor '+x.v.n); rm.onclick=async function(){ if(!confirm('Remove visitor '+x.v.n+'?')) return; var ok;
            if(x.by===H.uid()) ok=await ownVisit(x.d,x.id,null);
            else { var keep=S.date, r={}, rc={}; if(x.by){ r.vx={}; r.vx[x.id]=true; } else { r.vis={}; r.vis[x.id]=null; } rc[m.id]=r; if(!x.by) S.date=x.d; var p=commit({rec:rc}); S.date=keep; ok=await p; }
            paint(); onCount(); }; row.append(rm); } else row.append(el('span'));
        box.append(row); }); };
    paint(); return box; }

  /* ---- reports ---- */
  function lineOf(m,w){ var r=(w.rec&&w.rec[m.id])||{}; return [(r.a||'Not marked')+lateTxt(r)+medTxt(r),r.k||'',r.gv||'',r.p||''].filter(Boolean).join(', ')+askLines(m,S.date).map(function(t){ return '\n   '+t; }).join(''); }
  function waText(){ var sh=sheet(), c=counts(S.date), w=S.weeks[S.date]||{}, t='*'+sh.n+' - Attendance*\n'+fdate(S.date)+'\n\nPresent '+c.Present+', Absent '+c.Absent+', Late '+c.Late+', Substitute '+c.Substitute+', Medical '+c.Medical+'\nSpecific Ask '+c['Specific Ask']+', General Ask '+c['General Ask']+', No Ask '+c['No Ask']+'\nSpecific Give '+c['Specific Give']+'\n\n';
    members(S.date).forEach(function(m,i){ t+=(i+1)+'. '+m.n+' - '+lineOf(m,w)+'\n'; }); return t+'\nSoftware Generated By Chirag Dand \uD83E\uDEB4\uD83E\uDEB4'; }
  async function pdf(){ var sh=sheet(), c=counts(S.date), w=S.weeks[S.date]||{}, doc=new H.PDF.Doc();
    doc.text(H.brand()+' - '+sh.n+' Attendance',{size:16,bold:true,after:4,color:'0 0.4 0.15'}); doc.text(fdate(S.date),{size:10,after:3});
    doc.text('Present '+c.Present+'   Absent '+c.Absent+'   Late '+c.Late+'   Substitute '+c.Substitute+'   Medical '+c.Medical,{size:10}); doc.text('Specific Ask '+c['Specific Ask']+'   General Ask '+c['General Ask']+'   No Ask '+c['No Ask']+'   Specific Give '+c['Specific Give'],{size:10,after:3}); doc.rule();
    members(S.date).forEach(function(m,i){ var r=(w.rec&&w.rec[m.id])||{}; doc.text((i+1)+'. '+m.n,{size:10,bold:true,before:4}); doc.text('Attendance: '+(r.a||'Not marked')+lateTxt(r)+medTxt(r)+'   Ask: '+(r.k||'-')+'   Give: '+(r.gv||'-')+(r.p?'   Overall Performance: '+r.p:''),{size:9,indent:12}); askLines(m,S.date).forEach(function(t){ doc.text(t,{size:9,indent:12}); }); });
    doc.rule(); doc.text('Software Generated By Chirag Dand',{size:8,before:6});
    var bytes=doc.build(sh.n+' - Attendance'); await H.savePdf(bytes,(sh.n+' Attendance '+S.date).replace(/[^\w\- ]+/g,'')+'.pdf',false); }

  /* ---- screens ---- */
  function modal(id,title,build,still){ var r=H.dlg(id), d=r[0], b=r[1]; b.append(el('h2','',title)); build(b,function(){ d.close(); }); H.openDlg(d); if(!still) setTimeout(function(){ var i=b.querySelector('input,textarea'); if(i) i.focus(); },80); return d; }
  function errEl(){ var e=el('div','at-lb',''); e.style.color='#a32d2d'; e.setAttribute('aria-live','polite'); return e; }
  function head(r){ var ks=sids();
    if(ks.length>1){ var s=el('select','at-sel'); s.setAttribute('aria-label','Chapter sheet'); ks.forEach(function(k){ var o=el('option','',S.sheets[k].n); o.value=k; if(k===S.sid) o.selected=true; s.append(o); }); s.onchange=async function(){ S.sid=s.value; if(S.view==='roles'){ S.rsid=S.sid; S.rsel={}; S.rmsg=''; S.rbp=null; } S.loadedSid=''; S.weeks={}; S.date=today(); await loadWeeks(); draw(); }; r.append(s); }
    var tb=el('div','at-t at-nav'); var tabs=[['sheet','This Week'],['hist','History'],['sum','Summary']].filter(function(t){ return tabOk(t[0]); }); if(H.isOwner()) tabs.push(['mng','Manage']);
    tb.style.gridTemplateColumns='repeat('+tabs.length+',minmax(0,1fr))';
    tabs.forEach(function(t){ var b=el('button','btn small',t[1]); b.type='button'; b.setAttribute('aria-pressed',S.view===t[0]||(t[0]==='sheet'&&(S.view==='add'||S.view==='imp'))||(t[0]==='mng'&&(S.view==='roles'||S.view==='acc'))); b.onclick=function(){ S.view=t[0]; if(t[0]!=='mng') S.loadedSid=''; draw(); }; tb.append(b); }); r.append(tb); }
  function ft(t){ var q=String(t||'').split(':'); if(q.length<2) return ''; var h=+q[0], ap=h>=12?'PM':'AM'; h=h%12||12; return h+':'+q[1]+' '+ap; }
  function medTxt(r){ return r.a==='Medical'?(r.mc?' (certificate attached)':''):''; }
  function lateTxt(r){ return r.a==='Late'?(r.lt?' ('+ft(r.lt)+')':' (time not set)'):''; }
  function chips(m,key,list,cls,tw){ var g=el('div','at-g'), cur=recOf(m.id)[key];
    var label=function(b,t){ var r=recOf(m.id); var dot=key!=='a'&&askOf(m,S.date,t)?' \u2022':''; b.textContent=(t==='Late'&&r.a==='Late'&&r.lt)?'Late\n'+ft(r.lt):t+dot; };
    var ab=el('div','at-ab'), showAsk=function(){ ab.textContent=''; if(key==='a') return; var sel=recOf(m.id)[key]; list.forEach(function(t){ if(canMark()&&t!==sel) return; if(!kindOf(t)) return; var tx=askOf(m,S.date,t); if(!tx&&t!==sel) return; var bx=el('div','at-c'); bx.style.marginTop='6px'; bx.append(el('div','at-lb akl',t)); var p=el('div','',tx||'Nothing typed by the member'); p.style.cssText='text-transform:none;white-space:pre-wrap;overflow-wrap:anywhere'; bx.append(p); ab.append(bx); }); };
    var timeBox=function(){ if(!tw) return; tw.textContent=''; var r=recOf(m.id); if(r.a!=='Late') return; var bx=el('div','at-c'); bx.style.cssText='background:#faeeda;border-color:#ef9f27;margin-top:6px'; var l=el('label'); l.style.cssText='display:flex;flex-direction:column;gap:4px;font-size:.82rem;color:#633806;text-align:center'; l.append(el('span','','Came in at')); var ti=el('input','at-in'); ti.type='time'; ti.disabled=!canMark(); ti.value=r.lt||''; ti.setAttribute('aria-label','Time '+m.n+' came in');
      ti.onchange=function(){ setRec(m.id,'lt',ti.value); [].forEach.call(g.children,function(x){ if(x.dataset.v==='Late') label(x,'Late'); }); if(/Android/i.test(navigator.userAgent)&&ti.value) tw.textContent=''; };
      ti.onblur=function(){ if(ti.value) setTimeout(function(){ if(bx.parentNode===tw) tw.textContent=''; },150); }; l.append(ti); bx.append(l); tw.append(bx); };
    list.forEach(function(t){ var b=el('button','at-ck '+(cls&&cls[t]||'')+(key==='a'?'':' akb'),t); b.type='button'; b.dataset.v=t; label(b,t); b.disabled=!canMark(); b.setAttribute('aria-pressed',cur===t);
      b.onclick=function(){ if(key==='a'&&t==='Late'&&tw&&!tw.firstChild&&recOf(m.id).a==='Late'){ timeBox(); return; } var nv=recOf(m.id)[key]===t?'':t; if(key==='a'){ var rc={}, rr={a:nv}, wasMed=recOf(m.id).a==='Medical'; if(nv!=='Late') rr.lt=''; if(wasMed){ rr.mc=null; dropAtt(S.date+'_'+m.id); } rc[m.id]=rr; commit({rec:rc}); sum(); if(S.cts&&S.cts[m.id]) S.cts[m.id](nv); } else setRec(m.id,key,nv);
        [].forEach.call(g.children,function(x){ x.setAttribute('aria-pressed',x.dataset.v===nv); label(x,x.dataset.v); }); timeBox(); showAsk(); }; g.append(b); });
    if(key==='a') setTimeout(function(){ if(!recOf(m.id).lt) timeBox(); },0); if(key==='a') return g; showAsk(); var wr=el('div'); wr.append(g,ab); return wr; }
  function per(){ return S.per===undefined?6:S.per; }
  function baseCounts(){ var p=per(), t=new Date(), cut=p?new Date(t.getFullYear(),t.getMonth()-p,t.getDate()):null, tt=today(), B={};
    Object.keys(S.weeks).forEach(function(d){ var w=S.weeks[d]; if(!(w&&w.ord)||d===S.date||d>tt) return; if(cut){ var q=d.split('-'); if(!(new Date(+q[0],+q[1]-1,+q[2])>cut)) return; }
      Object.keys(w.rec||{}).forEach(function(id){ var a=w.rec[id]&&w.rec[id].a; if(!a) return; var o=B[id]||(B[id]={}); o[a]=(o[a]||0)+1; }); });
    var inWin=true; if(cut){ var q2=S.date.split('-'); inWin=new Date(+q2[0],+q2[1]-1,+q2[2])>cut; } S.cutOk=inWin; return B; }
  function ctBox(id,B,pop){ var d=el('div','at-ct'), cur=S.cutOk?recOf(id).a:''; [['Present','p'],['Absent','a'],['Late','l'],['Substitute','s'],['Medical','m']].forEach(function(x){ var v=((B[id]||{})[x[0]]||0)+(cur===x[0]?1:0); var c=el('div',x[1]+(pop===x[0]?' at-pop':'')); c.append(el('b','',String(v)),document.createTextNode(x[0])); d.append(c); }); var vc=el('div','v'); vc.append(el('b','',String(visitorsOf(id).length)),document.createTextNode('Visitors')); d.append(vc); return d; }
  function dropAtt(key){ try{ Promise.resolve(H.del('cr/atm/'+S.sid+'/'+key)).catch(function(){}); }catch(e){} }
  function prep(f){ return new Promise(function(res,rej){ var isPdf=f.type==='application/pdf'||/\.pdf$/i.test(f.name), isImg=/^image\//.test(f.type); if(!isPdf&&!isImg) return rej(new Error('Choose a PDF or an image'));
    if(isPdf){ if(f.size>1048576) return rej(new Error('That PDF is too big. Maximum is 1 MB')); var fr=new FileReader(); fr.onload=function(){ res({n:f.name,t:'application/pdf',d:fr.result}); }; fr.onerror=function(){ rej(new Error('Could not read the file')); }; fr.readAsDataURL(f); return; }
    var u=URL.createObjectURL(f), im=new Image(); im.onerror=function(){ URL.revokeObjectURL(u); rej(new Error('Could not read this image')); };
    im.onload=function(){ URL.revokeObjectURL(u); var k=Math.min(1,1400/Math.max(im.width,im.height)), w=Math.round(im.width*k), h=Math.round(im.height*k), d='', i=0; do{ var cv=document.createElement('canvas'); cv.width=w; cv.height=h; cv.getContext('2d').drawImage(im,0,0,w,h); d=cv.toDataURL('image/jpeg',0.65); w=Math.round(w*0.8); h=Math.round(h*0.8); i++; }while(d.length>150000&&i<7); if(d.length>400000) return rej(new Error('That image is too big')); res({n:f.name.replace(/\.[^.]+$/,'')+'.jpg',t:'image/jpeg',d:d}); };
    im.src=u; }); }
  async function viewAtt(key){ var m=await H.list('cr/atm/'+S.sid+'/'+key), o=m['']; if(!o||!o.d){ H.toast('Certificate not found'); return; }
    modal('dlgAtView','Medical Certificate',function(b,close){ if(/^image\//.test(o.t)){ var im=el('img'); im.src=o.d; im.alt='Medical certificate'; im.style.cssText='max-width:100%;border-radius:8px;margin-bottom:8px'; b.append(im); } else { b.append(el('div','at-lb',o.n)); var ob=btn('Open PDF',async function(){ try{ var bl=await (await fetch(o.d)).blob(); window.open(URL.createObjectURL(bl),'_blank'); }catch(e){ H.toast('Could not open the PDF'); } },'primary'); ob.style.marginBottom='8px'; b.append(ob); } b.append(btn('Close',close)); }); }
  function medBox(m,r,after){ var bx=el('div','at-c'); bx.style.cssText='background:#e6f1fb;border-color:#85b7eb;margin-top:8px;color:#0c447c'; var key=S.date+'_'+m.id;
    if(!canMed()){ bx.append(el('div','','Marked Medical by an office bearer. '+(r.mc?'Certificate attached: '+r.mc.n:'No certificate attached.'))); if(r.mc) bx.append(btn('View Certificate',function(){ viewAtt(key); })); return bx; }
    bx.append(el('b','','Medical Certificate (Optional)'));
    if(r.mc){ bx.append(el('div','at-lb','Attached: '+r.mc.n)); var g=el('div','at-t'); g.append(btn('View',function(){ viewAtt(key); }),btn('Remove',function(){ setRec(m.id,'mc',null); dropAtt(key); after(); })); bx.append(g); }
    else { var fi=el('input'); fi.type='file'; fi.accept='application/pdf,image/*'; fi.style.display='none';
      fi.onchange=async function(){ var f=fi.files&&fi.files[0]; if(!f) return; try{ var o=await prep(f); H.toast('Saving certificate...'); var ok=await H.put('cr/atm/'+S.sid+'/'+key,{n:o.n,t:o.t,d:o.d},{}); if(!ok){ H.toast('Not saved. Check your internet.'); return; } setRec(m.id,'mc',{n:o.n,t:o.t}); H.toast('Certificate attached'); after(); }catch(e){ H.toast(e.message||'Could not attach'); } try{ fi.value=''; }catch(e2){} };
      bx.append(fi,btn('Attach PDF Or Image',function(){ fi.click(); }),el('div','at-lb','You can mark Medical without attaching anything.')); }
    return bx; }
  /* the sheet's members against the uploaded Chapter Sheet of the same chapter (owner only); nothing changes until Approve */
  function chsDiff(){ var sh=sheet(); if(!sh||!S.chs) return null; var want=tk(sh.n)[0], doc=null;
    Object.keys(S.chs).forEach(function(k){ var d=S.chs[k]; if(k.charAt(0)!=='_'&&d&&d.n&&tk(d.n)[0]===want) doc=d; });
    if(!doc||!(doc.m||[]).length) return null;
    var plain=function(n){ return String(n||'').toLowerCase().replace(/\s+/g,' ').trim(); }, mem=sh.mem||{}, ids=Object.keys(mem).filter(function(i){ return mem[i]&&mem[i].n; }), used={}, add=[];
    var rows=doc.m.filter(function(p){ return p&&p.n; });
    /* phone numbers first, then names, so a shared name never takes another member's card */
    var left=rows.filter(function(p){ var k=pkey(p.p), id=k&&ids.filter(function(i){ return !used[i]&&pkey(mem[i].ph)===k; })[0]; if(id) used[id]=1; return !id; });
    left.forEach(function(p){ var id=ids.filter(function(i){ return !used[i]&&plain(mem[i].n)===plain(p.n); })[0]; if(id) used[id]=1; else add.push(p); });
    return {name:doc.n,total:rows.length,now:ids.length,add:add,drop:ids.filter(function(i){ return !used[i]; }).map(function(i){ return {id:i,n:mem[i].n}; })}; }
  async function chsApply(kind,d){ if(S.chsBusy) return; S.chsBusy=true; var sid=S.sid, sh=sheet(), mem={}, pool={}, made=[], n=0;
    Object.keys(sh.mem||{}).forEach(function(i){ if(sh.mem[i]&&sh.mem[i].o>n) n=sh.mem[i].o; });
    if(kind==='add') d.add.forEach(function(p){ var k=pkey(p.p), c=k&&H.contacts().filter(function(c){ return pkey(c.ph)===k; })[0], id=c&&!(sh.mem||{})[c.id]&&!mem[c.id]?c.id:newId(); mem[id]={n:p.n,ph:p.p||'',o:++n}; made.push(id); });
    else d.drop.forEach(function(x){ mem[x.id]=null; pool[x.id]=null; });
    var ok=await H.put('cr/att/'+sid,{mem:mem,pool:pool},{});
    if(ok){ S.sheets[sid]=dm(S.sheets[sid],{mem:mem,pool:pool});
      /* meetings already saved from today onward follow the new list; past meetings stay as they were */
      var dates=Object.keys(S.weeks).filter(function(x){ return x>=today()&&S.weeks[x]&&S.weeks[x].ord; });
      for(var i=0;i<dates.length;i++){ var wk=S.weeks[dates[i]], pt={sv:Date.now(),by:H.name()};
        if(kind==='add'){ var top=0; Object.keys(wk.ord).forEach(function(z){ if(wk.ord[z]>top) top=wk.ord[z]; }); pt.ord={}; pt.nm={}; made.forEach(function(id){ pt.ord[id]=++top; pt.nm[id]=mem[id].n; }); }
        else { pt.rm={}; d.drop.forEach(function(x){ pt.rm[x.id]=true; }); }
        if(await H.put('cr/atw/'+sid+'/'+dates[i],pt,{})) S.weeks[dates[i]]=dm(wk,pt); else ok=false; } }
    S.chsBusy=false; S.chsOpen=''; H.toast(ok?'Attendance list updated':'Not saved. Check your internet.'); draw(); }
  function chsBox(r){ if(!H.isOwner()) return;
    if(!S.chs){ if(!S.chsAsked){ S.chsAsked=1; H.list('cr/chsheet/').then(function(m){ S.chs=m||{}; draw(); },function(){ S.chsAsked=0; }); } return; }
    var d=chsDiff(); if(!d||(!d.add.length&&!d.drop.length)) return;
    var c=el('div','at-c'); c.style.marginBottom='10px'; c.append(el('b','','Chapter Sheet Has Changes'),el('div','at-lb','Attendance list: '+d.now+' members. Chapter Sheet '+d.name+': '+d.total+' members.'));
    [['add',d.add,'New Members To Be Added','Approve And Add'],['drop',d.drop,'Dropped Members To Be Removed','Approve And Remove']].forEach(function(x){ if(!x[1].length) return;
      var open=S.chsOpen===x[0], h=btn('('+x[1].length+') '+x[2]+(open?' \u25B2':' \u25BC'),function(){ S.chsOpen=open?'':x[0]; draw(); }); h.style.cssText+=';width:100%;min-height:44px;margin-top:8px'; h.setAttribute('aria-expanded',String(open)); c.append(h);
      if(open){ x[1].forEach(function(p,i){ var l=el('div','',(i+1)+'. '+p.n); l.style.cssText='padding:7px 2px;border-top:1px solid var(--line,#ddd)'; c.append(l); });
        var a=btn(x[3],function(){ chsApply(x[0],d); },'primary'); a.style.cssText+=';width:100%;min-height:44px;margin-top:8px'; c.append(a); } });
    c.append(el('div','at-lb','Attendance already marked for past meetings is kept.')); r.append(c); }
  function sheetView(r){ chsBox(r); var sh=sheet(), ms=members(S.date); S.cts={}; if(own()){ var mi=myIds(); ms=ms.filter(function(m){ return mi[m.id]; }); }
    var B=baseCounts(), dr=el('div','at-c'); var pb=el('div','at-t'); pb.style.cssText='grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:10px'; PER.forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',per()===x[0]); b.onclick=function(){ S.per=x[0]; draw(); }; pb.append(b); }); dr.append(pb);
    var l=el('label'); l.style.cssText='display:flex;flex-direction:column;gap:4px;font-size:.82rem;text-align:center'; l.append(el('span','','Meeting Date')); var di=el('input','at-in at-dt'); di.type='date'; di.value=S.date;
    di.onchange=function(){ if(!di.value) return; S.date=di.value; draw(); }; l.append(di); dr.append(l); var fd=el('div','at-lb',fdate(S.date)); fd.style.textAlign='center'; dr.append(fd);
    /* a member's own card holds the period buttons and the date; the separate box is only for those who mark */
    var mine=own()&&!canMark()&&ms.length>0; if(!mine) r.append(dr);
    if(!own()){ S.sumEl=el('div','at-lb'); S.sumEl.setAttribute('aria-live','polite'); r.append(S.sumEl); }
    var allKey='crAllShut_'+S.sid, allShut=false; try{ allShut=localStorage.getItem(allKey)==='1'; }catch(e){}
    var sw=el('button'), knob=el('span'), track=el('span'); sw.type='button'; sw.setAttribute('role','switch'); sw.setAttribute('aria-checked',allShut); sw.style.cssText='display:flex;align-items:center;justify-content:flex-end;gap:8px;width:100%;min-height:36px;padding:2px;margin:0;background:none;border:0;color:inherit;font:inherit;font-size:.85rem;font-weight:600;cursor:pointer';
    track.style.cssText='position:relative;width:44px;height:24px;border-radius:99px;flex:none;background:'+(allShut?'#1f7a3a':'rgba(127,127,127,.45)'); knob.style.cssText='position:absolute;top:2px;width:20px;height:20px;border-radius:50%;background:#fff;left:'+(allShut?'22px':'2px'); track.append(knob); sw.append(el('span','','Collapse All Cards'),track);
    sw.onclick=function(){ var v=allShut?'0':'1'; try{ localStorage.setItem(allKey,v); localStorage.setItem('crCardShut',v); members(S.date).forEach(function(m){ localStorage.setItem('crMemShut_'+S.sid+'_'+m.id,v); }); }catch(e){} S.pf={}; draw(); }; r.append(sw);
    if(!ms.length) r.append(el('div','at-c',own()?'Your contact is not on this sheet yet.':'No members on this sheet yet. Use Add Member or Import Weekly List.'));
    ms.forEach(function(m,i){ var c=el('div','at-c at-m'), top=el('div','at-r'), nm=el('span'); nm.append(el('span','at-n',String(i+1)),document.createTextNode(m.n)); nm.style.fontWeight='600'; top.append(nm);
      if(mine){ top.style.cssText+=';align-items:center;gap:6px'; nm.style.flex='1 1 auto'; nm.style.minWidth='0'; var sp=el('div'); sp.style.cssText='display:flex;gap:4px;flex:none';
        [[6,'6M','6 Months'],[12,'12M','12 Months'],[0,'LT','Lifetime']].forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-label',x[2]); b.setAttribute('aria-pressed',per()===x[0]); b.style.cssText='min-height:28px;min-width:36px;padding:1px 6px;font-size:.72rem;margin:0'; if(per()===x[0]) b.style.cssText+=';background:#f5ecd0;color:#1b4332;border:1.5px solid #1b4332;font-weight:700'; b.onclick=function(){ S.per=x[0]; draw(); }; sp.append(b); }); top.append(sp); }
      var rm=btn('Remove',function(){ if(!confirm('Remove '+m.n+' from this week?')) return; var pt={rm:{}}; pt.rm[m.id]=true; commit(pt); draw(); }); rm.style.flex='none'; if(canMark()) top.append(rm); c.append(top);
      if(mine){ var md=el('input','at-in at-dt'); md.type='date'; md.value=S.date; md.setAttribute('aria-label','Meeting date'); md.style.cssText='-webkit-appearance:none;appearance:none;display:block;width:170px;max-width:100%;min-height:28px;height:28px;margin:6px auto 0;padding:0 8px;font-size:.8rem;text-align:center'; md.onchange=function(){ if(!md.value) return; S.date=md.value; draw(); }; var dw=el('div'), lf=el('div'); dw.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px'; lf.style.cssText='flex:1 1 auto;min-width:0'; var h=el('div','at-lb','Meeting Date'), dt=el('div','at-lb',fdate(S.date)); h.style.margin=dt.style.margin='0'; h.style.fontWeight='600'; lf.append(h,dt); md.style.width='150px'; md.style.margin='0'; md.style.flex='none'; dw.append(lf,md); c.append(dw); var ul=el('div'); ul.style.cssText='height:0;border-top:1px solid var(--line,#ddd);margin:8px -9px 4px'; c.append(ul); }
      var atl=el('div','at-lb','Attendance'); c.append(atl); var tw=el('div'), chg=chips(m,'a',ATT,{Absent:'a',Late:'l',Substitute:'s'},tw); var row=el('div','at-row'); row.append(chg); c.append(row); var mb=el('button','at-ck at-md','Medical'), mw=el('div'); mb.type='button'; if(viewMed()) row.append(mb); row.style.gridTemplateColumns=viewMed()?'1fr 1fr 1.1fr 1fr 1.3fr':'1fr 1fr 1.1fr 1.3fr'; c.append(tw); if(viewMed()) c.append(mw);
      if(own()&&!canMark()){ c.append(el('div','at-lb','Asks/Gives')); askBox(c,S.sid,S.date,S.weeks); } else { c.append(el('div','at-lb','Asks/Gives')); var ag=el('div','at-ag'); ag.append(chips(m,'k',ASK),chips(m,'gv',GIVE)); c.append(ag); }
      var cw=el('div'); c.append(visitBox(m,canMark()||!!myIds()[m.id],function(){ if(S.cts[m.id]) S.cts[m.id](); }),cw);
      var refresh=function(pop){ cw.textContent=''; cw.append(ctBox(m.id,B,pop)); var r0=recOf(m.id), isM=r0.a==='Medical'; mb.setAttribute('aria-pressed',isM); mb.disabled=!canMed(); mb.textContent='Medical'; mb.title=canMed()?'':'Office bearers only'; [].forEach.call(chg.children,function(x){ x.disabled=!canMark()||(isM&&!canMed()); }); mw.textContent=''; if(isM) mw.append(medBox(m,r0,function(){ refresh(); })); };
      S.cts[m.id]=refresh; refresh();
      if(own()&&!canMark()&&!canMed()){ [atl,row,tw,mw].forEach(function(e){ e.style.display='none'; }); }
      mb.onclick=function(){ if(!canMed()) return; var isM=recOf(m.id).a==='Medical', rc={}, rr=isM?{a:'',mc:null}:{a:'Medical',lt:''}; rc[m.id]=rr; if(isM) dropAtt(S.date+'_'+m.id); commit({rec:rc}); sum(); [].forEach.call(chg.children,function(x){ x.setAttribute('aria-pressed',false); x.textContent=x.dataset.v; }); tw.textContent=''; refresh(isM?'':'Medical'); };
      if(mine){ /* tapping the name folds the card down to the name and the date picker */
        var shut=false; try{ shut=localStorage.getItem('crCardShut')==='1'; }catch(e){}
        var car=el('span','',shut?' \u25B8':' \u25BE'); car.setAttribute('aria-hidden','true'); nm.append(car); nm.style.cursor='pointer'; nm.setAttribute('role','button'); nm.tabIndex=0; nm.setAttribute('aria-expanded',!shut);
        nm.onclick=function(){ try{ localStorage.setItem('crCardShut',shut?'0':'1'); }catch(e){} draw(); }; nm.onkeydown=function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); nm.onclick(); } };
        if(shut){ [].slice.call(c.children,1).forEach(function(x){ if(x!==cw) x.style.display='none'; }); sp.style.display='none'; top.append(md); } }
      else { /* coordinator and owner: tapping the name leaves only the date picker, the attendance buttons and the counts */
        var key2='crMemShut_'+S.sid+'_'+m.id, fold=false; try{ fold=localStorage.getItem(key2)==='1'; }catch(e){}
        var cd=el('input','at-in at-dt'), mk2=el('span'), hide=[].filter.call(c.children,function(x){ return x!==top&&x!==row&&x!==tw&&x!==mw&&x!==cw; }).concat(canMark()?[rm]:[]);
        cd.type='date'; cd.value=S.date; cd.setAttribute('aria-label','Meeting date'); cd.style.cssText='-webkit-appearance:none;appearance:none;width:150px;max-width:100%;flex:none;min-height:28px;height:28px;margin:0;padding:0 8px;font-size:.8rem;text-align:center'; cd.onchange=function(){ if(!cd.value) return; S.date=cd.value; draw(); };
        top.style.cssText+=';align-items:center;gap:6px'; nm.style.flex='1 1 auto'; nm.style.minWidth='0'; top.append(cd);
        mk2.setAttribute('aria-hidden','true'); nm.append(mk2); nm.style.cursor='pointer'; nm.setAttribute('role','button'); nm.tabIndex=0;
        var apply=function(){ hide.forEach(function(x){ x.style.display=fold?'none':''; }); cd.style.display=fold?'':'none'; mk2.textContent=fold?' \u25B8':' \u25BE'; nm.setAttribute('aria-expanded',!fold); };
        nm.onclick=function(){ fold=!fold; try{ localStorage.setItem(key2,fold?'1':'0'); }catch(e){} apply(); }; nm.onkeydown=function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); nm.onclick(); } };
        apply(); }
      r.append(c); });
    var g=el('div','at-t'); g.append(btn('Add Member',function(){ S.view='add'; S.tab='from'; draw(); }),btn('Import Weekly List',function(){ S.view='imp'; S.imp=null; draw(); })); if(canMark()) r.append(g);
    peersView(r);
    S.statEl=el('div','at-lb',S.stat); S.statEl.setAttribute('aria-live','polite'); r.append(S.statEl);
    if(canMark()||canMed()) r.append(btn('Save This Week',async function(){ S.stat='Saving...'; stat(); var ok=await S.q; if(!S.weeks[S.date]) await commit({}); H.toast(ok===false?'Not saved. Check your internet.':'Saved'); },'primary'));
    var sg=el('div','at-t'); sg.append(btn('Share On WhatsApp',function(){ H.waShare(waText()); }),btn('Download PDF',function(){ pdf().catch(function(){ H.toast('Could not make the PDF'); }); })); if(!own()) r.append(sg); sum(); }
  async function addMember(id,name,ph){ var n=maxOrd()+1, pt={ord:{},nm:{},rm:{}}; pt.ord[id]=n; pt.nm[id]=name; pt.rm[id]=null; await commit(pt);
    var sh=sheet(); if(!sh.mem||!sh.mem[id]){ var mm={}; mm[id]={n:name,ph:ph||'',o:n}; sh.mem=Object.assign({},sh.mem,mm); H.put('cr/att/'+S.sid,{mem:mm},{}); } }
  function newMemberForm(){ modal('dlgAtNew','New Member',function(b,close){ b.append(el('div','at-lb','Name')); var i=el('input','at-in'); i.placeholder='Member name'; b.append(i); b.append(el('div','at-lb','Phone (optional)')); var p=el('input','at-in'); p.type='tel'; p.placeholder='10 digit number'; b.append(p); var er=errEl(); b.append(er);
      var g=el('div','at-t'); g.style.marginTop='10px'; g.append(btn('Cancel',close),btn('Add To Sheet',async function(){ var v=i.value.replace(/\s+/g,' ').trim(); if(!v){ er.textContent='Enter a name first'; return; } close(); await addMember(newId(),v,p.value.trim()); S.view='sheet'; draw(); },'primary')); b.append(g); }); }
  function addView(r){ var sh=sheet(), tb=el('div','at-t'); [['from','From Contacts'],['new','Type New']].forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',S.tab===x[0]); b.onclick=function(){ S.tab=x[0]; draw(); }; tb.append(b); }); r.append(tb);
    var on={}; members(S.date).forEach(function(m){ on[m.id]=1; });
    if(S.tab==='from'){ r.append(el('div','at-lb','Chapter contacts not yet on this week\'s sheet')); var ids=Object.keys(sh.pool||{}).filter(function(k){ return !on[k]&&sh.pool[k]&&sh.pool[k].n; }).sort(function(a,b){ return String(sh.pool[a].n).localeCompare(String(sh.pool[b].n)); });
      if(!ids.length) r.append(el('div','at-c','All chapter contacts are already on the sheet.'));
      ids.forEach(function(k){ var c=el('div','at-c at-r'); c.append(el('span','',sh.pool[k].n)); c.append(btn('Add',async function(){ await addMember(k,sh.pool[k].n,sh.pool[k].ph); S.view='sheet'; draw(); },'primary')); r.append(c); }); }
    else { var c=el('div','at-c'); c.append(el('div','','Add a member who is not in the chapter contacts. He or she stays on this sheet for the coming weeks.')); var nb=btn('Type New Member',newMemberForm,'primary'); nb.style.marginTop='8px'; c.append(nb); r.append(c); }
    r.append(btn('Cancel',function(){ S.view='sheet'; draw(); })); }
  function impView(r){ var sh=sheet(), I=S.imp;
    if(!I||!I.names){ var c=el('div','at-c'); c.append(el('div','',"Attach this week's list. Excel (.xlsx), CSV, text or PDF with names in the new order.")); var f=el('input'); f.type='file'; f.accept='.xlsx,.xlsm,.csv,.txt,.pdf'; f.style.cssText='margin:8px 0;max-width:100%'; c.append(f); var er=errEl(); c.append(er);
      var doRead=async function(file,pasted,er2,done){ er2.textContent=''; try{ var names=await readList(file,pasted); if(!names.length){ er2.textContent='No names found. Scanned or photo PDFs cannot be read. Paste the names instead.'; return; }
          var ms=members(S.date), used={}, on={}, up={}; ms.forEach(function(m){ on[m.id]=1; }); var pl=Object.keys(sh.pool||{}).filter(function(k){ return !on[k]&&sh.pool[k]&&sh.pool[k].n; }).map(function(k){ return {id:k,n:sh.pool[k].n}; }), rows=names.map(function(n){ var id=findMember(n,ms,used), pid=''; if(id) used[id]=1; else { pid=findMember(n,pl,up); if(pid) up[pid]=1; } return {n:n,id:id,pid:pid,act:'add'}; });
          S.imp={names:names,rows:rows,miss:{},missing:ms.filter(function(m){ return !used[m.id]; })}; if(done) done(); draw(); }
        catch(e){ er2.textContent=(e&&e.message==='xls')?'Old .xls files cannot be read. Save it as .xlsx or CSV and attach again.':(e&&e.message==='load')?'The PDF reader could not load. Check your internet, or paste the names instead.':'This file could not be read. Try .xlsx, CSV, or paste the names.'; } };
      var g=el('div','at-t'); g.style.marginTop='8px'; g.append(btn('Read The List',function(){ doRead(f.files&&f.files[0],'',er); },'primary'),btn('Paste Names Instead',function(){ modal('dlgAtPaste','Paste Names',function(b,close){ b.append(el('div','at-lb','One name per line, in the new order.')); var ta=el('textarea','at-in'); ta.rows=6; b.append(ta); var er3=errEl(); b.append(er3); var g2=el('div','at-t'); g2.style.marginTop='10px'; g2.append(btn('Cancel',close),btn('Read Names',function(){ if(!ta.value.trim()){ er3.textContent='Paste the names first'; return; } doRead(null,ta.value,er3,close); },'primary')); b.append(g2); }); })); c.append(g); r.append(c); r.append(btn('Cancel',function(){ S.view='sheet'; draw(); })); return; }
    r.append(el('div','at-lb','New order from the list'));
    I.rows.forEach(function(x,i){ var c=el('div','at-c at-r'), l=el('span'); l.append(el('span','at-n',String(i+1)),document.createTextNode(x.id?(members(S.date).filter(function(m){ return m.id===x.id; })[0]||{}).n||x.n:x.n)); c.append(l);
      if(x.id) c.append(el('span','at-b','Matched')); else { var s=el('select'); s.setAttribute('aria-label','New member '+x.n); [['add','Add to sheet'],['skip','Skip']].forEach(function(o){ var op=el('option','',o[1]); op.value=o[0]; if(x.act===o[0]) op.selected=true; s.append(op); }); s.onchange=function(){ x.act=s.value; }; c.append(s); } r.append(c); });
    if(I.missing.length){ r.append(el('div','at-lb','On the sheet but not in the list')); I.missing.forEach(function(m){ var c=el('div','at-c at-r'); c.append(el('span','',m.n)); var s=el('select'); s.setAttribute('aria-label','Choice for '+m.n); [['keep','Keep at bottom'],['remove','Remove this week']].forEach(function(o){ var op=el('option','',o[1]); op.value=o[0]; if((I.miss[m.id]||'keep')===o[0]) op.selected=true; s.append(op); }); s.onchange=function(){ I.miss[m.id]=s.value; }; c.append(s); r.append(c); }); }
    r.append(el('div','at-lb','Marks already entered stay with each person when the order changes.'));
    var g=el('div','at-t'); g.append(btn('Back',function(){ S.imp=null; draw(); }),btn('Apply New Order',async function(){ var pt={ord:{},nm:{},rm:{}}, n=0, newMem={};
      I.rows.forEach(function(x){ if(x.id){ pt.ord[x.id]=++n; pt.rm[x.id]=null; } else if(x.act==='add'){ var id=x.pid||newId(), pc=x.pid&&sh.pool&&sh.pool[x.pid]; pt.ord[id]=++n; pt.nm[id]=x.n; newMem[id]={n:x.n,ph:(pc&&pc.ph)||'',o:n}; } });
      I.missing.forEach(function(m){ if((I.miss[m.id]||'keep')==='keep'){ pt.ord[m.id]=++n; pt.rm[m.id]=null; } else pt.rm[m.id]=true; });
      await commit(pt); if(Object.keys(newMem).length){ sh.mem=Object.assign({},sh.mem,newMem); H.put('cr/att/'+S.sid,{mem:newMem},{}); } S.imp=null; S.view='sheet'; H.toast('New order applied'); draw(); },'primary')); r.append(g); }
  function histView(r){ var ds=Object.keys(S.weeks).filter(function(d){ return S.weeks[d]&&S.weeks[d].ord; }).sort().reverse(); r.append(el('div','at-lb','Saved weeks. Tap a week to open it.'));
    if(!ds.length) r.append(el('div','at-c','No saved weeks yet.'));
    ds.forEach(function(d){ var c=counts(d), b=el('div','at-c'); b.style.cursor='pointer'; b.tabIndex=0; b.setAttribute('role','button'); var t=el('div','at-r'); t.append(el('b','',fdate(d)),el('span','at-b',c.done+' of '+c.total+' marked')); b.append(t);
      b.append(el('div','at-lb','Present '+c.Present+', Absent '+c.Absent+', Late '+c.Late+', Substitute '+c.Substitute+', Medical '+c.Medical+'. Specific Ask '+c['Specific Ask']+', General Ask '+c['General Ask']+', No Ask '+c['No Ask']+'. Specific Give '+c['Specific Give']));
      var go=function(){ S.date=d; S.view='sheet'; draw(); }; b.onclick=go; b.onkeydown=function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } }; r.append(b); }); }
  var PER=[[6,'6 Months'],[12,'12 Months'],[0,'Lifetime']];
  /* ---- chapter role models ---- */
  var ROLES0=[['ac','Attendance Coordinator'],['pr','President'],['vp','Vice President'],['st','Secretary / Treasurer (ST)'],['rn','Renewal Coordinator'],['rf','Referral Check Coordinator'],['me','MES Coordinator'],['cg','Chapter Growth Coordinator'],['bg','Business Growth Coordinator'],['di','Discipline Coordinator'],['mt','Mentor Coordinator'],['ev','Events Coordinator'],['tr','Training Coordinator'],['ga','Growth Ambassador'],['gd','Growth DC']];
    function cm(a){ return (Array.isArray(a)?a:[]).map(function(p){ return {id:p.id||'',n:p.n,u:p.u||'',c:p.c||''}; }); }
  function rolesOf(sh){ var st=Array.isArray(sh.rl)?sh.rl:null, out=[];
    ROLES0.forEach(function(x){ var f=st&&st.filter(function(r){ return r.k===x[0]; })[0], r={k:x[0],n:x[1],m:cm(f&&f.m)};
      if(!st){ if(x[0]==='ac'&&sh.co) r.m.push({id:'',n:sh.cn||'Coordinator',u:sh.co}); var o=sh.ob||{}, on=sh.obn||{}; if(o[x[0]]) r.m.push({id:'',n:on[x[0]]||'Office bearer',u:o[x[0]]}); } out.push(r); });
    (st||[]).forEach(function(r){ if(!ROLES0.some(function(x){ return x[0]===r.k; })) out.push({k:r.k,n:r.n,m:cm(r.m)}); }); return out; }
  function derive(rl){ var by=function(k){ return rl.filter(function(r){ return r.k===k; })[0]||{m:[]}; }, fu=function(k){ var x=by(k).m.filter(function(p){ return p.u; })[0]; return x?x.u:''; }, nm=function(k){ return by(k).m.map(function(p){ return p.n; }).join(', '); },
      au=function(ks){ var o=[]; ks.forEach(function(k){ by(k).m.forEach(function(p){ if(p.u&&o.indexOf(p.u)<0) o.push(p.u); }); }); return o; };
    return {co:fu('ac'),cn:nm('ac'),ob:{pr:fu('pr'),vp:fu('vp'),st:fu('st')},obn:{pr:nm('pr'),vp:nm('vp'),st:nm('st')},au:au(['ac']),mu:au(['pr','vp','st'])}; }
  async function saveRoles(sid,rl){ var d=derive(rl), pt={rl:rl,co:d.co,cn:d.cn,ob:d.ob,obn:d.obn}, ok=await H.put('cr/att/'+sid,pt,{mem:{},pool:{}}); if(ok){ S.sheets[sid]=dm(S.sheets[sid]||{},pt); if(H.syncAcc) H.syncAcc(); } else H.toast('Not saved. Check your internet.'); return ok; }
  function poolOf(sh){ var o=Object.assign({},sh.pool||{},sh.mem||{}); return Object.keys(o).filter(function(k){ return o[k]&&o[k].n; }).map(function(k){ return {id:k,n:o[k].n}; }).sort(function(a,b){ return String(a.n).localeCompare(String(b.n)); }); }
  function has(r,c){ return r.m.some(function(p){ return (p.id&&p.id===c.id)||(!p.id&&p.n===c.n); }); }
  function loginByPhone(sid,id){ var ph=(H.contacts().filter(function(c){ return c.id===id; })[0]||{}).ph||((((S.sheets[sid]||{}).mem||{})[id])||{}).ph||((((S.sheets[sid]||{}).pool||{})[id])||{}).ph, k=pkey(ph); if(!k||!H.allUsers) return ''; var u=H.allUsers().filter(function(u){ return u.st==='ok'&&pkey(u.ph)===k; })[0]; return u?u.id:''; }
  function loginForm(sid,rl,r,p,after){ modal('dlgAtLogin','Link App Login',function(b,close){ b.append(el('div','at-lb','Pick the app login of '+p.n+' so they can open this sheet as '+r.n+'.')); var us=el('select','at-sel'), u0=el('option','','No login yet'); u0.value=''; us.append(u0); var cph=(H.contacts().filter(function(c){ return c.id===p.id; })[0]||{}).ph||((((S.sheets[sid]||{}).mem||{})[p.id])||{}).ph, ck=pkey(cph), au=H.allUsers?H.allUsers().filter(function(u){ return u.st==='ok'; }):H.users().map(function(u){ return {id:u[0],n:u[1],ph:''}; }), hit=false; au.forEach(function(u){ var o=el('option','',u.n+(u.ph?' ('+u.ph+')':'')); o.value=u.id; if(p.u===u.id||(!p.u&&ck&&pkey(u.ph)===ck&&!hit)){ o.selected=true; if(!p.u){ hit=true; } } us.append(o); }); if(hit) b.append(el('div','at-lb','Matched by phone number. Tap Save to confirm.')); b.append(us);
      var g=el('div','at-t'); g.style.marginTop='10px'; g.append(btn('Cancel',close),btn('Save',async function(){ p.u=us.value; close(); await saveRoles(sid,rl); after(); },'primary')); b.append(g);
      var rb=btn('Remove '+p.n+' From This Role',async function(){ r.m=r.m.filter(function(x){ return x!==p; }); close(); await saveRoles(sid,rl); after(); }); rb.style.marginTop='8px'; rb.style.width='100%'; b.append(rb); }); }
  function allContacts(){ return (H.contacts()||[]).filter(function(c){ return c&&c.n; }).sort(function(a,b){ return String(a.n).localeCompare(String(b.n)); }); }
  function searchPick(title,skip,onPick,cap,list){ modal('dlgAtSearch',title,function(b,close){ var q=el('input','at-in'); q.type='search'; q.placeholder=list?'Search by name':'Search by name or chapter'; q.setAttribute('aria-label',list?'Search members':'Search all contacts'); b.append(q); var ls=el('div'); ls.style.cssText='height:42vh;overflow:auto;margin-top:8px'; b.append(ls); var all=list||allContacts();
      var draw2=function(){ ls.textContent=''; var t=q.value.trim().toLowerCase(), n=0, more=false; for(var i=0;i<all.length;i++){ var c=all[i]; if(skip(c)) continue; if(t&&(c.n+' '+(c.bc||'')).toLowerCase().indexOf(t)<0) continue; if(n>=(cap||50)){ more=true; break; } n++;
          var row=el('div','at-r'); row.style.cssText+=';padding:9px 4px;border-top:1px solid #e3e3e3;cursor:pointer'; row.tabIndex=0; row.setAttribute('role','button'); var a=el('span','',c.n), z=el('span','at-lb',c.bc||'No chapter'); z.style.margin='0'; row.append(a,z); (function(cc){ var go=function(){ close(); onPick(cc); }; row.onclick=go; row.onkeydown=function(e){ if(e.key==='Enter'){ e.preventDefault(); go(); } }; })(c); ls.append(row); }
        if(!n) ls.append(el('div','at-lb','No contact found')); else if(more) ls.append(el('div','at-lb','Keep typing to narrow the list')); };
      q.addEventListener('input',draw2); draw2(); b.append(btn('Cancel',close)); },true).style.cssText='margin-top:calc(env(safe-area-inset-top,0px) + 10px);margin-bottom:auto'; }
  function rolesView(r){ var sid=S.rsid, sh=S.sheets[sid]; if(!sh){ S.view='mng'; draw(); return; } S.rsel=S.rsel||{}; var rl=rolesOf(sh), cs=poolOf(sh);
    var redo=function(){ var y=window.scrollY; draw(); try{ window.scrollTo(0,y); }catch(e){} };
    var bk=btn('Back To Manage',function(){ S.view='mng'; draw(); }); bk.style.width='100%'; r.append(bk);
    var hd=el('div','at-c'); hd.append(el('b','','Chapter Role Models')); hd.append(el('div','at-lb',sh.n+'. '+rl.filter(function(x){ return S.rsel[x.k]; }).length+' of '+rl.length+' roles ticked. The Member Picker under each role lists this chapter\'s contacts only.')); r.append(hd);
    var bar=el('div','at-c'); bar.style.borderColor='#1b4332'; bar.append(el('div','at-lb','Change many roles at once'));
    var g1=el('div','at-t'); g1.append(btn('Select All',function(){ rl.forEach(function(x){ S.rsel[x.k]=true; }); redo(); }),btn('Clear Ticks',function(){ S.rsel={}; redo(); })); bar.append(g1);
    var sb=btn(S.rbp?'Picked: '+S.rbp.n+(S.rbp.c?' ('+S.rbp.c+')':'')+'. Tap To Change':'Member Picker: Search All Contacts',function(){ searchPick('All Contacts',function(){ return false; },function(c){ S.rbp={id:c.id,n:c.n,c:c.bc||''}; redo(); },1e6); }); sb.style.cssText+=';width:100%;margin-top:8px'; bar.append(sb);
    var msg=el('div','at-lb',S.rmsg||''); msg.setAttribute('aria-live','polite');
    var bulk=async function(add){ var sel=rl.filter(function(x){ return S.rsel[x.k]; }), c=S.rbp; if(!sel.length){ msg.textContent='Tick at least one role first.'; return; } if(!c){ msg.textContent='Pick a member first.'; return; }
      var n=0; sel.forEach(function(x){ var had=has(x,c); if(add&&!had){ x.m.push({id:c.id,n:c.n,u:'',c:c.c||''}); n++; } if(!add&&had){ x.m=x.m.filter(function(p){ return !((p.id&&p.id===c.id)||(!p.id&&p.n===c.n)); }); n++; } });
      if(n&&!(await saveRoles(sid,rl))) return; S.rmsg=(add?'Added ':'Removed ')+c.n+(add?' to ':' from ')+n+' role'+(n===1?'':'s')+'.'; redo(); };
    var g2=el('div','at-t'); g2.append(btn('Add To Ticked Roles',function(){ bulk(true); },'primary'),btn('Remove From Ticked Roles',function(){ bulk(false); })); g2.style.marginTop='8px'; bar.append(g2); bar.append(msg); r.append(bar);
    rl.forEach(function(x){ var c=el('div','at-c'); if(S.rsel[x.k]) c.style.borderColor='#1b4332';
      var tp=el('label','at-r'); tp.style.cssText+=';gap:8px;align-items:center'; var ck=el('input'); ck.type='checkbox'; ck.checked=!!S.rsel[x.k]; ck.style.cssText='width:20px;height:20px;flex:none'; ck.setAttribute('aria-label','Tick '+x.n); ck.onchange=function(){ S.rsel[x.k]=ck.checked; redo(); };
      var tt=el('span'); tt.style.cssText='font-weight:600;flex:1'; tt.textContent=x.n; tp.append(ck,tt); var ct=el('span','at-b',x.m.length+' assigned'); tp.append(ct); c.append(tp);
      c.append(el('div','at-lb','Everyone here needs an app login. Their access is set under Roles And Access.'));
      if(x.m.length){ var wr=el('div','at-g'); x.m.forEach(function(p){ var acc=true, b=el('button','at-ck',p.n+(p.c?' \u00b7 '+p.c:'')+' \u00b7 '+(p.u?'login linked':'no login yet')+' \u2022 tap'); b.type='button'; if(acc&&!p.u) b.style.cssText='background:#faeeda;border-color:#ef9f27;color:#633806';
          b.setAttribute('aria-label',acc?'Link login for '+p.n:'Remove '+p.n); b.onclick=async function(){ if(acc){ loginForm(sid,rl,x,p,redo); return; } x.m=x.m.filter(function(q){ return q!==p; }); if(await saveRoles(sid,rl)) redo(); }; wr.append(b); }); c.append(wr); }
      var gro=x.k==='ga'||x.k==='gd'; if(gro){ c.append(el('div','at-lb','Lists contacts from all chapters')); var sa=btn('Search All Contacts',function(){ searchPick('All Contacts: '+x.n,function(q){ return has(x,q); },async function(q){ var np={id:q.id,n:q.n,u:'',c:q.bc||''}; x.m.push(np); if(await saveRoles(sid,rl)){ draw(); loginForm(sid,rl,x,np,redo); } }); },'primary'); sa.style.cssText+=';width:100%;margin-top:8px'; c.append(sa); }
      var ad=el('div','at-r'); ad.style.marginTop='8px'; var picked=null, pb=btn('Member Picker',function(){ searchPick(sh.n+': '+x.n,function(q){ return has(x,q); },function(q){ picked=q; pb.textContent=q.n; ab.disabled=false; },1e6,cs.map(function(z){ return {id:z.id,n:z.n,bc:sh.n}; })); }); pb.setAttribute('aria-label','Member Picker for '+x.n); pb.style.cssText+=';flex:1;min-width:0;min-height:44px;margin:0';
      var ab=btn('Save',async function(){ var q=picked; if(!q) return; ab.disabled=true; var p={id:q.id,n:q.n,u:loginByPhone(sid,q.id)}; x.m.push(p); if(!(await saveRoles(sid,rl))){ x.m.pop(); ab.disabled=false; return; } H.toast(p.u?'Saved. App login linked.':'Saved. No app login found for this phone yet.'); redo(); },'primary'); ab.style.flex='none'; ab.disabled=true; ad.append(pb,ab); if(!gro) c.append(ad);
      if(!ROLES0.some(function(z){ return z[0]===x.k; })){ var rr=btn('Remove This Role',async function(){ if(!confirm('Remove the role '+x.n+'?')) return; var nl=rl.filter(function(z){ return z!==x; }); if(await saveRoles(sid,nl)) redo(); }); rr.style.marginTop='8px'; c.append(rr); }
      r.append(c); });
    var nb=btn('Add Another Role',function(){ modal('dlgAtRole','New Role',function(b,close){ b.append(el('div','at-lb','Role name')); var i=el('input','at-in'); i.placeholder='Example: Visitor Host'; b.append(i); var er=errEl(); b.append(er); var g=el('div','at-t'); g.style.marginTop='10px';
        g.append(btn('Cancel',close),btn('Add Role',async function(){ var v=i.value.replace(/\s+/g,' ').trim(); if(!v){ er.textContent='Enter the role name first'; return; } if(rl.some(function(z){ return z.n.toLowerCase()===v.toLowerCase(); })){ er.textContent='That role is already there'; return; } close(); rl.push({k:'x'+Date.now().toString(36),n:v,m:[]}); if(await saveRoles(sid,rl)) redo(); },'primary')); b.append(g); }); },'primary'); nb.style.cssText+=';width:100%;min-height:44px'; r.append(nb); }
  /* ---- roles and access ---- */
  var LV=['Hidden','View','Edit'], AAPPS=[['Launch Reporter','cr'],['Attendance Tracker','at'],['My Digital Card','dc']], ASCR=[['This Week','tw'],['History','hi'],['Summary','su'],['Medical','me']], SCN=[['own','Own chapter'],['chosen','Chosen chapters'],['all','All chapters']];
  function roleNames(){ var o=ROLES0.map(function(x){ return x[1]; }); Object.keys(S.sheets).forEach(function(k){ (S.sheets[k].rl||[]).forEach(function(r){ if(o.indexOf(r.n)<0) o.push(r.n); }); }); o.push('Chapter Member'); return o; }
  function segEl(cur,pick,aria){ var g=el('div','at-t'); g.style.cssText='display:flex;gap:4px;flex:none'; LV.forEach(function(l,i){ var b=el('button','btn small',l); b.type='button'; b.style.cssText='min-height:34px;padding:0 9px;font-size:.72rem'; b.setAttribute('aria-pressed',cur===i); b.setAttribute('aria-label',aria+' '+l); b.onclick=function(){ pick(i); }; g.append(b); }); return g; }
  function accRows(host,get,set,feat){ AAPPS.forEach(function(a){ var rw=el('div','at-r'); rw.style.cssText+=';padding:7px 0;border-top:1px solid #e3e3e3;gap:8px'; rw.append(el('span','',a[0]),segEl(get(a[1]),function(v){ set(a[1],v); },a[0])); host.append(rw);
      if(a[1]==='at'&&get('at')>0){ var vr=el('div','at-r'); vr.style.cssText+=';padding:7px 0 7px 12px;border-top:1px solid #eee;gap:8px;color:#666'; var vs=el('select','at-sel'); vs.style.cssText='width:auto;max-width:60%'; vs.setAttribute('aria-label','Members shown'); [['own','Own card only'],['all','All members']].forEach(function(x){ var o=el('option','',x[1]); o.value=x[0]; if((get('vw')||'own')===x[0]) o.selected=true; vs.append(o); }); vs.onchange=function(){ set('vw',vs.value); }; vr.append(el('span','','Cards shown'),vs); host.append(vr); } if(a[1]==='at'&&get('at')>0) ASCR.forEach(function(x){ var r2=el('div','at-r'); r2.style.cssText+=';padding:7px 0 7px 12px;border-top:1px solid #eee;gap:8px;color:#666'; r2.append(el('span','',x[0]),segEl(get(x[1]),function(v){ set(x[1],v); },x[0])); host.append(r2); }); if(feat&&(a[1]==='cr'||a[1]==='dc')&&get(a[1])>0) feat(a[1]); }); }
  function scopeEl(host,get,set){ host.append(el('div','at-lb','Chapters covered (Attendance Tracker)')); var sc=el('select','at-sel'); sc.setAttribute('aria-label','Chapters covered'); SCN.forEach(function(x){ var o=el('option','',x[1]); o.value=x[0]; if(get('sc')===x[0]) o.selected=true; sc.append(o); }); sc.onchange=function(){ set('sc',sc.value); }; host.append(sc);
    if(get('sc')==='chosen'){ var cur=(get('sl')||[]).slice(); Object.keys(S.sheets).filter(function(k){ return S.sheets[k]&&S.sheets[k].n; }).forEach(function(k){ var lb=el('label','at-r'); lb.style.cssText+=';gap:8px;padding:6px 0;justify-content:flex-start'; var ck=el('input'); ck.type='checkbox'; ck.checked=cur.indexOf(k)>=0; ck.style.cssText='width:20px;height:20px;flex:none'; ck.onchange=function(){ var n=cur.filter(function(z){ return z!==k; }); if(ck.checked) n.push(k); cur=n; set('sl',n); }; lb.append(ck,el('span','',S.sheets[k].n)); host.append(lb); }); } }
  /* Meeting Enrollment System for one person. Edit = MES Coordinator of a chapter, kept in cr/mescfg so the database rules give them that chapter's requests. */
  function mesRow(host,u,ov,set,redo){
    if(!S.mesCfg||Date.now()-S.mesAt>15000){ S.mesAt=Date.now(); H.list('cr/mescfg/').then(function(m){ var ch=JSON.stringify(m||{})!==JSON.stringify(S.mesCfg); S.mesCfg=m||{}; if(ch&&host.isConnected) redo(); },function(){}); }
    var cfg=S.mesCfg||{}, k=pkey(u.ph), isMe=function(c){ return !!c&&(c.mc===u.id||(!!k&&pkey(c.mp)===k)); };
    var ids=sids().filter(function(i){ return S.sheets[i]&&S.sheets[i].n; }), mine=ids.filter(function(i){ return isMe(cfg[i]); });
    var cur=ov.mes===0?0:(mine.length?2:(ov.mes>=1?1:-1));
    var drop=async function(){ for(var i=0;i<mine.length;i++){ var c=cfg[mine[i]], e={mc:'',mn:'',mp:'',ch:c.ch||S.sheets[mine[i]].n,at:Date.now()}; if(!(await H.put('cr/mescfg/'+mine[i],e,{}))) return false; cfg[mine[i]]=e; } return true; };
    var make=async function(sid){ if(!k){ H.toast('No 10 digit phone is saved for '+u.n); return; } var c=cfg[sid]||{}; if(c.mn&&!isMe(c)&&!confirm(c.mn+' is the MES Coordinator of '+S.sheets[sid].n+'. Replace with '+u.n+'?')) return;
      var e={mc:u.id,mn:u.n,mp:u.ph,ch:S.sheets[sid].n,at:Date.now()}; if(!(await H.put('cr/mescfg/'+sid,e,{}))){ H.toast('Not saved. Check your internet.'); return; } cfg[sid]=e; H.toast(u.n+' is MES Coordinator of '+S.sheets[sid].n); set('mes',2); };
    var own=ids.filter(function(i){ var m=S.sheets[i].mem||{}; return !!k&&Object.keys(m).some(function(x){ return pkey(m[x]&&m[x].ph)===k; }); });
    var rw=el('div','at-r'); rw.style.cssText+=';padding:7px 0;border-top:1px solid #e3e3e3;gap:8px';
    rw.append(el('span','','Meeting Enrollment System'),segEl(cur,async function(v){ if(v===2){ if(!ids.length){ H.toast('Create a chapter first'); return; } make(mine[0]||own[0]||ids[0]); return; } if(!(await drop())){ H.toast('Not saved. Check your internet.'); return; } set('mes',v); },'Meeting Enrollment System')); host.append(rw);
    if(cur===2){ var vr=el('div','at-r'); vr.style.cssText+=';padding:7px 0 7px 12px;border-top:1px solid #eee;gap:8px;color:#666'; var vs=el('select','at-sel'); vs.style.cssText='width:auto;max-width:60%'; vs.setAttribute('aria-label','MES Coordinator of');
      ids.forEach(function(i){ var o=el('option','',S.sheets[i].n); o.value=i; if(i===mine[0]) o.selected=true; vs.append(o); }); vs.onchange=async function(){ var to=vs.value; if(await drop()) make(to); }; vr.append(el('span','','MES Coordinator of'),vs); host.append(vr); }
    var note=el('div','at-lb',cur===0?'Hidden: they do not see the app.':cur===1?'View: they see only meetings they are part of.':cur===2?'Edit: they create and fix meetings for this chapter.':'Automatic: shown only when they have a meeting.'); host.append(note); }
  function appSwitches(r,redo){ var tg=btn((S.swOpen?'\u25B2 ':'\u25BC ')+'Master Switches For All Apps',function(){ S.swOpen=!S.swOpen; redo(); }); tg.style.cssText+=';width:100%;margin-top:10px'; tg.setAttribute('aria-expanded',String(!!S.swOpen)); r.append(tg); if(!S.swOpen) return;
    var sw=el('div','at-c'); sw.append(el('div','at-lb','Switch an app off and nobody except you can open it.'));
      [['Launch Reporter','cr'],['Attendance Tracker','at'],['Meeting Enrollment System','mes'],['My Digital Card','dc'],['Growth Tracker','gt'],['Renewal Tracker','rt'],['Go Green Tracker','gg'],['Dance Card','dn']].forEach(function(x){ var on=H.appOn(x[1]), rw=el('label','at-r'); rw.style.cssText+=';padding:8px 0;border-top:1px solid #e3e3e3;gap:8px'; var ck=el('input'); ck.type='checkbox'; ck.checked=on; ck.style.cssText='width:22px;height:22px;flex:none'; ck.setAttribute('aria-label',x[0]+' on'); ck.onchange=async function(){ var v=ck.checked, ok=x[1]==='dc'?await H.setDc(v):await H.accSave({app:(function(){ var o={}; o[x[1]]=v; return o; })()}); if(!ok){ H.toast('Not saved. Check your internet.'); } else H.toast(x[0]+(v?' switched on':' switched off')); redo(); }; rw.append(el('span','',x[0]),el('span','at-b',on?'On':'Off'),ck); sw.append(rw); }); r.append(sw); }
  function accView(r){ if(S.only) S.at='r'; else if(S.at!=='c') S.at='p'; var redo=function(){ var y=window.scrollY; draw(); try{ window.scrollTo(0,y); }catch(e){} };
    var bk=btn(S.hub?'Back':'Back To Manage',function(){ if(S.hub){ H.exitHub(); return; } S.view='mng'; draw(); }); bk.style.width='100%'; if(!S.inline) r.append(bk);
    var tb=el('div','at-t'); tb.style.gridTemplateColumns='repeat(2,minmax(0,1fr))'; [['p','One Person'],['c','Chapter Logins']].forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',S.at===x[0]); b.onclick=function(){ S.at=x[0]; draw(); }; tb.append(b); }); if(!S.only) r.append(tb);
    var save=async function(patch){ if(!(await H.accSave(patch))) H.toast('Not saved. Check your internet.'); redo(); };
    if(S.at==='r'){
      var names=roleNames(); if(!S.arole||names.indexOf(S.arole)<0) S.arole=names[0]; r.append(el('div','at-lb','Pick a role. Everyone holding it gets this access.')); var rs=el('select','at-sel'); rs.setAttribute('aria-label','Role'); names.forEach(function(n){ var o=el('option','',n==='Chapter Member'?'Chapter Member (no role)':n); o.value=n; if(n===S.arole) o.selected=true; rs.append(o); }); rs.onchange=function(){ S.arole=rs.value; draw(); }; r.append(rs);
      var cfg=H.roleCfg(S.arole), c=el('div','at-c'); c.style.marginTop='8px'; var set=function(k,v){ var o={}; o[k]=v; var pt={roles:{}}; pt.roles[S.arole]=o; save(pt); };
      accRows(c,function(k){ return cfg[k]; },set); scopeEl(c,function(k){ return cfg[k]; },set);
      c.append(el('div','at-lb','Launch Reporter and My Digital Card: Hidden hides the app. View and Edit work the same for now, because what they can do inside still follows their group assignments. A Chapter Member with no role sees only their own attendance. Meeting Enrollment System is shown to you, each chapter’s MES Coordinator and people in a meeting.')); r.append(c); appSwitches(r,redo); }
    if(S.at==='p'){ var us=H.allUsers().filter(function(u){ return u.st==='ok'; }); if(!us.length){ r.append(el('div','at-c','No approved users yet.')); return; } if(!S.aper||!us.some(function(u){ return u.id===S.aper; })) S.aper=us[0].id; r.append(el('div','at-lb','Pick a person')); var ps=el('select','at-sel'); ps.setAttribute('aria-label','Person'); us.forEach(function(u){ var o=el('option','',u.n); o.value=u.id; if(u.id===S.aper) o.selected=true; ps.append(o); }); ps.onchange=function(){ S.aper=ps.value; draw(); }; r.append(ps);
      var eff=H.effFor(S.aper), ov=((H.accCfg().ppl||{})[S.aper])||{}, held=H.rolesHeld(S.aper); r.append(el('div','at-lb','Roles: '+(held.length?held.join(', '):'none')+'. Changes here apply to this person only.'));
      var c2=el('div','at-c'), set2=function(k,v){ var o={}; o[k]=v; var pt={ppl:{}}; pt.ppl[S.aper]=o; save(pt); }; var pid=S.aper, feat=H.accFeat?function(app){ H.accFeat(c2,pid,app,redo); }:null;
      accRows(c2,function(k){ return eff[k]; },set2,feat); mesRow(c2,us.filter(function(u){ return u.id===S.aper; })[0],ov,set2,redo); if(feat&&ov.mes!==0&&H.appOn('mes')) feat('mes');
      [['Growth Tracker','gt'],['Renewal Tracker','rt'],['Go Green Tracker','gg'],['Dance Card','dn']].forEach(function(x){ var lv=Number(ov[x[1]]||0), rw=el('div','at-r'); rw.style.cssText+=';padding:7px 0;border-top:1px solid #e3e3e3;gap:8px';
        rw.append(el('span','',x[0]),segEl(lv,function(v){ H.accFeatApp(pid,x[1],v,redo); },x[0])); c2.append(rw); if(feat&&lv>0) feat(x[1]); });
      scopeEl(c2,function(k){ return eff[k]; },set2);
      var tg=el('div','at-b',Object.keys(ov).length?'Overridden':'Same as role'); tg.style.marginTop='8px'; c2.append(tg); if(Object.keys(ov).length){ var rb=btn('Reset To Role',function(){ var pt={ppl:{}}; pt.ppl[S.aper]=null; save(pt); }); rb.style.marginTop='8px'; c2.append(rb); } r.append(c2); }
    if(S.at==='c'){ var ks=sids(); if(!ks.length){ r.append(el('div','at-c','No sheet yet.')); return; } if(!S.alg||!S.sheets[S.alg]) S.alg=ks[0]; r.append(el('div','at-lb','Chapter')); var cs=el('select','at-sel'); cs.setAttribute('aria-label','Chapter'); ks.forEach(function(k){ var o=el('option','',S.sheets[k].n); o.value=k; if(k===S.alg) o.selected=true; cs.append(o); }); cs.onchange=function(){ S.alg=cs.value; draw(); }; r.append(cs);
      r.append(el('div','at-lb','Members sign up themselves with their name, phone and password. A person is matched to a contact by the same phone number.'));
      var sh=S.sheets[S.alg], mem=sh.mem||{}, us2=H.allUsers(), url=H.webUrl(), wait=[], miss=[], c3=el('div','at-c');
      var ids=Object.keys(mem).filter(function(i){ return mem[i]&&mem[i].n; }).sort(function(a,b){ return String(mem[a].n).localeCompare(String(mem[b].n)); });
      ids.forEach(function(i){ var m=mem[i], k=pkey(m.ph), u=k?us2.filter(function(x){ return pkey(x.ph)===k; })[0]:null, row=el('div','at-r'); row.style.cssText+=';padding:8px 0;border-top:1px solid #e3e3e3;gap:8px'; var a=el('div'); a.append(el('div','',m.n),el('div','at-lb',m.ph||'No phone saved')); a.lastChild.style.margin='0'; var st=!k?'No phone saved':!u?'Not signed up yet':u.st==='ok'?'Linked and approved':'Waiting for approval'; var b=el('span','at-b',st); row.append(a,b);
        if(u&&u.st!=='ok') wait.push(u); if(k&&!u) miss.push(m); if(k&&!u){ var sb=btn('Send Link',function(){ var t=encodeURIComponent('Hello '+m.n+', please open the Launch Reporter app at '+url+' and create your account with this phone number. '); try{ window.open('https://wa.me/'+(String(m.ph).replace(/\D/g,'').length===10?'91':'')+String(m.ph).replace(/\D/g,'')+'?text='+t,'_blank'); }catch(e){} }); sb.style.flex='none'; row.append(sb); } c3.append(row); }); if(!ids.length) c3.append(el('div','at-lb','No members on this sheet yet.')); r.append(c3);
      var ap=btn('Approve All Waiting ('+wait.length+')',async function(){ if(!wait.length){ H.toast('Nobody is waiting'); return; } var n=0; for(var q=0;q<wait.length;q++){ if(await H.approve(wait[q].id)) n++; } H.toast('Approved '+n+' people'); S.alm='Approved and linked '+n+' people.'; redo(); },'primary'); ap.style.cssText+=';width:100%;min-height:44px'; r.append(ap); if(S.alm) r.append(el('div','at-lb',S.alm));
      var wb=btn('Share Sign-Up Link On WhatsApp ('+miss.length+')',function(){ H.waShare('Please open the Launch Reporter app at '+url+' and create your account with the same phone number saved in your contact. Members: '+miss.map(function(m){ return m.n; }).join(', ')); }); wb.style.cssText+=';width:100%;min-height:42px;margin-top:8px'; r.append(wb); } }
  function sumData(p){ var t=new Date(); var cut=p?new Date(t.getFullYear(),t.getMonth()-p,t.getDate()):null, tt=today();
    var ds=Object.keys(S.weeks).filter(function(d){ if(!(S.weeks[d]&&S.weeks[d].ord)) return false; if(d>tt) return false; if(!cut) return true; var q=d.split('-'); return new Date(+q[0],+q[1]-1,+q[2])>cut; }).sort();
    var rows={}, order=[], T={Present:0,Absent:0,Late:0,Substitute:0,Medical:0};
    ds.slice().reverse().forEach(function(d){ var w=S.weeks[d]; members(d).forEach(function(m){ if(!rows[m.id]){ rows[m.id]={id:m.id,n:m.n,Present:0,Absent:0,Late:0,Substitute:0,Medical:0}; order.push(m.id); } var a=w.rec&&w.rec[m.id]&&w.rec[m.id].a; if(a&&rows[m.id][a]!==undefined){ rows[m.id][a]++; T[a]++; } }); });
    return {ds:ds,rows:order.map(function(k){ return rows[k]; }),T:T}; }
  function sumText(p){ var d=sumData(p), l=PER.filter(function(x){ return x[0]===p; })[0][1], sh=sheet(), t='*'+sh.n+' - Attendance Summary ('+l+')*\n';
    if(d.ds.length) t+=d.ds.length+' meetings, '+d.ds[0]+' to '+d.ds[d.ds.length-1]+'\n'; t+='\n';
    d.rows.forEach(function(r,i){ t+=(i+1)+'. '+r.n+' - Present '+r.Present+', Absent '+r.Absent+', Late '+r.Late+', Substitute '+r.Substitute+', Medical '+r.Medical+'\n'; });
    return t+'\nChapter total: Present '+d.T.Present+', Absent '+d.T.Absent+', Late '+d.T.Late+', Substitute '+d.T.Substitute+', Medical '+d.T.Medical+'\n\nSoftware Generated By Chirag Dand \uD83E\uDEB4\uD83E\uDEB4'; }
  async function sumPdf(p){ var d=sumData(p), l=PER.filter(function(x){ return x[0]===p; })[0][1], sh=sheet(), doc=new H.PDF.Doc();
    doc.text(H.brand()+' - '+sh.n+' Attendance Summary ('+l+')',{size:15,bold:true,after:4,color:'0 0.4 0.15'});
    if(d.ds.length) doc.text(d.ds.length+' meetings counted, '+d.ds[0]+' to '+d.ds[d.ds.length-1],{size:10,after:3}); doc.rule();
    d.rows.forEach(function(r,i){ doc.text((i+1)+'. '+r.n,{size:10,bold:true,before:4}); doc.text('Present '+r.Present+'   Absent '+r.Absent+'   Late '+r.Late+'   Substitute '+r.Substitute+'   Medical '+r.Medical,{size:9,indent:12}); });
    doc.rule(); doc.text('Chapter total: Present '+d.T.Present+'   Absent '+d.T.Absent+'   Late '+d.T.Late+'   Substitute '+d.T.Substitute+'   Medical '+d.T.Medical,{size:10,bold:true,before:4}); doc.text('Software Generated By Chirag Dand',{size:8,before:6});
    var bytes=doc.build(sh.n+' - Attendance Summary'); await H.savePdf(bytes,(sh.n+' Attendance Summary '+l).replace(/[^\w\- ]+/g,'')+'.pdf',false); }
  function sumView(r){ var p=S.per===undefined?6:S.per, pb=el('div','at-t'); pb.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';
    PER.forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',p===x[0]); b.onclick=function(){ S.per=x[0]; draw(); }; pb.append(b); });
    var mine=own(); if(mine){ /* a member gets three small buttons at the right, just above the card */
      pb.className=''; pb.style.cssText='display:flex;justify-content:flex-end;gap:4px;margin:8px 0 6px'; [].forEach.call(pb.children,function(b,i){ b.setAttribute('aria-label',PER[i][1]); b.textContent=['6M','12M','LT'][i]; b.style.cssText='min-height:28px;min-width:38px;padding:1px 6px;margin:0;font-size:.72rem'; if(p===PER[i][0]) b.style.cssText+=';background:#f5ecd0;color:#1b4332;border:1.5px solid #1b4332;font-weight:700'; }); } else r.append(pb);
    var d=sumData(p); if(own()){ var mi2=myIds(); d.rows=d.rows.filter(function(x){ return mi2[x.id]; }); d.T={Present:0,Absent:0,Late:0,Substitute:0,Medical:0}; d.rows.forEach(function(x){ Object.keys(d.T).forEach(function(k){ d.T[k]+=x[k]||0; }); }); } r.append(el('div','at-lb',d.ds.length?d.ds.length+' meetings counted, '+fdate(d.ds[0])+' to '+fdate(d.ds[d.ds.length-1])+(p?'':' (entire history)'):'No saved weeks in this period.'));
    if(mine) r.append(pb); if(!d.ds.length) return;
    var tb=el('table'); tb.style.cssText=(mine?'display:table;width:100%;table-layout:auto;':'width:100%;table-layout:fixed;')+'border-collapse:collapse;font-size:.8rem'; var cell=function(tr,t,h,first){ var c=el(h?'th':'td','',String(t)); c.style.cssText='padding:7px 2px;text-align:'+(first?'left':'center')+';border-top:1px solid #ddd;'+(first?'width:30%;word-break:break-word;':'')+(h?'font-weight:500;':''); tr.append(c); };
    var hr=el('tr'); ['Member','Present','Absent','Late','Sub','Med'].forEach(function(t,i){ cell(hr,t,true,i===0); }); tb.append(hr);
    d.rows.forEach(function(x){ var tr=el('tr'); cell(tr,x.n,false,true); cell(tr,x.Present); cell(tr,x.Absent); cell(tr,x.Late); cell(tr,x.Substitute); cell(tr,x.Medical); tb.append(tr); });
    var tr=el('tr'); tr.style.fontWeight='600'; cell(tr,own()?'Total':'Chapter total',false,true); cell(tr,d.T.Present); cell(tr,d.T.Absent); cell(tr,d.T.Late); cell(tr,d.T.Substitute); cell(tr,d.T.Medical); tb.append(tr);
    var c=el('div','at-c'); c.append(tb); r.append(c);
    var g=el('div','at-t'); g.append(btn('Share On WhatsApp',function(){ H.waShare(sumText(p)); }),btn('Download PDF',function(){ sumPdf(p).catch(function(){ H.toast('Could not make the PDF'); }); })); if(!own()) r.append(g); }
  function tk(x){ return String(x||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').filter(function(w){ return w&&w!=='bni'; }); }
  function matchContacts(name){ var q=tk(name).slice(0,1); if(!q.length) return []; return H.contacts().filter(function(c){ var t=tk(c.bc); return q.every(function(w,i){ return t[i]===w; }); }).sort(function(a,b){ return String(a.n).localeCompare(String(b.n)); }); }
  async function applyMatch(id,name,ed){ var m=matchContacts(name), pool={}, mem={}, old=(ed&&ed.pool)||{}, have=(ed&&ed.mem)||{}, n=Object.keys(have).length;
    Object.keys(old).forEach(function(k){ pool[k]=null; }); m.forEach(function(c){ pool[c.id]={n:c.n,ph:c.ph}; if(!have[c.id]) mem[c.id]={n:c.n,ph:c.ph,o:++n}; });
    return {pool:pool,mem:ed?{}:mem,count:m.length}; }
  function sheetForm(ed){ modal('dlgAtSheet',ed?'Edit Sheet':'New Sheet',function(b,close){
      b.append(el('div','at-lb','Chapter name')); var ni=el('input','at-in'); ni.value=ed?ed.n:''; ni.placeholder='Example: BNI - Icons'; b.append(ni);
      var info=el('div','at-lb',''); info.setAttribute('aria-live','polite'); b.append(info); var lst=el('div'); lst.style.cssText='max-height:180px;overflow:auto'; b.append(lst);
      b.append(el('div','at-lb','Set the Attendance Coordinator, President and the other roles under Chapter Role Models.'));
      var er=errEl(); b.append(er); var g=el('div','at-t'); g.style.marginTop='10px';
      var show=function(){ var q=tk(ni.value).slice(0,1), m=matchContacts(ni.value); info.textContent=q.length?('Contacts whose BNI Chapter starts with "'+q.join(' ')+'" (BNI is ignored): '+m.length):'Type the chapter name to pick contacts'; lst.textContent=''; m.forEach(function(c){ var r=el('div','at-r'); r.style.cssText+=';padding:5px 0;border-top:1px solid var(--line,#ddd)'; var a=el('div'); a.append(el('div','',c.n),el('div','at-lb',c.bc)); a.lastChild.style.margin='0'; r.append(a); lst.append(r); }); };
      ni.addEventListener('input',show); show();
      g.append(btn('Cancel',close),btn(ed?'Save Changes':'Create Sheet',async function(){ var n=ni.value.replace(/\s+/g,' ').trim(); if(!n){ er.textContent='Enter the chapter name first'; return; } var id=ed?ed.__id:'s'+Date.now().toString(36), mt=await applyMatch(id,n,ed&&ed.mem?ed:null); var pt={n:n,at:Date.now(),pool:mt.pool,src:null,srcn:''};
        if(!ed) pt.mem=mt.mem;
        if(await H.put('cr/att/'+id,pt,{mem:{},pool:{}})){ S.sheets[id]=dm(S.sheets[id]||{mem:{},pool:{}},pt); if(!S.sid) S.sid=id; close(); H.toast('Saved. '+mt.count+' contacts matched'); draw(); } },'primary')); b.append(g); }); }
  function choiceForm(ol){ modal('dlgAtChoice','New Choice',function(b,close){ b.append(el('div','at-lb','Overall Performance choice')); var ai=el('input','at-in'); ai.placeholder='New choice'; b.append(ai); var er=errEl(); b.append(er); var g=el('div','at-t'); g.style.marginTop='10px';
      g.append(btn('Cancel',close),btn('Add Choice',async function(){ var v=ai.value.replace(/\s+/g,' ').trim(); if(!v){ er.textContent='Enter the choice first'; return; } if(ol.indexOf(v)>=0){ er.textContent='That choice is already there'; return; } if(await H.setOpts(ol.concat([v]))){ close(); draw(); } },'primary')); b.append(g); }); }
  function mngView(r){ var ks=sids(); var ab=btn('Roles And Access',function(){ if(H.openHub){ H.openHub(); return; } S.view='acc'; S.at='r'; S.alm=''; draw(); },'primary'); ab.style.cssText+=';width:100%;min-height:44px;margin-bottom:8px'; r.append(ab); r.append(el('div','at-lb','Chapter sheets'));
    if(!ks.length) r.append(el('div','at-c','No sheet yet. Create one, pick the chapter contacts and the Attendance Coordinator.'));
    ks.forEach(function(k){ var s=S.sheets[k], c=el('div','at-c'); c.append(el('b','',s.n)); c.append(el('div','at-lb','Attendance Coordinator: '+(s.cn||'None (owner only)')+'. President: '+(s.obn&&s.obn.pr||'-')+'. Vice President: '+(s.obn&&s.obn.vp||'-')+'. ST: '+(s.obn&&s.obn.st||'-')+'. Contacts on sheet: '+Object.keys(s.mem||{}).length+'. Chapter contacts found: '+Object.keys(s.pool||{}).length));
      var g=el('div','at-t'); g.append(btn('Chapter Role Models',function(){ S.rsid=k; S.rsel={}; S.rmsg=''; S.view='roles'; draw(); }),btn('Edit',function(){ var e=Object.assign({},s); e.__id=k; sheetForm(e); }),btn('Refresh Contacts',async function(){ var mt=await applyMatch(k,s.n,s); if(await H.put('cr/att/'+k,{pool:mt.pool},{})){ S.sheets[k]=dm(S.sheets[k],{pool:mt.pool}); H.toast(mt.count+' contacts matched the BNI Chapter'); draw(); } }),btn('Delete',async function(){ if(!confirm('Delete the sheet '+s.n+' and all its weeks? This cannot be undone.')) return; var wk=await H.list('cr/atw/'+k+'/'); for(var d in wk) await H.del('cr/atw/'+k+'/'+d); var am=await H.list('cr/atm/'+k+'/'); for(var a2 in am) await H.del('cr/atm/'+k+'/'+a2); var aq=await H.list('cr/atq/'+k+'/'); for(var a3 in aq) await H.del('cr/atq/'+k+'/'+a3); var ac=await H.list('cr/atc/'+k+'/'); for(var a4 in ac) await H.del('cr/atc/'+k+'/'+a4); await H.del('cr/att/'+k); delete S.sheets[k]; if(S.sid===k){ S.sid=sids()[0]||''; S.loadedSid=''; } draw(); },'danger')); c.append(g); r.append(c); });
    var nb=btn('New Sheet',function(){ sheetForm(null); },'primary'); nb.style.width='100%'; nb.style.minHeight='44px'; r.append(nb);
    var oc=el('div','at-c'); oc.append(el('b','','Overall Performance choices')); oc.append(el('div','at-lb','These appear in every Attendance Coordinator\'s dropdown. Add new ones any time.')); var ol=opts().slice();
    var wrap=el('div','at-g'); ol.forEach(function(t,ix){ var b=el('button','at-ck',t+'  \u00d7'); b.type='button'; b.setAttribute('aria-label','Remove '+t); b.onclick=async function(){ var n=ol.filter(function(_,j){ return j!==ix; }); if(await H.setOpts(n)) draw(); }; wrap.append(b); }); oc.append(wrap);
    var ab=btn('Add Choice',function(){ choiceForm(ol); },'primary'); ab.style.marginTop='8px'; oc.append(ab); r.append(oc); }
  function barUp(){ var b=S.barEl; if(!b||!b.isConnected) return; var i=H.syncInfo?H.syncInfo():{off:false,pend:0}, n=i.pend+' change'+(i.pend===1?'':'s'), t=i.off?'No internet. Showing the copy saved on this phone.'+(i.pend?' '+n+' waiting to upload.':''):(i.pend?n+' uploading in the background...':''); b.textContent=t; b.hidden=!t; b.style.background=i.off?'#faeeda':'#e6f1fb'; b.style.color=i.off?'#633806':'#0c447c'; }
  window.__atBarUp=function(){ try{ barUp(); }catch(e){} };
  window.__atRel=function(){ try{ if(S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')){ S.loadedSid=''; draw(); } }catch(e){} };
  if(!window.__atBarOn){ window.__atBarOn=1; ['online','offline','atbar'].forEach(function(ev){ window.addEventListener(ev,function(){ if(window.__atBarUp) window.__atBarUp(); }); }); window.addEventListener('atsync',function(){ if(window.__atRel) window.__atRel(); }); }
  async function draw(){ var r=S.root; if(!r) return; r.textContent=''; S.statEl=null; S.sumEl=null; var w=el('div','at-w'); r.append(w); if(S.inline){ S.view='acc'; accView(w); return; }
    S.barEl=el('div','at-bar'); S.barEl.setAttribute('aria-live','polite'); S.barEl.style.cssText+=';font-size:.85rem;border-radius:10px;padding:8px 12px'; w.append(S.barEl); barUp();
    if(S.hub&&H.isOwner()){ S.view='acc'; accView(w); return; }
    if(!sheet()&&S.view!=='mng'){ if(H.isOwner()) S.view='mng'; }
    if(!sheet()&&!H.isOwner()){ w.append(el('div','at-c','No attendance sheet has been assigned to you yet.')); return; }
    if(!H.isOwner()){ var okv=['sheet','hist','sum'].filter(tabOk), cv=(S.view==='add'||S.view==='imp')?'sheet':S.view; if(okv.indexOf(cv)<0) S.view=okv[0]||'none'; if(S.view==='none'){ w.append(el('div','at-c','No screens are switched on for you here. Ask the owner.')); return; } }
    if(S.view==='mng'){ head(w); mngView(w); return; }
    if(S.view==='roles'){ head(w); rolesView(w); return; }
    if(S.view==='acc'){ head(w); accView(w); return; }
    if(S.loadedSid!==S.sid){ w.append(el('div','at-c','Loading...')); await loadWeeks(); if(S.root!==r) return; return draw(); }
    head(w); if(S.view==='add') addView(w); else if(S.view==='imp') impView(w); else if(S.view==='hist') histView(w); else if(S.view==='sum') sumView(w); else sheetView(w); }
  /* ---- alert card: a new Ask or Give reaches the members and coordinators of that chapter only ---- */
  var AL={on:false,busy:false,sig:{}};
  function myChapter(sh){ var me=uid(), k=pkey(H.myPhone&&H.myPhone()); if(!sh||!sh.n) return false;
    if(k&&[sh.mem,sh.pool].some(function(o){ return Object.keys(o||{}).some(function(i){ return o[i]&&pkey(o[i].ph)===k; }); })) return true;
    return sh.co===me||[sh.au,sh.mu].some(function(a){ return (a||[]).indexOf(me)>=0; })||Object.keys(sh.ob||{}).some(function(i){ return sh.ob[i]===me; })||(Array.isArray(sh.rl)&&sh.rl.some(function(r){ return (r.m||[]).some(function(p){ return p.u===me; }); })); }
  function fresh(p){ /* what the server has now; the phone copy if it does not answer */
    return new Promise(function(res){ var done=false, end=function(m){ if(!done){ done=true; res(m||{}); } }; H.list(p,end).then(function(m){ setTimeout(function(){ end(m); },4000); },function(){ end({}); }); }); }
  function seenGet(){ try{ return JSON.parse(localStorage.getItem('crAskSeen|'+uid())||'[]'); }catch(e){ return []; } }
  function seenAdd(l){ try{ localStorage.setItem('crAskSeen|'+uid(),JSON.stringify(seenGet().concat(l).slice(-400))); }catch(e){} }
  async function checkAsks(){ if(AL.busy||!uid()||document.visibilityState==='hidden') return; AL.busy=true;
    try{ var me=uid(), sheets=await H.list('cr/att/'), seen=seenGet(), items=[], ids=Object.keys(sheets||{}).filter(function(k){ return myChapter(sheets[k]); });
      for(var n=0;n<ids.length;n++){ var sid=ids[n], sh=sheets[sid], both=await Promise.all([fresh('cr/atq/'+sid+'/'),fresh('cr/atc/'+sid+'/')]), asks=both[0], conn=both[1];
        var cs=JSON.stringify(conn); if(AL.sig[sid]!==undefined&&AL.sig[sid]!==cs&&S.sid===sid&&S.view==='sheet'&&S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')&&!/^(INPUT|TEXTAREA)$/.test((document.activeElement||{}).tagName)){ S.conn=conn; draw(); } AL.sig[sid]=cs;
        Object.keys(asks).forEach(function(x){ var v=asks[x], date=x.slice(0,10), who=x.slice(11); if(!v||who===me||Date.now()-(v.at||0)>7*864e5) return; var mine=(conn[date+'_'+me]&&conn[date+'_'+me].to)||{};
          var kinds=KINDS.filter(function(k){ return v[k[1]]&&!(mine[who]&&mine[who][k[1]])&&seen.indexOf(sid+'|'+x+'|'+k[1]+'|'+v[k[1]])<0; }); if(!kinds.length) return;
          var nm=v.n||'Member', ph=pkey(v.ph); [sh.mem,sh.pool].forEach(function(o){ Object.keys(o||{}).forEach(function(i){ if(ph&&o[i]&&pkey(o[i].ph)===ph&&o[i].n) nm=o[i].n; }); });
          items.push({sid:sid,date:date,who:who,x:x,v:v,kinds:kinds,n:nm,ch:sh.n,at:v.at||0}); }); }
      if(items.length&&!document.querySelector('dialog[open]')&&!/^(INPUT|TEXTAREA)$/.test((document.activeElement||{}).tagName)) alertCard(items.sort(function(a,b){ return b.at-a.at; }).slice(0,10));
    }catch(e){} AL.busy=false; }
  function alertCard(items){ css(); var keys=[]; var d=modal('dlgAtAsk','New Asks And Gives',function(b,close){
      items.forEach(function(p){ var c=el('div','at-c'); c.style.marginTop='8px'; var nm=el('div','',p.n); nm.style.fontWeight='700'; var sub=el('div','at-lb',p.ch+' \u2022 '+fdate(p.date)); c.append(nm,sub);
        p.kinds.forEach(function(k){ keys.push(p.sid+'|'+p.x+'|'+k[1]+'|'+p.v[k[1]]); var it=el('div'); it.style.cssText='margin-top:8px;padding-top:8px;border-top:1px solid var(--line,#ddd)'; var h=el('div','at-lb akl',k[0]); var tx=el('div','',p.v[k[1]]); tx.style.cssText='text-transform:none;white-space:pre-wrap;overflow-wrap:anywhere';
          var lb=el('label'), cb=el('input'); lb.style.cssText='display:flex;align-items:center;gap:8px;margin-top:6px;font-weight:600;min-height:32px'; cb.type='checkbox'; cb.style.cssText='width:20px;height:20px;flex:none'; lb.append(cb,document.createTextNode(k[1]==='sg'?'I Need To Get Connected':'I Can Connect'));
          cb.onchange=async function(){ var on=cb.checked, one={}, to={}; one[k[1]]=on; to[p.who]=one; cb.disabled=true; var ok=false; try{ ok=await H.put('cr/atc/'+p.sid+'/'+p.date+'_'+uid(),{ph:String((H.myPhone&&H.myPhone())||''),n:H.name(),at:Date.now(),to:to},{}); }catch(e){} cb.disabled=false; if(!ok){ cb.checked=!on; H.toast('Not saved. Check your internet.'); } };
          it.append(h,tx,lb); c.append(it); }); b.append(c); });
      var x=btn('Close',function(){ close(); },'primary'); x.style.cssText+=';width:100%;min-height:42px;margin-top:10px'; b.append(x); });
    d.addEventListener('close',function(){ seenAdd(keys); },{once:true}); }
  function alerts(){ if(AL.on) return; AL.on=true; setTimeout(checkAsks,1500); setInterval(checkAsks,15000); document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible') checkAsks(); }); }
  return { pick:function(title,list,onPick){ css(); searchPick(title,function(){ return false; },onPick,1e6,list); }, alerts:alerts, isAt:function(root){ return S.root===root&&!!S.inline; }, mount:async function(root,opt){ css(); S.root=root; S.only=!!(opt&&opt.only); S.hub=!!(opt&&opt.hub); S.inline=!!(opt&&opt.inline); S.view='sheet'; S.date=today(); S.loadedSid=''; S.weeks={}; root.append(el('div','at-c','Loading...')); await loadSheets(); draw(); } };
};
window.AttendanceTest={namesFromRows:namesFromRows,xlsxRows:xlsxRows,findMember:findMember,readList:readList};
})();
