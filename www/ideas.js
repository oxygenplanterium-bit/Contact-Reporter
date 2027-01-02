/* Growth Tracker: ideas to get more visitors, business, one-to-ones, referrals and non-BNI contacts.
   Kept under main.x of the chapter's tracker record, so no new database rule is needed. */
window.GrowthIdeas=(function(){
  var sub='', nc='', st={};
  function kit(K){
    var el=K.el, add=K.add, card=K.card, btn=K.btn, line=K.line, row=K.row, who=K.who, x=(K.main().x)||{}, ms=K.members();
    var month=K.today().slice(0,7);
    function tc(s){ return String(s).trim().replace(/(^|[\s(\-])([a-z])/g,function(a,b,c){ return b+c.toUpperCase(); }); }
    function nm(id){ var m=ms.filter(function(m){ return m.id===id; })[0]; return m?m.n:'Former Member'; }
    function put(p,msg){ try{ document.activeElement.blur(); }catch(e){} return K.save('main',{x:p},msg); }
    function at(path,v){ var o={},c=o; path.forEach(function(k,i){ c[k]=i===path.length-1?v:{}; c=c[k]; }); return o; }
    var no=0; function box(t,sub2){ return card(el('b','','Idea '+(++no)+': '+t),sub2?line(sub2):null); }
    function txt(key,ph,num){ var i=K.input(st[key]||'','text',ph); i.placeholder=ph; if(num) i.inputMode=num; i.oninput=function(){ st[key]=i.value; }; return i; }
    function pick(key,label,skip){ var l=ms.filter(function(m){ return m.id!==skip; }); if(!l.some(function(m){ return m.id===st[key]; })) st[key]=l[0]?l[0].id:'';
      return K.field(label,K.select(l.map(function(m){ return [m.id,m.n]; }),st[key],function(v){ st[key]=v; K.draw(); },label)); }
    /* adds to this week's figures, which the Growth Tracker and Summary already total */
    function week(list){ var d=K.date(), w=K.weekOf(d), p={}; list.forEach(function(a){ var id=a[0], f=a[1]; p[id]=p[id]||{}; p[id][f]=(p[id][f]!==undefined?p[id][f]:((w[id]||{})[f]||0))+a[2]; }); return K.save('w-'+d,p); }
    /* with a member, member id or phone number, open that person's chat; otherwise WhatsApp asks who to send to */
    function wa(t,to){ var m=ms.filter(function(q){ return q.id===to; })[0]||to; var ph=m&&typeof m==='object'?m.ph:m; if(K.ten(ph)) K.waTo(ph,t); else K.wa(t); }
    function progress(c,label,a,t){ c.append(K.bar(label,a,t)); }

    /* ---- 20 non-BNI contacts ---- */
    function contacts(r){ var all=x.nc||{}, count=function(id){ return Object.keys(all[id]||{}).length; }, total=ms.reduce(function(a,m){ return a+count(m.id); },0);
      r.append(K.tiles([[total,'Contacts Collected'],[ms.length*20,'Target'],[ms.filter(function(m){ return count(m.id)>=20; }).length,'Members At 20']]));
      function clean(rows){ var have={}, inb={}; Object.keys(all).forEach(function(k){ Object.keys(all[k]||{}).forEach(function(i){ have[all[k][i].p]=1; }); }); ms.forEach(function(q){ inb[K.ten(q.ph)]=1; });
        var p={}, ok=0, skip=0; rows.forEach(function(a){ var n2=tc(a[0]||''), ph=K.ten(a[1]); if(!n2||!ph||inb[ph]||have[ph]){ skip++; return; } have[ph]=1; p[K.newId()+ok]={n:n2,p:ph,b:tc(a[2]||'')}; ok++; }); return {p:p,ok:ok,skip:skip}; }
      function keep(id,rows){ var c2=clean(rows), msg=c2.ok+' Added'+(c2.skip?', '+c2.skip+' Skipped (Repeat, In BNI Or No 10 Digit Phone)':''); if(!c2.ok){ K.toast(msg); return; } put(at(['nc',id],c2.p),msg); }

      var v=box('Pick Straight From Their Phone Contacts','The member selects people in the phone instead of typing. On iPhone: in Contacts, select them, share as a file, then upload it here.');
      v.append(pick('vf','Contacts Of'));
      var fi=el('input','tk-in'); fi.type='file'; fi.accept='.vcf,text/vcard'; fi.setAttribute('aria-label','Upload contact file');
      fi.onchange=function(){ var f=fi.files[0]; if(!f) return; var rd=new FileReader(); rd.onload=function(){ var rows=String(rd.result).split(/END:VCARD/i).map(function(c3){ var n3=/^FN[^:]*:(.*)$/mi.exec(c3), t3=/^(?:item\d+\.)?TEL[^:]*:(.*)$/mi.exec(c3), o3=/^ORG[^:]*:([^;\r\n]*)/mi.exec(c3); return n3&&t3?[n3[1].trim(),t3[1],o3?o3[1].trim():'']:null; }).filter(Boolean); keep(st.vf,rows); }; rd.readAsText(f); };
      v.append(K.field('Upload Contact File (.vcf)',fi));
      if(navigator.contacts&&navigator.contacts.select) v.append(btn('Pick From Phone Contacts',function(){ navigator.contacts.select(['name','tel'],{multiple:true}).then(function(a){ keep(st.vf,a.map(function(q){ return [(q.name||[])[0],(q.tel||[])[0],'']; })); }).catch(function(){ K.toast('Could Not Open Contacts'); }); })); r.append(v);

      var j=box('Memory Joggers','Members get stuck after five names. A category list helps them recall more.'), cl=['Doctor','Chartered Accountant','Builder','School Principal','Jeweller','Caterer','Insurance Agent','Travel Agent','Factory Owner','Lawyer','Gym Owner','Car Dealer','Electrician','Photographer','Hotel Owner','Tailor','Pharmacist','Transporter','Florist','Printer'];
      add(j,pick('mj','Send To'),line(cl.join(' \u00B7 ')),btn('Send The 20 Categories',function(){ wa('Dear '+nm(st.mj)+',\nWhom do you know in each of these? Send Name and Phone.\n'+cl.map(function(q,i){ return (i+1)+'. '+q; }).join('\n'),st.mj); })); r.append(j);

      var wk=box('5 Contacts A Week','Four small steps are easier than 20 at once.'); ms.forEach(function(m){ var n=count(m.id), step=Math.min(4,Math.floor(n/5));
        wk.append(row(who(m.n,step>=4?'All Four Weeks Done':'Week '+(step+1)+': '+((step+1)*5-n)+' To Go'),btn('Remind',function(){ wa('Dear '+m.n+', this week please send '+Math.max(0,(step+1)*5-n)+' non-BNI contacts. You have sent '+n+' of 20.',m); }))); }); r.append(wk);

      var c=box('Leaderboard And Recognition','The highest senders are on top. Tap a name to see or add contacts.'); ms.slice().sort(function(p,q){ return count(q.id)-count(p.id); }).forEach(function(m){ var n=count(m.id), open=nc===m.id;
        var h=K.tap(row(who(m.n,n>=20?'\uD83C\uDFC6 Complete':(20-n)+' Still Needed'),el('b','',n+' / 20 '+(open?'\u25BE':'\u25B8'))),function(){ nc=open?'':m.id; st.ncn=st.ncp=st.ncb=st.ncm=''; K.draw(); }); h.setAttribute('aria-expanded',open); c.append(h); progress(c,'',Math.min(n,20),20);
        if(!open) return;
        c.append(btn('Ask '+m.n+' On WhatsApp',function(){ wa('Dear '+m.n+',\nPlease share 20 contacts who are not in BNI. We can invite them as visitors and help each other with business.\n\nSend each as: Name, Phone Number, Business Name\n\nReceived So Far: '+n+' Of 20',m); }));
        var list=all[m.id]||{};
        var save=function(rows){ var have={}, inb={}; Object.keys(all).forEach(function(k){ Object.keys(all[k]||{}).forEach(function(i){ have[all[k][i].p]=1; }); }); ms.forEach(function(q){ inb[K.ten(q.ph)]=1; });
          var p={}, ok=0, dup=0, mem=0, bad=0; rows.forEach(function(a){ var n2=tc(a[0]||''), ph=K.ten(a[1]); if(!n2||!ph){ bad++; return; } if(inb[ph]){ mem++; return; } if(have[ph]){ dup++; return; } have[ph]=1; p[K.newId()+ok]={n:n2,p:ph,b:tc(a[2]||'')}; ok++; });
          var msg=ok+' Added'+(dup?', '+dup+' Already In List':'')+(mem?', '+mem+' Already In BNI':'')+(bad?', '+bad+' Without Name Or 10 Digit Phone':'');
          if(!ok){ K.toast(msg); return; } st.ncn=st.ncp=st.ncb=st.ncm=''; put(at(['nc',m.id],p),msg); };
        add(c,K.field('Name',txt('ncn','Name')),K.field('Phone Number',txt('ncp','10 Digit Phone','tel')),K.field('Business Name (Optional)',txt('ncb','Business Name')),
          btn('Add Contact',function(){ save([[st.ncn,st.ncp,st.ncb]]); },'primary'));
        var ta=el('textarea','tk-in'); ta.rows=3; ta.placeholder='Or paste many, one per line:\nName, Phone, Business'; ta.setAttribute('aria-label','Paste many contacts'); ta.value=st.ncm||''; ta.oninput=function(){ st.ncm=ta.value; };
        add(c,ta,btn('Add Pasted List',function(){ save(String(st.ncm||'').split('\n').filter(function(s){ return s.trim(); }).map(function(s){ return s.split(/[,\t]/); })); }));
        Object.keys(list).forEach(function(k,i){ var q=list[k]; c.append(row(who((i+1)+'. '+q.n,q.p+(q.b?' \u00B7 '+q.b:'')),btn(q.inv?'\u2713 Invited':'Invite',function(){ wa('Dear '+q.n+', you are invited as a visitor to our BNI chapter meeting. Shall I book your place?\n\n'+m.n,q.p); put(at(['nc',m.id,k,'inv'],1)); })),
          btn('Remove '+q.n,function(){ if(window.confirm('Remove '+q.n+'?')) put(at(['nc',m.id,k],null),'Removed'); })); }); });
      c.append(btn('Announce Top 3 On WhatsApp',function(){ wa('Top Contact Senders\n'+ms.slice().sort(function(p,q){ return count(q.id)-count(p.id); }).slice(0,3).map(function(m,i){ return (i+1)+'. '+m.n+': '+count(m.id); }).join('\n')); }));
      r.append(c);
      r.append(K.share('Non-BNI Contacts',ms.map(function(m){ return [m.n,count(m.id)+' of 20']; }))); }

    /* ---- business ---- */
    function business(r){ var T=K.totals(1);
      var a=box('Record Closed Business','Adds to this week\u2019s figures and thanks the giver.');
      add(a,pick('bg','Who Gave The Business?'),pick('br','Who Received It?',st.bg),K.field('Amount (\u20B9)',txt('amt','Amount In Rupees','numeric')),btn('Record And Thank',async function(){ var n=K.num(st.amt); if(!n){ K.toast('Enter An Amount'); return; } var g=st.bg, got=st.br; st.amt=''; if(await week([[got,'b',n]])){ await window.FocusWeek.record(K,'biz',{by:g,to:got,amt:n}); wa('Thank you '+nm(g)+'! '+nm(got)+' closed business of '+K.money(n)+' through you.',g); } },'primary')); r.append(a);
      var g=box('Monthly Business Goal','Last one month against each member\u2019s own goal.'); ms.forEach(function(m){ progress(g,m.n,T[m.id].b,(x.goal||{})[m.id]||100000); });
      add(g,pick('gm','Set Goal For'),K.field('Goal (\u20B9)',txt('goal','Goal In Rupees','numeric')),btn('Save Goal',function(){ var n=K.num(st.goal); if(!n){ K.toast('Enter A Goal'); return; } st.goal=''; put(at(['goal',st.gm],n),'Goal Saved'); })); r.append(g);
      var k=box('Business Needs Board','Write what a member needs. Pick who can help.'), asks=x.ask||{};
      add(k,pick('am','Who Is Asking?'),K.field('Needs',txt('need','Example: A Printing Vendor')),btn('Add Ask',function(){ var v=tc(st.need||''); if(!v){ K.toast('Write The Need'); return; } st.need=''; put(at(['ask',K.newId()],{m:st.am,t:v}),'Ask Added'); }));
      Object.keys(asks).forEach(function(i){ var q=asks[i]; k.append(row(who(nm(q.m)+' needs '+q.t,q.h?nm(q.h)+' will connect':'Open'),q.h?el('span','','\u2713'):K.select([['','I Can Connect']].concat(ms.filter(function(m){ return m.id!==q.m; }).map(function(m){ return [m.id,m.n]; })),'',function(v){ if(v) put(at(['ask',i,'h'],v),'Connected'); },'Who can help'))); }); r.append(k);
      var o=box('Offer Of The Week','One member gives a special offer that others can pass to their customers.'), off=x.offer||{};
      add(o,pick('ofm','Whose Offer?'),K.field('Offer',txt('oft','Example: 10% Off On Interiors')),btn('Save Offer',function(){ var v=String(st.oft||'').trim(); if(!v){ K.toast('Write The Offer'); return; } st.oft=''; put({offer:{m:st.ofm,t:v}},'Offer Saved'); }));
      if(off.t) add(o,line(nm(off.m)+': '+off.t),btn('Share The Offer',function(){ wa('Offer Of The Week\n'+nm(off.m)+': '+off.t+'\nPlease pass it to your customers.'); })); r.append(o);
      var tp=box('Top Business Givers','Members who brought the most business in the last month.'); ms.slice().sort(function(p,q){ return T[q.id].b-T[p.id].b; }).slice(0,3).forEach(function(p,i){ tp.append(row(el('span','',(i+1)+'. '+p.n),el('b','',K.money(T[p.id].b)))); }); r.append(tp); }

    /* ---- one-to-ones ---- */
    function key(a,b){ return a<b?a+'~'+b:b+'~'+a; }
    function oneToOnes(r){ var met=x.met||{}, used={};
      var a=box('This Week\u2019s Pairs','Members who have not met yet.'), n=0; ms.forEach(function(m){ if(used[m.id]) return; var o=ms.filter(function(q){ return q.id!==m.id&&!used[q.id]&&!met[key(m.id,q.id)]; })[0]; if(!o) return; used[m.id]=used[o.id]=1; n++;
        a.append(row(who(m.n+' + '+o.n,'Never Met'),btn('Send',function(){ wa('Dear '+m.n+' and '+o.n+',\nPlease fix your One-To-One this week.'); }))); }); if(!n) a.append(line('Everyone has been paired.')); r.append(a);
      var s=box('One-To-One Sheet','Tick all three, then save.'), q=['I Know Their Ideal Client','I Know Whom To Introduce','We Fixed One Next Step']; add(s,pick('o1','Member'),pick('o2','Met With',st.o1));
      q.forEach(function(t,i){ s.append(row(el('span','',t),btn(st['t'+i]?'\u2713 Yes':'Tick',function(){ st['t'+i]=!st['t'+i]; K.draw(); },st['t'+i]?'tk-on':''))); });
      s.append(btn('Save One-To-One',async function(){ if(!(st.t0&&st.t1&&st.t2)){ K.toast('Tick All Three First'); return; } var i=st.o1, j=st.o2; st.t0=st.t1=st.t2=false; if(await week([[i,'o',1],[j,'o',1]])){ await window.FocusWeek.record(K,'oto',{by:i,to:j}); put(at(['met',key(i,j)],K.today()),'One-To-One Saved'); } },'primary')); r.append(s);
      var p=box('Member Map','\u2713 means already met.'); p.append(pick('mm','Show For')); ms.forEach(function(m){ if(m.id===st.mm) return; var d=met[key(st.mm,m.id)]; p.append(row(el('span','',m.n),el('b','',d?'\u2713 '+K.fd(d):'Not Yet'))); }); r.append(p);
      var T=K.totals(1), g=box('Four A Month For Everyone','One each week. Remind whoever is behind.'); ms.forEach(function(m){ progress(g,m.n,T[m.id].o,4); if(T[m.id].o<4) g.append(btn('Remind '+m.n,function(){ wa('Dear '+m.n+', you have done '+T[m.id].o+' of 4 One-To-Ones this month. Please fix the next one.',m); })); }); r.append(g);
      var f=box('Fix Date And Send Invite','Both members get the date, time and place in one message.'); add(f,pick('f1','Member'),pick('f2','Meets',st.f1),K.field('Date And Time',txt('fd','Example: Tuesday 11 AM')),K.field('Place',txt('fp','Example: Office Or Video Call')),
        btn('Send Invite',function(){ if(!st.fd){ K.toast('Write Date And Time'); return; } wa('One-To-One: '+nm(st.f1)+' and '+nm(st.f2)+'\nWhen: '+st.fd+'\nWhere: '+(st.fp||'To Be Decided')); },'primary')); r.append(f); }

    /* ---- referrals ---- */
    var STEPS=['Given','Contacted','Meeting','Business Done'];
    function referrals(r){ var refs=x.ref||{}, T=K.totals(1);
      var a=box('10 Second Referral Slip'); add(a,pick('rf','From'),pick('rt','To',st.rf),K.field('Person Referred',txt('lead','Name')),K.field('How Warm?',K.select([['Hot','Hot'],['Warm','Warm']],st.heat||'Hot',function(v){ st.heat=v; },'How warm')),
        btn('Send Referral',async function(){ var v=tc(st.lead||''); if(!v){ K.toast('Type A Name First'); return; } var f=st.rf, t=st.rt, h=st.heat||'Hot'; st.lead=''; if(await week([[f,'g',1],[t,'r',1]])){ await window.FocusWeek.record(K,'ref',{by:f,to:t,n:v,hot:h==='Hot'?1:0}); await put(at(['ref',K.newId()],{f:f,t:t,n:v,h:h,s:0}),'Referral Saved'); } },'primary')); r.append(a);
      var s=box('Referral Status','Tap the status to move it ahead.'); Object.keys(refs).reverse().forEach(function(i){ var q=refs[i]; s.append(row(who(q.n,nm(q.f)+' to '+nm(q.t)+' \u00B7 '+q.h),btn(STEPS[q.s]+(q.s<3?' \u203A':' \u2713'),function(){ if(q.s<3) put(at(['ref',i,'s'],q.s+1),'Updated'); }))); }); if(!Object.keys(refs).length) s.append(line('No referrals yet.')); r.append(s);
      var m=box('Monday: Whom Can You Help?','One message with three open asks, for the chapter group.'), asks=x.ask||{}, open=Object.keys(asks).filter(function(i){ return !asks[i].h; }).slice(0,3).map(function(i){ return nm(asks[i].m)+' needs '+asks[i].t; });
      open.forEach(function(t){ m.append(line(t)); }); m.append(open.length?btn('Send On WhatsApp',function(){ wa('Whom Can You Help This Week?\n\n'+open.join('\n')); }):line('Add asks under Business.')); r.append(m);
      var w=box('Star Givers','Most referrals given in the last month.'); ms.slice().sort(function(p,q){ return T[q.id].g-T[p.id].g; }).slice(0,3).forEach(function(p,i){ w.append(row(el('span','',['\uD83E\uDD47','\uD83E\uDD48','\uD83E\uDD49'][i]+' '+p.n),el('b','',T[p.id].g+' Referrals'))); }); r.append(w);
      var wd=K.weekOf(K.date()), q2=box('Two Referrals Every Week','This week, member by member.'); ms.forEach(function(p){ var n=(wd[p.id]||{}).g||0; progress(q2,p.n,n,2); if(n<2) q2.append(btn('Remind '+p.n,function(){ wa('Dear '+p.n+', you have given '+n+' of 2 referrals this week. Whom can you refer today?',p); })); }); r.append(q2); }

    /* ---- under Power Teams ---- */
    function teams(r){ var t=K.main().teams||{}, T=K.totals(1), cats=K.cats(), ids=Object.keys(t);
      if(!ids.length){ r.append(card(line('Add a power team in the Power Teams screen first.'))); return; }
      if(!t[st.team]) st.team=ids[0];
      var pickTeam=card(K.field('Ideas For Power Team',K.select(ids.map(function(i){ return [i,t[i].n]; }),st.team,function(v){ st.team=v; K.draw(); },'Power team'))); r.append(pickTeam);
      var id=st.team, mem=ms.filter(function(m){ return (t[id].m||{})[m.id]; }), seats=((x.seat||{})[id])||{};
      var a=box('Empty Seats','Categories this team still needs.'), have=mem.map(function(m){ return String(cats[K.ten(m.ph)]||'').toLowerCase(); });
      Object.keys(seats).forEach(function(k){ var n=seats[k]; if(have.indexOf(n.toLowerCase())>=0) return; a.append(row(who(n,'Empty Seat'),btn('Invite',function(){ wa('Our BNI chapter is looking for a good '+n+'. If you know one, please introduce us or bring them as a visitor.'); }))); });
      add(a,K.field('Add Wanted Category',txt('seat','Example: Interior Designer')),btn('Add Seat',function(){ var v=tc(st.seat||''); if(!v) return; st.seat=''; put(at(['seat',id,K.newId()],v),'Seat Added'); })); r.append(a);
      var g=box('Team Target Board','Referrals given in the last month.'); ids.forEach(function(i){ progress(g,t[i].n,ms.filter(function(m){ return (t[i].m||{})[m.id]; }).reduce(function(s,m){ return s+T[m.id].g; },0),(x.tt||{})[i]||10); });
      add(g,K.field('Target For '+t[id].n,txt('tt','Referrals Per Month','numeric')),btn('Save Target',function(){ var n=K.num(st.tt); if(!n) return; st.tt=''; put(at(['tt',id],n),'Target Saved'); })); r.append(g);
      var q=box('Monthly Power Team Meet'), done=(((x.ag||{})[month])||{})[id]||{}; ['Share One Dream Client Each','Name 3 People You Can Introduce','Plan One Joint Offer','Fix The Next Meet Date'].forEach(function(s,i){ q.append(row(el('span','',s),btn(done['a'+i]?'\u2713 Done':'Mark',function(){ put(at(['ag',month,id,'a'+i],done['a'+i]?null:1)); },done['a'+i]?'tk-on':''))); });
      q.append(btn('Send Agenda On WhatsApp',function(){ wa(t[id].n+' Power Team Meet\n1. Share One Dream Client Each\n2. Name 3 People You Can Introduce\n3. Plan One Joint Offer\n4. Fix The Next Meet Date'); })); r.append(q);
      var ld=box('A Leader For Each Team','One person owns the meet and follows up.'), lead=(x.lead||{})[id];
      ld.append(row(el('span','','Leader'),K.select([['','Choose Leader']].concat(mem.map(function(m){ return [m.id,m.n]; })),lead||'',function(v){ put(at(['lead',id],v||null),'Leader Saved'); },'Team leader')));
      if(lead) ld.append(btn('Remind The Leader',function(){ wa('Dear '+nm(lead)+', please fix this month\u2019s '+t[id].n+' Power Team meet.',lead); })); r.append(ld);
      var ch=box('Client Chain','The order in which one client needs your members. Each passes the client to the next.'), pos=(x.chain||{})[id]||{}, line2=mem.slice().sort(function(a,b){ return (pos[a.id]===undefined?99:pos[a.id])-(pos[b.id]===undefined?99:pos[b.id]); });
      line2.forEach(function(m,i){ ch.append(row(who((i+1)+'. '+m.n,cats[K.ten(m.ph)]),i?btn('Move Up',function(){ var o2=line2.map(function(q){ return q.id; }); o2.splice(i-1,0,o2.splice(i,1)[0]); var p={}; o2.forEach(function(k,j){ p[k]=j; }); put(at(['chain',id],p)); }):el('span','','Starts'))); });
      ch.append(btn('Send The Chain',function(){ wa(t[id].n+' Client Chain\n'+line2.map(function(m){ return m.n; }).join(' \u2192 ')+'\nWhen you get a client, introduce the next person.'); })); r.append(ch); }

    /* ---- under Visitor Tracker ---- */
    function visitors(r){ var vs=K.visitors(), cnt=function(id){ return vs.filter(function(v){ return v.by===id&&v.d.slice(0,7)===month; }).length; };
      var a=box('Every Member Invites Two','This month, counted from Attendance and Focus Week. Top inviters first.'); ms.slice().sort(function(p,q){ return cnt(q.id)-cnt(p.id); }).forEach(function(m){ progress(a,m.n+(cnt(m.id)>=2?' \uD83C\uDFC6':''),cnt(m.id),2); }); r.append(a);
      var w=box('One-Tap WhatsApp Invite'); add(w,K.field('Category Needed',txt('cat','Example: Photographer')),btn('Send Invite',function(){ wa('Hello,\nOur BNI chapter is looking for a good '+(tc(st.cat||'')||'business owner')+'. Would you like to join us as a visitor at our next meeting?'); },'primary')); r.append(w);
      var k=box('Wanted List: "I Know Someone"'), seat=x.seat||{}, know=x.know||{}, n=0; add(k,pick('ik','I Am')); Object.keys(seat).forEach(function(i){ Object.keys(seat[i]).forEach(function(s){ n++; var who2=know[s]; k.append(row(who(seat[i][s],who2?nm(who2)+' knows someone':'Open'),btn(who2?'\u2713':'I Know Someone',function(){ put(at(['know',s],st.ik),'Noted'); },who2?'tk-on':''))); }); }); if(!n) k.append(line('Add wanted categories under Growth Tools, Power Teams.')); r.append(k);
      var vd=box('Monthly Visitor Day','One fixed day when everyone brings a guest.'), day1=x.vday||'', di=K.input(day1,'date','Visitor day'); di.onchange=function(){ if(di.value) put({vday:di.value},'Date Saved'); };
      vd.append(K.field('Visitor Day',di)); if(day1) add(vd,line(K.fd(day1)+' \u00B7 Every member brings one guest'),btn('Announce On WhatsApp',function(){ wa('Visitor Day: '+K.fd(day1)+'\nEvery member, please bring at least one guest.'); })); r.append(vd);
      var fu=box('Follow Up Until They Join','Visitors who have not joined, with the inviting member.'), sts=K.main().vs||{}, left=vs.filter(function(v){ return sts[v.id]!=='Joined'&&sts[v.id]!=='Not Joining'; });
      left.forEach(function(v){ fu.append(row(who(v.v.n,'Invited by '+nm(v.by)),btn('Follow Up',function(){ wa('Dear '+nm(v.by)+', please follow up with your visitor '+v.v.n+' this week.',v.by); }))); }); if(!left.length) fu.append(line('No visitors waiting.')); r.append(fu); }

    return { contacts:contacts, business:business, one:oneToOnes, ref:referrals, teams:teams, visitors:visitors };
  }
  var MENU=[['teams','Power Teams','Seats, targets, meets, leader, client chain'],['visitors','Visitors','Invites, Visitor Day, follow-up'],['contacts','20 Non-BNI Contacts','Collect and track every member\u2019s list'],['ref','Referrals','Referral slip, status, weekly target'],['one','One-To-Ones','Pairs, sheet, member map, invites'],['business','Business','Closed business, goals, needs, offers']];
  return {
    /* Growth Tools: one list, one tool open at a time */
    show:function(r,K){ var k=kit(K), m=MENU.filter(function(q){ return q[0]===sub; })[0];
      if(!m){ var c=K.card(K.el('b','','Choose A Tool')); MENU.forEach(function(q){ c.append(K.tap(K.row(K.who(q[1],q[2]),K.el('span','','\u25B8')),function(){ sub=q[0]; K.draw(); try{ window.scrollTo(0,0); }catch(e){} })); }); r.append(c); return; }
      r.append(K.btn('\u2039 All Growth Tools',function(){ sub=''; K.draw(); })); r.append(K.head(m[1])); k[m[0]](r); } };
})();
