/* One window for every drop-down list, styled like the Member Picker: title, search, one name per line, Cancel. */
(function(){
  if(window.listWin) return;
  var st=document.createElement('style'); st.textContent='select:not([multiple]){pointer-events:none}'; document.head.append(st);
  /* The phone's own drop-down must never open (on iPhone it showed as a grey pop-up over our window). "inert" keeps the
     select looking and working the same, but it cannot be touched or focused; a label around it is pointed away from it,
     so tapping the label cannot open it either. */
  function guard(s){ if(s.multiple) return; if(!s.inert) s.inert=true; var l=s.closest('label'); if(l&&l.htmlFor!=='nopick') l.htmlFor='nopick';
    if(s.id) Array.prototype.forEach.call(document.querySelectorAll('label[for="'+s.id+'"]'),function(x){ x.htmlFor='nopick'; }); }
  function guardAll(n){ if(n.nodeType!==1) return; if(n.tagName==='SELECT') guard(n); Array.prototype.forEach.call(n.querySelectorAll('select'),guard); }
  new MutationObserver(function(list){ list.forEach(function(m){ Array.prototype.forEach.call(m.addedNodes,guardAll); }); }).observe(document.documentElement,{childList:true,subtree:true});
  guardAll(document.documentElement);
  function el(t,css,text){ var e=document.createElement(t); if(css) e.style.cssText=css; if(text!==undefined&&text!==null) e.textContent=text; return e; }
  var LINE='var(--line,#d9dee5)';
  /* items: {label, sub, on, off, pick(), side (an extra button at the end of the line)} or {head:true, label}
     tabs (optional): [[name, items]] shown as buttons in one row; first is the one to open, onTab(i) is told of a change */
  window.listWin=function(title,items,tabs,first,onTab){
    var tab=first||0; if(tabs) items=tabs[tab][1];
    var old=document.getElementById('dlgList'); if(old){ if(old.open) return; old.remove(); }
    var d=el('dialog','margin-top:calc(env(safe-area-inset-top,0px) + 10px);margin-bottom:auto'); d.id='dlgList';
    var b=el('div'); b.className='dbody';
    var h=el('h2',document.documentElement.classList.contains('hd10')?'':'background:var(--navy,#1F4D36);color:#F4EBD0;border-radius:10px;padding:8px 12px',title);
    var q=el('input','width:100%;box-sizing:border-box;min-height:52px;font-size:16px'); q.type='search'; q.placeholder='Search'; q.setAttribute('aria-label','Search'); q.autocomplete='off';
    var ls=el('div','max-height:42vh;overflow:auto;margin-top:8px');
    function done(){ if(d.open) d.close(); d.remove(); }
    function draw(){ ls.textContent=''; var t=q.value.trim().toLowerCase(), n=0;
      items.forEach(function(it,ix){
        if(it.head){ for(var k=ix+1;k<items.length&&!items[k].head;k++){ if(!t||String(items[k].label).toLowerCase().indexOf(t)>=0){ ls.append(el('div','background:#F4EBD0;color:#1F4D36;font-weight:800;font-size:.85rem;border-radius:8px;padding:6px 10px;margin:6px 0 2px',it.label)); break; } } return; }
        if(t&&String(it.label).toLowerCase().indexOf(t)<0) return; n++;
        var r=el('div','display:flex;align-items:center;gap:8px;border-top:1px solid '+LINE);
        var go=el('div','flex:1;min-width:0;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 4px;min-height:44px;box-sizing:border-box;cursor:pointer;overflow-wrap:anywhere'+(it.on?';font-weight:700':'')+(it.off?';opacity:.45':'')); go.tabIndex=0; go.setAttribute('role','button'); if(it.on) go.setAttribute('aria-current','true');
        go.append(el('span','min-width:0',it.label),el('span','flex:0 1 auto;max-width:55%;font-size:.76rem;font-weight:400;text-align:right;opacity:.75',(it.sub||'')+(it.on?'  \u2713':'')));
        var choose=function(){ if(it.off) return; done(); it.pick(); };
        go.addEventListener('click',choose); go.addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); choose(); } });
        r.append(go); if(it.side){ it.side.addEventListener('click',done); r.append(it.side); } ls.append(r); });
      if(!n) ls.append(el('p','opacity:.7','Nothing found')); }
    var tb=el('div','display:grid;grid-template-columns:1fr 1.3fr 1fr;gap:6px;margin-bottom:8px');
    function paintTabs(){ tb.textContent=''; tabs.forEach(function(x,i){ var on=i===tab, k=el('button','min-height:42px;border-radius:10px;font:inherit;font-weight:700;font-size:.86rem;padding:6px 2px;border:1.5px solid #1F4D36;'+(on?'background:#1F4D36;color:#fff':'background:#fff;color:#1F4D36'),x[0]); k.type='button'; k.setAttribute('aria-pressed',String(on)); k.addEventListener('click',function(){ tab=i; items=x[1]; if(onTab) onTab(i); paintTabs(); draw(); ls.scrollTop=0; }); tb.append(k); }); }
    if(tabs) paintTabs();
    q.addEventListener('input',draw); draw();
    var c=el('button','width:100%;margin-top:10px','Cancel'); c.type='button'; c.className='btn'; c.addEventListener('click',done);
    if(tabs) b.append(h,tb,q,ls,c); else b.append(h,q,ls,c); d.append(b); document.body.append(d);
    d.addEventListener('click',function(e){ if(e.target===d) done(); });
    d.addEventListener('close',function(){ d.remove(); });
    d.showModal();
    /* the keyboard opens only when the person taps Search */
    setTimeout(function(){ if(document.activeElement===q) q.blur(); var on=ls.querySelector('[aria-current]'); if(on) ls.scrollTop=Math.max(0,on.parentNode.offsetTop-ls.offsetTop-60); },0);
  };
  function titleOf(sel){ var t=sel.getAttribute('aria-label')||'', lb=sel.closest('label'); if(!t&&lb){ var sp=lb.querySelector('span'); t=sp?sp.textContent:''; } return t||'Choose'; }
  document.addEventListener('click',function(e){
    if(e.target&&e.target.closest&&e.target.closest('#dlgList')) return;
    var all=document.querySelectorAll('select'), sel=null, i, r;
    if(e.target&&e.target.tagName==='SELECT') sel=e.target;
    for(i=0;i<all.length&&!sel;i++){ r=all[i].getBoundingClientRect(); if(r.width>0&&r.height>0&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom&&all[i].parentElement&&all[i].parentElement.contains(e.target)) sel=all[i]; }
    if(!sel||sel.disabled||sel.multiple||!sel.options.length) return;
    e.preventDefault(); e.stopPropagation();
    if(sel.openList){ sel.openList(); return; }
    window.listWin(titleOf(sel),Array.prototype.filter.call(sel.options,function(o){ return !o.hidden; }).map(function(o){
      return {label:o.textContent.replace(/^Viewing as: /,''),on:o.value===sel.value,off:o.disabled,pick:function(){ sel.value=o.value; sel.dispatchEvent(new Event('change',{bubbles:true})); }}; }));
  },true);
})();
