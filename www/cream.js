/* Every button with a cream background carries a forest green border, on every screen, in light and dark. */
(function(){
  var CREAM='rgb(244, 235, 208)', SEL='button,input[type=button],input[type=submit],input[type=reset],a,summary,[role=button],label.btn', t=0;
  function paint(){
    t=0;
    Array.prototype.forEach.call(document.querySelectorAll(SEL),function(el){
      var cream=getComputedStyle(el).backgroundColor===CREAM, has=el.hasAttribute('data-cream');
      if(cream){
        if(has&&el.style.getPropertyPriority('border-top-color')==='important'&&el.style.borderTopWidth==='2px') return;
        if(!has) el.setAttribute('data-cream',el.style.border||'');
        el.style.setProperty('border','2px solid #1F4D36','important');
      } else if(has&&!(el.getAnimations&&el.getAnimations().length)){ el.style.removeProperty('border'); var was=el.getAttribute('data-cream'); if(was) el.style.border=was; el.removeAttribute('data-cream'); }
    });
  }
  function soon(){ if(!t) t=setTimeout(paint,30); }
  /* screen changes are painted at once, before the phone draws them, so the border never shows late */
  new MutationObserver(paint).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','aria-pressed','aria-selected','aria-expanded','data-theme','disabled','hidden','open']});
  document.addEventListener('transitionend',soon,true);
  document.addEventListener('pointerup',function(){ setTimeout(soon,200); },true);
  window.addEventListener('load',soon);
  try{ matchMedia('(prefers-color-scheme: dark)').addEventListener('change',soon); }catch(e){}
  soon();
})();
/* Every text box, drop-down and date or time box carries a forest green border, on every screen. */
(function(){
  var s=document.createElement('style');
  s.textContent='html body :is(input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=button]):not([type=submit]):not([type=reset]):not([type=color]):not([type=hidden]),select,textarea):not(#_a):not(#_b):not(#_c):not(#_d):not(#_e):not(#_f){border:2px solid #1F4D36!important}';
  (document.head||document.documentElement).appendChild(s);
})();
