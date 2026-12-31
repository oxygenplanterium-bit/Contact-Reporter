/* Renewal Tracker: the Regional Office renewal list (Excel or PDF), the messages with fees, and the member's form link. */
(function(){
  var tidy=function(s){ return String(s==null?'':s).replace(/\s+/g,' ').trim(); };
  var same=function(s){ return tidy(s).toLowerCase().replace(/[.\s]+/g,' ').trim(); };
  var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var mi=function(s){ return MON.map(function(x){ return x.toLowerCase(); }).indexOf(String(s).slice(0,3).toLowerCase()); };
  var iso=function(y,m,d){ return new Date(Date.UTC(y,m,d)).toISOString().slice(0,10); };
  var ST='(?:NOT DONE|DONE|NR|Refill|\\d Years?)';
  var ROW=new RegExp('^(\\d+)\\s+(.+?)\\s+('+ST+')\\s+('+ST+')\\s+('+ST+')\\s+('+ST+')\\s+('+ST+')\\s+(\\d{1,2}-[A-Za-z]{3}-\\d{2,4})\\s+(.*)$','i');
  /* one line of the table, from Excel or PDF alike */
  function row(line){ var m=ROW.exec(tidy(line)); if(!m) return null;
    var d=m[8].split('-'), y=+d[2]; var due=iso(y<100?2000+y:y,mi(d[1]),+d[0]);
    var found=[], re=/(\d{1,2})\s*(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?/g, x; while((x=re.exec(m[9]))) found.push([+x[1],mi(x[2]),x[3]?+x[3]:0]);
    if(found.length<6) return null;
    for(var i=found.length-1;i>=0;i--) if(!found[i][2]){ var n=found[i+1]; found[i][2]=found[i][1]>n[1]?n[2]-1:n[2]; }
    var D=found.map(function(f){ return iso(f[2],f[1],f[0]); });
    return {n:m[2],s:[m[3],m[4],m[5],m[6],m[7]],due:due,iv:D[0],docs:D[1],pay:D[2],lf:D[3],lt:D[4],last:D[5]}; }
  function fromLines(lines){ var rows=[], bad=[], title='';
    lines.forEach(function(l){ var t=tidy(l); if(!title){ var m=/([A-Za-z ]+?)\s+RENEWALS\b/i.exec(t); if(m) title=tidy(m[1]); }
      var r=row(t); if(r) rows.push(r); else if(/^\d+\s+[A-Za-z]/.test(t)) bad.push(t); });
    if(!rows.length) throw new Error('empty'); return {title:title,rows:rows,bad:bad}; }
  async function excel(buf){ var g=await window.MesGrid(buf);
    return fromLines(g.filter(Boolean).map(function(r){ var out=[],prev=null; for(var i=0;i<r.length;i++){ var v=r[i]||''; if(!v) continue;
      if(/^\d{5}(\.\d+)?$/.test(v)){ var d=new Date(Date.UTC(1899,11,30)+Math.floor(+v)*864e5); v=d.getUTCDate()+'-'+MON[d.getUTCMonth()]+'-'+d.getUTCFullYear(); }
      if(/RENEWALS/i.test(v)&&v===prev) continue; out.push(v); prev=v; } return out.join(' '); })); }
  async function pdf(buf,lib){ var doc=await lib.getDocument({data:new Uint8Array(buf)}).promise, lines=[];
    for(var p=1;p<=doc.numPages;p++){ var items=(await (await doc.getPage(p)).getTextContent()).items.filter(function(i){ return i.str.trim(); });
      items.sort(function(a,b){ return b.transform[5]-a.transform[5]||a.transform[4]-b.transform[4]; });
      var cur=[], y=null, flush=function(){ if(cur.length) lines.push(cur.sort(function(a,b){ return a.transform[4]-b.transform[4]; }).map(function(i){ return i.str; }).join(' ')); cur=[]; };
      items.forEach(function(i){ if(y!==null&&Math.abs(i.transform[5]-y)>3){ flush(); y=null; } if(y===null) y=i.transform[5]; cur.push(i); }); flush(); }
    return fromLines(lines); }
  window.RegList={fromLines:fromLines,excel:excel,pdf:pdf};

  var ITEMS=['Cheque / NEFT','Application Form','RF-2 Self Appraisal','RF-1 Assessment','System Renewal'];
  /* Renewing members, W.E.F. 1 April 2026: fee, GST, total */
  var FEE={1:[41559,7481,49040],2:[66494,11969,78463]}, LATE=1180;
  var done=function(s){ return /^done$|years?$/i.test(s||''); };
  var rs=function(n){ return '\u20B9'+n.toLocaleString('en-IN'); };
  var BASE='https://oxygenplanterium-bit.github.io/Contact-Reporter/renew.html?t=';

  window.RenList=function(C){
    var H=C.H, S=C.S, el=C.el, add=C.add, btn=C.btn, card=C.card, line=C.line, head=C.head, row=C.row, fd=C.fd;
    var page=null, subs={}, links={}, loaded='', ready=false, kind='remind', filter='pending', busy=false;
    function css(){ if(document.getElementById('rgCss')) return; var s=el('style'); s.id='rgCss';
      s.textContent='html body .tk .btn.rg-up.small{display:block;width:calc(100% - 24px);margin:2px 12px!important;min-height:52px!important;font-size:1rem!important;font-weight:700!important;border-radius:14px!important;box-sizing:border-box;background:#1F4D36!important;color:#F4EBD0!important;border:2px solid #F4EBD0!important;box-shadow:0 0 0 2px #1F4D36!important}'
      +'.rg-chips{display:flex;flex-wrap:wrap;gap:6px}.tk button.rg-chip{border:0;border-radius:999px;min-height:40px;padding:4px 12px;font:700 .8rem system-ui,sans-serif;cursor:pointer}html body .tk button.rg-chip.rg-G{background:#CFEBD6!important;color:#14502B!important}html body .tk button.rg-chip.rg-R{background:#F9D5D5!important;color:#8A1015!important}html body .tk button.rg-chip.rg-A{background:#FFE9B0!important;color:#6B4700!important}'
      +'.rg-bub{white-space:pre-wrap;background:#dcf8c6;color:#14251b;border-radius:10px;padding:10px 12px;font-size:.85rem;overflow-wrap:anywhere;text-transform:none!important}.rg-bub,.rg-bub *{text-transform:none!important}.rg-pre{white-space:pre-wrap;font-size:.85rem;overflow-wrap:anywhere}';
      document.head.append(s); }
    function main(){ return S.trk.main||{}; }
    function rec(id){ return ((main().ren||{})[id])||{}; }
    function got(id){ var best=null; Object.keys(subs).forEach(function(t){ var x=subs[t]; if(x&&x.sid===S.sid&&x.mid===id&&(!best||x.at>best.at)) best=Object.assign({token:t},x); }); return best; }
    function states(id){ var g=rec(id).rg; if(!g) return null; var s=String(g.s||'').split('|'), f=got(id); return ITEMS.map(function(t,i){ return (f&&(i===2||i===3)&&!done(s[i]))?'DONE':(s[i]||'NR'); }); }
    function pending(id){ var s=states(id); return s?ITEMS.filter(function(t,i){ return !done(s[i]); }):[]; }
    function stage(id){ var g=rec(id).rg, t=C.today(); if(rec(id).s==='Renewed'||!pending(id).length) return ['G','Complete'];
      if(t>g.last) return ['R','Deadline Passed']; if(t>=g.lf&&t<=g.lt) return ['R','Late Fee Now']; if(t>g.lt) return ['R','Late Fee Applies']; if(t>g.pay) return ['A','Fees Overdue']; return ['N','Pay By '+fd(g.pay).replace(/ \d{4}$/,'')]; }
    function listed(){ return C.members().filter(function(m){ return rec(m.id).rg; }).sort(function(a,b){ return rec(a.id).rg.due.localeCompare(rec(b.id).rg.due); }); }
    /* the chapter's Renewal Coordinator from the chapter sheet, unless a name is typed here */
    function coord(){ if(main().rcn) return main().rcn; var sh=C.sheet(), out=[]; (Array.isArray(sh.rl)?sh.rl:[]).forEach(function(r){ if(r.k==='rn') (r.m||[]).forEach(function(p){ if(p.n) out.push(p.n); }); }); return out.join(', '); }
    function feeLines(id){ var g=rec(id).rg, late=C.today()>=g.lf?LATE:0, two=/2 years?/i.test(String(g.s).split('|')[0]);
      return (two?[2]:[1,2]).map(function(y){ return y+(y>1?' Years: ':' Year: ')+rs(FEE[y][2]+late)+' ('+rs(FEE[y][0])+' + GST '+rs(FEE[y][1])+(late?' + Late Fee '+rs(late):'')+')'; }).join('\n'); }
    function message(m,k,link){ var g=rec(m.id).rg, t=C.today(), c=coord(), p=pending(m.id), first='Dear '+m.n+',\n\nYour BNI Membership Renewal Is Due On '+fd(g.due)+'.', sign='\n\nRegards,\n'+(c?c+'\n':'')+'Renewal Coordinator';
      if(k==='fee') return first+'\n\nRenewal Fees (W.E.F. 1 April 2026)\n'+feeLines(m.id)+(t>=g.lf?'':'\n\nA Late Fee Of '+rs(LATE)+' Applies From '+fd(g.lf)+'.')+sign;
      if(k==='form') return first+'\n\nPlease Fill And Sign RF-1 And RF-2'+(link?' Here:\n'+link:' And Send Them To Me.')+(t<=g.docs?'\n\nPlease Do This Before '+fd(g.docs)+'.':'')+sign;
      var when=t>g.last?'The Deadline Of '+fd(g.last)+' Has Passed. Please Contact Me Today.':t>=g.lf?'A Late Fee Of '+rs(LATE)+' Now Applies. Last Date To Complete The Renewal Is '+fd(g.last)+'.':'Please Submit The Documents And Fees By '+fd(g.pay)+'. A Late Fee Of '+rs(LATE)+' Applies From '+fd(g.lf)+'.';
      return first+(p.length?'\n\nStill Pending:\n'+p.map(function(x,i){ return (i+1)+'. '+x; }).join('\n'):'')+'\n\n'+when+(done(String(g.s).split('|')[0])?'':'\n\nRenewal Fees\n'+feeLines(m.id))+(link?'\n\nForms Link:\n'+link:'')+sign; }

    /* ---- forms sent by members, and each member's link ---- */
    async function load(force){ var sid=S.sid; if(busy||(!force&&loaded===sid)) return; busy=true;
      try{ ready=await H.rfReady(); var a=await Promise.all([H.list('cr/rfs/'),H.list('cr/rfl/')]); subs=a[0]||{}; links=a[1]||{}; loaded=sid; busy=false; C.redraw(); }catch(e){ busy=false; loaded=sid; } }
    function token(){ var a=new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a,function(x){ return ('0'+x.toString(16)).slice(-2); }).join(''); }
    /* made (or brought up to date) when the member's screen opens, so it is ready at the tap */
    function linkFor(m){ var g=rec(m.id).rg; if(!ready||window.crPreview) return '';
      var t=Object.keys(links).filter(function(k){ var l=links[k]; return l&&l.sid===S.sid&&l.mid===m.id; })[0]||token();
      var want={sid:S.sid,mid:m.id,n:m.n,ch:C.sheet().n||'',due:g.due,pay:g.pay,fees:feeLines(m.id),defs:H.rfDefs()};
      var old=links[t]; if(!old||Object.keys(want).some(function(k){ return old[k]!==want[k]; })||Date.now()-old.at>150*864e5){ links[t]=Object.assign({},want,{at:Date.now()}); H.put('cr/rfl/'+t,links[t],{}); }
      return BASE+t; }

    /* ---- reading and checking the file ---- */
    async function take(file){
      if(/^image\//.test(file.type)){ H.toast('A Photo Cannot Be Read. Use The Excel Or PDF File From The Regional Office.'); return; }
      H.toast('Reading...');
      try{ var buf=await file.arrayBuffer(), d;
        if(/\.pdf$/i.test(file.name)){ var lib=await import(new URL('vendor/pdf.min.mjs',document.baseURI).href); lib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',document.baseURI).href; d=await pdf(buf,lib); }
        else d=await excel(buf);
        var word=same(d.title).split(' ')[0], hit=Object.keys(S.sheets).filter(function(k){ return word&&same((S.sheets[k]||{}).n).indexOf(word)===0; })[0];
        page={d:d,file:file.name,pick:{},matched:!!hit}; if(hit&&hit!==S.sid) C.chapter(hit); else C.redraw(); window.scrollTo(0,0); }
      catch(e){ H.toast(e&&e.message==='empty'?'No Renewing Member Rows Were Found. A Scanned PDF Cannot Be Read.':'This File Could Not Be Read. Use The Excel Or PDF File From The Regional Office.'); } }
    function match(r){ var all=C.members(); if(r.n in page.pick) return all.filter(function(m){ return m.id===page.pick[r.n]; })[0]; var f=all.filter(function(m){ return same(m.n)===same(r.n); }); return f.length===1?f[0]:null; }
    async function apply(){ var patch={ren:{}}, n=0;
      page.d.rows.forEach(function(r){ var m=match(r); if(!m) return; var was=rec(m.id), o={rg:{s:r.s.join('|'),due:r.due,iv:r.iv,docs:r.docs,pay:r.pay,lf:r.lf,lt:r.lt,last:r.last}};
        var complete=r.s.every(done), next=C.pdate(r.due); next.setFullYear(next.getFullYear()+(/2 years?/i.test(r.s[0])?2:1));
        if(!(was.s==='Renewed'&&was.due>r.due)){ if(complete){ o.s='Renewed'; o.due=C.iso(next); } else { o.due=r.due; if(was.s==='Renewed') o.s='Not Contacted'; } }
        if(done(r.s[0])) o.fee='Paid'; patch.ren[m.id]=o; n++; });
      if(!n){ H.toast('No Name In The File Matches This Chapter'); return; }
      if(await C.save('main',patch,n+' Members Updated')){ page=null; loaded=''; C.redraw(); window.scrollTo(0,0); } }
    function check(r){ css(); var d=page.d, miss=d.rows.filter(function(x){ return !match(x)||(x.n in page.pick); });
      r.append(btn('\u2190 Back',function(){ page=null; C.redraw(); }));
      r.append(card(el('b','',(d.title||'Regional List')+' \u2022 '+d.rows.length+' Members Found'),line(page.file),page.matched?null:line('Please check that the chapter above is right.')));
      d.rows.forEach(function(x){ var p=x.s.filter(function(v){ return !done(v); }).length; r.append(card(row(el('b','',x.n),el('span','',match(x)?'\u2713':'?')),line('Renewal '+fd(x.due)+' \u2022 '+(p?p+' Pending':'Complete')))); });
      if(miss.length){ var c=card(el('b','','Name Not Found In This Chapter'),line('Pick each person, or leave as Skip.'));
        miss.forEach(function(x){ c.append(C.field(x.n,C.select([['','Skip']].concat(C.members().map(function(m){ return [m.id,m.n]; })),page.pick[x.n]||'',function(v){ page.pick[x.n]=v; C.redraw(); },x.n))); }); r.append(c); }
      if(d.bad.length) r.append(card(el('b','','Rows Not Read ('+d.bad.length+')'),el('div','rg-pre',d.bad.join('\n'))));
      r.append(btn('Looks Right: Update Tracker',apply,'primary')); }

    /* ---- screens ---- */
    function upload(r){ css(); var fi=el('input'); fi.type='file'; fi.hidden=true; fi.accept='.xlsx,.xlsm,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; fi.onchange=function(){ var f=fi.files&&fi.files[0]; if(f) take(f); fi.value=''; };
      var b=btn('Upload Regional File For Renewal',function(){ fi.click(); },'rg-up'); r.append(b,fi); }
    function list(r){ css(); var all=listed(); if(!all.length) return; var open=all.filter(function(m){ return stage(m.id)[1]!=='Complete'; });
      r.append(head('Regional Renewal List: '+open.length+' Pending Of '+all.length));
      var g=el('div','tk-two'); [['pending','Pending'],['all','All Members']].forEach(function(x){ var b=btn(x[1],function(){ filter=x[0]; C.redraw(); },filter===x[0]?'tk-on':''); b.setAttribute('aria-pressed',filter===x[0]); g.append(b); }); r.append(g);
      var month='', box=null; (filter==='all'?all:open).forEach(function(m){ var due=rec(m.id).rg.due, k=C.pdate(due).toLocaleDateString('en-GB',{month:'long',year:'numeric'});
        if(k!==month){ month=k; box=card(el('b','','Renewals '+k)); r.append(box); }
        var st=stage(m.id), p=pending(m.id), w=el('span','tk-w'); add(w,el('b','',m.n),line(p.length?p.length+' Pending':'Everything Is Done'),got(m.id)?line('\u2713 Forms Received'):null);
        box.append(C.tap(row(w,C.pill(st[0],st[1])),function(){ C.go(2,m.id); })); }); }
    function chips(m){ var g=el('div','rg-chips'), s=states(m.id); ITEMS.forEach(function(t,i){ var ok=done(s[i]), x=/years|refill/i.test(s[i])?' ('+s[i]+')':'';
        var b=el('button','rg-chip rg-'+(ok?'G':/refill/i.test(s[i])?'A':'R'),(ok?'\u2713 ':'\u2715 ')+t+x); b.type='button'; b.setAttribute('aria-pressed',ok);
        b.onclick=function(){ var a=String(rec(m.id).rg.s).split('|'); a[i]=ok?'NOT DONE':'DONE'; var o={ren:{}}; o.ren[m.id]={rg:{s:a.join('|')}}; C.save('main',o,'Saved'); }; g.append(b); }); return g; }
    function follow(r,m){ css(); var g=rec(m.id).rg, f=got(m.id);
      if(g){ var st=stage(m.id); r.append(card(row(el('b','','Renewal Checklist'),C.pill(st[0],st[1])),line('Tap an item to mark it done or not done'),chips(m)));
        var d=card(el('b','','Dates From The List')); [['Interview',g.iv],['Checklist And Forms',g.docs],['Documents And Fees To RO',g.pay],['Late Fee From',g.lf],['Late Fee Till',g.lt],['Final Deadline',g.last]].forEach(function(x){ d.append(row(el('span','',x[0]),el('b','',fd(x[1])))); }); r.append(d);
        var link=linkFor(m), k=el('div','tk-two'); [['remind','Pending Reminder'],['fee','Fee Details'],['form','Form Link']].forEach(function(x){ var b=btn(x[1],function(){ kind=x[0]; C.redraw(); },kind===x[0]?'tk-on':''); b.setAttribute('aria-pressed',kind===x[0]); k.append(b); });
        var name=C.input(coord(),'text','Renewal Coordinator Name'); name.onchange=function(){ C.save('main',{rcn:name.value.trim()||null},'Saved'); };
        var msg=message(m,kind,link);
        r.append(head('WhatsApp Message'),k,card(el('div','rg-bub',msg),C.field('Renewal Coordinator Name',name),
          btn('Send On WhatsApp',function(){ if(!C.ten(m.ph)){ H.waShare(msg); return; } try{ window.open('https://wa.me/'+C.full(m.ph)+'?text='+encodeURIComponent(msg),'_blank','noopener'); }catch(e){} },'primary'),
          btn('Copy Message',function(){ try{ navigator.clipboard.writeText(msg).then(function(){ H.toast('Copied'); },function(){ window.prompt('Copy this',msg); }); }catch(e){ window.prompt('Copy this',msg); } })));
        if(!ready&&loaded===S.sid) r.append(card(el('b','','Form Link Needs One Setup Step'),line('Run the Renewal Link script once in Supabase. Until then, messages go without a link.'))); }
      var c=card(el('b','','Forms From Member'),line(f?'Received on '+fd(C.iso(new Date(f.at))):'Nothing received yet.'));
      if(f){ c.append(btn('Open RF-1',function(){ H.openForm('rf1',S.sid+'-'+m.id,f.rf1,f.at); }),btn('Open RF-2',function(){ H.openForm('rf2',S.sid+'-'+m.id,f.rf2,f.at); })); }
      c.append(btn('Check Again',function(){ load(true); })); r.append(c); }

    return { upload:upload, list:list, follow:follow, load:load, check:check, checking:function(){ return !!page; }, reset:function(){ page=null; loaded=''; } };
  };
})();
