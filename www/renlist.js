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
  /* ---- photo or screenshot of the list: find the table lines, then read it cell by cell ---- */
  var OCR='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  function reader(){ if(window.Tesseract) return Promise.resolve(); return new Promise(function(ok,no){ var s=document.createElement('script'); s.src=OCR; s.crossOrigin='anonymous'; s.onload=function(){ window.Tesseract?ok():no(new Error('net')); }; s.onerror=function(){ s.remove(); no(new Error('net')); }; document.head.append(s); }); }
  function canvas(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
  function med(a){ a.sort(function(x,y){ return x-y; }); return a[a.length>>1]||0; }
  /* median colour of a box of pixels */
  function colour(px,W,x0,x1,y0,y1){ var r=[],g=[],b=[],step=Math.max(1,Math.floor((x1-x0)*(y1-y0)/600)), n=0; for(var y=y0;y<y1;y++) for(var x=x0;x<x1;x++){ if(n++%step) continue; var i=(y*W+x)*4; r.push(px[i]); g.push(px[i+1]); b.push(px[i+2]); } return [med(r),med(g),med(b)]; }
  function grid2d(px,W,H){
    var N=W*H, L=new Float32Array(N), i, x, y; for(i=0;i<N;i++) L[i]=(px[i*4]+px[i*4+1]+px[i*4+2])/3;
    function at(x,y){ return L[((y+H)%H)*W+(x+W)%W]; }
    /* a pixel on a ruled line: darker than both sides, or thin and dark (blurred lines on coloured cells) */
    function isLine(x,y,dx,dy){ var i=y*W+x, v=L[i]; if(v<80||(px[i*4]<150&&px[i*4+1]<150&&px[i*4+2]<150)) return true; if(at(x+3*dx,y+3*dy)-v>30&&at(x-3*dx,y-3*dy)-v>30) return true; return v<130&&!(at(x+5*dx,y+5*dy)<130&&at(x-5*dx,y-5*dy)<130); }
    var dh=new Uint8Array(N), dv=new Uint8Array(N); for(y=0;y<H;y++) for(x=0;x<W;x++){ if(isLine(x,y,0,1)) dh[y*W+x]=1; if(isLine(x,y,1,0)) dv[y*W+x]=1; }
    function groups(list){ var g=[]; list.forEach(function(v){ var l=g[g.length-1]; if(l&&v-l[1]<=2) l[1]=v; else g.push([v,v]); }); return g; }
    var hs=[], vs=[], run, best;
    for(y=0;y<H;y++){ run=0; best=0; for(x=0;x<W;x++){ run=dh[y*W+x]?run+1:0; if(run>best) best=run; } if(best>W*0.45) hs.push(y); }
    for(x=0;x<W;x++){ run=0; best=0; for(y=0;y<H;y++){ run=dv[y*W+x]?run+1:0; if(run>best) best=run; } if(best>Math.min(H*0.2,90)) vs.push(x); }
    function edges(g,n){ if(!g.length||g[0][0]>6) g.unshift([-1,-1]); if(g[g.length-1][1]<n-7) g.push([n,n]); return g; }
    var hl=edges(groups(hs),H), vl=edges(groups(vs),W), rows=[];
    for(var r=0;r+1<hl.length;r++){
      var y0=hl[r][1]+1, y1=hl[r+1][0]; if(y1-y0<8) continue;
      var xs=vl.filter(function(g){
        if(g[0]<=6||g[1]>=W-7) return true;
        var hit=0; for(var y=y0;y<y1;y++){ var on=false; for(var x=g[0];x<=g[1];x++) if(dv[y*W+x]) on=true; for(x=Math.max(0,g[0]-2);x<g[1]+3&&x<W;x++) if(L[y*W+x]<70) on=true; if(on) hit++; }
        if(hit/(y1-y0)>0.8) return true;
        var a=colour(px,W,Math.max(0,g[0]-6),g[0]-2,y0,y1), b=colour(px,W,g[1]+3,Math.min(W,g[1]+7),y0,y1); return Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2])>90; });
      var cells=[]; for(var k=0;k+1<xs.length;k++){ var x0=xs[k][1]+1, x1=xs[k+1][0]; if(x1-x0>=6) cells.push({x0:x0+1,x1:x1-1,y0:y0+1,y1:y1-1}); }
      if(cells.length) rows.push(cells); }
    return {rows:rows,cols:vl.length}; }
  /* one cell as black words on white, three times the size */
  function clean(px,W,c){ var w=c.x1-c.x0, h=c.y1-c.y0, bg=colour(px,W,c.x0,c.x1,c.y0,c.y1), d=new Float32Array(w*h), ink=0, x, y;
    for(y=0;y<h;y++) for(x=0;x<w;x++){ var i=((c.y0+y)*W+c.x0+x)*4, v=Math.abs(px[i]-bg[0])+Math.abs(px[i+1]-bg[1])+Math.abs(px[i+2]-bg[2]); d[y*w+x]=v; if(v>150) ink++; }
    if(ink<8) return {bg:bg,img:null};
    var top=Math.max(200,Array.from(d).sort(function(a,b){ return a-b; })[Math.floor(d.length*0.995)]), one=canvas(w,h), g=one.getContext('2d'), o=g.createImageData(w,h);
    for(var j=0;j<w*h;j++){ var s=Math.max(0,255-d[j]*255/top); o.data[j*4]=o.data[j*4+1]=o.data[j*4+2]=s; o.data[j*4+3]=255; }
    g.putImageData(o,0,0); var big=canvas(w*3+40,h*3+40), bx=big.getContext('2d'); bx.fillStyle='#fff'; bx.fillRect(0,0,big.width,big.height); bx.imageSmoothingQuality='high'; bx.drawImage(one,20,20,w*3,h*3); return {bg:bg,img:big,tall:h>43}; }
  var STATUS=/^(NOT DONE|DONE|NR|Refill|\d Years?)$/i;
  var byColour=function(b){ return b[0]>180&&b[1]<90?'NR':b[0]>180&&b[1]>180&&b[2]<100?'Refill':b[1]>120&&b[0]<90?'DONE':''; };
  var mend=function(s){ return tidy(s).replace(/\b[Oo0][lIi|](?=-[A-Za-z]{3}-)/g,'01').replace(/\b[AIli|](?=st\b)/g,'1'); };
  /* a table row as one line: unclear status cells are read from their colour, an unclear serial number is filled in */
  function rowLine(cells){ var dated=cells.some(function(c){ return /\d{1,2}-[A-Za-z]{3}-\d{2}/.test(c.t); });
    if(dated&&cells.length>=8){ for(var i=2;i<7;i++) if(!STATUS.test(cells[i].t)) cells[i].t=(i===6&&byColour(cells[i].bg)==='NR'?'NOT DONE':byColour(cells[i].bg)||'NR'); if(!/^\d+$/.test(cells[0].t)) cells[0].t='1'; }
    return tidy(cells.map(function(c){ return c.t; }).join(' ')); }
  /* the table's own box, so a screenshot with space around the list still reads */
  function frame(im){
    var k=Math.min(1,1200/im.naturalWidth), W=Math.round(im.naturalWidth*k), H=Math.round(im.naturalHeight*k), c=canvas(W,H), g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(im,0,0,W,H);
    var px=g.getImageData(0,0,W,H).data, edge=[[],[],[]], x, y, i;
    function take(x,y){ var i=(y*W+x)*4; edge[0].push(px[i]); edge[1].push(px[i+1]); edge[2].push(px[i+2]); }
    for(x=0;x<W;x+=3){ take(x,0); take(x,H-1); } for(y=0;y<H;y+=3){ take(0,y); take(W-1,y); }
    var bg=edge.map(med), on=function(x,y){ i=(y*W+x)*4; return Math.abs(px[i]-bg[0])+Math.abs(px[i+1]-bg[1])+Math.abs(px[i+2]-bg[2])>60; };
    function block(n,m,test){ var best=[0,n-1], size=0, a=-1, last=-99; for(var p=0;p<n;p++){ var hit=0; for(var q=0;q<m;q++) if(test(p,q)) hit++; if(hit>m*0.004){ if(p-last>10) a=p; last=p; if(p-a+1>size){ size=p-a+1; best=[a,p]; } } } return best; }
    var ys=block(H,W,function(y,x){ return on(x,y); }), xs=block(W,ys[1]-ys[0]+1,function(x,q){ return on(x,ys[0]+q); });
    return {x:xs[0]/k,y:ys[0]/k,w:(xs[1]-xs[0]+1)/k,h:(ys[1]-ys[0]+1)/k}; }
  async function photo(file,progress){
    await reader();
    var url=URL.createObjectURL(file), im=new Image(); im.src=url; try{ await im.decode(); } finally{ URL.revokeObjectURL(url); }
    var f=frame(im), W=1600, H=Math.round(f.h*W/f.w), c=canvas(W,H), cx=c.getContext('2d',{willReadFrequently:true}); cx.imageSmoothingQuality='high'; cx.drawImage(im,f.x,f.y,f.w,f.h,0,0,W,H);
    var px=cx.getImageData(0,0,W,H).data, g=grid2d(px,W,H), worker=await window.Tesseract.createWorker('eng'), lines=[];
    async function read(img,mode){ await worker.setParameters({tessedit_pageseg_mode:mode}); return mend((await worker.recognize(img)).data.text); }
    try{
      if(g.rows.length>=3&&g.cols>=6){
        for(var r=0;r<g.rows.length;r++){ progress(Math.round(r*100/g.rows.length)); var out=[];
          for(var k=0;k<g.rows[r].length;k++){ var q=clean(px,W,g.rows[r][k]), t=''; if(q.img){ t=await read(q.img,q.tall?'6':'7'); if(!t) t=await read(q.img,'8'); } out.push({t:t,bg:q.bg}); }
          lines.push(rowLine(out)); }
      } else { await worker.setParameters({tessedit_pageseg_mode:'4'}); lines=(await worker.recognize(c)).data.text.split('\n').map(mend); }
    } finally{ await worker.terminate(); }
    return fromLines(lines); }
  /* a photo can get a letter wrong, so a name may differ by two letters */
  function near(a,b){ if(Math.abs(a.length-b.length)>2) return false; var p=[],i,j; for(j=0;j<=b.length;j++) p[j]=j; for(i=1;i<=a.length;i++){ var d=p[0]; p[0]=i; for(j=1;j<=b.length;j++){ var t=p[j]; p[j]=Math.min(p[j]+1,p[j-1]+1,d+(a[i-1]===b[j-1]?0:1)); d=t; } } return p[b.length]<=2; }
  window.RegList={fromLines:fromLines,excel:excel,pdf:pdf,photo:photo};

  /* in the order the list keeps them; ORDER is the order they are shown in */
  var ITEMS=['Cheque/NEFT','BNI\u2019s Online Application Form','Renewal Form - 2 (Self Appraisal)','Renewal Form - 1 (Assessment)','System Renewal'], ORDER=[3,2,1,0,4];
  var APP='https://www.bniindia.li/Icons-hub-ma';
  /* a form a member sent counts only when it is signed */
  var signed=function(f){ return { rf1:!!(f&&f.rf1&&f.rf1.sig), rf2:!!(f&&f.rf2&&f.rf2.rms) }; };
  /* Renewing members, W.E.F. 1 April 2026: fee, GST, total */
  var FEE={1:[41559,7481,49040],2:[66494,11969,78463]}, LATE=1180;
  var done=function(s){ return /^done$|years?$/i.test(s||''); };
  var rs=function(n){ return '\u20B9'+n.toLocaleString('en-IN'); };
  var BASE='https://oxygenplanterium-bit.github.io/Contact-Reporter/renew.html?t=';

  window.RenList=function(C){
    var H=C.H, S=C.S, el=C.el, add=C.add, btn=C.btn, card=C.card, line=C.line, head=C.head, row=C.row, fd=C.fd;
    var reading=false, page=null, subs={}, links={}, loaded='', ready=false, edit=null, kind='remind', filter='pending', busy=false;
    function css(){ if(document.getElementById('rgCss')) return; var s=el('style'); s.id='rgCss';
      s.textContent='html body .tk .btn.rg-up.small{display:block;width:calc(100% - 24px);margin:2px 12px!important;min-height:52px!important;font-size:1rem!important;font-weight:700!important;border-radius:14px!important;box-sizing:border-box;background:#1F4D36!important;color:#F4EBD0!important;border:2px solid #F4EBD0!important;box-shadow:0 0 0 2px #1F4D36!important}'
      +'.rg-chips{display:flex;flex-wrap:wrap;gap:6px}.tk button.rg-chip{border:0;border-radius:999px;min-height:40px;padding:4px 12px;font:700 .8rem system-ui,sans-serif;cursor:pointer}html body .tk button.rg-chip.rg-G{background:#CFEBD6!important;color:#14502B!important}html body .tk button.rg-chip.rg-R{background:#F9D5D5!important;color:#8A1015!important}html body .tk button.rg-chip.rg-A{background:#FFE9B0!important;color:#6B4700!important}'
      +'.rg-bub{white-space:pre-wrap;background:#dcf8c6;color:#14251b;border-radius:10px;padding:10px 12px;font-size:.85rem;overflow-wrap:anywhere;text-transform:none!important}.rg-bub,.rg-bub *{text-transform:none!important}.rg-pre{white-space:pre-wrap;font-size:.85rem;overflow-wrap:anywhere}'
      +'.rg-box{position:relative}.rg-box div.rg-bub{padding-top:50px}html body .tk .rg-box .btn.rg-pen.small{position:absolute;top:6px;right:6px;width:auto!important;margin:0!important;min-height:38px!important;border-radius:999px!important;padding:4px 14px!important;background:#1F4D36!important;color:#F4EBD0!important;border:2px solid #F4EBD0!important}'
      +'.tk textarea.rg-bub{display:block;width:100%;box-sizing:border-box;min-height:260px;border:3px solid #1F4D36;font:.95rem/1.4 system-ui,sans-serif;background:#dcf8c6!important;color:#14251b!important;resize:vertical}';
      document.head.append(s); }
    function main(){ return S.trk.main||{}; }
    function rec(id){ return ((main().ren||{})[id])||{}; }
    function got(id){ var best=null; Object.keys(subs).forEach(function(t){ var x=subs[t]; if(x&&x.sid===S.sid&&x.mid===id&&(!best||x.at>best.at)) best=Object.assign({token:t},x); }); return best; }
    function states(id){ var g=rec(id).rg; if(!g) return null; var s=String(g.s||'').split('|'), f=got(id), has=signed(f&&f.at>(g.t||0)?f:null); return ITEMS.map(function(t,i){ return (((i===3&&has.rf1)||(i===2&&has.rf2))&&!done(s[i]))?'DONE':(s[i]||'NR'); }); }
    function pending(id){ var s=states(id); return s?ORDER.filter(function(i){ return !done(s[i]); }).map(function(i){ return ITEMS[i]; }):[]; }
    function stage(id){ var g=rec(id).rg, t=C.today(); if(rec(id).s==='Renewed'||!pending(id).length) return ['G','Complete'];
      if(t>g.last) return ['R','Deadline Passed']; if(t>=g.lf&&t<=g.lt) return ['R','Late Fee Now']; if(t>g.lt) return ['R','Late Fee Applies']; if(t>g.pay) return ['A','Fees Overdue']; return ['N','Pay By '+fd(g.pay).replace(/ \d{4}$/,'')]; }
    function listed(){ return C.members().filter(function(m){ return rec(m.id).rg; }).sort(function(a,b){ return rec(a.id).rg.due.localeCompare(rec(b.id).rg.due); }); }
    /* the chapter's Renewal Coordinator from the chapter sheet, unless a name is typed here */
    function coord(){ if(main().rcn) return main().rcn; var sh=C.sheet(), out=[]; (Array.isArray(sh.rl)?sh.rl:[]).forEach(function(r){ if(r.k==='rn') (r.m||[]).forEach(function(p){ if(p.n) out.push(p.n); }); }); return out.join(', '); }
    function feeLines(id){ var g=rec(id).rg, late=C.today()>=g.lf?LATE:0, two=/2 years?/i.test(String(g.s).split('|')[0]);
      return (two?[2]:[1,2]).map(function(y){ return y+(y>1?' Years: ':' Year: ')+rs(FEE[y][2]+late)+' ('+rs(FEE[y][0])+' + GST '+rs(FEE[y][1])+(late?' + Late Fee '+rs(late):'')+')'; }).join('\n'); }
    function need(id){ var s=states(id); return { rf1:!done(s[3]), rf2:!done(s[2]), app:!done(s[1]) }; }
    /* the words of the message; the links are added separately so they always follow the ticks */
    function wording(m,k){ var g=rec(m.id).rg, t=C.today(), c=coord(), p=pending(m.id), n=need(m.id), first='Dear '+m.n+',\n\nYour BNI Membership Renewal Is Due On '+fd(g.due)+'.', sign='\n\nRegards,\n'+(c?c+'\n':'')+'Renewal Coordinator';
      var paid=done(String(g.s).split('|')[0]); /* Cheque/NEFT done: nothing about payment is said */
      if(k==='fee'&&paid) return first+'\n\nWe Have Received Your Renewal Fees. Thank You.'+sign;
      if(k==='fee') return first+'\n\nRenewal Fees (W.E.F. 1 April 2026)\n'+feeLines(m.id)+(t>=g.lf?'':'\n\nA Late Fee Of '+rs(LATE)+' Applies From '+fd(g.lf)+'.')+sign;
      if(k==='form') return first+(n.rf1||n.rf2||n.app?'\n\nPlease Fill The Forms Given Below.'+(t<=g.docs?'\n\nPlease Do This Before '+fd(g.docs)+'.':''):'\n\nWe Have All Your Forms. Thank You.')+sign;
      if(!p.length) return first+'\n\nEverything Is Complete. Thank You.'+sign;
      var when=t>g.last?'The Deadline Of '+fd(g.last)+' Has Passed. Please Contact Me Today.':paid?'Last Date To Complete The Renewal Is '+fd(g.last)+'.':t>=g.lf?'A Late Fee Of '+rs(LATE)+' Now Applies. Last Date To Complete The Renewal Is '+fd(g.last)+'.':'Please Submit The Documents And Fees By '+fd(g.pay)+'. A Late Fee Of '+rs(LATE)+' Applies From '+fd(g.lf)+'.';
      return first+'\n\nStill Pending:\n'+p.map(function(x,i){ return (i+1)+'. '+x; }).join('\n')+'\n\n'+when+(paid?'':'\n\nRenewal Fees\n'+feeLines(m.id))+sign; }
    function linkText(id,link){ var n=need(id), o=''; if(link&&(n.rf1||n.rf2)) o+='\n\nRenewal Forms 1 And 2 Link:\n'+link; if(n.app) o+='\n\nBNI\u2019s Online Application Form:\n'+APP; return o; }
    function full(id,words,link){ var i=words.lastIndexOf('\n\nRegards'), l=linkText(id,link); return i<0?words+l:words.slice(0,i)+l+words.slice(i); }
    function mine(id,k){ return (((main().msg||{})[id])||{})[k]||null; }
    function mark(id){ return states(id).join('|')+'|'+stage(id)[1]; }
    function again(){ var a=document.activeElement; if(a&&a.blur) a.blur(); C.redraw(); }
    /* the green box: the message, its Edit button, and Save once something has changed */
    function box(r,m,link){ var id=m.id, k=kind, saved=mine(id,k), own=saved&&String(saved.s).indexOf(states(id).join('|')+'|')===0?saved:null, words=/* an edit made for an older checklist is not used */own?own.t:wording(m,k), msg=full(id,words,link);
      var put=function(v,note){ var o={msg:{}}; o.msg[id]={}; o.msg[id][k]=v; edit=null; var a=document.activeElement; if(a&&a.blur) a.blur(); C.save('main',o,note); };
      var send=function(){ if(!C.ten(m.ph)){ H.waShare(msg); return; } try{ window.open('https://wa.me/'+C.full(m.ph)+'?text='+encodeURIComponent(msg),'_blank','noopener'); }catch(e){} };
      var copy=function(){ try{ navigator.clipboard.writeText(msg).then(function(){ H.toast('Copied'); },function(){ window.prompt('Copy this',msg); }); }catch(e){ window.prompt('Copy this',msg); } };
      var c=card();
      if(edit&&edit.id===id&&edit.k===k){
        var t=el('textarea','rg-bub'); t.value=edit.t; t.setAttribute('aria-label','Message');
        var save=btn('Save',function(){ put(t.value===wording(m,k)?null:{t:t.value,s:mark(id)},'Message Saved'); },'primary'); save.hidden=edit.t===words;
        t.oninput=function(){ edit.t=t.value; save.hidden=t.value===words; };
        add(c,t,line('The links are added by the app, so they are not in this box.'),save,btn('Cancel',function(){ edit=null; again(); }));
      } else {
        var w=el('div','rg-box'); w.append(el('div','rg-bub',msg),btn('\u270E Edit',function(){ edit={id:id,k:k,t:words}; again(); },'rg-pen')); c.append(w);
        if(own){ add(c,line('\u2713 Your edited message is saved for this member.'),own.s!==mark(id)?el('b','tk-m','Something changed since you saved. The links are updated, but check your wording.'):null,btn('Back To Original Message',function(){ put(null,'Saved'); })); }
      }
      if(saved&&!own) c.append(line('Your edited message was for the old checklist, so the new message is shown.'));
      var name=C.input(coord(),'text','Renewal Coordinator Name'); name.onchange=function(){ C.save('main',{rcn:name.value.trim()||null},'Saved'); };
      c.append(C.field('Renewal Coordinator Name',name));
      if(!(edit&&edit.id===id&&edit.k===k)) add(c,btn('Send On WhatsApp',send,'primary'),btn('Copy Message',copy));
      else c.append(line('Save or cancel your edit to send.'));
      r.append(c); }

    /* ---- forms sent by members, and each member's link ---- */
    async function load(force){ var sid=S.sid; if(H.limited||busy||(!force&&loaded===sid)) return; busy=true;
      try{ ready=await H.rfReady(); var a=await Promise.all([H.list('cr/rfs/'),H.list('cr/rfl/')]); subs=a[0]||{}; links=a[1]||{}; loaded=sid; busy=false; C.redraw(); }catch(e){ busy=false; loaded=sid; } }
    function token(){ var a=new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a,function(x){ return ('0'+x.toString(16)).slice(-2); }).join(''); }
    /* made (or brought up to date) when the member's screen opens, so it is ready at the tap */
    function linkFor(m){ var g=rec(m.id).rg; if(H.limited||!ready||window.crPreview) return '';
      var t=Object.keys(links).filter(function(k){ var l=links[k]; return l&&l.sid===S.sid&&l.mid===m.id; })[0]||token();
      var want={sid:S.sid,mid:m.id,n:m.n,ch:C.sheet().n||'',due:g.due,pay:g.pay,fees:done(String(g.s).split('|')[0])?'':feeLines(m.id),need:(function(n){ return ['rf1','rf2','app'].filter(function(x){ return n[x]; }).join(','); })(need(m.id)),defs:H.rfDefs()};
      var old=links[t]; if(!old||Object.keys(want).some(function(k){ return old[k]!==want[k]; })||Date.now()-old.at>150*864e5){ links[t]=Object.assign({},want,{at:Date.now()}); H.put('cr/rfl/'+t,links[t],{}); }
      return BASE+t; }

    /* ---- reading and checking the file ---- */
    async function take(file,b){
      if(reading) return; var pic=/^image\//.test(file.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name), label=b.textContent;
      H.toast(pic?'Reading The Photo. This Can Take A Minute.':'Reading...'); reading=true;
      try{ var d;
        if(pic) d=await photo(file,function(p){ b.textContent='Reading Photo... '+p+'%'; });
        else{ var buf=await file.arrayBuffer();
          if(/\.pdf$/i.test(file.name)){ var lib=await import(new URL('vendor/pdf.min.mjs',document.baseURI).href); lib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',document.baseURI).href; d=await pdf(buf,lib); }
          else d=await excel(buf); }
        var word=same(d.title).split(' ')[0], hit=Object.keys(S.sheets).filter(function(k){ return word&&same((S.sheets[k]||{}).n).indexOf(word)===0; })[0];
        reading=false; page={d:d,file:file.name,pick:{},matched:!!hit,pic:pic}; if(hit&&hit!==S.sid) C.chapter(hit); else C.redraw(); window.scrollTo(0,0); }
      catch(e){ reading=false; b.textContent=label; var m=e&&e.message;
        H.toast(pic?(m==='empty'?'No Member Rows Were Found. Use A Clear, Straight Photo Or Screenshot Of The Whole Table.':'The Photo Could Not Be Read. Check Your Internet And Try Again.'):m==='empty'?'No Renewing Member Rows Were Found. A Scanned PDF Cannot Be Read, So Upload It As A Photo.':'This File Could Not Be Read. Use The Excel, PDF Or Photo From The Regional Office.'); } }
    function match(r){ var all=C.members(); if(r.n in page.pick) return all.filter(function(m){ return m.id===page.pick[r.n]; })[0]; var f=all.filter(function(m){ return same(m.n)===same(r.n); }); if(!f.length&&page.pic) f=all.filter(function(m){ return near(same(m.n),same(r.n)); }); return f.length===1?f[0]:null; }
    async function apply(){ var patch={ren:{}}, n=0;
      page.d.rows.forEach(function(r){ var m=match(r); if(!m) return; var was=rec(m.id), o={rg:{s:r.s.join('|'),due:r.due,iv:r.iv,docs:r.docs,pay:r.pay,lf:r.lf,lt:r.lt,last:r.last}};
        var complete=r.s.every(done), next=C.pdate(r.due); next.setFullYear(next.getFullYear()+(/2 years?/i.test(r.s[0])?2:1));
        if(!(was.s==='Renewed'&&was.due>r.due)){ if(complete){ o.s='Renewed'; o.due=C.iso(next); } else { o.due=r.due; if(was.s==='Renewed') o.s='Not Contacted'; } }
        if(done(r.s[0])) o.fee='Paid'; patch.ren[m.id]=o; n++; });
      if(!n){ H.toast('No Name In The File Matches This Chapter'); return; }
      if(await C.save('main',patch,n+' Members Updated')){ page=null; loaded=''; C.redraw(); window.scrollTo(0,0); } }
    function check(r){ css(); var d=page.d, miss=d.rows.filter(function(x){ return !match(x)||(x.n in page.pick); });
      r.append(btn('\u2190 Back',function(){ page=null; C.redraw(); }));
      r.append(card(el('b','',(d.title||'Regional List')+' \u2022 '+d.rows.length+' Members Found'),line(page.file),page.matched?null:line('Please check that the chapter above is right.'),page.pic?line('Read from a photo. Please check that no member is missing, and check every name and what is pending.'):null));
      d.rows.forEach(function(x){ var p=x.s.filter(function(v){ return !done(v); }).length; r.append(card(row(el('b','',x.n),el('span','',match(x)?'\u2713':'?')),line('Renewal '+fd(x.due)+' \u2022 '+(p?p+' Pending':'Complete')),page.pic&&p?line(ORDER.filter(function(i){ return !done(x.s[i]); }).map(function(i){ return ITEMS[i]; }).join(', ')):null)); });
      if(miss.length){ var c=card(el('b','','Name Not Found In This Chapter'),line('Pick each person, or leave as Skip.'));
        miss.forEach(function(x){ c.append(C.field(x.n,C.select([['','Skip']].concat(C.members().map(function(m){ return [m.id,m.n]; })),page.pick[x.n]||'',function(v){ page.pick[x.n]=v; C.redraw(); },x.n))); }); r.append(c); }
      if(d.bad.length) r.append(card(el('b','','Rows Not Read ('+d.bad.length+')'),el('div','rg-pre',d.bad.join('\n'))));
      r.append(btn('Looks Right: Update Tracker',apply,'primary')); }

    /* ---- screens ---- */
    function upload(r){ css(); var fi=el('input'); fi.type='file'; fi.hidden=true; fi.accept='image/*,.xlsx,.xlsm,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; fi.onchange=function(){ var f=fi.files&&fi.files[0]; if(f) take(f,b); fi.value=''; };
      var b=btn('Upload Regional File For Renewal',function(){ fi.click(); },'rg-up'); r.append(b,fi);
      if(H.limited) return; var x=btn('Remove The Uploaded Regional File',function(){ remove(x); },'rg-up'); if(!listed().length){ x.disabled=true; x.style.opacity='.45'; } r.append(x); }
    /* takes out the uploaded list of this chapter with everything that came from it: check lists, saved messages, member links and returned forms */
    async function remove(b){
      if(window.crPreview){ H.toast('View Only: Nothing Is Removed.'); return; }
      if(!window.confirm('Remove The Uploaded Regional File?\n\nThis removes the renewal list, check lists, form links sent to members, forms received back and saved messages of this chapter. This cannot be undone.')) return;
      var sid=S.sid, label=b.textContent; b.disabled=true; b.textContent='Removing...';
      try{ var a=await Promise.all([H.list('cr/rfl/'),H.list('cr/rfs/'),H.list('cr/rfx/')]), paths=[];
        ['rfl','rfs'].forEach(function(p,i){ var m=a[i]||{}; Object.keys(m).forEach(function(k){ if(m[k]&&m[k].sid===sid) paths.push('cr/'+p+'/'+k); }); });
        Object.keys(a[2]||{}).forEach(function(k){ if(k.indexOf(sid+'_')===0) paths.push('cr/rfx/'+k); });
        /* a returned form is stored under its link's token even when the link record is already gone */
        for(var i=0;i<paths.length;i++) if(!(await H.del(paths[i]))) throw new Error('not removed');
        var patch={ren:{},msg:{}}, ren=main().ren||{}; Object.keys(ren).forEach(function(id){ if(ren[id]&&ren[id].rg){ patch.ren[id]={rg:null}; patch.msg[id]=null; } });
        if(S.sid!==sid) return;
        if(await C.save('main',patch,'The Uploaded Regional File Is Removed')){ subs={}; links={}; loaded=''; edit=null; if(C.cleared) C.cleared(); C.redraw(); window.scrollTo(0,0); } }
      catch(e){ b.disabled=false; b.textContent=label; H.toast('Not Removed. Check Your Internet And Try Again.'); } }
    function list(r){ css(); var all=listed(); if(!all.length) return; var open=all.filter(function(m){ return stage(m.id)[1]!=='Complete'; });
      r.append(head('Regional Renewal List: '+open.length+' Pending Of '+all.length));
      var g=el('div','tk-two'); [['pending','Pending'],['all','All Members']].forEach(function(x){ var b=btn(x[1],function(){ filter=x[0]; C.redraw(); },filter===x[0]?'tk-on':''); b.setAttribute('aria-pressed',filter===x[0]); g.append(b); }); r.append(g);
      var month='', box=null; (filter==='all'?all:open).forEach(function(m){ var due=rec(m.id).rg.due, k=C.pdate(due).toLocaleDateString('en-GB',{month:'long',year:'numeric'});
        if(k!==month){ month=k; box=card(el('b','','Renewals '+k)); r.append(box); }
        var st=stage(m.id), p=pending(m.id), w=el('span','tk-w'); add(w,el('b','',m.n),line(p.length?p.length+' Pending':'Everything Is Done'),got(m.id)?line('\u2713 Forms Received'):null);
        box.append(C.tap(row(w,C.pill(st[0],st[1])),function(){ C.go(2,m.id); })); }); }
    function chips(m){ var g=el('div','rg-chips'), s=states(m.id); ORDER.forEach(function(i){ var t=ITEMS[i], ok=done(s[i]), x=/years|refill/i.test(s[i])?' ('+s[i]+')':'';
        var b=el('button','rg-chip rg-'+(ok?'G':/refill/i.test(s[i])?'A':'R'),(ok?'\u2713 ':'\u2715 ')+t+x); b.type='button'; b.setAttribute('aria-pressed',ok);
        b.onclick=function(){ var a=states(m.id).slice(); a[i]=ok?'NOT DONE':'DONE'; var o={ren:{}}; o.ren[m.id]={rg:{s:a.join('|'),t:Date.now()}}; C.save('main',o,'Saved'); }; g.append(b); }); return g; }
    function follow(r,m){ css(); var g=rec(m.id).rg, f=got(m.id);
      if(g){ var st=stage(m.id); r.append(card(row(el('b','','Renewal Checklist'),C.pill(st[0],st[1])),line('Tap an item to mark it done or not done'),chips(m)));
        var d=card(el('b','','Dates From The List')); [['Interview',g.iv],['Checklist And Forms',g.docs],['Documents And Fees To RO',g.pay],['Late Fee From',g.lf],['Late Fee Till',g.lt],['Final Deadline',g.last]].forEach(function(x){ d.append(row(el('span','',x[0]),el('b','',fd(x[1])))); }); r.append(d);
        var link=linkFor(m), k=el('div','tk-two'); [['remind','Pending Reminder'],['fee','Fee Details'],['form','Form Link']].forEach(function(x){ var b=btn(x[1],function(){ kind=x[0]; edit=null; again(); },kind===x[0]?'tk-on':''); b.setAttribute('aria-pressed',kind===x[0]); k.append(b); });
        r.append(head('WhatsApp Message'),k); box(r,m,link);
        if(!H.limited&&!ready&&loaded===S.sid) r.append(card(el('b','','Form Link Needs One Setup Step'),line('Run the Renewal Link script once in Supabase. Until then, messages go without a link.'))); }
      var c=card(el('b','','Forms From Member'),line(f?'Received on '+fd(C.iso(new Date(f.at))):'Nothing received yet.'));
      if(f){ var has=signed(f); if(has.rf1) c.append(btn('Open Renewal Form - 1',function(){ C.openCase(m,'rf1',f); })); if(has.rf2) c.append(btn('Open Renewal Form - 2',function(){ C.openCase(m,'rf2',f); }));
        if(f.rf1&&f.rf1._bni) c.append(line('BNI\u2019s Online Application Form: member says it is submitted')); }
      c.append(btn('Check Again',function(){ load(true); })); if(!H.limited) r.append(c); }

    return { got:got, upload:upload, list:list, follow:follow, load:load, check:check, checking:function(){ return !!page; }, reset:function(){ page=null; loaded=''; } };
  };
})();
