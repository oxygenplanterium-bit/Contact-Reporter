/* Dance Card screens. Everything is kept on the phone first and sent to the database when there is internet. */
(function(){
  var A=window.dcApi;
  var SECTIONS=[
    ['Business',[['name','Name'],['phone','Phone Number'],['biz','Business Name'],['prof','Profession'],['loc','Location'],['yrs','Years In Business'],['prev','Previous Types Of Jobs',1]]],
    ['Personal',[['spouse','Spouse'],['children','Children'],['pets','Animals'],['hobbies','Hobbies',1],['activities','Activities Of Interest',1],['city','City Of Residence And How Long',1]]],
    ['About Me',[['desire','My Burning Desire',1],['secret','Something No One Knows About Me',1],['key','My Key To Success',1]]],
    ['GAINS',[['goals','Goals',1],['acc','Accomplishments',1],['int','Interests',1],['net','Networks',1],['skills','Skills',1]]],
    ['Customers And Contacts',[['cust','My Top Customers',1],['have','I Have (One Per Line)',1],['want','I Want (One Per Line)',1],['top3','Top 3 Contact Spheres I Want',1]]]];
  var CAN_HIDE=['phone','spouse','children','pets','city','secret','cust'];
  var IDEAS=[['Fill Once, Share Anytime','Send your card on WhatsApp before any meeting.','card'],['Smart Matches','What you want, paired with who has it.','match'],['Meeting Ready In 30 Seconds','Common ground and what to ask before a one-to-one.','members'],['Never Forget A Follow-Up','Notes and next steps stay with each meeting.','meet'],['Find Anyone Fast','Search a skill, business or hobby.','members'],['My Weekly Ask','One clear ask that members can act on.','match'],['Ready-Made Introduction','A 30 or 60 second intro from your card.','card'],['Card Strength Meter','A fuller card brings better matches.','card'],['Who Have I Not Met?','Members still waiting for a one-to-one.','meet'],['Value Of Every Meeting','Referrals and business that came from meetings.','meet']];
  var TABS=[['home','Home'],['card','My Card'],['members','Members'],['match','Matches'],['meet','Meetings']];
  var S={tab:'home',view:null,q:'',len:30,waiting:[],err:'',busy:false}, D=null, u=null, tt;

  function el(t,c,x){ var e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; }
  function add(p){ for(var i=1;i<arguments.length;i++) if(arguments[i]) p.append(arguments[i]); return p; }
  function card(){ return add.apply(null,[el('div','card')].concat([].slice.call(arguments))); }
  function btn(t,f,c){ var b=el('button','btn'+(c?' '+c:''),t); b.type='button'; b.onclick=f; return b; }
  function link(t,href,c){ var a=el('a','btn'+(c?' '+c:''),t); a.href=href; a.target='_blank'; a.rel='noopener'; return a; }
  function line(t){ return el('div','soft',t); }
  function who(a,b){ return add(el('div'),el('b','',a),line(b)); }
  function field(label,node){ return add(el('label'),el('span','',label),node); }
  function input(v,f,area,type){ var i=el(area?'textarea':'input'); if(area) i.rows=3; if(type) i.type=type; i.value=v||''; i.oninput=function(){ f(i.value); }; return i; }
  function lines(v){ return String(v||'').split('\n').map(function(s){ return s.trim(); }).filter(Boolean); }
  function low(s){ return String(s).toLowerCase(); }
  function tc(s){ return String(s).replace(/(^|[\s(\-])([a-z])/g,function(a,b,c){ return b+c.toUpperCase(); }); }
  function toast(t){ var x=document.getElementById('toast'); x.textContent=t; x.style.display='block'; clearTimeout(tt); tt=setTimeout(function(){ x.style.display='none'; },2500); }
  function go(t,v){ try{ document.activeElement.blur(); }catch(e){} S.tab=t; S.view=v||null; draw(); window.scrollTo(0,0); }
  function bar(v){ var b=el('div','bar'), i=el('i'); i.style.width=v+'%'; b.append(i); return b; }
  function wa(text,phone){ var d=String(phone||'').replace(/\D/g,''); if(d.length===10) d='91'+d; return 'https://wa.me/'+d+'?text='+encodeURIComponent(text); }
  function copy(t){ try{ navigator.clipboard.writeText(t).then(function(){ toast('Copied'); },function(){ toast('Press And Hold The Text To Copy'); }); }catch(e){ toast('Press And Hold The Text To Copy'); } }

  /* ---- the copy on the phone, and sync ---- */
  function key(){ return 'dcData|'+u.id; }
  function blank(){ var m=u.user_metadata||{}; return {card:{name:m.name||'',phone:String(m.phone||'').slice(-10),hide:['spouse','children','secret']},dirty:false,ok:null,members:[],meets:{},send:{},del:{}}; }
  function load(){ try{ D=JSON.parse(localStorage.getItem(key()))||blank(); }catch(e){ D=blank(); } }
  function keep(){ try{ localStorage.setItem(key(),JSON.stringify(D)); }catch(e){ toast('This Phone Is Out Of Space'); } }
  function pending(){ return (D.dirty?1:0)+Object.keys(D.send).length+Object.keys(D.del).length; }
  function status(){ var t=document.getElementById('syncT'), b=document.getElementById('syncB'); if(!D){ t.textContent=''; b.style.width='0'; return; } var n=pending();
    t.textContent=S.err?S.err:S.busy?'Syncing...':!navigator.onLine?'No Internet. Saved On This Phone':n?n+' Waiting To Sync':'All Data Synced \u2022 100%'; b.style.width=(S.err||n||S.busy)?'40%':'100%'; }
  var timer, again=false;
  function changed(){ keep(); status(); clearTimeout(timer); timer=setTimeout(sync,1500); }
  function typing(){ var a=document.activeElement; return !!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
  async function sync(){ if(!u||!navigator.onLine){ status(); return; } if(S.busy){ again=true; return; } S.busy=true; status(); var me=u.id, data=D;
    try{
      var mine=await A.mine(me);
      if(!mine){ await A.saveCard(me,data.card); data.dirty=false; mine=await A.mine(me); }
      else if(data.dirty){ if(data.ok===null){ var merged=Object.assign({},mine.data); Object.keys(data.card).forEach(function(k){ if(String(data.card[k]||'')) merged[k]=data.card[k]; }); data.card=merged; } var sent=JSON.stringify(data.card); await A.saveCard(me,data.card); if(JSON.stringify(data.card)===sent) data.dirty=false; }
      else if(mine.data&&!typing()) data.card=mine.data;
      data.ok=!!(mine&&mine.ok);
      for(var id in data.send){ if(data.meets[id]){ var s=JSON.stringify(data.meets[id]); await A.saveMeet(me,id,data.meets[id]); if(JSON.stringify(data.meets[id])!==s) continue; } delete data.send[id]; }
      for(var x in data.del){ await A.delMeet(x); delete data.del[x]; }
      var got=await A.meets(me); var m={}; got.forEach(function(q){ if(!data.del[q.id]) m[q.id]=q.data; }); for(var k in data.send) if(data.meets[k]) m[k]=data.meets[k]; data.meets=m;
      data.members=(await A.members()).map(function(q){ return Object.assign({},q.data,{uid:q.uid}); });
      S.waiting=A.isOwner(u)?await A.waiting():[];
      S.err='';
    }catch(e){ var msg=String((e&&e.message)||e); S.err=/dc_cards|dc_meets|dc_list|schema cache|does not exist/i.test(msg)?'Database Step Not Done Yet. Saved On This Phone':'Could Not Sync. Saved On This Phone'; }
    S.busy=false; if(u&&u.id===me){ keep(); status(); if(!typing()) draw(); }
    if(again){ again=false; sync(); } }
  window.addEventListener('online',sync); window.addEventListener('offline',status);
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) sync(); });

  /* ---- matching ---- */
  function hit(a,b){ a=low(a); b=low(b); return a===b||(a.length>3&&b.indexOf(a)>=0)||(b.length>3&&a.indexOf(b)>=0); }
  function match(o){ var me=D.card, has=lines(o.have).concat(lines(o.prof)), mine=lines(me.have).concat(lines(me.prof));
    return {get:lines(me.want).filter(function(w){ return has.some(function(h){ return hit(w,h); }); }),give:lines(o.want).filter(function(w){ return mine.some(function(h){ return hit(w,h); }); })}; }
  function common(o){ var out=[]; ['hobbies','net','int','city','activities'].forEach(function(k){ var mine=lines(D.card[k]).map(low); lines(o[k]).forEach(function(s){ if(mine.indexOf(low(s))>=0&&out.indexOf(s)<0) out.push(s); }); }); return out; }
  function strength(){ var n=0,t=0; SECTIONS.forEach(function(s){ s[1].forEach(function(f){ t++; if(String(D.card[f[0]]||'').trim()) n++; }); }); return Math.round(n/t*100); }
  function meetList(){ return Object.keys(D.meets).map(function(k){ return Object.assign({id:k},D.meets[k]); }).sort(function(a,b){ return (a.done?1:0)-(b.done?1:0)||(b.at||0)-(a.at||0); }); }
  function fix(o){ var id=u.id.slice(0,8)+'-'+Date.now().toString(36); D.meets[id]={w:o.name,to:o.uid,at:Date.now(),done:false}; D.send[id]=1; changed(); go('meet'); }

  function show(m,p){ SECTIONS.forEach(function(s){ var c=card(el('b','',s[0])), any=false; s[1].forEach(function(f){ var v=lines(p[f[0]]); if(!v.length) return; any=true; var d=add(el('div'),line(f[1])); if(f[0]==='have'||f[0]==='want') v.forEach(function(t){ d.append(el('span','tag',t)); }); else d.append(el('div','',v.join(', '))); c.append(d); }); if(any) m.append(c); }); }

  var V={
    home:function(m){
      if(D.ok===false) m.append(card(el('b','','Waiting For Approval'),line('Fill your card now. Other members appear once the owner approves you.')));
      if(A.isOwner(u)&&S.waiting.length){ var w=card(el('b','','New Members To Approve ('+S.waiting.length+')')); S.waiting.forEach(function(q){ w.append(add(el('div','row'),who(q.data.name||'New Member',q.data.phone||''),btn('Approve',function(){ A.approve(q.uid).then(function(){ toast('Approved'); sync(); },function(){ toast('Could Not Approve'); }); },'p'),btn('Remove',function(){ if(window.confirm('Remove '+(q.data.name||'this member')+'?')) A.remove(q.uid).then(sync,function(){ toast('Could Not Remove'); }); }))); }); m.append(w); }
      if(!window.matchMedia('(display-mode: standalone)').matches&&!window.Capacitor) m.append(card(el('b','','Install This App'),line('iPhone: open this page in Safari, tap Share, then Add To Home Screen.'),line('Android: download the app file below, or use Add To Home Screen in Chrome.'),link('Download Android App','https://github.com/oxygenplanterium-bit/Contact-Reporter/releases/download/dance-latest/DanceCard.apk')));
      var url='https://oxygenplanterium-bit.github.io/Contact-Reporter/dancecard.html';
      m.append(card(el('b','','Invite A Member'),link('Share Install Link On WhatsApp',wa('Install the Dance Card app and fill your card: '+url),'p')));
      m.append(el('h2','','What It Does For You'));
      IDEAS.forEach(function(q,i){ m.append(card(el('b','',(i+1)+'. '+q[0]),line(q[1]),btn('Open',function(){ go(q[2]); }))); });
      if(location.hash==='#lr') m.append(link('Back To Launch Reporter','./'));
      m.append(btn('Sign Out',function(){ if(pending()&&!window.confirm('Some changes are not synced yet. Sign out anyway?')) return; A.signOut().then(start); })); },
    card:function(m){ var c=D.card;
      if(S.view==='edit'){ m.append(btn('\u2039 Back To My Card',function(){ go('card'); }));
        SECTIONS.forEach(function(s){ var box=card(el('b','',s[0])); s[1].forEach(function(f){ box.append(field(f[1],input(c[f[0]],function(v){ c[f[0]]=v; D.dirty=true; changed(); },f[2])));
          if(CAN_HIDE.indexOf(f[0])>=0){ var hid=(c.hide||[]).indexOf(f[0])>=0; var b=btn(hid?'Hidden From Other Members':'Other Members Can See This',function(){ var h=(c.hide||[]).filter(function(k){ return k!==f[0]; }); if(!hid) h.push(f[0]); c.hide=h; D.dirty=true; changed(); var y=window.scrollY; draw(); window.scrollTo(0,y); }); box.append(b); } }); m.append(box); });
        m.append(btn('Save My Card',function(){ ['name','biz','prof','loc'].forEach(function(k){ if(c[k]) c[k]=tc(c[k]); }); D.dirty=true; changed(); go('card'); toast('Saved'); },'p')); return; }
      var p=strength(); m.append(card(el('b','','My Card Is '+p+'% Complete'),bar(p),line(p<100?'Fill the empty parts for better matches.':'Your card is complete.'),btn('Edit My Card',function(){ go('card','edit'); },'p'))); show(m,c);
      var text='*Dance Card: '+(c.name||'')+'*\n'+[c.prof,c.biz].filter(Boolean).join(', ')+'\n\n*I Have:* '+lines(c.have).join(', ')+'\n*I Want:* '+lines(c.want).join(', ')+'\n*Goals:* '+lines(c.goals).join(', ')+'\n\nSoftware Generated By Chirag Dand \uD83E\uDEB4\uD83E\uDEB4';
      m.append(card(el('b','','Share My Card'),el('div','pre',text),link('Send On WhatsApp',wa(text),'p'),btn('Copy',function(){ copy(text); })));
      var intro='Good morning. I am '+(c.name||'...')+(c.prof?', '+c.prof:'')+(c.biz?' from '+c.biz:'')+'.'+(S.len===60&&c.skills?' My skills are '+lines(c.skills).join(', ')+'.':'')+(S.len===60&&c.key?' My key to success: '+c.key+'.':'')+(c.ask?' This week I am looking for '+c.ask+'.':'')+' Thank you.';
      m.append(card(el('b','','My Introduction'),add(el('div','two'),btn('30 Seconds',function(){ S.len=30; draw(); },S.len===30?'p':''),btn('60 Seconds',function(){ S.len=60; draw(); },S.len===60?'p':'')),el('div','pre',intro),btn('Copy Introduction',function(){ copy(intro); }))); },
    members:function(m){
      if(S.view){ var o=D.members.filter(function(q){ return q.uid===S.view; })[0]; if(!o){ S.view=null; return V.members(m); }
        m.append(btn('\u2039 All Members',function(){ go('members'); })); var x=match(o), c=common(o);
        var top=card(el('b','','Before You Meet '+(o.name||'')),line('Common Ground: '+(c.join(', ')||'Ask about hobbies')),line('They Can Help You With: '+(x.get.join(', ')||'Ask who they know')),line('You Can Help Them With: '+(x.give.join(', ')||'Ask what they need')),el('b','','Ask These Three'),el('div','pre','1. Who is your ideal client?\n2. What is your biggest goal this year?\n3. Whom can I introduce you to this month?'),btn('Fix One-To-One',function(){ fix(o); },'p'));
        if(o.phone) add(top,link('WhatsApp',wa('Hello '+(o.name||'')+', can we fix a One-To-One?',o.phone)),link('Call','tel:'+o.phone)); m.append(top); show(m,o); return; }
      var list=el('div'); list.style.display='contents';
      function fill(){ list.textContent=''; var q=low(S.q); D.members.filter(function(o){ return !q||Object.keys(o).some(function(k){ return k!=='uid'&&low(o[k]).indexOf(q)>=0; }); }).sort(function(a,b){ return String(a.name).localeCompare(String(b.name)); }).forEach(function(o){ list.append(card(add(el('div','row'),who(o.name||'Member',[o.prof,o.loc].filter(Boolean).join(' \u00B7 ')),btn('Open',function(){ go('members',o.uid); })))); }); if(!list.firstChild) list.append(card(line(D.members.length?'No member found.':'No other members yet. Share the install link from Home.'))); }
      var i=input(S.q,function(v){ S.q=v; fill(); }); i.placeholder='Search Skill, Business Or Hobby'; i.setAttribute('aria-label','Search members'); fill(); add(m,i,list); },
    match:function(m){ var c=D.card;
      var i=input(c.ask,function(v){ c.ask=v; D.dirty=true; changed(); }); i.placeholder='Example: A Manufacturer Who Wants To Grow'; i.setAttribute('aria-label','My weekly ask');
      m.append(card(el('b','','My Weekly Ask'),i,btn('Copy Ask For The Group',function(){ copy('My Ask This Week: '+(c.ask||'')+'\n'+(c.name||'')+(c.prof?', '+c.prof:'')); })));
      var asks=D.members.filter(function(o){ return o.ask; }); if(asks.length){ var a=card(el('b','','Members Are Asking For')); asks.forEach(function(o){ a.append(add(el('div','row'),who(o.ask,o.name||''),btn('Open',function(){ go('members',o.uid); }))); }); m.append(a); }
      m.append(el('h2','','Your Best Matches')); var l=D.members.map(function(o){ var x=match(o); return {o:o,x:x,n:x.get.length+x.give.length}; }).filter(function(q){ return q.n; }).sort(function(p,q){ return q.n-p.n; });
      l.forEach(function(q){ var box=card(el('b','',[q.o.name,q.o.prof].filter(Boolean).join(' \u00B7 '))); if(q.x.get.length) box.append(line('Has What You Want: '+q.x.get.join(', '))); if(q.x.give.length) box.append(line('Wants What You Have: '+q.x.give.join(', '))); box.append(btn('Open Card',function(){ go('members',q.o.uid); })); m.append(box); });
      if(!l.length) m.append(card(line('Fill I Have and I Want on your card to see matches.'))); },
    meet:function(m){ var all=meetList(), held=all.filter(function(q){ return q.done; }), sum=function(k){ return held.reduce(function(a,q){ return a+(parseFloat(String(q[k]||'').replace(/[,\s]/g,''))||0); },0); };
      m.append(card(el('b','','What My Meetings Gave'),line(held.length+' Done \u00B7 '+sum('ref')+' Referrals \u00B7 \u20B9'+sum('biz').toLocaleString('en-IN')+' Business')));
      all.forEach(function(q){ var id=q.id, set=function(k,v){ D.meets[id][k]=v; D.send[id]=1; changed(); }; var box=card(el('b','',q.w+(q.done?' \u2713 Done':'')));
        [['d','Date And Time','datetime-local'],['note','What We Discussed'],['next','My Next Step'],['ref','Referrals From This Meeting'],['biz','Business From This Meeting (\u20B9)']].forEach(function(f){ var i=input(q[f[0]],function(v){ set(f[0],v); },0,f[2]); if(f[0]==='ref'||f[0]==='biz') i.inputMode='numeric'; box.append(field(f[1],i)); });
        add(box,btn(q.done?'Mark Not Done':'Mark Done',function(){ set('done',!q.done); draw(); },'p'),btn('Delete',function(){ if(!window.confirm('Delete this meeting?')) return; delete D.meets[id]; delete D.send[id]; D.del[id]=1; changed(); draw(); })); m.append(box); });
      var left=D.members.filter(function(o){ return !all.some(function(q){ return q.to===o.uid; }); }); var n=card(el('b','','Not Yet Met ('+left.length+')')); left.forEach(function(o){ n.append(add(el('div','row'),who(o.name||'Member',o.prof||''),btn('Open',function(){ go('members',o.uid); }))); }); m.append(n); } };

  /* ---- sign in ---- */
  function signIn(m){ var f={n:'',w:'',p:''}, isNew=!!S.isNew, name=input('',function(v){ f.n=v; }), ph=input('',function(v){ f.w=v; }), pw=input('',function(v){ f.p=v; },0,'password');
    ph.autocapitalize='none'; ph.autocomplete='username'; pw.autocomplete=isNew?'new-password':'current-password';
    var msg=line(''); var c=card(el('b','',isNew?'Create Your Account':'Sign In'),isNew?field('Your Name',name):null,field('Phone Number',ph),field('Password',pw),msg,
      btn(isNew?'Create Account':'Sign In',async function(){ if(!A.phoneOk(f.w)){ msg.textContent='Enter your 10 digit phone number.'; return; } if(f.p.length<6){ msg.textContent='Password needs 6 characters or more.'; return; } if(isNew&&!f.n.trim()){ msg.textContent='Enter your name.'; return; }
        msg.textContent='Please wait...'; try{ var r=isNew?await A.signUp(f.w,f.p,tc(f.n.trim())):await A.signIn(f.w,f.p); if(r.error){ msg.textContent=/already/i.test(r.error.message)?'This number has an account. Sign in instead.':/invalid/i.test(r.error.message)?'Wrong phone number or password.':r.error.message; return; } start(); }catch(e){ msg.textContent='Check your internet and try again.'; } },'p'),
      btn(isNew?'I Already Have An Account':'New Here? Create Account',function(){ S.isNew=!isNew; draw(); }),line('Use the same phone number and password as Launch Reporter, if you have one.'));
    m.append(c); }

  function draw(){ var m=document.getElementById('m'), t=document.getElementById('tabs'); m.textContent=''; t.textContent='';
    if(!u){ signIn(m); status(); return; }
    TABS.forEach(function(q){ var b=el('button','',q[1]); b.type='button'; if(q[0]===S.tab) b.setAttribute('aria-current','page'); b.onclick=function(){ go(q[0]); sync(); }; t.append(b); }); V[S.tab](m); status(); }
  function start(){ u=A.user(); D=null; S.tab='home'; S.view=null; S.err=''; S.waiting=[]; if(u) load(); draw(); if(u) sync(); }
  start();
})();
