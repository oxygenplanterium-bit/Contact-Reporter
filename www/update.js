/* Android app only: tells people with an older installed app to update. Switched on by the number in apk.json. */
(function(){
  var C=window.Capacitor;
  if(!C||!C.isNativePlatform||!C.isNativePlatform()||C.getPlatform()!=='android'||window.crPreview) return;
  var APK='https://github.com/oxygenplanterium-bit/Contact-Reporter/releases/download/latest/ContactReporter.apk';
  var have=Number((/CRApk\/(\d+)/.exec(navigator.userAgent)||[])[1]||1);
  function el(t,css,text){ var e=document.createElement(t); e.style.cssText=css; if(text) e.textContent=text; return e; }
  function waiting(){ try{ return JSON.parse(localStorage.getItem('crOutbox')||'[]').length; }catch(e){ return 0; } }
  var box=null;
  function close(){ if(box) box.remove(); box=null; try{ sessionStorage.setItem('crUpdLater','1'); }catch(e){} }
  function card(title){
    if(box) box.remove();
    /* a modal dialog sits above any other window the app has open */
    box=el('dialog','border:0;padding:0;background:transparent;width:calc(100% - 36px);max-width:420px;max-height:92vh;overflow:auto'); box.id='updBox'; box.setAttribute('aria-label',title);
    box.addEventListener('cancel',function(e){ e.preventDefault(); close(); });
    var c=el('div','background:#fff;color:#14251b;border-radius:20px;padding:20px;display:flex;flex-direction:column;gap:12px;text-align:center');
    c.append(el('b','font-size:1.25rem;color:#1f4d36',title)); box.append(c); document.body.append(box); box.showModal(); return c; }
  function line(c,text,css){ var p=el('div','font-size:.95rem;line-height:1.45;'+(css||''),text); c.append(p); return p; }
  function button(c,text,main,fn){ var b=el('button','font:inherit;font-weight:700;border-radius:12px;min-height:46px;cursor:pointer;'+(main?'background:#1f4d36;color:#f4ebd0;border:0':'background:#fff;color:#1f4d36;border:1.5px solid #1f4d36'),text); b.type='button'; b.addEventListener('click',fn); c.append(b); return b; }
  function step(c,n,text){ var r=el('div','display:flex;gap:10px;text-align:left;align-items:center'); r.append(el('span','flex:none;width:28px;height:28px;border-radius:50%;background:#f4ebd0;color:#1f4d36;font-weight:700;display:flex;align-items:center;justify-content:center',String(n)),el('span','',text)); c.append(r); }
  function steps(){
    var c=card('Update In 3 Steps');
    step(c,1,'Tap Download New App'); step(c,2,'Remove the old app'); step(c,3,'Open the downloaded file, install and sign in');
    line(c,'Keep your phone number and password ready.');
    var n=waiting();
    if(n){ line(c,n+(n===1?' entry is':' entries are')+' still on this phone only. Connect to the internet and wait until everything is synced before you remove the app.','color:#a32d2d;font-weight:700'); }
    else line(c,'All your data is synced. Nothing will be lost.','color:#2E8B57;font-weight:700');
    if(n) button(c,'Check Again',true,steps); else button(c,'Download New App',true,function(){ location.href=APK; });
    button(c,'Later',false,close); }
  function inApp(){
    var P=C.Plugins&&C.Plugins.AppUpdate, c=card('New Update Available'); line(c,'Tap Update Now. Android asks you to confirm. Nothing to remove.');
    var msg=line(c,'');
    var go=button(c,'Update Now',true,function(){
      if(!P){ location.href=APK; return; }
      go.disabled=true; msg.textContent='Downloading the update...';
      P.install().then(function(){ msg.textContent='Tap Update on the Android screen.'; go.disabled=false; },function(e){ go.disabled=false;
        msg.textContent=/permission/.test(String(e&&e.message||e))?'Allow this app to install updates, come back, and tap Update Now again.':'Could not download. Check your internet and try again.'; }); });
    button(c,'Later',false,close); }
  function first(){ var c=card('New Update Available'); line(c,'Update the app to get the new features and new look.'); button(c,'Update Now',true,steps); button(c,'Later',false,close); }
  setTimeout(function(){
    try{ if(sessionStorage.getItem('crUpdLater')) return; }catch(e){}
    fetch('apk.json?_='+Date.now(),{cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){ if(Number(j.v)>have) (have<2?first:inApp)(); }).catch(function(){});
  },2500);
})();
