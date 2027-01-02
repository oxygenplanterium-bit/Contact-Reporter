/* Chapter Sheets and Distributed Sheets (owner only). Chapter Sheets: members uploaded from Excel, one document per chapter in cr/chsheet/.
   These documents are readable by the owner only (no database rule opens cr/chsheet/ to anyone else).
   After an upload the owner reviews lists of what differs from Contacts; Contacts change only on Approve. */
(function(){
'use strict';
var PRE='cr/chsheet/';
/* {add:{sheetId:[phone or name]}} members given to sheets by Distribute Left Out Members; {gone:{sheetId|phone or name:card}} contacts removed from
   Distributed Sheets. It has no chapter name, so it is never listed as a chapter. */
var DIST='_dist';
/* {m:[member]} people who left: removed from Contacts and from their chapter sheet. No chapter name, so not listed as a chapter. */
var GONE='_dropped';
function el(t,c,x){ var e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; }
function button(c,x){ var b=el('button',c,x); b.type='button'; return b; }
function placeOf(ch){ return /\bjosh\b/i.test(ch)?'Dharwad':'Hubli'; }
function title(s){ return s.replace(/\S+/g,function(w){ return w===w.toUpperCase()||w===w.toLowerCase()?w.charAt(0).toUpperCase()+w.slice(1).toLowerCase():w; }); }
function cleanCh(s){ var t=String(s||'').replace(/\.(xlsx|xlsm|csv)$/i,'').replace(/[_:|,()\[\]\-–—.]+/g,' ')
  .replace(/\b(bni|hdb|chapter|members?|details?|list|sheet\d*|name|directory|roster|data|final|updated|copy|of|the|as|on|\d+(st|nd|rd|th)?|january|february|march|april|june|july|august|september|october|november|december|jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)\b/gi,' ').replace(/\s+/g,' ').trim();
  return t?title(t).slice(0,40):''; }
function keyOf(name){ var k=String(name).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-+|-+$/g,''); return k||('c'+Date.now().toString(36)); }
function phoneOf(v){ v=String(v||'').trim(); if(/^\d+(\.\d+)?e\+?\d+$/i.test(v)) v=Number(v).toFixed(0); return v.replace(/\.0+$/,''); }
function digits(p){ return String(p||'').replace(/\D/g,'').slice(-10); }
function sameMember(a,b){ var x=digits(a.p), y=digits(b.p); if(x&&y) return x===y; return String(a.n).toLowerCase()===String(b.n).toLowerCase(); }
/* add the incoming members to the list; a repeated member is shown once and gets any new details */
function merge(list,incoming){
  var out=list.map(function(m){ return Object.assign({},m,{x:(m.x||[]).slice()}); }), added=0, dup=0;
  incoming.forEach(function(p){
    var old=out.filter(function(q){ return sameMember(q,p); })[0];
    if(!old){ out.push(Object.assign({},p,{x:(p.x||[]).slice()})); added++; return; }
    dup++; (p.x||[]).forEach(function(f){ if(!old.x.some(function(o){ return o[0].toLowerCase()===f[0].toLowerCase(); })) old.x.push(f); });
    old.note=old.note||p.note||''; old.cat=old.cat||p.cat||''; old.p=old.p||p.p||'';
  });
  return {list:out,added:added,dup:dup};
}

/* ---- reading the file ---- */
function findHeader(rows){
  for(var i=0;i<Math.min(rows.length,20);i++){
    var h=Array.from(rows[i]||[],function(c){ return String(c||'').toLowerCase().trim(); }), m={name:-1,first:-1,last:-1,phone:-1,cat:-1,chap:-1};
    h.forEach(function(c,j){ if(!c) return;
      if(/chapter/.test(c)){ if(m.chap<0) m.chap=j; }
      else if(/first\s*name/.test(c)) m.first=j; else if(/last\s*name|surname/.test(c)) m.last=j;
      else if(/category|classification|speciality|specialty|profession/.test(c)){ if(m.cat<0) m.cat=j; }
      else if(/phone|mobile|whats\s*app|contact\s*(no|num)|^cell|^contact$/.test(c)){ if(m.phone<0) m.phone=j; }
      else if(/name/.test(c)&&!/company|business|firm/.test(c)){ if(m.name<0) m.name=j; } });
    var exact=h.findIndex(function(c){ return /^(member'?s?\s*)?(full\s*)?name$|^name of (the )?member$/.test(c); }); if(exact>=0) m.name=exact;
    if((m.name>=0||m.first>=0)&&(m.phone>=0||m.cat>=0)) return {i:i,m:m};
  }
  return null;
}
function readTab(tab,fileName){
  var hd=findHeader(tab.rows); if(!hd) return null;
  var m=hd.m, fixed='', i;
  for(i=0;i<hd.i&&!fixed;i++){ var line=(tab.rows[i]||[]).filter(Boolean).join(' '); if(/chapter/i.test(line)) fixed=cleanCh(line); }
  if(!fixed) fixed=cleanCh(tab.name);
  for(i=0;i<hd.i&&!fixed;i++) fixed=cleanCh((tab.rows[i]||[]).filter(Boolean)[0]);
  if(!fixed) fixed=cleanCh(fileName);
  var used=[m.name>=0?m.name:m.first, m.name>=0?-1:m.last, m.phone, m.cat, m.chap], head=tab.rows[hd.i]||[], cols=[];
  var width=tab.rows.slice(hd.i).reduce(function(w,r){ return Math.max(w,(r||[]).length); },0);
  for(var j=0;j<width;j++){
    var label=String(head[j]||'').replace(/\s+/g,' ').trim();
    if(used.indexOf(j)>=0||/^(s\.?\s*[lr]?\.?\s*no\.?|no\.?|#|serial.*)$/i.test(label)) continue;
    if(/^(place|tags?)$/i.test(label)) label=title(label)+' (In Sheet)';
    var letter='', x=j+1; while(x>0){ letter=String.fromCharCode(65+(x-1)%26)+letter; x=Math.floor((x-1)/26); }
    cols.push({j:j,l:label||'Column '+letter});
  }
  var out=[];
  tab.rows.slice(hd.i+1).forEach(function(r){
    var g=function(k){ return k<0?'':String((r&&r[k])||'').trim(); };
    var n=m.name>=0?g(m.name):(g(m.first)+' '+g(m.last)).trim();
    if(!n||/^(name|total)\b/i.test(n)) return;
    var ch=(m.chap>=0&&cleanCh(g(m.chap)))||fixed||'Chapter Not Found';
    var note='', more=[];
    cols.forEach(function(c){ var v=g(c.j); if(!v) return; if(/^\d+(\.\d+)?e\+?\d+$/i.test(v)) v=phoneOf(v);
      if(/^(notes?|remarks?)$/i.test(c.l)) note=note?note+'; '+v:v; else more.push([c.l,v]); });
    out.push({ch:ch,m:{n:n,p:phoneOf(g(m.phone)),cat:g(m.cat),note:note,x:more}});
  });
  return out;
}
async function unzip(buf){
  var u=new Uint8Array(buf), dv=new DataView(buf), n=u.length, e=-1, td=new TextDecoder(), out={};
  for(var i=n-22;i>=Math.max(0,n-66000);i--){ if(dv.getUint32(i,true)===0x06054b50){ e=i; break; } }
  if(e<0) throw new Error('zip');
  var cnt=dv.getUint16(e+10,true), off=dv.getUint32(e+16,true);
  for(var k=0;k<cnt;k++){
    if(dv.getUint32(off,true)!==0x02014b50) break;
    var meth=dv.getUint16(off+10,true), csz=dv.getUint32(off+20,true), nl=dv.getUint16(off+28,true), xl=dv.getUint16(off+30,true), cl=dv.getUint16(off+32,true), lo=dv.getUint32(off+42,true), name=td.decode(u.subarray(off+46,off+46+nl));
    off+=46+nl+xl+cl;
    if(!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^\/]+\.xml)$/.test(name)) continue;
    var ds=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true), raw=u.subarray(ds,ds+csz);
    out[name]=meth===8?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():td.decode(raw);
  }
  return out;
}
function tags(doc,n){ return Array.prototype.slice.call(doc.getElementsByTagNameNS('*',n)); }
function colIx(r){ var s=(/^([A-Z]+)/.exec(r||'')||[])[1]; if(!s) return -1; var x=0; for(var i=0;i<s.length;i++) x=x*26+s.charCodeAt(i)-64; return x-1; }
async function xlsxTabs(buf){
  var z=await unzip(buf), P=new DOMParser(), x=function(s){ return P.parseFromString(s,'text/xml'); }, ss=[];
  if(z['xl/sharedStrings.xml']) tags(x(z['xl/sharedStrings.xml']),'si').forEach(function(si){ ss.push(tags(si,'t').filter(function(t){ return t.parentNode.localName!=='rPh'; }).map(function(t){ return t.textContent; }).join('')); });
  var dateStyle=[], own={};
  if(z['xl/styles.xml']){ var st=x(z['xl/styles.xml']); tags(st,'numFmt').forEach(function(f){ own[f.getAttribute('numFmtId')]=f.getAttribute('formatCode'); });
    var xfs=tags(st,'cellXfs')[0]; if(xfs) tags(xfs,'xf').forEach(function(f){ var id=+f.getAttribute('numFmtId'), code=String(own[id]||'').replace(/"[^"]*"|\[[^\]]*\]|\\./g,'');
      dateStyle.push((id>=14&&id<=17)||id===22?'y':/[dy]/i.test(code)?(/y/i.test(code)?'y':'d'):''); }); }
  var book=x(z['xl/workbook.xml']), t1904=tags(book,'workbookPr').some(function(w){ return /^(1|true)$/.test(w.getAttribute('date1904')||''); });
  var rel={}; tags(x(z['xl/_rels/workbook.xml.rels']),'Relationship').forEach(function(r){ rel[r.getAttribute('Id')]=r.getAttribute('Target').replace(/^\/?(xl\/)?/,'xl/'); });
  return tags(book,'sheet').filter(function(s){ return !s.getAttribute('state')||s.getAttribute('state')==='visible'; }).map(function(s){
    var path=rel[s.getAttribute('r:id')], rows=[];
    if(z[path]) tags(x(z[path]),'row').forEach(function(r){ var row=[]; tags(r,'c').forEach(function(c){ var t=c.getAttribute('t'), v=tags(c,'v')[0], val='';
      if(t==='s') val=ss[+(v&&v.textContent)]||''; else if(t==='inlineStr') val=c.textContent; else if(v) val=v.textContent;
      var kind=dateStyle[+c.getAttribute('s')||0]; if(kind&&(!t||t==='n')&&v&&+val>0){ var dt=new Date(Date.UTC(1899,11,30)+(Math.floor(+val)+(t1904?1462:0))*864e5); val=dt.getUTCDate()+' '+'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[dt.getUTCMonth()]+(kind==='y'?' '+dt.getUTCFullYear():''); }
      var j=colIx(c.getAttribute('r')); row[j<0?row.length:j]=String(val).trim(); }); rows.push(row); });
    return {name:s.getAttribute('name')||'',rows:rows};
  });
}
function csvRows(t){ var rows=[], row=[], f='', q=false; t=t.replace(/^\uFEFF/,'');
  for(var i=0;i<t.length;i++){ var c=t[i]; if(q){ if(c==='"'){ if(t[i+1]==='"'){ f+='"'; i++; } else q=false; } else f+=c; }
    else if(c==='"') q=true; else if(c===','){ row.push(f.trim()); f=''; } else if(c==='\n'){ row.push(f.trim()); rows.push(row); row=[]; f=''; } else if(c!=='\r') f+=c; }
  if(f||row.length){ row.push(f.trim()); rows.push(row); } return rows; }

/* ---- styles (kept specific so the app's card colours do not repaint these) ---- */
function sheetTag(n){ return /^sheet\b/i.test(n)?String(n):'Sheet '+n; }
function css(){ if(document.getElementById('chsCss')) return; var s=document.createElement('style'); s.id='chsCss'; var R='html body .chs:not(#a):not(#b) ';
  s.textContent=[
    '.chs{display:flex;flex-direction:column;gap:8px;background:#fff;border-radius:12px;padding:8px}',
    '.chs [hidden]{display:none!important}',
    R+'button{font-family:inherit;cursor:pointer;margin:0;box-shadow:none}',
    R+'.b{min-height:46px;border:2px solid #1F4D36!important;border-radius:10px;background:#F4EBD0!important;color:#1F4D36!important;font-weight:800;font-size:15px;padding:0 12px}',
    R+'.b.dk{background:#1F4D36!important;color:#F4EBD0!important}',
    R+'.b.rd{background:#fff!important;border-color:#9b1c1c!important;color:#9b1c1c!important}',
    R+'input{width:100%;min-width:0;min-height:46px;box-sizing:border-box;margin:0;border:2px solid #1F4D36!important;border-radius:10px;padding:0 10px;font-size:16px;background:#fff!important;color:#13231A!important;-webkit-text-fill-color:#13231A;-webkit-appearance:none;appearance:none;text-transform:none}',
    R+'table{display:table!important;width:100%!important;min-width:0!important;table-layout:fixed;border-collapse:collapse;font-size:14px;font-weight:800;text-align:center;margin:0}',
    R+'th{background:#1F4D36!important;color:#F4EBD0!important;padding:6px;font-size:12px;text-align:center}',
    R+'td{background:#fff!important;color:#13231A!important;border-bottom:1px solid #cfdcd2;padding:5px;text-align:center}',
    R+'.row{display:grid;grid-template-columns:minmax(0,1fr) 112px;gap:8px}',
    R+'.msg{font-size:13px;font-weight:700;color:#1F4D36!important;white-space:pre-line}',
    R+'.msg.bad{color:#9b1c1c!important}',
    R+'.chap{border:3px solid #1F4D36;border-radius:14px;background:#F4EBD0}',
    R+'.ch{width:100%;min-height:68px;border:0!important;border-radius:11px;background:#F4EBD0!important;color:#1F4D36!important;display:flex;align-items:center;gap:10px;padding:8px 12px;text-align:left}',
    R+'.ch[aria-expanded=true]{position:sticky;top:var(--chsTop,0px);z-index:5;border-radius:11px 11px 0 0;border-bottom:3px solid #1F4D36!important}',
    R+'.ch span{color:inherit!important}',
    R+'.who{flex:1;min-width:0;display:flex;flex-direction:column;font-size:20px;font-weight:900;overflow-wrap:anywhere}',
    R+'.who small{display:block!important;font-size:10px;letter-spacing:2px;font-weight:800;color:#1F4D36!important}',
    R+'.who .cn{font-size:13px;font-weight:800;line-height:1.3;margin-top:2px}',
    R+'.acts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:stretch}',
    R+'.ch .pill{flex:none;border-radius:99px;background:#1F4D36;color:#F4EBD0!important;font-size:12px;font-weight:800;padding:5px 10px}',
    R+'.tray{display:flex;flex-direction:column;gap:8px;background:#DCE8DF;border-radius:0 0 11px 11px;padding:10px 8px 12px 14px}',
    R+'.all{min-height:46px;border:0!important;background:transparent!important;color:#1F4D36!important;display:flex;justify-content:space-between;align-items:center;padding:0 2px;font-weight:800;font-size:14px}',
    R+'.all span{color:#1F4D36!important}',
    R+'.tg{width:56px;height:32px;border-radius:16px;background:#8a9a90;padding:4px;display:flex;justify-content:flex-start;box-sizing:border-box}',
    R+'.tg i{display:block;width:24px;height:24px;border-radius:50%;background:#fff}',
    R+'.all[aria-checked=true] .tg{background:#2E8B57;justify-content:flex-end}',
    R+'.mem{flex:none;border:2px solid #1F4D36;border-radius:10px;overflow:hidden;background:#fff}',
    R+'.mt{width:100%;min-height:48px;border:0!important;border-radius:0;background:#1F4D36!important;color:#F4EBD0!important;display:flex;align-items:center;gap:10px;padding:6px 10px;text-align:left;font-weight:800;font-size:15px}',
    R+'.mt span{color:#F4EBD0!important}',
    R+'.mt .no{width:30px;height:30px;flex:none;border-radius:50%;background:#F4EBD0;color:#1F4D36!important;display:flex;align-items:center;justify-content:center;font-size:13px}',
    R+'.mn{flex:1;min-width:0;overflow-wrap:anywhere}',
    R+'.md{padding:4px 10px 8px}',
    R+'.f{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:flex-start;gap:8px;font-size:13px;font-weight:700;border-top:1px solid #dbe5dd;padding-top:3px;margin-top:3px;text-align:left}',
    R+'.f span{display:block;margin:0;color:#13231A!important;min-width:0;overflow-wrap:anywhere;text-align:left}',
    R+'.f span:last-child{flex:1;text-transform:none!important}',
    R+'.f span:first-child{width:112px;flex:0 0 112px;color:#31463a!important}'
  ].join('');
  document.head.append(s); }

/* H: me(), list(prefix), set(path,data), del(path), cacheGet(key), cacheSet(key,value), changed(), sheetActions(sheetId) */
window.ChapterSheets=function(H){
  css();
  var data={}, open={}, query={}, shut={}, armed='', loaded=false, seq=0, forUid='';
  var box=el('div','chs'), up=button('b dk','Upload Excel Sheet'), file=el('input'), msg=el('div','msg'), list=el('div','chs'), note=el('div','msg');
  file.type='file'; file.accept='.xlsx,.xlsm,.csv'; file.hidden=true; msg.setAttribute('role','status'); list.style.padding='0';
  var diffBox=el('div','chs'); diffBox.style.padding='0'; diffBox.hidden=true;
  box.append(up,file,msg,diffBox,list,note);
  /* the last upload, kept on this phone until it is reviewed. Contacts change only when the owner taps Approve. */
  var review=null, revFor='', openList='', pick={}, working=false;
  function revKey(){ return 'crAt|chsreview|'+H.me(); }
  function revLoad(){ if(revFor===H.me()) return; revFor=H.me(); review=null; openList=''; pick={}; try{ review=JSON.parse(localStorage.getItem(revKey())||'null'); }catch(e){} }
  function revKeep(){ try{ if(review) localStorage.setItem(revKey(),JSON.stringify(review)); else localStorage.removeItem(revKey()); }catch(e){} }
  function plain(s){ return String(s||'').toLowerCase().replace(/[.\s]+/g,' ').trim(); }
  async function run(fn){ if(working) return; working=true; drawReview(); var ok=false; try{ ok=await fn(); }catch(e){} working=false; say(ok?'Done.':'Not saved. Check the internet and try again.',!ok); draw(); }
  var left=[], leftOpen=false, leftBox=el('div','chs'); leftBox.style.padding='0';
  async function saveLeft(next){ if(!await H.set(PRE+GONE,{m:next})) return false; left=next; H.cacheSet('u'+H.me()+'|'+PRE+GONE,left); return true; }
  /* order matters: the record is kept first, so nobody is lost if the internet drops half way */
  async function dropNow(items){
    var now=Date.now(), recs=items.map(function(x){ var cur=data[x.k]||{m:[]}, m=cur.m.filter(function(q){ return sameMember(q,x); })[0]||{n:x.n,p:x.p};
      return {n:m.n,p:m.p||'',cat:m.cat||'',note:m.note||'',x:m.x||[],ch:x.ch,at:now,ct:H.contactCopies(x)}; });
    if(!await saveLeft(left.filter(function(o){ return !recs.some(function(r){ return r.ch===o.ch&&sameMember(r,o); }); }).concat(recs))) return false;
    if(!await H.removeDropped(items)) return false;
    var by={}; items.forEach(function(x){ (by[x.k]=by[x.k]||[]).push(x); });
    var ks=Object.keys(by); for(var i=0;i<ks.length;i++){ var cur=data[ks[i]]; if(!cur) continue;
      if(!await save(ks[i],{n:cur.n,m:cur.m.filter(function(m){ return !by[ks[i]].some(function(x){ return sameMember(m,x); }); })})) return false; }
    review.dropped=review.dropped.filter(function(x){ return items.indexOf(x)<0; }); revKeep(); return true;
  }
  var leftPick={}, leftBusy=false;
  function leftKey(p){ return [p.ch,p.n,p.p,p.at].join('|'); }
  /* contacts are saved first; a name leaves the dropped list only after that */
  async function addBack(rows){
    if(leftBusy||!rows.length) return; leftBusy=true; drawLeft(); var r=false;
    try{ r=await H.restoreContacts(rows); if(r&&!await saveLeft(left.filter(function(o){ return !rows.some(function(x){ return leftKey(x)===leftKey(o); }); }))) r=false; }catch(e){ r=false; }
    leftBusy=false; if(r) leftPick={};
    say(r?r.added+' added back to Contacts.'+(r.had?' '+r.had+' already there.':''):'Not saved. Check the internet and try again.',!r); draw();
  }
  function drawLeft(){
    leftBox.textContent='';
    var h=button('b dk',(leftOpen?'\u25BC ':'\u25B6 ')+'Dropped Members ('+left.length+')'); h.setAttribute('aria-expanded',leftOpen);
    h.addEventListener('click',function(){ leftOpen=!leftOpen; drawLeft(); }); leftBox.append(h);
    if(!leftOpen) return;
    if(!left.length){ leftBox.append(el('div','msg','No dropped members yet.')); return; }
    var b=el('div','tray'); b.style.borderRadius='11px';
    var rows=left.slice().sort(function(a,z){ return a.n.localeCompare(z.n); }), go=button('b dk',''), all=button('b',''), boxes=[];
    var chosen=function(){ return rows.filter(function(x){ return leftPick[leftKey(x)]; }); };
    var count=function(){ var n=chosen().length; go.textContent=leftBusy?'Adding...':'Add Selected To Contacts ('+n+')'; go.disabled=leftBusy||!n; all.textContent=n===rows.length?'Clear All':'Select All'; };
    all.addEventListener('click',function(){ var on=chosen().length!==rows.length; rows.forEach(function(x){ leftPick[leftKey(x)]=on; }); boxes.forEach(function(x){ x.checked=on; }); count(); });
    go.addEventListener('click',function(){ var l=chosen(); if(l.length&&confirm('Add '+l.length+' back to Contacts?')) addBack(l); });
    leftBox.append(all);
    memberList(b,'dropped','Dropped',rows,function(p){
      return [['Name',p.n],['Phone Number',p.p],['BNI Chapter',p.ch],['Category In BNI',p.cat],['Place',p.pl||(p.ch?placeOf(p.ch):'')],['Tags',p.tg||p.ch],['Note',p.note]].concat(p.x||[],[['Dropped On',new Date(p.at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})]]); },null,function(p){ var t=el('input'); t.type='checkbox'; t.checked=!!leftPick[leftKey(p)]; t.setAttribute('aria-label','Add back '+p.n); t.style.cssText='width:24px!important;height:24px;min-height:0;flex:0 0 24px;margin:0;-webkit-appearance:checkbox;appearance:auto';
        t.addEventListener('change',function(){ leftPick[leftKey(p)]=t.checked; count(); }); boxes.push(t); return t; });
    count(); leftBox.append(b,go);
  }
  /* one button for each kind of difference; tapping it opens the list with ticks and an Approve button */
  function section(id,label,rows,ticked,approve,todo){
    if(!rows.length) return;
    var head=button('b dk',(openList===id?'\u25BC ':'\u25B6 ')+'('+rows.length+') '+label); head.style.cssText='text-align:left;line-height:1.3;padding:8px 12px';
    head.setAttribute('aria-expanded',openList===id); head.addEventListener('click',function(){ openList=openList===id?'':id; drawReview(); }); diffBox.append(head);
    if(openList!==id) return;
    if(id==='drop') diffBox.append(el('div','msg','Approving removes them from Contacts and keeps them under Dropped Members.'));
    var on=function(r){ var k=id+'|'+r.key; return k in pick?pick[k]:ticked; };
    var chosen=function(){ return rows.filter(on); }, go=null;
    var count=function(){ if(go){ go.textContent=working?'Saving\u2026':'Approve ('+chosen().length+')'; go.disabled=working||!chosen().length; } };
    rows.forEach(function(r){
      var wrap=el('div','mem'); wrap.style.cssText='padding:8px 10px;display:flex;flex-direction:column;gap:6px';
      var top=el('label'); top.style.cssText='display:flex;flex-direction:row;gap:10px;align-items:center;margin:0';
      if(approve){ var t=el('input'); t.type='checkbox'; t.checked=on(r); t.setAttribute('aria-label','Include '+r.title); t.style.cssText='width:24px!important;height:24px;min-height:0;flex:0 0 24px;margin:0;-webkit-appearance:checkbox;appearance:auto';
        t.addEventListener('change',function(){ pick[id+'|'+r.key]=t.checked; count(); }); top.append(t); }
      top.append(el('div','msg',r.title)); wrap.append(top);
      r.lines.forEach(function(l){ wrap.append(el('div','msg',l)); });
      if(todo) todo(r,wrap);
      diffBox.append(wrap); });
    if(approve){ go=button('b dk',''); go.addEventListener('click',function(){ var list=chosen(); run(function(){ return approve(list); }); }); count(); diffBox.append(go); }
  }
  function drawReview(){
    revLoad(); diffBox.textContent=''; var r=review&&H.compare(review.people); diffBox.hidden=!r; if(!r) return;
    var drop=review.dropped.map(function(x){ return {key:x.k+'|'+x.n+'|'+x.p,item:x,title:x.n+' \u2022 '+x.ch,lines:['Number: '+(digits(x.p)||'None'),'Not in the new file']}; });
    var todo=r.add.length+r.change.length+r.diff.length+drop.length;
    if(!todo&&!r.bad.length){ diffBox.append(el('div','msg','Contacts match the uploaded file.')); return; }
    diffBox.append(el('div','msg','Contacts are not changed until you approve.'));
    section('add','New Members To Be Added To Contacts',r.add.map(function(x){ return {key:x.q,item:x,title:x.p.n+' \u2022 '+x.p.ch,lines:x.lines}; }),true,function(l){ return H.applyAdd(l.map(function(o){ return o.item; })); });
    section('chg','Members Have Changes In Their Fields In Contacts',r.change.map(function(x){ return {key:x.q,item:x,title:x.p.n+' \u2022 '+x.p.ch,lines:x.lines}; }),true,function(l){ return H.applyChange(l.map(function(o){ return o.item; })); });
    section('num','Members Have A Different Number',r.diff.map(function(x){ return {key:x.q,item:x,title:x.p.n+' \u2022 '+x.p.ch,lines:['Number in sheet: '+x.q]}; }),false,null,function(row,wrap){
      var d=row.item;
      d.m.forEach(function(c){ wrap.append(el('div','msg','In Contacts: '+c.old+(c.bc?' \u2022 '+c.bc:'')));
        var b=button('b dk','Approve Change To '+d.q); b.disabled=working; b.addEventListener('click',function(){ run(function(){ return H.changeContact(d.p,c.id); }); }); wrap.append(b); });
      var a=button('b','Add As A New Contact'); a.disabled=working; a.addEventListener('click',function(){ run(function(){ return H.addContact(d.p); }); }); wrap.append(a); });
    section('drop','Members Have Dropped From BNI',drop,false,function(l){ return dropNow(l.map(function(o){ return o.item; })); });
    section('bad','Rows Need A Correct Number',r.bad.map(function(p,i){ return {key:i+p.n,title:p.n+' \u2022 '+p.ch,lines:['Number in sheet: '+(p.p||'None'),'Correct it in the Excel file and upload again']}; }),false,null);
    var x=button('b','Close This Review'); x.addEventListener('click',function(){ review=null; pick={}; openList=''; revKeep(); drawReview(); }); diffBox.append(x);
  }
  var whyPick={}, whyBusy=false;
  /* approved: kept under Dropped Members first, then removed from Contacts */
  async function dropContacts(rows){
    if(whyBusy||!rows.length) return; whyBusy=true; drawWhy(); var ok=false;
    try{
      var now=Date.now(), recs=rows.map(function(r){ var k=r.c;
        return {n:k.n,p:k.p||'',cat:k.bk||'',note:k.nt||'',pl:k.pl||'',tg:k.tg||'',x:Object.keys(k.cf||{}).map(function(i){ return [k.cf[i].l,k.cf[i].v]; }),ch:k.bc||'',at:now,id:r.id,ct:H.copiesById(r.id)}; });
      if(await saveLeft(left.filter(function(o){ return !recs.some(function(n){ return o.id===n.id; }); }).concat(recs))) ok=await H.removeContacts(rows.map(function(r){ return r.id; }));
    }catch(e){}
    whyBusy=false; if(ok) whyPick={}; say(ok?rows.length+' removed from Contacts and listed under Dropped Members.':'Not saved. Check the internet and try again.',!ok); draw();
  }
  /* why the Contacts total and the Chapter Sheets total differ; reads only, changes nothing */
  var whyOpen=false, whyList='', whyBox=el('div','chs'); whyBox.style.padding='0';
  function whySplit(cts){
    var sheet=[], byPh={}, byName={}, mine={}, out={out:[],twice:[],multi:[],missing:[],nonum:[]};
    keys().forEach(function(k){ data[k].m.forEach(function(m){ var q=digits(m.p), o={m:m,ch:data[k].n}; sheet.push(o);
      byName[plain(m.n)]=byName[plain(m.n)]||o; if(q.length===10) (byPh[q]=byPh[q]||[]).push(o); else out.nonum.push({n:m.n,lines:[data[k].n,'No 10 digit number in the sheet, so it cannot be matched']}); }); });
    cts.forEach(function(x){ var q=digits(x.p), head=[x.p?'Number: '+x.p:'No number', x.bc?'Chapter: '+x.bc:'No chapter'];
      if(q.length===10&&byPh[q]){ if(mine[q]) out.twice.push({n:x.n,lines:head.concat(['Same number as the contact '+mine[q]])}); else mine[q]=x.n; return; }
      var same=byName[plain(x.n)], why;
      if(q.length!==10) why='No 10 digit number in Contacts';
      else if(left.some(function(o){ return digits(o.p)===q; })) why='Listed under Dropped Members';
      else if(same) why='Same name in the '+same.ch+' sheet with another number: '+(same.m.p||'none');
      else if(!x.bc) why='No chapter, and the number is in no sheet';
      else if(findSheet(x.bc)) why='Chapter is '+x.bc+', but this number is not in its sheet';
      else why='No sheet is uploaded for the chapter '+x.bc;
      out.out.push({id:x.id,c:x,n:x.n,lines:head.concat([why])}); });
    Object.keys(byPh).forEach(function(q){ var l=byPh[q];
      if(l.length>1) out.multi.push({n:l[0].m.n,extra:l.length-1,lines:['Number: '+q,'In: '+l.map(function(o){ return o.ch; }).join(', '),'Counted '+l.length+' times in Chapter Sheets, once in Contacts']});
      if(!mine[q]) out.missing.push({n:l[0].m.n,lines:['Number: '+q,'Sheet: '+l[0].ch,'Not in Contacts']}); });
    return {sheet:sheet.length,contacts:cts.length,g:out};
  }
  function findSheet(name){ return keys().some(function(k){ return plain(data[k].n)===plain(name); }); }
  function drawWhy(){
    whyBox.textContent='';
    var h=button('b dk',(whyOpen?'\u25BC ':'\u25B6 ')+'Why The Totals Differ'); h.setAttribute('aria-expanded',whyOpen);
    h.addEventListener('click',function(){ whyOpen=!whyOpen; drawWhy(); }); whyBox.append(h);
    if(!whyOpen) return;
    var cts=H.contactRows(); if(!cts||!loaded){ whyBox.append(el('div','msg','Loading\u2026')); return; }
    var r=whySplit(cts), g=r.g, extra=g.multi.reduce(function(n,x){ return n+x.extra; },0);
    whyBox.append(el('div','msg','Contacts: '+r.contacts+'\nChapter Sheets: '+r.sheet+'\nDifference: '+Math.abs(r.contacts-r.sheet)));
    var sum=[String(r.contacts)+' contacts'];
    if(g.out.length) sum.push('\u2212 '+g.out.length+' not in any sheet');
    if(g.twice.length) sum.push('\u2212 '+g.twice.length+' repeated contacts');
    if(extra) sum.push('+ '+extra+' counted twice in sheets');
    if(g.missing.length) sum.push('+ '+g.missing.length+' not in Contacts');
    if(g.nonum.length) sum.push('+ '+g.nonum.length+' without a number');
    sum.push('= '+r.sheet+' in Chapter Sheets'); whyBox.append(el('div','msg',sum.join('\n')));
    [['out','Contacts Not In Any Chapter Sheet'],['twice','Repeated Contacts With The Same Number'],['multi','Members In More Than One Chapter'],['missing','Sheet Members Not In Contacts'],['nonum','Sheet Members Without A Number']].forEach(function(s){
      var rows=g[s[0]]; if(!rows.length) return;
      var b=button('b',(whyList===s[0]?'\u25BC ':'\u25B6 ')+'('+rows.length+') '+s[1]); b.style.cssText='text-align:left;line-height:1.3;padding:8px 12px'; b.setAttribute('aria-expanded',whyList===s[0]);
      b.addEventListener('click',function(){ whyList=whyList===s[0]?'':s[0]; drawWhy(); }); whyBox.append(b);
      if(whyList!==s[0]) return;
      var can=s[0]==='out', go=null, boxes=[];
      var chosen=function(){ return rows.filter(function(x){ return whyPick[x.id]; }); };
      var count=function(){ if(go){ go.textContent=whyBusy?'Saving\u2026':'Approve Drop ('+chosen().length+')'; go.disabled=whyBusy||!chosen().length; } };
      if(can){ whyBox.append(el('div','msg','Tick who has left BNI. Approving removes them from Contacts and lists them under Dropped Members.'));
        var all=button('b',chosen().length===rows.length?'Clear All':'Select All'); all.disabled=whyBusy;
        all.addEventListener('click',function(){ var on=chosen().length!==rows.length; rows.forEach(function(x){ whyPick[x.id]=on; }); drawWhy(); }); whyBox.append(all); }
      rows.slice().sort(function(a,z){ return a.n.localeCompare(z.n); }).forEach(function(x,i){ var w=el('div','mem'); w.style.cssText='padding:8px 10px;display:flex;flex-direction:column;gap:4px';
        var top=el('label'); top.style.cssText='display:flex;flex-direction:row;gap:10px;align-items:center;margin:0';
        if(can){ var t=el('input'); t.type='checkbox'; t.checked=!!whyPick[x.id]; t.setAttribute('aria-label','Drop '+x.n); t.style.cssText='width:24px!important;height:24px;min-height:0;flex:0 0 24px;margin:0;-webkit-appearance:checkbox;appearance:auto';
          t.addEventListener('change',function(){ whyPick[x.id]=t.checked; count(); }); top.append(t); }
        top.append(el('div','msg',(i+1)+'. '+x.n)); w.append(top); x.lines.forEach(function(l){ w.append(el('div','msg',l)); }); whyBox.append(w); });
      if(can){ go=button('b dk',''); go.addEventListener('click',function(){ var l=chosen(); if(l.length&&confirm('Remove '+l.length+' from Contacts?')) dropContacts(l); }); count(); whyBox.append(go); } });
  }
  var onCount=function(){};
  function headTop(){ var h=document.querySelector('.hdrbox')||document.querySelector('header'), t=0; if(h){ var cs=getComputedStyle(h), p=cs.position; if(p==='sticky'||p==='fixed') t=Math.max(0,Math.round((parseFloat(cs.top)||0)+h.offsetHeight)); } box.style.setProperty('--chsTop',t+'px'); dist.style.setProperty('--chsTop',t+'px'); io.style.setProperty('--chsTop',t+'px'); }
  window.addEventListener('scroll',headTop,{passive:true});
  function say(t,bad){ msg.textContent=t; msg.className='msg'+(bad?' bad':''); }
  function keys(){ return Object.keys(data).sort(function(a,b){ return data[a].n.localeCompare(data[b].n); }); }
  function total(){ return Object.keys(data).reduce(function(n,k){ return n+data[k].m.length; },0); }
  function cache(){ H.cacheSet('u'+H.me()+'|'+PRE,data); H.changed(); }
  function reset(){ if(forUid===H.me()) return; forUid=H.me(); data={}; open={}; query={}; shut={}; dsOpen={}; dsSig=null; dsList=[]; ext={}; gone={}; left=[]; leftOpen=false; plan=null; dsNote=''; ioNote=''; loaded=false; say(''); }
  async function load(){
    reset(); if(!forUid) return; var mine=++seq, u=forUid;
    if(!loaded){ var c=await H.cacheGet('u'+u+'|'+PRE); var x=await H.cacheGet('u'+u+'|'+PRE+DIST); if(mine!==seq) return; var y=await H.cacheGet('u'+u+'|'+PRE+GONE); if(y) left=y;
      if(c&&!loaded){ data=c; ext=(x&&x.add)||{}; gone=(x&&x.gone)||{}; draw(); } }
    try{ var l=await H.list(PRE); if(mine!==seq||u!==H.me()) return; var d={}, e={}, g={}; left=[];
      l.forEach(function(x){ if(x.path===PRE+GONE) left=(x.data&&x.data.m)||[];
        if(x.path===PRE+DIST){ e=(x.data&&x.data.add)||{}; g=(x.data&&x.data.gone)||{}; } if(x.data&&x.data.n) d[x.path.slice(PRE.length)]={n:x.data.n,m:x.data.m||[]}; });
      data=d; if(JSON.stringify([e,g])!==JSON.stringify([ext,gone])) plan=null; ext=e; gone=g; loaded=true; cache(); H.cacheSet('u'+u+'|'+PRE+DIST,{add:ext,gone:gone}); note.textContent=''; draw();
    }catch(e){ note.textContent='No internet. Showing the copy saved on this phone.'; draw(); }
  }
  function findKey(name){ var n=String(name).toLowerCase(), k=Object.keys(data).filter(function(x){ return data[x].n.toLowerCase()===n; })[0]; if(k) return k;
    k=keyOf(name); var base=k, i=2; while(data[k]) k=base+'-'+(i++); return k; }
  async function save(k,v){ if(!await H.set(PRE+k,v)) return false; data[k]=v; seq++; cache(); return true; }
  async function remove(k){ if(!await H.del(PRE+k)) return false; delete data[k]; seq++; cache(); return true; }

  async function load1(tabs,fileName){
    var groups={}, skipped=[], noPh=0;
    tabs.forEach(function(tab){
      var rows=readTab(tab,fileName);
      if(!rows){ if(tab.rows.length) skipped.push(tab.name||fileName); return; }
      rows.forEach(function(r){ var g=r.ch.toLowerCase(); (groups[g]=groups[g]||{n:r.ch,l:[]}).l.push(r.m); });
    });
    var added=0, dup=0, failed=[], first='', all=Object.keys(groups), people=[], dropped=[], chapters={};
    for(var i=0;i<all.length;i++){
      var G=groups[all[i]], k=findKey(G.n), cur=data[k]||{n:G.n,m:[]}, r=merge(cur.m,G.l);
      say('Saving '+cur.n+' ('+(i+1)+' of '+all.length+')…');
      if(!await save(k,{n:cur.n,m:r.list})){ failed.push(cur.n); continue; }
      chapters[k]=1;
      cur.m.forEach(function(o){ if(!G.l.some(function(m){ return sameMember(o,m)||plain(o.n)===plain(m.n); })) dropped.push({k:k,ch:cur.n,n:o.n,p:o.p}); });
      G.l.forEach(function(m){ people.push({k:k,n:m.n,p:m.p,cat:m.cat,note:m.note,ch:cur.n,pl:placeOf(cur.n),x:m.x||[]}); });
      added+=r.added; dup+=r.dup; noPh+=G.l.filter(function(m){ return !digits(m.p); }).length; first=first||k; draw();
    }
    if(first) open[first]=true;
    var back=left.filter(function(o){ return !people.some(function(m){ return sameMember(o,m); }); }); if(back.length!==left.length) await saveLeft(back);
    var t=added+' member'+(added===1?'':'s')+' added to Chapter Sheets.';
    if(dup) t+='\n'+dup+' repeated, so shown once.';
    if(noPh) t+='\n'+noPh+' without a phone number.';
    if(failed.length) t+='\nNot saved: '+failed.join(', ')+'. Check the internet and upload again.';
    if(people.length){ revLoad(); var old=review||{people:[],dropped:[]};
      review={people:old.people.filter(function(p){ return !chapters[p.k]; }).concat(people),dropped:old.dropped.filter(function(x){ return !chapters[x.k]; }).concat(dropped)};
      pick={}; openList=''; revKeep(); t+='\nCheck the lists below. Contacts are not changed yet.'; }
    if(skipped.length) t+='\nCould not find Name and Phone or Category headings in: '+skipped.join(', ');
    say(t,failed.length>0||(!added&&!dup)); draw();
  }
  up.addEventListener('click',function(){ file.click(); });
  file.addEventListener('change',async function(){
    var f=file.files[0]; file.value=''; if(!f) return;
    if(!/\.(xlsx|xlsm|csv)$/i.test(f.name)){ say('This type of file cannot be read. Save it as .xlsx and upload again.',true); return; }
    up.disabled=true; say('Reading '+f.name+'…');
    var tabs=null;
    try{ tabs=/\.csv$/i.test(f.name)?[{name:'',rows:csvRows(await f.text())}]:await xlsxTabs(await f.arrayBuffer()); }
    catch(e){ say('Could not read this file. Save it as .xlsx without a password and upload again.',true); }
    if(tabs){ try{ if(!loaded) await load(); if(!loaded) say('Connect to the internet, then upload again.',true); else await load1(tabs,f.name); }catch(e){ say('The upload did not finish. Please try again.',true); } }
    up.disabled=false;
  });
  async function rename(k,now){
    now=now.trim().replace(/\s+/g,' ').slice(0,40); var cur=data[k]; if(!cur||!now||now===cur.n) return;
    var other=Object.keys(data).filter(function(x){ return x!==k&&data[x].n.toLowerCase()===now.toLowerCase(); })[0];
    var to=other||keyOf(now)===k?(other||k):findKey(now);
    var v={n:other?data[other].n:now,m:other?merge(data[other].m,cur.m).list:cur.m};
    if(!await save(to,v)) return;
    if(to!==k){ await remove(k); delete open[k]; }
    open[to]=true; say('Renamed to '+v.n); draw();
  }
  function draw(){
    var names=keys(); list.textContent=''; onCount(names.length,total()); drawDist(); drawReview(); drawWhy(); box.append(whyBox); drawLeft(); box.append(leftBox);
    if(!names.length) list.append(el('div','msg',loaded?'No chapter sheets yet. Upload an Excel sheet or use Add Sheet.':'Loading…'));
    names.forEach(function(k){
      var c=data[k], count=c.m.length, wrap=el('div','chap'), h=button('ch'), who=el('span','who');
      who.append(el('small',null,'CHAPTER'),el('span',null,c.n)); h.setAttribute('aria-expanded',!!open[k]);
      h.append(who,el('span','pill',count+(count===1?' Member':' Members')),el('span',null,open[k]?'▲':'▼'));
      h.addEventListener('click',function(){ open[k]=!open[k]; armed=''; draw(); }); wrap.append(h);
      if(open[k]) wrap.append(body(k,c));
      list.append(wrap);
    });
    headTop();
  }
  function body(k,c){
    var b=el('div','tray'), r=el('div','row'), inp=el('input'), rn=button('b','Rename'); inp.type='text'; inp.maxLength=40; inp.value=c.n; inp.setAttribute('aria-label','Chapter name');
    rn.addEventListener('click',async function(){ rn.disabled=true; await rename(k,inp.value); rn.disabled=false; }); r.append(inp,rn); b.append(r);
    memberList(b,k,c.n,c.m.slice().sort(function(a,z){ return a.n.localeCompare(z.n); }),function(p){
      return [['Name',p.n],['Phone Number',p.p],['BNI Chapter',c.n],['Category In BNI',p.cat],['Place',placeOf(c.n)],['Tags',c.n],['Note',p.note]].concat(p.x||[]); });
    var del=button('b rd',armed===k?'Tap Again To Delete':'Delete This Chapter Sheet');
    del.addEventListener('click',async function(){ if(armed!==k){ armed=k; del.textContent='Tap Again To Delete'; setTimeout(function(){ if(armed===k){ armed=''; del.textContent='Delete This Chapter Sheet'; } },4000); return; }
      armed=''; del.disabled=true; var n=c.n; if(await remove(k)){ delete open[k]; say(n+' chapter sheet deleted. Contacts are not touched.'); draw(); } else del.disabled=false; });
    b.append(del); return b;
  }
  /* search box, expand toggle and one card per member; used by Chapter Sheets and Distributed Sheets */
  function memberList(b,key,label,members,fieldsOf,actionOf,tickOf){
    var sr=el('input'); sr.type='search'; sr.placeholder='Search In '+label; sr.setAttribute('aria-label','Search in '+label); sr.value=query[key]||''; b.append(sr);
    var all=button('all'), lab=el('span'), sw=el('span','tg'); all.setAttribute('role','switch'); sw.append(el('i')); all.append(lab,sw); b.append(all);
    var cards=[], shutK=shut[key]=shut[key]||{};
    function id(p){ return p.id||p.n+'|'+p.p; }
    function sync(){ var on=members.every(function(p){ return !shutK[id(p)]; }); all.setAttribute('aria-checked',on); lab.textContent=on?'All Cards Expanded':'Expand All Cards'; }
    all.addEventListener('click',function(){ var close=all.getAttribute('aria-checked')==='true'; members.forEach(function(p){ shutK[id(p)]=close; }); cards.forEach(function(x){ x.paint(); }); sync(); });
    members.forEach(function(p,ix){
      var m=el('div','mem'), t=button('mt'), det=el('div','md'), ar=el('span'); t.append(el('span','no',ix+1),el('span','mn',p.n),ar);
      if(tickOf){ var top=el('div'); top.style.cssText='display:flex;align-items:center;gap:8px;padding-left:12px'; t.style.flex='1'; t.style.minWidth='0'; top.append(tickOf(p),t); m.append(top,det); } else m.append(t,det);
      var fields=fieldsOf(p);
      fields.forEach(function(f){ var d=el('div','f'); d.append(el('span',null,f[0]),el('span',null,f[1]||'—')); det.append(d); });
      if(actionOf) det.append(actionOf(p));
      var card={el:m,text:fields.map(function(f){ return f[1]||''; }).join(' ').toLowerCase(),paint:function(){ var s=!!shutK[id(p)]; det.hidden=s; t.setAttribute('aria-expanded',!s); ar.textContent=s?'▼':'▲'; }};
      t.addEventListener('click',function(){ shutK[id(p)]=!shutK[id(p)]; card.paint(); sync(); }); card.paint(); cards.push(card); b.append(m);
    });
    var none=el('div','msg',members.length?'No member matches your search.':'No contact has this sheet tag yet.'); b.append(none);
    function filter(){ var q=(query[key]||'').trim().toLowerCase(), shown=0; cards.forEach(function(x){ var hit=x.text.indexOf(q)>=0; x.el.hidden=!hit; if(hit) shown++; }); none.hidden=members.length?!(q&&!shown):false; }
    sr.addEventListener('input',function(){ query[key]=sr.value; filter(); });
    sync(); filter();
  }
  /* Distributed Sheets: every sheet that has been created, filled from the contacts tagged with its name */
  var dist=el('div','chs'), io=el('div','chs'), ioNote='', dsOpen={}, dsList=[], dsSig=null, dsCount=function(){}, ext={}, gone={}, plan=null, rm=null, dsNote='', busy=false, undoArm=false;
  /* left out: in a chapter sheet but in no sheet from 1 to 24 (matched by phone number, else name) */
  function idOf(n,p){ return digits(p)||String(n).trim().toLowerCase(); }
  function sheetNo(n){ var m=/^(sheet\s*)?(no\.?\s*)?0*([1-9]|1\d|2[0-4])$/i.exec(String(n).trim()); return m?+m[3]:0; }
  function shown(s){ return s.m.filter(function(p){ return !gone[s.id+'|'+idOf(p.n,p.f[1][1])]; }); }
  function targets(){ return dsList.filter(function(s){ return sheetNo(s.n); }); }
  function chapterMembers(){
    var by={}; keys().forEach(function(k){ data[k].m.forEach(function(p){ var id=idOf(p.n,p.p); if(!by[id]) by[id]={p:p,ch:data[k].n}; }); }); return by;
  }
  function tagged(){
    var seen={}; targets().forEach(function(s){ shown(s).forEach(function(p){ seen[idOf(p.n,p.f[1][1])]=1; seen['n:'+String(p.n).trim().toLowerCase()]=1; }); }); return seen;
  }
  function isTagged(seen,id,p){ return seen[id]||(!digits(p.p)&&seen['n:'+String(p.n).trim().toLowerCase()]); }
  /* distributed members still shown: still in a chapter sheet and not since tagged to a sheet in Contacts */
  function extras(){
    var by=chapterMembers(), seen=tagged(), used={}, out={};
    targets().forEach(function(s){ out[s.id]=(ext[s.id]||[]).filter(function(id){ if(!by[id]||used[id]||isTagged(seen,id,by[id].p)) return false; used[id]=1; return true; }); });
    return out;
  }
  function leftOut(){
    var by=chapterMembers(), seen=tagged(), x=extras();
    Object.keys(x).forEach(function(s){ x[s].forEach(function(id){ seen[id]=1; }); });
    return Object.keys(by).filter(function(id){ return !isTagged(seen,id,by[id].p); });
  }
  function shuffle(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)), v=a[i]; a[i]=a[j]; a[j]=v; } return a; }
  /* each member goes to whichever sheet has the fewest so far; ties are picked at random */
  function makePlan(){
    var x=extras(), t=targets().map(function(s){ return {id:s.id,n:s.n,now:shown(s).length+x[s.id].length,add:[]}; });
    shuffle(leftOut()).forEach(function(id){
      var low=Math.min.apply(null,t.map(function(s){ return s.now+s.add.length; })), pool=t.filter(function(s){ return s.now+s.add.length===low; });
      pool[Math.floor(Math.random()*pool.length)].add.push(id);
    });
    return t;
  }
  async function saveDist(add,out){
    busy=true; drawDist();
    var ok=await H.set(PRE+DIST,{add:add,gone:out});
    busy=false; if(ok){ ext=add; gone=out; seq++; H.cacheSet('u'+H.me()+'|'+PRE+DIST,{add:ext,gone:gone}); plan=null; rm=null; H.changed(); } return ok;
  }
  /* sheet contacts that are in no chapter sheet (matched by phone number, else name) */
  function outsiders(){
    var by=chapterMembers(), names={}, out=[];
    Object.keys(by).forEach(function(id){ names[String(by[id].p.n).trim().toLowerCase()]=1; });
    dsList.forEach(function(s){ shown(s).forEach(function(p){
      var ph=p.f[1][1], id=idOf(p.n,ph); if(by[id]||(!digits(ph)&&names[String(p.n).trim().toLowerCase()])) return;
      out.push({key:s.id+'|'+id,s:s.id,sn:s.n,n:p.n,p:ph,f:p.f}); }); });
    return out;
  }
  function addedCard(s,id,by){
    var p=by[id].p, ch=by[id].ch;
    return {id:'x:'+id,n:p.n,f:[['Name',p.n],['Phone Number',p.p],['BNI Chapter',ch],['Category In BNI',p.cat],['Place',placeOf(ch)],['Tags',ch+', '+sheetTag(s.n)],['Note',p.note]].concat(p.x||[],[['Added','Left Out Member']])};
  }
  /* added members that are not yet tagged contacts, for "Add Sheet Members To Contacts" */
  function pending(){
    if(!loaded) return null;
    var x=extras(), by=chapterMembers();
    return targets().map(function(s){ return {id:s.id,n:s.n,m:(x[s.id]||[]).map(function(id){ var p=by[id].p, ch=by[id].ch; return {n:p.n,p:p.p,bc:ch,bk:p.cat||'',pl:placeOf(ch)||'',nt:p.note||'',x:p.x||[]}; })}; }).filter(function(s){ return s.m.length; });
  }
  /* what each sheet's captains need: the added members and the contacts to hide */
  function shares(){
    if(!loaded) return null;
    var x=extras(), by=chapterMembers(), out={};
    dsList.forEach(function(s){
      var add=(x[s.id]||[]).map(function(id){ return addedCard(s,id,by); }), hide=Object.keys(gone).filter(function(k){ return gone[k].s===s.id; }).map(function(k){ return k.slice(s.id.length+1); }).sort();
      if(add.length||hide.length) out[s.id]={n:s.n,add:add,hide:hide};
    });
    return out;
  }
  async function start(){
    dsNote=''; undoArm=false;
    if(!loaded) await load();
    if(!loaded) dsNote='Connect to the internet, then try again.';
    else if(!keys().length) dsNote='Upload an Excel sheet to Chapter Sheets first.';
    else if(!targets().length) dsNote='No sheet numbered 1 to 24 found. Add them in Assigned Sheets first.';
    else if(!leftOut().length) dsNote='No one is left out. Every chapter member is already in a sheet.';
    else plan=makePlan();
    drawDist();
  }
  function distributeBox(){
    var go=button('b dk','Distribute Left Out Members'); go.disabled=busy; go.addEventListener('click',function(){ go.disabled=true; start(); }); dist.append(go);
    if(dsNote) dist.append(el('div','msg',dsNote));
    if(plan){
      var total=plan.reduce(function(n,s){ return n+s.add.length; },0), sizes=plan.map(function(s){ return s.now+s.add.length; }), lo=Math.min.apply(null,sizes), hi=Math.max.apply(null,sizes);
      dist.append(el('div','msg',total+' left out member'+(total===1?'':'s')+' will be added to '+plan.length+' sheet'+(plan.length===1?'':'s')+'. Nothing is changed yet.\nEach sheet will have '+(lo===hi?lo:lo+' to '+hi)+' members.'));
      var ok=button('b dk',busy?'Saving…':'Confirm Distribution'), again=button('b','Shuffle Again'), no=button('b','Cancel');
      ok.disabled=again.disabled=no.disabled=busy;
      ok.addEventListener('click',async function(){
        var x=extras(), add={}; plan.forEach(function(s){ var l=x[s.id].concat(s.add); if(l.length) add[s.id]=l; });
        dsOpen.added=true;
        dsNote=await saveDist(add,gone)?total+' left out members added. See New Members under Inducted And Dropped.':'Not saved. Check the internet and try again.'; drawDist();
      });
      again.addEventListener('click',function(){ plan=makePlan(); drawDist(); });
      no.addEventListener('click',function(){ plan=null; drawDist(); });
      dist.append(ok,again,no);
      var tb=el('table'), h=el('tr'); ['Sheet','Now','Added','Total'].forEach(function(v){ h.append(el('th',null,v)); }); tb.append(h);
      plan.forEach(function(s){ var r=el('tr'); [s.n,s.now,'+'+s.add.length,s.now+s.add.length].forEach(function(v){ r.append(el('td',null,v)); }); tb.append(r); });
      dist.append(tb); return;
    }
    var x=extras(); if(!Object.keys(x).some(function(k){ return x[k].length; })) return;
    var un=button('b rd',busy?'Saving…':undoArm?'Tap Again To Undo':'Undo Distribution'); un.disabled=busy;
    un.addEventListener('click',async function(){
      if(!undoArm){ undoArm=true; un.textContent='Tap Again To Undo'; setTimeout(function(){ if(undoArm){ undoArm=false; drawDist(); } },4000); return; }
      undoArm=false; dsNote=await saveDist({},gone)?'Distribution removed. Contacts were not changed.':'Not saved. Check the internet and try again.'; drawDist();
    });
    dist.append(un);
  }
  async function startRemove(){
    dsNote=''; plan=null;
    if(!loaded) await load();
    if(!loaded) dsNote='Connect to the internet, then try again.';
    else if(!keys().some(function(k){ return data[k].m.length; })) dsNote='Upload an Excel sheet to Chapter Sheets first. Otherwise every contact would be removed.';
    else { var l=outsiders(); if(l.length) rm=l; else dsNote='Every contact in the sheets is also in a Chapter Sheet.'; }
    drawDist();
  }
  function removeBox(){
    var go=button('b rd','Remove Contacts Not In Chapter Sheets'); go.disabled=busy; go.addEventListener('click',function(){ go.disabled=true; startRemove(); }); dist.append(go);
    if(!rm) return;
    dist.append(el('div','msg',rm.length+' contact'+(rm.length===1?' is':'s are')+' not in any Chapter Sheet. Nothing is removed yet.'));
    var ok=button('b rd',busy?'Saving…':'Confirm Removal'), no=button('b','Cancel'); ok.disabled=no.disabled=busy;
    ok.addEventListener('click',async function(){
      var out=Object.assign({},gone), n=rm.length; rm.forEach(function(o){ out[o.key]={s:o.s,sn:o.sn,n:o.n,p:o.p,f:o.f}; });
      dsOpen.removed=true; dsNote=await saveDist(ext,out)?n+' removed and saved in the Removed Contacts List under Inducted And Dropped. They are still in Contacts.':'Not saved. Check the internet and try again.'; drawDist();
    });
    no.addEventListener('click',function(){ rm=null; drawDist(); });
    dist.append(ok,no);
    rm.forEach(function(o){ dist.append(el('div','msg',sheetTag(o.sn)+' · '+o.n+' · '+(o.p||'No phone'))); });
  }
  function listCard(key,small,name,members,unit,empty,fieldsOf,actionOf,extraTop){
    var count=members.length, wrap=el('div','chap'), h=button('ch'), who=el('span','who');
    who.append(el('small',null,small),el('span',null,name)); h.setAttribute('aria-expanded',!!dsOpen[key]);
    h.append(who,el('span','pill',count+' '+unit+(count===1?'':'s')),el('span',null,dsOpen[key]?'▲':'▼'));
    h.addEventListener('click',function(){ dsOpen[key]=!dsOpen[key]; drawDist(); }); wrap.append(h);
    if(dsOpen[key]){ var b=el('div','tray');
      if(!count) b.append(el('div','msg',empty));
      else { if(extraTop) b.append(extraTop); memberList(b,'l:'+key,name,members,fieldsOf,actionOf); }
      wrap.append(b); }
    io.append(wrap);
  }
  async function restore(list){
    var out=Object.assign({},gone); list.forEach(function(k){ delete out[k]; });
    dsNote=''; ioNote=await saveDist(ext,out)?list.length+' restored.':'Not saved. Check the internet and try again.'; drawDist();
  }
  function listCards(){
    if(ioNote) io.append(el('div','msg',ioNote));
    var by=chapterMembers(), added=[], once={};
    dsList.forEach(function(s){ (ext[s.id]||[]).filter(function(id){ if(!by[id]||once[id]) return false; once[id]=1; return true; }).forEach(function(id){ var c=addedCard(s,id,by); c.f.push(['Added To',sheetTag(s.n)]); added.push(c); }); });
    listCard('added','ADDED','New Members',added,'Member','No new members yet. Tap Distribute Left Out Members in Distributed Sheets.',function(p){ return p.f; });
    var out=Object.keys(gone).map(function(k){ var o=gone[k]; return {id:k,n:o.n,sn:o.sn,f:o.f.concat([['Removed From',sheetTag(o.sn)]])}; }).sort(function(a,b){ return a.n.localeCompare(b.n); });
    var all=button('b','Restore All'); all.disabled=busy; all.addEventListener('click',function(){ all.disabled=true; restore(Object.keys(gone)); });
    listCard('removed','REMOVED','Removed Contacts List',out,'Contact','No removed contacts yet.',function(p){ return p.f; },
      function(p){ var r=button('b','Restore To '+sheetTag(p.sn)); r.style.cssText='width:100%;margin-top:8px'; r.disabled=busy; r.addEventListener('click',function(){ r.disabled=true; restore([p.id]); }); return r; },all);
  }
  function drawDist(){
    dist.textContent=''; io.textContent=''; dsCount(dsList.length);
    if(!dsList.length){ dist.append(el('div','msg','No sheets yet. Use Add Sheet and choose Assigned Sheets.')); io.append(el('div','msg','No sheets yet.')); return; }
    distributeBox();
    removeBox();
    listCards();
    var x=extras(), by=chapterMembers();
    dsList.forEach(function(s){
      var members=shown(s).concat((x[s.id]||[]).map(function(id){ return addedCard(s,id,by); }));
      var count=members.length, wrap=el('div','chap'), h=button('ch'), who=el('span','who');
      who.append(el('small',null,'SHEET'),el('span',null,s.n),el('span','cn',s.cap||'Nobody Yet')); h.setAttribute('aria-expanded',!!dsOpen[s.id]);
      h.append(who,el('span','pill',count+(count===1?' Member':' Members')),el('span',null,dsOpen[s.id]?'▲':'▼'));
      h.addEventListener('click',function(){ dsOpen[s.id]=!dsOpen[s.id]; drawDist(); }); wrap.append(h);
      if(dsOpen[s.id]){ var b=el('div','tray'); memberList(b,'s:'+s.id,'Sheet '+s.n,members,function(p){ return p.f; }); b.append(H.sheetActions(s.id)); wrap.append(b); }
      dist.append(wrap);
    });
    headTop();
  }
  /* redraws only when a sheet or contact changed, so typing in a search box is not interrupted */
  function setSheets(list){ var sg=JSON.stringify(list); if(sg===dsSig) return; dsSig=sg; dsList=list; plan=null; rm=null; drawDist(); H.changed(); }
  /* My Sheet: what a captain sees on Home */
  var mine=el('div','chs'), mySig=null, myOpen={};
  function drawMine(list){
    mine.textContent='';
    list.forEach(function(s){
      var count=s.m.length, wrap=el('div','chap'), h=button('ch'), who=el('span','who'), isOpen=s.id in myOpen?myOpen[s.id]:list.length===1;
      who.append(el('small',null,'SHEET'),el('span',null,s.n)); h.setAttribute('aria-expanded',isOpen);
      h.append(who,el('span','pill',count+(count===1?' Member':' Members')),el('span',null,isOpen?'▲':'▼'));
      h.addEventListener('click',function(){ myOpen[s.id]=!isOpen; drawMine(list); }); wrap.append(h);
      if(isOpen){ var b=el('div','tray'); memberList(b,'m:'+s.id,sheetTag(s.n),s.m,function(p){ return p.f; }); wrap.append(b); }
      mine.append(wrap);
    });
  }
  function setMine(list){ var sg=JSON.stringify(list); if(sg===mySig) return; mySig=sg; drawMine(list); }
  return {
    node:box,
    dist:dist,
    io:io,
    setSheets:setSheets,
    mine:mine,
    setMine:setMine,
    shares:shares,
    pending:pending,
    ready:function(){ return loaded; },
    onSheetCount:function(fn){ dsCount=fn; fn(dsList.length); },
    load:load,
    onCount:function(fn){ onCount=fn; fn(Object.keys(data).length,total()); },
    has:function(name){ var n=String(name).toLowerCase(); return Object.keys(data).some(function(k){ return data[k].n.toLowerCase()===n; }); },
    add:async function(name){ if(!loaded) await load(); if(!loaded){ say('Connect to the internet, then add the sheet.',true); return false; } var k=findKey(name); if(!await save(k,{n:name,m:[]})) return false; open[k]=true; say(name+' added to Chapter Sheets.'); draw(); return true; },
    say:say
  };
};
})();
