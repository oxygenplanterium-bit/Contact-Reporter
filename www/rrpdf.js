/* Read a PDF's text back into paragraphs, using the form's known wording to rejoin lines that the PDF broke. */
(function(){
function key(t){return (String(t).toLowerCase().replace(/[’']/g,'').match(/[\p{L}\p{N}]+/gu)||[]).join('')}
function strip(t){var p;do{p=t;t=t.replace(/^(\(\s*(\d{1,2}|[a-j])\s*\)|\d{1,2}\s*\.(?!\d)|[a-j]\s*[\.\)](?!\w))\s*/i,'')}while(t!==p);return t}
function unrate(t){return t.replace(/^\s*(?:[1-5]\s+){4}[1-5](?!\d)\s*/,'').replace(/\s*(?<!\d)(?:[1-5]\s+){4}[1-5]\s*$/,'')}
function clean(t){return strip(t.replace(/_{3,}/g,'______').replace(/\s+/g,' ').trim())}
var NUM=/^\s*(\(\s*(\d{1,2}|[a-j])\s*\)|\d{1,2}\s*\.(?!\d)|[a-j]\s*[\.\)](?!\w)|[\u2022\u25cf\u25aa\uf0b7\uf0a7\uf0fc\u2713])/i;
async function segments(buf,lib){
  var pdf=await lib.getDocument({data:new Uint8Array(buf.slice(0)),useSystemFonts:true}).promise,out=[];
  for(var n=1;n<=pdf.numPages;n++){
    var page=await pdf.getPage(n),vp=page.getViewport({scale:1}),items=(await page.getTextContent()).items.filter(function(i){return i.str&&i.str.trim()});
    var rows=[];
    items.forEach(function(i){var y=i.transform[5],r=rows.filter(function(r){return Math.abs(r.y-y)<3.5})[0];if(!r)rows.push(r={y:y,it:[]});r.it.push(i)});
    rows.sort(function(a,b){return b.y-a.y});
    rows.forEach(function(r){
      r.it.sort(function(a,b){return a.transform[4]-b.transform[4]});
      var s=null;
      r.it.forEach(function(i){
        var x=i.transform[4],h=i.height||10,gap=s?x-s.end:0;
        if(!s||gap>h*2.2){out.push(s={t:i.str,x:x,end:x+i.width,y:r.y,h:h,page:n,w:vp.width,ph:vp.height})}
        else{s.t+=(gap>h*0.16&&!/\s$/.test(s.t)&&!/^\s/.test(i.str)?' ':'')+i.str;s.end=x+i.width}
      });
    });
  }
  return out;
}
async function lines(buf,lib,base){
  var seg=await segments(buf,lib);
  if(seg.map(function(s){return s.t}).join('').replace(/\W/g,'').length<40) throw new Error('picture');
  seg.forEach(function(s){s.t=unrate(s.t)});seg=seg.filter(function(s){return s.t.trim()});
  var known={};(base||[]).forEach(function(b){known[key(b)]=b});
  /* page headers, footers and page numbers */
  var rep={};seg.forEach(function(s){var k=key(s.t).replace(/\d+/g,'');(rep[k]=rep[k]||{})[s.page]=1});
  seg=seg.filter(function(s){var edge=s.y<s.ph*0.07||s.y>s.ph*0.93,k=key(s.t).replace(/\d+/g,'');return known[key(clean(s.t))]||!edge||(Object.keys(rep[k]).length<2&&!/^\s*(page\s*)?\d+(\s*(of|\/)\s*\d+)?\s*$/i.test(s.t))});
  var right={};seg.forEach(function(s){right[s.page]=Math.max(right[s.page]||0,s.end)});
  var out=[],open=null,i=0;
  while(i<seg.length){
    var hit=0,joined='';
    for(var k=1;k<=8&&i+k<=seg.length;k++){joined+=' '+seg[i+k-1].t;var t=clean(joined);if(!known[key(t)])t=t.replace(/^[1-5]\s+/,'');var c=key(t);if(c&&known[c]){hit=k;break}}
    if(hit){var one='';for(var j=0;j<hit;j++)one+=' '+seg[i+j].t;one=clean(one);out.push(known[key(one)]?one:one.replace(/^[1-5]\s+/,''));i+=hit;open=null;continue}
    var s=seg[i++],prev=open&&open.last;
    var wraps=prev&&!NUM.test(s.t)&&s.page-prev.page<=1&&prev.end>right[prev.page]-Math.max(60,prev.w*0.12)&&!/[?:!]\s*$/.test(prev.t)&&(s.page!==prev.page||prev.y-s.y<prev.h*2.4);
    if(wraps){out[open.at]=clean(out[open.at]+' '+s.t);open.last=s}
    else{out.push(clean(s.t));open={at:out.length-1,last:s}}
  }
  return out.filter(function(t){return t.length>2&&!/^[\W_\d]+$/.test(t)});
}
/* lines that only moved are not changes */
function settle(changes,base,now){
  var B={},N={};base.forEach(function(t){B[key(t)]=1});now.forEach(function(t){N[key(t)]=1});
  var all=key(now.join(' ')),was=key(base.join(' '));
  /* one heading that the PDF printed on two lines */
  var drop=[];
  changes.forEach(function(c){
    if(c.type==='added'||drop.indexOf(c)>=0)return;
    var want=key(c.old),got=c.type==='changed'?key(c.text):'',used=[];
    changes.forEach(function(a){if(a.type==='added'&&drop.indexOf(a)<0&&key(a.text)&&want.indexOf(got+key(a.text))===0){got+=key(a.text);used.push(a)}});
    if(used.length&&got===want){drop.push(c);drop.push.apply(drop,used)}
  });
  var out=changes.filter(function(c){return drop.indexOf(c)<0}).filter(function(c){
    if(c.type==='added')return !(B[key(c.text)]||(key(c.text).length>12&&was.indexOf(key(c.text))>=0));
    if(c.type==='removed')return !(N[key(c.old)]||(key(c.old).length>12&&all.indexOf(key(c.old))>=0));
    return key(c.old)!==key(c.text);
  });
  out.kept=changes.kept;return out;
}
window.RRPdf={lines:lines,settle:settle};
})();
