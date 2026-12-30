/* Chapter Sheets and Distributed Sheets (owner only). Chapter Sheets: members uploaded from Excel, one document per chapter in cr/chsheet/.
   These documents are readable by the owner only (no database rule opens cr/chsheet/ to anyone else).
   They are kept apart from Contacts: nothing here adds or changes a contact. */
(function(){
'use strict';
var PRE='cr/chsheet/';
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
function css(){ if(document.getElementById('chsCss')) return; var s=document.createElement('style'); s.id='chsCss'; var R='html body .chs:not(#a):not(#b) ';
  s.textContent=[
    '.chs{display:flex;flex-direction:column;gap:8px;background:#fff;border-radius:12px;padding:8px}',
    '.chs [hidden]{display:none!important}',
    R+'button{font-family:inherit;cursor:pointer;margin:0;box-shadow:none}',
    R+'.b{min-height:46px;border:2px solid #1F4D36!important;border-radius:10px;background:#F4EBD0!important;color:#1F4D36!important;font-weight:800;font-size:15px;padding:0 12px}',
    R+'.b.dk{background:#1F4D36!important;color:#F4EBD0!important}',
    R+'.b.rd{background:#fff!important;border-color:#9b1c1c!important;color:#9b1c1c!important}',
    R+'input{width:100%;min-width:0;min-height:46px;box-sizing:border-box;margin:0;border:2px solid #1F4D36!important;border-radius:10px;padding:0 10px;font-size:16px;background:#fff!important;color:#13231A!important;-webkit-text-fill-color:#13231A;-webkit-appearance:none;appearance:none;text-transform:none}',
    R+'.row{display:grid;grid-template-columns:minmax(0,1fr) 112px;gap:8px}',
    R+'.msg{font-size:13px;font-weight:700;color:#1F4D36!important;white-space:pre-line}',
    R+'.msg.bad{color:#9b1c1c!important}',
    R+'.chap{border:3px solid #1F4D36;border-radius:14px;background:#F4EBD0}',
    R+'.ch{width:100%;min-height:68px;border:0!important;border-radius:11px;background:#F4EBD0!important;color:#1F4D36!important;display:flex;align-items:center;gap:10px;padding:8px 12px;text-align:left}',
    R+'.ch[aria-expanded=true]{position:sticky;top:var(--chsTop,0px);z-index:5;border-radius:11px 11px 0 0;border-bottom:3px solid #1F4D36!important}',
    R+'.ch span{color:inherit!important}',
    R+'.who{flex:1;min-width:0;display:flex;flex-direction:column;font-size:20px;font-weight:900;overflow-wrap:anywhere}',
    R+'.who small{display:block!important;font-size:10px;letter-spacing:2px;font-weight:800;color:#1F4D36!important}',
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

/* H: me(), list(prefix), set(path,data), del(path), cacheGet(key), cacheSet(key,value) */
window.ChapterSheets=function(H){
  css();
  var data={}, open={}, query={}, shut={}, armed='', loaded=false, seq=0, forUid='';
  var box=el('div','chs'), up=button('b dk','Upload Excel Sheet'), file=el('input'), msg=el('div','msg'), list=el('div','chs'), note=el('div','msg');
  file.type='file'; file.accept='.xlsx,.xlsm,.csv'; file.hidden=true; msg.setAttribute('role','status'); list.style.padding='0';
  box.append(up,file,msg,list,note);
  var onCount=function(){};
  function headTop(){ var h=document.querySelector('.hdrbox')||document.querySelector('header'), t=0; if(h){ var p=getComputedStyle(h).position; if(p==='sticky'||p==='fixed') t=Math.max(0,Math.round(h.getBoundingClientRect().bottom)); } box.style.setProperty('--chsTop',t+'px'); dist.style.setProperty('--chsTop',t+'px'); }
  window.addEventListener('scroll',headTop,{passive:true});
  function say(t,bad){ msg.textContent=t; msg.className='msg'+(bad?' bad':''); }
  function keys(){ return Object.keys(data).sort(function(a,b){ return data[a].n.localeCompare(data[b].n); }); }
  function cache(){ H.cacheSet('u'+H.me()+'|'+PRE,data); }
  function reset(){ if(forUid===H.me()) return; forUid=H.me(); data={}; open={}; query={}; shut={}; dsOpen={}; dsSig=null; loaded=false; say(''); }
  async function load(){
    reset(); if(!forUid) return; var mine=++seq, u=forUid;
    if(!loaded){ var c=await H.cacheGet('u'+u+'|'+PRE); if(mine!==seq) return; if(c&&!loaded){ data=c; draw(); } }
    try{ var l=await H.list(PRE); if(mine!==seq||u!==H.me()) return; var d={};
      l.forEach(function(x){ if(x.data&&x.data.n) d[x.path.slice(PRE.length)]={n:x.data.n,m:x.data.m||[]}; });
      data=d; loaded=true; cache(); note.textContent=''; draw();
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
    var added=0, dup=0, failed=[], first='', all=Object.keys(groups);
    for(var i=0;i<all.length;i++){
      var G=groups[all[i]], k=findKey(G.n), cur=data[k]||{n:G.n,m:[]}, r=merge(cur.m,G.l);
      say('Saving '+cur.n+' ('+(i+1)+' of '+all.length+')…');
      if(!await save(k,{n:cur.n,m:r.list})){ failed.push(cur.n); continue; }
      added+=r.added; dup+=r.dup; noPh+=G.l.filter(function(m){ return !digits(m.p); }).length; first=first||k; draw();
    }
    if(first) open[first]=true;
    var t=added+' member'+(added===1?'':'s')+' added to Chapter Sheets.';
    if(dup) t+='\n'+dup+' repeated, so shown once.';
    if(noPh) t+='\n'+noPh+' without a phone number.';
    if(failed.length) t+='\nNot saved: '+failed.join(', ')+'. Check the internet and upload again.';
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
    var names=keys(); list.textContent=''; onCount(names.length);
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
  function memberList(b,key,label,members,fieldsOf){
    var sr=el('input'); sr.type='search'; sr.placeholder='Search In '+label; sr.setAttribute('aria-label','Search in '+label); sr.value=query[key]||''; b.append(sr);
    var all=button('all'), lab=el('span'), sw=el('span','tg'); all.setAttribute('role','switch'); sw.append(el('i')); all.append(lab,sw); b.append(all);
    var cards=[], shutK=shut[key]=shut[key]||{};
    function id(p){ return p.id||p.n+'|'+p.p; }
    function sync(){ var on=members.every(function(p){ return !shutK[id(p)]; }); all.setAttribute('aria-checked',on); lab.textContent=on?'All Cards Expanded':'Expand All Cards'; }
    all.addEventListener('click',function(){ var close=all.getAttribute('aria-checked')==='true'; members.forEach(function(p){ shutK[id(p)]=close; }); cards.forEach(function(x){ x.paint(); }); sync(); });
    members.forEach(function(p,ix){
      var m=el('div','mem'), t=button('mt'), det=el('div','md'), ar=el('span'); t.append(el('span','no',ix+1),el('span','mn',p.n),ar); m.append(t,det);
      var fields=fieldsOf(p);
      fields.forEach(function(f){ var d=el('div','f'); d.append(el('span',null,f[0]),el('span',null,f[1]||'—')); det.append(d); });
      var card={el:m,text:fields.map(function(f){ return f[1]||''; }).join(' ').toLowerCase(),paint:function(){ var s=!!shutK[id(p)]; det.hidden=s; t.setAttribute('aria-expanded',!s); ar.textContent=s?'▼':'▲'; }};
      t.addEventListener('click',function(){ shutK[id(p)]=!shutK[id(p)]; card.paint(); sync(); }); card.paint(); cards.push(card); b.append(m);
    });
    var none=el('div','msg',members.length?'No member matches your search.':'No contact has this sheet tag yet.'); b.append(none);
    function filter(){ var q=(query[key]||'').trim().toLowerCase(), shown=0; cards.forEach(function(x){ var hit=x.text.indexOf(q)>=0; x.el.hidden=!hit; if(hit) shown++; }); none.hidden=members.length?!(q&&!shown):false; }
    sr.addEventListener('input',function(){ query[key]=sr.value; filter(); });
    sync(); filter();
  }
  /* Distributed Sheets: every sheet that has been created, filled from the contacts tagged with its name */
  var dist=el('div','chs'), dsOpen={}, dsList=[], dsSig=null, dsCount=function(){};
  function drawDist(){
    dist.textContent=''; dsCount(dsList.length);
    if(!dsList.length) dist.append(el('div','msg','No sheets yet. Use Add Sheet and choose Assigned Sheets.'));
    dsList.forEach(function(s){
      var count=s.m.length, wrap=el('div','chap'), h=button('ch'), who=el('span','who');
      who.append(el('small',null,'SHEET'),el('span',null,s.n)); h.setAttribute('aria-expanded',!!dsOpen[s.id]);
      h.append(who,el('span','pill',count+(count===1?' Member':' Members')),el('span',null,dsOpen[s.id]?'▲':'▼'));
      h.addEventListener('click',function(){ dsOpen[s.id]=!dsOpen[s.id]; drawDist(); }); wrap.append(h);
      if(dsOpen[s.id]){ var b=el('div','tray'); memberList(b,'s:'+s.id,'Sheet '+s.n,s.m,function(p){ return p.f; }); wrap.append(b); }
      dist.append(wrap);
    });
    headTop();
  }
  /* redraws only when a sheet or contact changed, so typing in a search box is not interrupted */
  function setSheets(list){ var sg=JSON.stringify(list); if(sg===dsSig) return; dsSig=sg; dsList=list; drawDist(); }
  return {
    node:box,
    dist:dist,
    setSheets:setSheets,
    onSheetCount:function(fn){ dsCount=fn; fn(dsList.length); },
    load:load,
    onCount:function(fn){ onCount=fn; fn(Object.keys(data).length); },
    has:function(name){ var n=String(name).toLowerCase(); return Object.keys(data).some(function(k){ return data[k].n.toLowerCase()===n; }); },
    add:async function(name){ if(!loaded) await load(); if(!loaded){ say('Connect to the internet, then add the sheet.',true); return false; } var k=findKey(name); if(!await save(k,{n:name,m:[]})) return false; open[k]=true; say(name+' added to Chapter Sheets.'); draw(); return true; },
    say:say
  };
};
})();
