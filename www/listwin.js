/* One window for every drop-down list, styled like the Member Picker: title, search, one name per line, Cancel. */
(function(){
  if(window.listWin) return;
  var st=document.createElement('style'); st.textContent='select:not([multiple]){pointer-events:none}'; document.head.append(st);
  function el(t,css,text){ var e=document.createElement(t); if(css) e.style.cssText=css; if(text!==undefined&&text!==null) e.textContent=text; return e; }
  var LINE='var(--line,#d9dee5)';
  /* items: {label, on, off, pick(), side (an extra button at the end of the line)} */
  window.listWin=function(title,items){
    var old=document.getElementById('dlgList'); if(old){ if(old.open) return; old.remove(); }
    var d=el('dialog','margin-top:calc(env(safe-area-inset-top,0px) + 10px);margin-bottom:auto'); d.id='dlgList';
    var b=el('div'); b.className='dbody';
    var h=el('h2',document.documentElement.classList.contains('hd10')?'':'background:var(--navy,#1F4D36);color:#F4EBD0;border-radius:10px;padding:8px 12px',title);
    var q=el('input','width:100%;box-sizing:border-box;min-height:52px;font-size:16px'); q.type='search'; q.placeholder='Search'; q.setAttribute('aria-label','Search'); q.autocomplete='off';
    var ls=el('div','max-height:42vh;overflow:auto;margin-top:8px');
    function done(){ if(d.open) d.close(); d.remove(); }
    function draw(){ ls.textContent=''; var t=q.value.trim().toLowerCase(), n=0;
      items.forEach(function(it){ if(t&&String(it.label).toLowerCase().indexOf(t)<0) return; n++;
        var r=el('div','display:flex;align-items:center;gap:8px;border-top:1px solid '+LINE);
        var go=el('div','flex:1;min-width:0;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 4px;min-height:44px;box-sizing:border-box;cursor:pointer;overflow-wrap:anywhere'+(it.on?';font-weight:700':'')+(it.off?';opacity:.45':'')); go.tabIndex=0; go.setAttribute('role','button'); if(it.on) go.setAttribute('aria-current','true');
        go.append(el('span','',it.label),el('span','flex:none',it.on?'\u2713':''));
        var choose=function(){ if(it.off) return; done(); it.pick(); };
        go.addEventListener('click',choose); go.addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); choose(); } });
        r.append(go); if(it.side){ it.side.addEventListener('click',done); r.append(it.side); } ls.append(r); });
      if(!n) ls.append(el('p','opacity:.7','Nothing found')); }
    q.addEventListener('input',draw); draw();
    var c=el('button','width:100%;margin-top:10px','Cancel'); c.type='button'; c.className='btn'; c.addEventListener('click',done);
    b.append(h,q,ls,c); d.append(b); document.body.append(d);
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
    window.listWin(titleOf(sel),Array.prototype.filter.call(sel.options,function(o){ return !o.hidden; }).map(function(o){
      return {label:o.textContent.replace(/^Viewing as: /,''),on:o.value===sel.value,off:o.disabled,pick:function(){ sel.value=o.value; sel.dispatchEvent(new Event('change',{bubbles:true})); }}; }));
  },true);
})();
