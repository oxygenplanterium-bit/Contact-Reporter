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
  '.at-lb{font-size:.76rem;color:var(--muted,#666);margin:6px 0 2px}.at-n{display:inline-flex;width:26px;height:26px;border-radius:50%;background:#1b4332;color:#fff;align-items:center;justify-content:center;font-size:.8rem;margin-right:8px;flex:none}'+
  '.at-dt{box-sizing:border-box;width:100%;max-width:100%;min-width:0;display:block;text-align:center;-webkit-appearance:none;appearance:none}.at-dt::-webkit-date-and-time-value{text-align:center;margin:0 auto}.at-ct{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:10px;padding-top:10px;border-top:1px solid #e3e3e3}.at-ct>div{text-align:center;border-radius:8px;padding:6px 1px;font-size:.6rem}.at-ct b{display:block;font-size:1rem;font-weight:600}.at-ct .p{background:#e8f1ec;color:#1b4332}.at-ct .a{background:#fcebeb;color:#791f1f}.at-ct .l{background:#faeeda;color:#633806}.at-ct .s{background:#e6f1fb;color:#0c447c}.at-ct .m{background:#d6e6f7;color:#0c447c}.at-md{width:100%;min-height:44px;margin-top:8px;border-radius:12px;font-weight:600}.at-md[aria-pressed=true]{background:#185fa5!important;color:#fff!important;border-color:#185fa5!important}.at-md:disabled,.at-ck:disabled{opacity:.5}.at-pop{animation:atpop .5s}@keyframes atpop{0%{transform:scale(1.35)}100%{transform:scale(1)}}'+
  '.at-t{display:grid;grid-template-columns:1fr 1fr;gap:6px}.at-t>button{min-height:42px}.at-t button[aria-pressed=true]{background:#f5ecd0!important;color:#1b4332!important;border:1.5px solid #1b4332!important;font-weight:600}.at-sel{width:100%;min-height:40px}.at-b{display:inline-block;font-size:.72rem;padding:2px 8px;border-radius:99px;background:#e8f1ec;color:#1b4332}.at-b.n{background:#e6f1fb;color:#0c447c}.at-b.m{background:#faeeda;color:#633806}.at-in{width:100%;box-sizing:border-box;min-height:40px}.at-in[type=time]{-webkit-appearance:none;appearance:none;display:block;width:100%!important;max-width:100%;min-width:0;margin:0;text-align:center}.at-in[type=time]::-webkit-date-and-time-value{text-align:center;margin:0}';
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
    ms.forEach(function(m){ var r=(w.rec&&w.rec[m.id])||{}; if(r.a) c[r.a]=(c[r.a]||0)+1; if(r.k) c[r.k]=(c[r.k]||0)+1; if(r.gv) c[r.gv]=(c[r.gv]||0)+1; if(r.a&&r.k&&r.p) c.done++; }); c.total=ms.length; return c; }
  function stat(){ if(S.statEl) S.statEl.textContent=S.stat; }
  function sum(){ if(!S.sumEl) return; var c=counts(S.date); S.sumEl.textContent='Present '+c.Present+', Absent '+c.Absent+', Late '+c.Late+', Substitute '+c.Substitute+', Medical '+c.Medical+'. Specific Ask '+c['Specific Ask']+', General Ask '+c['General Ask']+', No Ask '+c['No Ask']+'. Specific Give '+c['Specific Give']+'. '+c.done+' of '+c.total+' fully marked.'; }
  function commit(patch){ var date=S.date, sid=S.sid, w=S.weeks[date];
    if(!w){ patch.ord=patch.ord||{}; patch.nm=patch.nm||{}; members(date).forEach(function(m,i){ if(patch.ord[m.id]===undefined) patch.ord[m.id]=i+1; if(patch.nm[m.id]===undefined) patch.nm[m.id]=m.n; }); }
    patch.sv=Date.now(); patch.by=H.name(); S.weeks[date]=dm(S.weeks[date]||{},patch); S.stat='Saving...'; stat();
    S.q=S.q.then(function(){ return H.put('cr/atw/'+sid+'/'+date,patch,{}); }).then(function(ok){ S.stat=ok?'All changes saved':'Not saved. Check your internet and try again.'; stat(); return ok; },function(){ S.stat='Not saved. Check your internet and try again.'; stat(); return false; });
    return S.q; }
  function setRec(id,key,val){ var r={}; r[key]=val; var rc={}; rc[id]=r; commit({rec:rc}); sum(); }
  function maxOrd(){ var m=0; members(S.date).forEach(function(x){ if(x.o>m) m=x.o; }); return m; }
  async function loadWeeks(){ if(S.loadedSid===S.sid) return; var sid=S.sid; try{ S.weeks=await H.list('cr/atw/'+sid+'/',function(m){ if(S.sid===sid&&S.loadedSid===sid&&S.root&&S.root.isConnected){ S.weeks=m; draw(); } }); }catch(e){ S.weeks={}; } S.loadedSid=sid; }
  async function loadSheets(){ try{ S.sheets=await H.list('cr/att/',function(m){ S.sheets=m; var k2=sids(); if(!S.sheets[S.sid]) S.sid=k2[0]||''; if(S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')) draw(); }); }catch(e){ S.sheets={}; } var k=sids(); if(!S.sheets[S.sid]) S.sid=k[0]||''; }

  /* ---- reports ---- */
  function lineOf(m,w){ var r=(w.rec&&w.rec[m.id])||{}; return [(r.a||'Not marked')+lateTxt(r)+medTxt(r),r.k||'',r.gv||'',r.p||''].filter(Boolean).join(', '); }
  function waText(){ var sh=sheet(), c=counts(S.date), w=S.weeks[S.date]||{}, t='*'+sh.n+' - Attendance*\n'+fdate(S.date)+'\n\nPresent '+c.Present+', Absent '+c.Absent+', Late '+c.Late+', Substitute '+c.Substitute+', Medical '+c.Medical+'\nSpecific Ask '+c['Specific Ask']+', General Ask '+c['General Ask']+', No Ask '+c['No Ask']+'\nSpecific Give '+c['Specific Give']+'\n\n';
    members(S.date).forEach(function(m,i){ t+=(i+1)+'. '+m.n+' - '+lineOf(m,w)+'\n'; }); return t+'\nSoftware Generated By Chirag Dand \uD83E\uDEB4\uD83E\uDEB4'; }
  async function pdf(){ var sh=sheet(), c=counts(S.date), w=S.weeks[S.date]||{}, doc=new H.PDF.Doc();
    doc.text(H.brand()+' - '+sh.n+' Attendance',{size:16,bold:true,after:4,color:'0 0.4 0.15'}); doc.text(fdate(S.date),{size:10,after:3});
    doc.text('Present '+c.Present+'   Absent '+c.Absent+'   Late '+c.Late+'   Substitute '+c.Substitute+'   Medical '+c.Medical,{size:10}); doc.text('Specific Ask '+c['Specific Ask']+'   General Ask '+c['General Ask']+'   No Ask '+c['No Ask']+'   Specific Give '+c['Specific Give'],{size:10,after:3}); doc.rule();
    members(S.date).forEach(function(m,i){ var r=(w.rec&&w.rec[m.id])||{}; doc.text((i+1)+'. '+m.n,{size:10,bold:true,before:4}); doc.text('Attendance: '+(r.a||'Not marked')+lateTxt(r)+medTxt(r)+'   Ask: '+(r.k||'-')+'   Give: '+(r.gv||'-')+'   Overall Performance: '+(r.p||'-'),{size:9,indent:12}); });
    doc.rule(); doc.text('Software Generated By Chirag Dand',{size:8,before:6});
    var bytes=doc.build(sh.n+' - Attendance'); await H.savePdf(bytes,(sh.n+' Attendance '+S.date).replace(/[^\w\- ]+/g,'')+'.pdf',false); }

  /* ---- screens ---- */
  function modal(id,title,build){ var r=H.dlg(id), d=r[0], b=r[1]; b.append(el('h2','',title)); build(b,function(){ d.close(); }); H.openDlg(d); setTimeout(function(){ var i=b.querySelector('input,textarea'); if(i) i.focus(); },80); return d; }
  function errEl(){ var e=el('div','at-lb',''); e.style.color='#a32d2d'; e.setAttribute('aria-live','polite'); return e; }
  function head(r){ var ks=sids();
    if(ks.length>1){ var s=el('select','at-sel'); s.setAttribute('aria-label','Chapter sheet'); ks.forEach(function(k){ var o=el('option','',S.sheets[k].n); o.value=k; if(k===S.sid) o.selected=true; s.append(o); }); s.onchange=async function(){ S.sid=s.value; S.loadedSid=''; S.weeks={}; S.date=today(); await loadWeeks(); draw(); }; r.append(s); }
    var tb=el('div','at-t'); var tabs=[['sheet','This Week'],['hist','History'],['sum','Summary']].filter(function(t){ return tabOk(t[0]); }); if(H.isOwner()) tabs.push(['mng','Manage']);
    tb.style.gridTemplateColumns='repeat('+tabs.length+',minmax(0,1fr))';
    tabs.forEach(function(t){ var b=el('button','btn small',t[1]); b.type='button'; b.setAttribute('aria-pressed',S.view===t[0]||(t[0]==='sheet'&&(S.view==='add'||S.view==='imp'))||(t[0]==='mng'&&(S.view==='roles'||S.view==='acc'))); b.onclick=function(){ S.view=t[0]; draw(); }; tb.append(b); }); r.append(tb); }
  function ft(t){ var q=String(t||'').split(':'); if(q.length<2) return ''; var h=+q[0], ap=h>=12?'PM':'AM'; h=h%12||12; return h+':'+q[1]+' '+ap; }
  function medTxt(r){ return r.a==='Medical'?(r.mc?' (certificate attached)':''):''; }
  function lateTxt(r){ return r.a==='Late'?(r.lt?' ('+ft(r.lt)+')':' (time not set)'):''; }
  function chips(m,key,list,cls,tw){ var g=el('div','at-g'), cur=recOf(m.id)[key];
    var label=function(b,t){ var r=recOf(m.id); if(key==='a'){ var two=r.a==='Late'&&!!r.lt; g.style.display=two?'grid':''; g.style.gridTemplateColumns=two?'repeat(2,minmax(0,1fr))':''; g.style.gridAutoRows=two?'1fr':''; } b.textContent=(t==='Late'&&r.a==='Late'&&r.lt)?'Late '+ft(r.lt):t; };
    var timeBox=function(){ if(!tw) return; tw.textContent=''; var r=recOf(m.id); if(r.a!=='Late') return; var bx=el('div','at-c'); bx.style.cssText='background:#faeeda;border-color:#ef9f27;margin-top:6px'; var l=el('label'); l.style.cssText='display:flex;flex-direction:column;gap:4px;font-size:.82rem;color:#633806;text-align:center'; l.append(el('span','','Came in at')); var ti=el('input','at-in'); ti.type='time'; ti.disabled=!canMark(); ti.value=r.lt||''; ti.setAttribute('aria-label','Time '+m.n+' came in');
      ti.onchange=function(){ setRec(m.id,'lt',ti.value); [].forEach.call(g.children,function(x){ if(x.dataset.v==='Late') label(x,'Late'); }); if(/Android/i.test(navigator.userAgent)&&ti.value) tw.textContent=''; };
      ti.onblur=function(){ if(ti.value) setTimeout(function(){ if(bx.parentNode===tw) tw.textContent=''; },150); }; l.append(ti); bx.append(l); tw.append(bx); };
    list.forEach(function(t){ var b=el('button','at-ck '+(cls&&cls[t]||''),t); b.type='button'; b.dataset.v=t; label(b,t); b.disabled=!canMark(); b.setAttribute('aria-pressed',cur===t);
      b.onclick=function(){ if(key==='a'&&t==='Late'&&tw&&!tw.firstChild&&recOf(m.id).a==='Late'){ timeBox(); return; } var nv=recOf(m.id)[key]===t?'':t; if(key==='a'){ var rc={}, rr={a:nv}, wasMed=recOf(m.id).a==='Medical'; if(nv!=='Late') rr.lt=''; if(wasMed){ rr.mc=null; dropAtt(S.date+'_'+m.id); } rc[m.id]=rr; commit({rec:rc}); sum(); if(S.cts&&S.cts[m.id]) S.cts[m.id](nv); } else setRec(m.id,key,nv);
        [].forEach.call(g.children,function(x){ x.setAttribute('aria-pressed',x.dataset.v===nv); label(x,x.dataset.v); }); timeBox(); }; g.append(b); });
    if(key==='a') setTimeout(function(){ if(!recOf(m.id).lt) timeBox(); },0); return g; }
  function per(){ return S.per===undefined?6:S.per; }
  function baseCounts(){ var p=per(), t=new Date(), cut=p?new Date(t.getFullYear(),t.getMonth()-p,t.getDate()):null, tt=today(), B={};
    Object.keys(S.weeks).forEach(function(d){ var w=S.weeks[d]; if(!(w&&w.ord)||d===S.date||d>tt) return; if(cut){ var q=d.split('-'); if(!(new Date(+q[0],+q[1]-1,+q[2])>cut)) return; }
      Object.keys(w.rec||{}).forEach(function(id){ var a=w.rec[id]&&w.rec[id].a; if(!a) return; var o=B[id]||(B[id]={}); o[a]=(o[a]||0)+1; }); });
    var inWin=true; if(cut){ var q2=S.date.split('-'); inWin=new Date(+q2[0],+q2[1]-1,+q2[2])>cut; } S.cutOk=inWin; return B; }
  function ctBox(id,B,pop){ var d=el('div','at-ct'), cur=S.cutOk?recOf(id).a:''; [['Present','p'],['Absent','a'],['Late','l'],['Substitute','s'],['Medical','m']].forEach(function(x){ var v=((B[id]||{})[x[0]]||0)+(cur===x[0]?1:0); var c=el('div',x[1]+(pop===x[0]?' at-pop':'')); c.append(el('b','',String(v)),document.createTextNode(x[0])); d.append(c); }); return d; }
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
  function sheetView(r){ var sh=sheet(), ms=members(S.date); S.cts={}; if(own()){ var mi=myIds(); ms=ms.filter(function(m){ return mi[m.id]; }); }
    var B=baseCounts(), dr=el('div','at-c'); var pb=el('div','at-t'); pb.style.cssText='grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:10px'; PER.forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',per()===x[0]); b.onclick=function(){ S.per=x[0]; draw(); }; pb.append(b); }); dr.append(pb);
    var l=el('label'); l.style.cssText='display:flex;flex-direction:column;gap:4px;font-size:.82rem;text-align:center'; l.append(el('span','','Meeting Date')); var di=el('input','at-in at-dt'); di.type='date'; di.value=S.date;
    di.onchange=function(){ if(!di.value) return; S.date=di.value; draw(); }; l.append(di); dr.append(l); var fd=el('div','at-lb',fdate(S.date)); fd.style.textAlign='center'; dr.append(fd); r.append(dr);
    if(!own()){ S.sumEl=el('div','at-lb'); S.sumEl.setAttribute('aria-live','polite'); r.append(S.sumEl); }
    if(!ms.length) r.append(el('div','at-c',own()?'Your contact is not on this sheet yet.':'No members on this sheet yet. Use Add Member or Import Weekly List.'));
    ms.forEach(function(m,i){ var c=el('div','at-c'), top=el('div','at-r'), nm=el('span'); nm.append(el('span','at-n',String(i+1)),document.createTextNode(m.n)); nm.style.fontWeight='600'; top.append(nm);
      var rm=btn('Remove',function(){ if(!confirm('Remove '+m.n+' from this week?')) return; var pt={rm:{}}; pt.rm[m.id]=true; commit(pt); draw(); }); rm.style.flex='none'; if(canMark()) top.append(rm); c.append(top);
      c.append(el('div','at-lb','Attendance')); var tw=el('div'), chg=chips(m,'a',ATT,{Absent:'a',Late:'l',Substitute:'s'},tw); c.append(chg); c.append(tw); var mb=el('button','at-ck at-md','Medical'), mw=el('div'); mb.type='button'; if(viewMed()){ c.append(mb); c.append(mw); }
      c.append(el('div','at-lb','Ask')); c.append(chips(m,'k',ASK)); c.append(el('div','at-lb','Gives')); c.append(chips(m,'gv',GIVE));
      c.append(el('div','at-lb','Overall Performance')); var s=el('select','at-sel'), cur=recOf(m.id).p||''; s.setAttribute('aria-label','Overall Performance for '+m.n);
      var o0=el('option','','Select'); o0.value=''; s.append(o0); var ol=opts().slice(); if(cur&&ol.indexOf(cur)<0) ol.push(cur); ol.forEach(function(t){ var o=el('option','',t); o.value=t; if(t===cur) o.selected=true; s.append(o); });
      s.disabled=!canMark(); s.onchange=function(){ setRec(m.id,'p',s.value); }; c.append(s); var cw=el('div'); c.append(cw);
      var refresh=function(pop){ cw.textContent=''; cw.append(ctBox(m.id,B,pop)); var r0=recOf(m.id), isM=r0.a==='Medical'; mb.setAttribute('aria-pressed',isM); mb.disabled=!canMed(); mb.textContent=canMed()?'Medical':'Medical (Office Bearers Only)'; [].forEach.call(chg.children,function(x){ x.disabled=!canMark()||(isM&&!canMed()); }); mw.textContent=''; if(isM) mw.append(medBox(m,r0,function(){ refresh(); })); };
      S.cts[m.id]=refresh; refresh();
      mb.onclick=function(){ if(!canMed()) return; var isM=recOf(m.id).a==='Medical', rc={}, rr=isM?{a:'',mc:null}:{a:'Medical',lt:''}; rc[m.id]=rr; if(isM) dropAtt(S.date+'_'+m.id); commit({rec:rc}); sum(); [].forEach.call(chg.children,function(x){ x.setAttribute('aria-pressed',false); x.textContent=x.dataset.v; }); tw.textContent=''; refresh(isM?'':'Medical'); };
      r.append(c); });
    var g=el('div','at-t'); g.append(btn('Add Member',function(){ S.view='add'; S.tab='from'; draw(); }),btn('Import Weekly List',function(){ S.view='imp'; S.imp=null; draw(); })); if(canMark()) r.append(g);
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
  function loginForm(sid,rl,r,p,after){ modal('dlgAtLogin','Link App Login',function(b,close){ b.append(el('div','at-lb','Pick the app login of '+p.n+' so they can open this sheet as '+r.n+'.')); var us=el('select','at-sel'), u0=el('option','','No login yet'); u0.value=''; us.append(u0); var cph=(H.contacts().filter(function(c){ return c.id===p.id; })[0]||{}).ph||((((S.sheets[sid]||{}).mem||{})[p.id])||{}).ph, ck=pkey(cph), au=H.allUsers?H.allUsers().filter(function(u){ return u.st==='ok'; }):H.users().map(function(u){ return {id:u[0],n:u[1],ph:''}; }), hit=false; au.forEach(function(u){ var o=el('option','',u.n+(u.ph?' ('+u.ph+')':'')); o.value=u.id; if(p.u===u.id||(!p.u&&ck&&pkey(u.ph)===ck&&!hit)){ o.selected=true; if(!p.u){ hit=true; } } us.append(o); }); if(hit) b.append(el('div','at-lb','Matched by phone number. Tap Save to confirm.')); b.append(us);
      var g=el('div','at-t'); g.style.marginTop='10px'; g.append(btn('Cancel',close),btn('Save',async function(){ p.u=us.value; close(); await saveRoles(sid,rl); after(); },'primary')); b.append(g);
      var rb=btn('Remove '+p.n+' From This Role',async function(){ r.m=r.m.filter(function(x){ return x!==p; }); close(); await saveRoles(sid,rl); after(); }); rb.style.marginTop='8px'; rb.style.width='100%'; b.append(rb); }); }
  function allContacts(){ return (H.contacts()||[]).filter(function(c){ return c&&c.n; }).sort(function(a,b){ return String(a.n).localeCompare(String(b.n)); }); }
  function searchPick(title,skip,onPick){ modal('dlgAtSearch',title,function(b,close){ var q=el('input','at-in'); q.type='search'; q.placeholder='Search by name or chapter'; q.setAttribute('aria-label','Search all contacts'); b.append(q); var ls=el('div'); ls.style.cssText='max-height:55vh;overflow:auto;margin-top:8px'; b.append(ls); var all=allContacts();
      var draw2=function(){ ls.textContent=''; var t=q.value.trim().toLowerCase(), n=0, more=false; for(var i=0;i<all.length;i++){ var c=all[i]; if(skip(c)) continue; if(t&&(c.n+' '+(c.bc||'')).toLowerCase().indexOf(t)<0) continue; if(n>=50){ more=true; break; } n++;
          var row=el('div','at-r'); row.style.cssText+=';padding:9px 4px;border-top:1px solid #e3e3e3;cursor:pointer'; row.tabIndex=0; row.setAttribute('role','button'); var a=el('span','',c.n), z=el('span','at-lb',c.bc||'No chapter'); z.style.margin='0'; row.append(a,z); (function(cc){ var go=function(){ close(); onPick(cc); }; row.onclick=go; row.onkeydown=function(e){ if(e.key==='Enter'){ e.preventDefault(); go(); } }; })(c); ls.append(row); }
        if(!n) ls.append(el('div','at-lb','No contact found')); else if(more) ls.append(el('div','at-lb','Keep typing to narrow the list')); };
      q.addEventListener('input',draw2); draw2(); b.append(btn('Cancel',close)); }); }
  function rolesView(r){ var sid=S.rsid, sh=S.sheets[sid]; if(!sh){ S.view='mng'; draw(); return; } S.rsel=S.rsel||{}; var rl=rolesOf(sh), cs=poolOf(sh);
    var redo=function(){ var y=window.scrollY; draw(); try{ window.scrollTo(0,y); }catch(e){} };
    var bk=btn('Back To Manage',function(){ S.view='mng'; draw(); }); bk.style.width='100%'; r.append(bk);
    var hd=el('div','at-c'); hd.append(el('b','','Chapter Role Models')); hd.append(el('div','at-lb',sh.n+'. '+rl.filter(function(x){ return S.rsel[x.k]; }).length+' of '+rl.length+' roles ticked. The Member Picker lists this chapter\'s contacts only.')); r.append(hd);
    var bar=el('div','at-c'); bar.style.borderColor='#1b4332'; bar.append(el('div','at-lb','Change many roles at once'));
    var g1=el('div','at-t'); g1.append(btn('Select All',function(){ rl.forEach(function(x){ S.rsel[x.k]=true; }); redo(); }),btn('Clear Ticks',function(){ S.rsel={}; redo(); })); bar.append(g1);
    var tk2=rl.filter(function(x){ return S.rsel[x.k]; }), gOnly=tk2.length>0&&tk2.every(function(x){ return x.k==='ga'||x.k==='gd'; });
    var bs=el('select','at-sel'); bs.setAttribute('aria-label','Member Picker for ticked roles'); bs.style.marginTop='8px'; var b0=el('option','','Member Picker'); b0.value=''; bs.append(b0); cs.forEach(function(c){ var o=el('option','',c.n); o.value=c.id; bs.append(o); });
    if(gOnly){ var sb=btn(S.rbp?'Picked: '+S.rbp.n+(S.rbp.c?' ('+S.rbp.c+')':'')+'. Tap To Change':'Search All Contacts',function(){ searchPick('All Contacts',function(){ return false; },function(c){ S.rbp={id:c.id,n:c.n,c:c.bc||''}; redo(); }); }); sb.style.cssText+=';width:100%;margin-top:8px'; bar.append(sb); } else { S.rbp=null; bar.append(bs); }
    var msg=el('div','at-lb',S.rmsg||''); msg.setAttribute('aria-live','polite');
    var bulk=async function(add){ var sel=rl.filter(function(x){ return S.rsel[x.k]; }), c=gOnly?S.rbp:cs.filter(function(x){ return x.id===bs.value; })[0]; if(!sel.length){ msg.textContent='Tick at least one role first.'; return; } if(!c){ msg.textContent='Pick a member first.'; return; }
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
      var ad=el('div','at-r'); ad.style.marginTop='8px'; var ps=el('select','at-sel'); ps.setAttribute('aria-label','Member Picker for '+x.n); var p0=el('option','','Member Picker'); p0.value=''; ps.append(p0); cs.filter(function(q){ return !has(x,q); }).forEach(function(q){ var o=el('option','',q.n); o.value=q.id; ps.append(o); });
      var ab=btn('Add Contact',async function(){ var q=cs.filter(function(z){ return z.id===ps.value; })[0]; if(!q) return; var p={id:q.id,n:q.n,u:''}; x.m.push(p); if(!(await saveRoles(sid,rl))) return; draw(); loginForm(sid,rl,x,p,redo); }); ab.style.flex='none'; ad.append(ps,ab); if(!gro) c.append(ad);
      if(!ROLES0.some(function(z){ return z[0]===x.k; })){ var rr=btn('Remove This Role',async function(){ if(!confirm('Remove the role '+x.n+'?')) return; var nl=rl.filter(function(z){ return z!==x; }); if(await saveRoles(sid,nl)) redo(); }); rr.style.marginTop='8px'; c.append(rr); }
      r.append(c); });
    var nb=btn('Add Another Role',function(){ modal('dlgAtRole','New Role',function(b,close){ b.append(el('div','at-lb','Role name')); var i=el('input','at-in'); i.placeholder='Example: Visitor Host'; b.append(i); var er=errEl(); b.append(er); var g=el('div','at-t'); g.style.marginTop='10px';
        g.append(btn('Cancel',close),btn('Add Role',async function(){ var v=i.value.replace(/\s+/g,' ').trim(); if(!v){ er.textContent='Enter the role name first'; return; } if(rl.some(function(z){ return z.n.toLowerCase()===v.toLowerCase(); })){ er.textContent='That role is already there'; return; } close(); rl.push({k:'x'+Date.now().toString(36),n:v,m:[]}); if(await saveRoles(sid,rl)) redo(); },'primary')); b.append(g); }); },'primary'); nb.style.cssText+=';width:100%;min-height:44px'; r.append(nb); }
  /* ---- roles and access ---- */
  var LV=['Hidden','View','Edit'], AAPPS=[['Contact Reporter','cr'],['Attendance Tracker','at'],['My Digital Card','dc'],['Meeting Enrolling System (MES)','mes']], ASCR=[['This Week','tw'],['History','hi'],['Summary','su'],['Medical','me']], SCN=[['own','Own chapter'],['chosen','Chosen chapters'],['all','All chapters']];
  function roleNames(){ var o=ROLES0.map(function(x){ return x[1]; }); Object.keys(S.sheets).forEach(function(k){ (S.sheets[k].rl||[]).forEach(function(r){ if(o.indexOf(r.n)<0) o.push(r.n); }); }); o.push('Chapter Member'); return o; }
  function segEl(cur,pick,aria){ var g=el('div','at-t'); g.style.cssText='display:flex;gap:4px;flex:none'; LV.forEach(function(l,i){ var b=el('button','btn small',l); b.type='button'; b.style.cssText='min-height:34px;padding:0 9px;font-size:.72rem'; b.setAttribute('aria-pressed',cur===i); b.setAttribute('aria-label',aria+' '+l); b.onclick=function(){ pick(i); }; g.append(b); }); return g; }
  function accRows(host,get,set){ AAPPS.forEach(function(a){ var rw=el('div','at-r'); rw.style.cssText+=';padding:7px 0;border-top:1px solid #e3e3e3;gap:8px'; rw.append(el('span','',a[0]),segEl(get(a[1]),function(v){ set(a[1],v); },a[0])); host.append(rw);
      if(a[1]==='at'&&get('at')>0){ var vr=el('div','at-r'); vr.style.cssText+=';padding:7px 0 7px 12px;border-top:1px solid #eee;gap:8px;color:#666'; var vs=el('select','at-sel'); vs.style.cssText='width:auto;max-width:60%'; vs.setAttribute('aria-label','Members shown'); [['own','Own card only'],['all','All members']].forEach(function(x){ var o=el('option','',x[1]); o.value=x[0]; if((get('vw')||'own')===x[0]) o.selected=true; vs.append(o); }); vs.onchange=function(){ set('vw',vs.value); }; vr.append(el('span','','Cards shown'),vs); host.append(vr); } if(a[1]==='at'&&get('at')>0) ASCR.forEach(function(x){ var r2=el('div','at-r'); r2.style.cssText+=';padding:7px 0 7px 12px;border-top:1px solid #eee;gap:8px;color:#666'; r2.append(el('span','',x[0]),segEl(get(x[1]),function(v){ set(x[1],v); },x[0])); host.append(r2); }); }); }
  function scopeEl(host,get,set){ host.append(el('div','at-lb','Chapters covered (Attendance Tracker)')); var sc=el('select','at-sel'); sc.setAttribute('aria-label','Chapters covered'); SCN.forEach(function(x){ var o=el('option','',x[1]); o.value=x[0]; if(get('sc')===x[0]) o.selected=true; sc.append(o); }); sc.onchange=function(){ set('sc',sc.value); }; host.append(sc);
    if(get('sc')==='chosen'){ var cur=(get('sl')||[]).slice(); Object.keys(S.sheets).filter(function(k){ return S.sheets[k]&&S.sheets[k].n; }).forEach(function(k){ var lb=el('label','at-r'); lb.style.cssText+=';gap:8px;padding:6px 0;justify-content:flex-start'; var ck=el('input'); ck.type='checkbox'; ck.checked=cur.indexOf(k)>=0; ck.style.cssText='width:20px;height:20px;flex:none'; ck.onchange=function(){ var n=cur.filter(function(z){ return z!==k; }); if(ck.checked) n.push(k); cur=n; set('sl',n); }; lb.append(ck,el('span','',S.sheets[k].n)); host.append(lb); }); } }
  function accView(r){ S.at=S.at||'r'; var redo=function(){ var y=window.scrollY; draw(); try{ window.scrollTo(0,y); }catch(e){} };
    var bk=btn(S.hub?'Back':'Back To Manage',function(){ if(S.hub){ H.exitHub(); return; } S.view='mng'; draw(); }); bk.style.width='100%'; r.append(bk);
    var tb=el('div','at-t'); tb.style.gridTemplateColumns='repeat(3,minmax(0,1fr))'; [['r','Role Access'],['p','One Person'],['c','Chapter Logins']].forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',S.at===x[0]); b.onclick=function(){ S.at=x[0]; draw(); }; tb.append(b); }); r.append(tb);
    var save=async function(patch){ if(!(await H.accSave(patch))) H.toast('Not saved. Check your internet.'); redo(); };
    if(S.at==='r'){ var sw=el('div','at-c'); sw.append(el('b','','App switches')); sw.append(el('div','at-lb','Switch an app off and nobody except you can open it.'));
      [['Contact Reporter','cr'],['Attendance Tracker','at'],['Meeting Enrolling System (MES)','mes'],['My Digital Card','dc']].forEach(function(x){ var on=H.appOn(x[1]), rw=el('label','at-r'); rw.style.cssText+=';padding:8px 0;border-top:1px solid #e3e3e3;gap:8px'; var ck=el('input'); ck.type='checkbox'; ck.checked=on; ck.style.cssText='width:22px;height:22px;flex:none'; ck.setAttribute('aria-label',x[0]+' on'); ck.onchange=async function(){ var v=ck.checked, ok=x[1]==='dc'?await H.setDc(v):await H.accSave({app:(function(){ var o={}; o[x[1]]=v; return o; })()}); if(!ok){ H.toast('Not saved. Check your internet.'); } else H.toast(x[0]+(v?' switched on':' switched off')); redo(); }; rw.append(el('span','',x[0]),el('span','at-b',on?'On':'Off'),ck); sw.append(rw); }); r.append(sw);
      var names=roleNames(); if(!S.arole||names.indexOf(S.arole)<0) S.arole=names[0]; r.append(el('div','at-lb','Pick a role. Everyone holding it gets this access.')); var rs=el('select','at-sel'); rs.setAttribute('aria-label','Role'); names.forEach(function(n){ var o=el('option','',n==='Chapter Member'?'Chapter Member (no role)':n); o.value=n; if(n===S.arole) o.selected=true; rs.append(o); }); rs.onchange=function(){ S.arole=rs.value; draw(); }; r.append(rs);
      var cfg=H.roleCfg(S.arole), c=el('div','at-c'); c.style.marginTop='8px'; var set=function(k,v){ var o={}; o[k]=v; var pt={roles:{}}; pt.roles[S.arole]=o; save(pt); };
      accRows(c,function(k){ return cfg[k]; },set); scopeEl(c,function(k){ return cfg[k]; },set);
      c.append(el('div','at-lb','Contact Reporter, MES and My Digital Card: Hidden hides the app. View and Edit work the same for now, because what they can do inside still follows their group assignments. A Chapter Member with no role sees only their own attendance.')); r.append(c); }
    if(S.at==='p'){ var us=H.allUsers().filter(function(u){ return u.st==='ok'; }); if(!us.length){ r.append(el('div','at-c','No approved users yet.')); return; } if(!S.aper||!us.some(function(u){ return u.id===S.aper; })) S.aper=us[0].id; r.append(el('div','at-lb','Pick a person')); var ps=el('select','at-sel'); ps.setAttribute('aria-label','Person'); us.forEach(function(u){ var o=el('option','',u.n); o.value=u.id; if(u.id===S.aper) o.selected=true; ps.append(o); }); ps.onchange=function(){ S.aper=ps.value; draw(); }; r.append(ps);
      var eff=H.effFor(S.aper), ov=((H.accCfg().ppl||{})[S.aper])||{}, held=H.rolesHeld(S.aper); r.append(el('div','at-lb','Roles: '+(held.length?held.join(', '):'none')+'. Changes here apply to this person only.'));
      var c2=el('div','at-c'), set2=function(k,v){ var o={}; o[k]=v; var pt={ppl:{}}; pt.ppl[S.aper]=o; save(pt); }; accRows(c2,function(k){ return eff[k]; },set2); scopeEl(c2,function(k){ return eff[k]; },set2);
      var tg=el('div','at-b',Object.keys(ov).length?'Overridden':'Same as role'); tg.style.marginTop='8px'; c2.append(tg); if(Object.keys(ov).length){ var rb=btn('Reset To Role',function(){ var pt={ppl:{}}; pt.ppl[S.aper]=null; save(pt); }); rb.style.marginTop='8px'; c2.append(rb); } r.append(c2); }
    if(S.at==='c'){ var ks=sids(); if(!ks.length){ r.append(el('div','at-c','No sheet yet.')); return; } if(!S.alg||!S.sheets[S.alg]) S.alg=ks[0]; r.append(el('div','at-lb','Chapter')); var cs=el('select','at-sel'); cs.setAttribute('aria-label','Chapter'); ks.forEach(function(k){ var o=el('option','',S.sheets[k].n); o.value=k; if(k===S.alg) o.selected=true; cs.append(o); }); cs.onchange=function(){ S.alg=cs.value; draw(); }; r.append(cs);
      r.append(el('div','at-lb','Members sign up themselves with their name, phone and password. A person is matched to a contact by the same phone number.'));
      var sh=S.sheets[S.alg], mem=sh.mem||{}, us2=H.allUsers(), url=H.webUrl(), wait=[], miss=[], c3=el('div','at-c');
      var ids=Object.keys(mem).filter(function(i){ return mem[i]&&mem[i].n; }).sort(function(a,b){ return String(mem[a].n).localeCompare(String(mem[b].n)); });
      ids.forEach(function(i){ var m=mem[i], k=pkey(m.ph), u=k?us2.filter(function(x){ return pkey(x.ph)===k; })[0]:null, row=el('div','at-r'); row.style.cssText+=';padding:8px 0;border-top:1px solid #e3e3e3;gap:8px'; var a=el('div'); a.append(el('div','',m.n),el('div','at-lb',m.ph||'No phone saved')); a.lastChild.style.margin='0'; var st=!k?'No phone saved':!u?'Not signed up yet':u.st==='ok'?'Linked and approved':'Waiting for approval'; var b=el('span','at-b',st); row.append(a,b);
        if(u&&u.st!=='ok') wait.push(u); if(k&&!u) miss.push(m); if(k&&!u){ var sb=btn('Send Link',function(){ var t=encodeURIComponent('Hello '+m.n+', please open the Contact Reporter app at '+url+' and create your account with this phone number. '); try{ window.open('https://wa.me/'+(String(m.ph).replace(/\D/g,'').length===10?'91':'')+String(m.ph).replace(/\D/g,'')+'?text='+t,'_blank'); }catch(e){} }); sb.style.flex='none'; row.append(sb); } c3.append(row); }); if(!ids.length) c3.append(el('div','at-lb','No members on this sheet yet.')); r.append(c3);
      var ap=btn('Approve All Waiting ('+wait.length+')',async function(){ if(!wait.length){ H.toast('Nobody is waiting'); return; } var n=0; for(var q=0;q<wait.length;q++){ if(await H.approve(wait[q].id)) n++; } H.toast('Approved '+n+' people'); S.alm='Approved and linked '+n+' people.'; redo(); },'primary'); ap.style.cssText+=';width:100%;min-height:44px'; r.append(ap); if(S.alm) r.append(el('div','at-lb',S.alm));
      var wb=btn('Share Sign-Up Link On WhatsApp ('+miss.length+')',function(){ H.waShare('Please open the Contact Reporter app at '+url+' and create your account with the same phone number saved in your contact. Members: '+miss.map(function(m){ return m.n; }).join(', ')); }); wb.style.cssText+=';width:100%;min-height:42px;margin-top:8px'; r.append(wb); } }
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
    PER.forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',p===x[0]); b.onclick=function(){ S.per=x[0]; draw(); }; pb.append(b); }); r.append(pb);
    var d=sumData(p); if(own()){ var mi2=myIds(); d.rows=d.rows.filter(function(x){ return mi2[x.id]; }); d.T={Present:0,Absent:0,Late:0,Substitute:0,Medical:0}; d.rows.forEach(function(x){ Object.keys(d.T).forEach(function(k){ d.T[k]+=x[k]||0; }); }); } r.append(el('div','at-lb',d.ds.length?d.ds.length+' meetings counted, '+fdate(d.ds[0])+' to '+fdate(d.ds[d.ds.length-1])+(p?'':' (entire history)'):'No saved weeks in this period.'));
    if(!d.ds.length) return;
    var tb=el('table'); tb.style.cssText='width:100%;table-layout:fixed;border-collapse:collapse;font-size:.8rem'; var cell=function(tr,t,h,first){ var c=el(h?'th':'td','',String(t)); c.style.cssText='padding:7px 2px;text-align:'+(first?'left':'center')+';border-top:1px solid #ddd;'+(first?'width:30%;word-break:break-word;':'')+(h?'font-weight:500;':''); tr.append(c); };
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
      var g=el('div','at-t'); g.append(btn('Chapter Role Models',function(){ S.rsid=k; S.rsel={}; S.rmsg=''; S.view='roles'; draw(); }),btn('Edit',function(){ var e=Object.assign({},s); e.__id=k; sheetForm(e); }),btn('Refresh Contacts',async function(){ var mt=await applyMatch(k,s.n,s); if(await H.put('cr/att/'+k,{pool:mt.pool},{})){ S.sheets[k]=dm(S.sheets[k],{pool:mt.pool}); H.toast(mt.count+' contacts matched the BNI Chapter'); draw(); } }),btn('Delete',async function(){ if(!confirm('Delete the sheet '+s.n+' and all its weeks? This cannot be undone.')) return; var wk=await H.list('cr/atw/'+k+'/'); for(var d in wk) await H.del('cr/atw/'+k+'/'+d); var am=await H.list('cr/atm/'+k+'/'); for(var a2 in am) await H.del('cr/atm/'+k+'/'+a2); await H.del('cr/att/'+k); delete S.sheets[k]; if(S.sid===k){ S.sid=sids()[0]||''; S.loadedSid=''; } draw(); },'danger')); c.append(g); r.append(c); });
    var nb=btn('New Sheet',function(){ sheetForm(null); },'primary'); nb.style.width='100%'; nb.style.minHeight='44px'; r.append(nb);
    var oc=el('div','at-c'); oc.append(el('b','','Overall Performance choices')); oc.append(el('div','at-lb','These appear in every Attendance Coordinator\'s dropdown. Add new ones any time.')); var ol=opts().slice();
    var wrap=el('div','at-g'); ol.forEach(function(t,ix){ var b=el('button','at-ck',t+'  \u00d7'); b.type='button'; b.setAttribute('aria-label','Remove '+t); b.onclick=async function(){ var n=ol.filter(function(_,j){ return j!==ix; }); if(await H.setOpts(n)) draw(); }; wrap.append(b); }); oc.append(wrap);
    var ab=btn('Add Choice',function(){ choiceForm(ol); },'primary'); ab.style.marginTop='8px'; oc.append(ab); r.append(oc); }
  function barUp(){ var b=S.barEl; if(!b||!b.isConnected) return; var i=H.syncInfo?H.syncInfo():{off:false,pend:0}, n=i.pend+' change'+(i.pend===1?'':'s'), t=i.off?'No internet. Showing the copy saved on this phone.'+(i.pend?' '+n+' waiting to upload.':''):(i.pend?n+' uploading in the background...':''); b.textContent=t; b.hidden=!t; b.style.background=i.off?'#faeeda':'#e6f1fb'; b.style.color=i.off?'#633806':'#0c447c'; }
  window.__atBarUp=function(){ try{ barUp(); }catch(e){} };
  window.__atRel=function(){ try{ if(S.root&&S.root.isConnected&&!document.querySelector('dialog[open]')){ S.loadedSid=''; draw(); } }catch(e){} };
  if(!window.__atBarOn){ window.__atBarOn=1; ['online','offline','atbar'].forEach(function(ev){ window.addEventListener(ev,function(){ if(window.__atBarUp) window.__atBarUp(); }); }); window.addEventListener('atsync',function(){ if(window.__atRel) window.__atRel(); }); }
  async function draw(){ var r=S.root; if(!r) return; r.textContent=''; S.statEl=null; S.sumEl=null; var w=el('div','at-w'); r.append(w); S.barEl=el('div','at-bar'); S.barEl.setAttribute('aria-live','polite'); S.barEl.style.cssText+=';font-size:.85rem;border-radius:10px;padding:8px 12px'; w.append(S.barEl); barUp();
    if(S.hub&&H.isOwner()){ S.view='acc'; accView(w); return; }
    if(!sheet()&&S.view!=='mng'){ if(H.isOwner()) S.view='mng'; }
    if(!sheet()&&!H.isOwner()){ w.append(el('div','at-c','No attendance sheet has been assigned to you yet.')); return; }
    if(!H.isOwner()){ var okv=['sheet','hist','sum'].filter(tabOk), cv=(S.view==='add'||S.view==='imp')?'sheet':S.view; if(okv.indexOf(cv)<0) S.view=okv[0]||'none'; if(S.view==='none'){ w.append(el('div','at-c','No screens are switched on for you here. Ask the owner.')); return; } }
    if(S.view==='mng'){ head(w); mngView(w); return; }
    if(S.view==='roles'){ head(w); rolesView(w); return; }
    if(S.view==='acc'){ head(w); accView(w); return; }
    if(S.loadedSid!==S.sid){ w.append(el('div','at-c','Loading...')); await loadWeeks(); if(S.root!==r) return; return draw(); }
    head(w); if(S.view==='add') addView(w); else if(S.view==='imp') impView(w); else if(S.view==='hist') histView(w); else if(S.view==='sum') sumView(w); else sheetView(w); }
  var MC={t:0,data:null,per:6,busy:false};
  function mineLoad(){ if(MC.busy||(MC.data&&Date.now()-MC.t<60000)) return Promise.resolve(); MC.busy=true; return (async function(){ try{ var sh=await H.list('cr/att/'), k=pkey(H.myPhone&&H.myPhone()), out=null; if(k){ var ids=Object.keys(sh).filter(function(x){ return sh[x]&&sh[x].n&&Object.keys(sh[x].mem||{}).some(function(i){ return pkey(sh[x].mem[i]&&sh[x].mem[i].ph)===k; }); }); if(ids.length){ var sid=ids[0], wk=await H.list('cr/atw/'+sid+'/'), me={}; Object.keys(sh[sid].mem||{}).forEach(function(i){ if(pkey(sh[sid].mem[i]&&sh[sid].mem[i].ph)===k) me[i]=1; }); out={n:sh[sid].n,wk:wk,me:me}; } } MC.data=out||{none:1}; MC.t=Date.now(); }catch(e){ MC.data=MC.data||{none:1}; } MC.busy=false; })(); }
  function mineCalc(d,p){ var t=new Date(), cut=p?new Date(t.getFullYear(),t.getMonth()-p,t.getDate()):null, tt=today(), T={Present:0,Absent:0,Late:0,Substitute:0,Medical:0}, n=0, last=null;
    Object.keys(d.wk).filter(function(x){ return d.wk[x]&&d.wk[x].ord&&x<=tt; }).sort().forEach(function(x){ if(cut){ var q=x.split('-'); if(!(new Date(+q[0],+q[1]-1,+q[2])>cut)) return; } var rec=d.wk[x].rec||{}, a=null; Object.keys(d.me).forEach(function(i){ if(rec[i]&&rec[i].a) a=rec[i].a; }); n++; if(a&&T[a]!==undefined) T[a]++; last={d:x,a:a}; });
    return {T:T,n:n,last:last}; }
  function mineCard(host,open){ if(!(H.myPhone&&H.myPhone())) return; var paint=function(){ host.textContent=''; var d=MC.data; if(!d||d.none) return; var c=el('div','at-c'); var hd=el('div','at-r'); hd.append(el('b','','My Attendance'),el('span','at-lb',d.n)); hd.lastChild.style.margin='0'; c.append(hd);
      var pb=el('div','at-t'); pb.style.cssText+=';grid-template-columns:repeat(3,minmax(0,1fr));margin:8px 0'; PER.forEach(function(x){ var b=el('button','btn small',x[1]); b.type='button'; b.setAttribute('aria-pressed',MC.per===x[0]); b.onclick=function(){ MC.per=x[0]; paint(); }; pb.append(b); }); c.append(pb);
      var r=mineCalc(d,MC.per), g=el('div'); g.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px'; [['Present',r.T.Present],['Absent',r.T.Absent],['Late',r.T.Late],['Substitute',r.T.Substitute],['Medical',r.T.Medical],['Meetings',r.n]].forEach(function(x){ var b=el('div'); b.style.cssText='background:var(--chip,#f1f1ee);border-radius:8px;padding:8px 4px;text-align:center'; var v=el('b','',String(x[1])); v.style.cssText='display:block;font-size:1.3rem'; var l=el('span','',x[0]); l.style.cssText='font-size:.72rem;opacity:.75'; b.append(v,l); g.append(b); }); c.append(g);
      if(r.last){ var q=r.last.d.split('-'), ld=new Date(+q[0],+q[1]-1,+q[2]); c.append(el('div','at-lb','Last meeting: '+(isNaN(ld.getTime())?r.last.d:ld.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))+' - '+(r.last.a||'Not marked'))); }
      var ob=btn('Open Attendance Tracker',function(){ if(open) open(); }); ob.style.cssText+=';width:100%;min-height:44px;margin-top:8px'; c.append(ob); host.append(c); };
    paint(); mineLoad().then(function(){ if(host.isConnected) paint(); }); }
  return { mineCard:mineCard, mount:async function(root,opt){ css(); S.root=root; S.hub=!!(opt&&opt.hub); S.view='sheet'; S.date=today(); S.loadedSid=''; S.weeks={}; root.append(el('div','at-c','Loading...')); await loadSheets(); draw(); } };
};
window.AttendanceTest={namesFromRows:namesFromRows,xlsxRows:xlsxRows,findMember:findMember,readList:readList};
})();
