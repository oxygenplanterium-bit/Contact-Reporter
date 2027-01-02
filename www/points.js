/* Focus Week points for Power Teams. Kept under main.x.fw of the chapter's tracker record. */
window.FocusWeek=(function(){
  var area='vis', st={};
  var CATS=['Chartered Accountant','Interior Designer','Real Estate','Architect','Builder','Insurance','Digital Marketing','Travel','Printing','Caterer','Photographer','Lawyer','Solar','IT Services','Event Planner'];
  var AREAS=[['vis','Visitors'],['ref','Referrals'],['biz','Business'],['oto','One-To-Ones'],['sb','Scoreboard']];
  var NAMES={vis:'Visitors',ref:'Referrals',biz:'Business',oto:'One-To-Ones'}, DEF={vis:10,ref:10,biz:10,oto:5};
  var PLAN=['List 5 Names Each','Call The Names','Send Invites','Confirm Who Is Coming','Welcome Every Visitor'];
  function plusD(k,n){ var q=k.split('-'), d=new Date(+q[0],+q[1]-1,+q[2]+n); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
  function orderOf(teams,fw){ var o=fw.order||{}; return Object.keys(teams).sort(function(a,b){ return (o[a]===undefined?99:o[a])-(o[b]===undefined?99:o[b])||String(teams[a].n).localeCompare(String(teams[b].n)); }); }
  function main(r,K){
    var el=K.el, add=K.add, card=K.card, btn=K.btn, line=K.line, row=K.row, who=K.who, ms=K.members(), x=(K.main().x)||{}, fw=x.fw||{}, teams=K.main().teams||{}, ids=Object.keys(teams), cats=K.cats(), AV=K.visitors();
    if(!ids.length){ r.append(card(line('Add a power team in the Power Teams tab first.'))); return; }
    var cycle=fw.start||K.today();
    function plus(k,n){ var q=k.split('-'), d=new Date(+q[0],+q[1]-1,+q[2]+n); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
    var order=ids.slice().sort(function(a,b){ var o=fw.order||{}; return (o[a]===undefined?99:o[a])-(o[b]===undefined?99:o[b])||String(teams[a].n).localeCompare(String(teams[b].n)); });
    var nowW=0; order.forEach(function(t,i){ if(plus(cycle,7*i)<=K.today()) nowW=i; });
    var wk=st.wk===undefined||st.wk>=order.length?nowW:st.wk, start=plus(cycle,7*wk), focus=order[wk];
    function lead(t){ return ((x.lead||{})[t])||''; }
    function on(a,i){ return !!(((fw.on||{})[a]||{})['p'+i]); }
    function N(a){ return (fw.n||{})[a]||DEF[a]; }
    function nm(id){ var m=ms.filter(function(m){ return m.id===id; })[0]; return m?m.n:'Former Member'; }
    function tc(s){ return String(s).trim().replace(/(^|[\s(\-])([a-z])/g,function(a,b,c){ return b+c.toUpperCase(); }); }
    function teamOf(t){ return ms.filter(function(m){ return (teams[t].m||{})[m.id]; }); }
    function at(path,v){ var o={},c=o; path.forEach(function(k,i){ c[k]=i===path.length-1?v:{}; c=c[k]; }); return o; }
    function put(path,v,msg){ try{ document.activeElement.blur(); }catch(e){} return K.save('main',{x:{fw:at(path,v)}},msg); }
    function log(t,a,d){ return Object.assign({},((((fw.log||{})[d||start]||{})[t])||{})[a]||{}); }
    function list(o){ return Object.keys(o).map(function(k){ return Object.assign({id:k},o[k]); }); }
    function txt(k,ph,mode){ var i=K.input(st[k]||'','text',ph); i.placeholder=ph; if(mode) i.inputMode=mode; i.oninput=function(){ st[k]=i.value; }; return i; }
    function pick(k,label,from,skip){ var l=from.filter(function(m){ return m.id!==skip; }); if(!l.some(function(m){ return m.id===st[k]; })) st[k]=l[0]?l[0].id:'';
      return K.field(label,K.select(l.map(function(m){ return [m.id,m.n]; }),st[k],function(v){ st[k]=v; K.draw(); },label)); }
    function tick(k,label){ var b=btn((st[k]?'\u2713 ':'\u2610 ')+label,function(){ st[k]=!st[k]; K.draw(); },st[k]?'tk-on':''); b.setAttribute('aria-pressed',!!st[k]); return b; }
    function goal(t,a){ var size=teamOf(t).length||1; return (fw.goal||{})[a]||(a==='vis'?size:a==='ref'?size*3:size*2); }

    /* ---- scoring: the core rules first, then only the plays the coordinators switched on ---- */
    function score(t,a,d){ d=d||start; var n=N(a), team=teamOf(t), inT={}; team.forEach(function(m){ inT[m.id]=1; });
      var e=list(log(t,a,d)).filter(function(q){ return inT[q.by]; }), parts={}, by={}, all=0;
      if(a==='vis'){ var typed={}; e.forEach(function(q){ typed[String(q.n).toLowerCase()]=1; }); var last=plus(d,6);
        AV.forEach(function(v){ if(!v.fw&&inT[v.by]&&v.d>=d&&v.d<=last&&!typed[String(v.v.n).toLowerCase()]) e.push({id:v.id,by:v.by,n:v.v.n,cat:v.v.b||'',att:1}); });
        var sts=K.main().vs||{}; e.forEach(function(q){ if(sts[q.id]==='Joined') q.ind=1; }); }
      function give(label,pts,who){ if(!pts) return; parts[label]=(parts[label]||0)+pts; all+=pts; (who||[]).forEach(function(i){ by[i]=(by[i]||0)+pts/who.length; }); }
      var active={}, met={}; e.forEach(function(q){ active[q.by]=1; if(a==='oto'){ var g=[q.by,q.to,q.third].filter(function(i){ return i&&inT[i]; }); g.forEach(function(i){ active[i]=1; g.forEach(function(j){ if(i!==j) (met[i]=met[i]||{})[j]=1; }); }); } });
      var inTeam=function(q){ return [q.by,q.to,q.third].filter(function(i){ return i&&inT[i]; }); };
      if(a==='vis'){ var top=(fw.cats||CATS.join('\n')).toLowerCase().split(/\n|,/).map(function(s){ return s.trim(); });
        e.forEach(function(q){ give('Visitors Brought',n,[q.by]); if(top.indexOf(String(q.cat||'').toLowerCase())>=0) give('From Top 15 Category',n,[q.by]); if(q.ind) give('Inducted As Member',n,[q.by]); }); }
      if(a==='ref') e.forEach(function(q){ give('Referrals Given',n,[q.by]); });
      if(a==='biz') e.forEach(function(q){ give('Business Deals',n,[q.by]); });
      if(a==='oto') e.forEach(function(q){ give('One-To-Ones Done',n,inTeam(q)); });
      var every=team.length>0&&team.every(function(m){ return active[m.id]; });
      if(every){ var base=all; give('2X: Every Member Took Part',base); Object.keys(by).forEach(function(i){ by[i]*=2; }); }
      if(a==='vis'){ var seats=Object.keys(((x.seat||{})[t])||{}).map(function(k){ return String(x.seat[t][k]).toLowerCase(); });
        if(on(a,0)&&e.length>=goal(t,a)) give('Team Goal Unlocked',5*n);
        e.forEach(function(q){ if(on(a,1)&&q.early) give('Early Bird',n,[q.by]); if(on(a,2)&&seats.indexOf(String(q.cat||'').toLowerCase())>=0) give('Empty Seat Filled',2*n,[q.by]); if(on(a,3)&&q.buddy) give('Buddy Invite',n,[q.by,q.buddy]); });
        if(on(a,4)) Object.keys((((fw.plan||{})[d]||{})[t])||{}).forEach(function(){ give('Day Plan Done',n); }); }
      if(a==='ref'){ var got={}; e.forEach(function(q){ if(inT[q.to]) got[q.to]=1;
          if(on(a,0)&&q.hot) give('Hot Referral',n,[q.by]); if(on(a,1)&&inT[q.to]) give('Relay Inside Team',n,[q.by]); if(on(a,2)&&q.closed) give('Turned Into Business',3*n,[q.by]); if(on(a,3)&&q.dream) give('Dream Client Found',3*n,[q.by]); if(on(a,4)&&!inT[q.to]) give('Outside Reach',n,[q.by]); });
        if(on(a,1)&&team.length>1&&team.every(function(m){ return got[m.id]; })) give('Full Relay: Everyone Received',5*n); }
      if(a==='biz') e.forEach(function(q){ if(on(a,0)) give('Value Ladder',n*Math.floor((q.amt||0)/25000),[q.by]); if(on(a,1)&&q.first) give('First Deal With A Member',2*n,[q.by]); if(on(a,2)&&q.amt>=100000) give('Big Ticket',3*n,[q.by]); if(on(a,3)&&q.repeat) give('Repeat Customer',n,[q.by]); if(on(a,4)&&!inT[q.to]) give('Business Outside Team',n,[q.by]); });
      if(a==='oto'){ e.forEach(function(q){ if(on(a,1)&&q.third) give('Trio Meet',2*n,inTeam(q)); if(on(a,2)&&q.visit) give('Workplace Visit',n,inTeam(q)); if(on(a,3)&&q.born) give('Gave Birth To A Referral',2*n,inTeam(q)); if(on(a,4)&&!inT[q.to]) give('Step Outside',n,[q.by]); });
        if(on(a,0)) team.forEach(function(m){ if(team.length>1&&Object.keys(met[m.id]||{}).length>=team.length-1) give('Passport Complete',3*n,[m.id]); }); }
      return {all:all,parts:parts,by:by,count:e.length,list:e,every:every,missing:team.filter(function(m){ return !active[m.id]; })}; }
    function total(t,d){ return ['vis','ref','biz','oto'].reduce(function(s,a){ return s+score(t,a,d).all; },0); }

    /* ---- the focus week: one team, one week ---- */
    var end=plus(start,6), lv=order.map(function(t,i){ return score(t,'vis',plus(cycle,7*i)); }), seen=0, ind=0;
    lv.forEach(function(s){ seen+=s.count; ind+=s.list.filter(function(q){ return q.ind; }).length; });
    var team=teamOf(focus);
    r.append(card(el('b','','\uD83C\uDFAF Week '+(wk+1)+' Of '+order.length+': '+teams[focus].n+(wk===nowW?' (This Week)':'')),line(K.fd(start)+' to '+K.fd(end)+' \u00B7 Leader: '+(lead(focus)?nm(lead(focus)):'Not Chosen')+' \u00B7 '+team.length+' Members'),
      K.tiles([[total(focus),'Team Points'],[lv[wk].count,'Team Visitors'],[seen,'All Teams Visitors'],[ind,'Inducted']]),
      K.bar('Visitors This Round',seen,(fw.best||{}).vis||60),K.bar('Inducted This Round',ind,(fw.best||{}).ind||11)));
    var nav=el('div','tk-two'); AREAS.forEach(function(a){ nav.append(btn(a[1],function(){ area=a[0]; K.draw(); },area===a[0]?'tk-on':'')); }); r.append(nav);
    if(!team.length){ r.append(card(line('This team has no members yet.'))); return; }

    if(area==='sb'){ var sch=card(el('b','','Focus Week Schedule'),line('Tap a week to open it.'));
      order.forEach(function(t,i){ var d=plus(cycle,7*i); sch.append(K.tap(row(who('Week '+(i+1)+': '+teams[t].n,K.fd(d)+' \u00B7 '+lv[i].count+' Visitors'+(i===nowW?' \u00B7 Now':'')),el('b','',String(total(t,d)))),function(){ st.wk=i; area='vis'; K.draw(); })); }); r.append(sch);
      var rank=card(el('b','','\uD83C\uDFC6 Team Leaderboard')); order.map(function(t,i){ return {t:t,p:total(t,plus(cycle,7*i))}; }).sort(function(a,b){ return b.p-a.p; }).forEach(function(q,i){ rank.append(row(el('span','',(i+1)+'. '+teams[q.t].n),el('b','',String(q.p)))); }); r.append(rank);
      var mp={}; ['vis','ref','biz','oto'].forEach(function(a){ var b=score(focus,a).by; Object.keys(b).forEach(function(i){ mp[i]=(mp[i]||0)+b[i]; }); });
      var mem=card(el('b','','Member Points: '+teams[focus].n)); team.slice().sort(function(a,b){ return (mp[b.id]||0)-(mp[a.id]||0); }).forEach(function(m,i){ mem.append(row(el('span','',(i+1)+'. '+m.n+(m.id===lead(focus)?' (Leader)':'')),el('b','',String(Math.round(mp[m.id]||0))))); }); r.append(mem);
      r.append(card(btn('Announce Scores On WhatsApp',function(){ K.wa('Focus Week: '+teams[focus].n+'\nPoints: '+total(focus)+'\n'+team.map(function(m){ return m.n+': '+Math.round(mp[m.id]||0); }).join('\n')); },'primary')));
      var setw=card(el('b','','\u2699 Schedule, By Growth Coordinators'));
      var di=K.input(cycle,'date','Round starts'); di.onchange=function(){ if(di.value){ st.wk=undefined; put(['start'],di.value,'Date Saved'); } };
      add(setw,K.field('Round Starts On',di),K.field('Team For Week '+(wk+1),K.select(order.map(function(t){ return [t,teams[t].n]; }),focus,function(v){ var o=order.slice(), j=o.indexOf(v); if(total(focus,start)||total(v,plus(cycle,7*j))){ K.toast('Entries Already Added. This Week Cannot Be Changed'); K.draw(); return; } o[j]=o[wk]; o[wk]=v; var p={}; o.forEach(function(t,i){ p[t]=i; }); put(['order'],p,'Team Selected'); },'Team for this week')),
        K.field('Leader Of '+teams[focus].n,K.select([['','Choose Leader']].concat(team.map(function(m){ return [m.id,m.n]; })),lead(focus),function(v){ var o={lead:{}}; o.lead[focus]=v||null; K.save('main',{x:o},'Leader Saved'); },'Team leader')),
        K.field('Visitors Target For The Round',txt('bv',String((fw.best||{}).vis||60),'numeric')),K.field('Induction Target For The Round',txt('bi',String((fw.best||{}).ind||11),'numeric')),
        btn('Save Round Targets',function(){ var v=K.num(st.bv), i=K.num(st.bi); if(!v&&!i){ K.toast('Enter A Target'); return; } var o={}; if(v) o.vis=v; if(i) o.ind=i; st.bv=st.bi=''; put(['best'],o,'Saved'); },'primary'));
      r.append(setw); r.append(K.share('Focus Week '+teams[focus].n,[['Team Points',total(focus)]].concat(team.map(function(m){ return [m.n,Math.round(mp[m.id]||0)]; })))); return; }

    var a=area, n=N(a), s=score(focus,a);
    var two=card(el('b','',s.every?'\uD83C\uDF89 2X Unlocked':'2X: '+(team.length-s.missing.length)+' Of '+team.length+' Members Have Taken Part'),K.bar('Every Member At Least 1',team.length-s.missing.length,team.length));
    if(!s.every) add(two,line('Still Needed: '+s.missing.map(function(m){ return m.n; }).join(', ')),btn('Remind Them On WhatsApp',function(){ K.wa(teams[focus].n+' Focus Week\nFor 2X points every member needs at least 1.\nStill waiting for: '+s.missing.map(function(m){ return m.n; }).join(', ')); }));
    r.append(two);
    var goalC=card(el('b','',NAMES[a]+' Goal'),K.bar('Team Goal',s.count,goal(focus,a)),line(s.count>=goal(focus,a)?'\uD83C\uDF89 Goal Reached':(goal(focus,a)-s.count)+' more to reach the goal'),
      btn('Cheer The Team On WhatsApp',function(){ K.wa(teams[focus].n+' Focus Week\n'+NAMES[a]+': '+s.count+' Of '+goal(focus,a)+'\nPoints: '+s.all+'\nDays Left Till '+K.fd(end)+'. Let us do this!'); })); r.append(goalC);
    var pts=card(el('b','',NAMES[a]+' Points: '+s.all)); Object.keys(s.parts).forEach(function(k){ pts.append(row(el('span','',k),el('b','',String(s.parts[k])))); }); if(!s.all) pts.append(line('No points yet.')); r.append(pts);

    /* the first entry fixes the round and the team order, so nothing moves later */
    async function save(entry,msg){ var id=K.newId(), t=K.today(), day=t>=start&&t<=end?t:(start<t?start:t), o={log:{}};
      entry.d=day; o.log[start]={}; o.log[start][focus]={}; o.log[start][focus][a]={}; o.log[start][focus][a][id]=entry;
      if(!fw.start) o.start=cycle; if(!fw.order||fw.order[focus]===undefined){ o.order={}; order.forEach(function(q,i){ o.order[q]=i; }); }
      try{ document.activeElement.blur(); }catch(e){} if(!(await K.save('main',{x:{fw:o}},msg))) return;
      var wd=t>=start&&t<=end?K.date():day, w=K.weekOf(wd), p={}, up=function(i,f,n){ p[i]=p[i]||{}; p[i][f]=((w[i]||{})[f]||0)+n; };
      if(a==='ref'){ up(entry.by,'g',1); up(entry.to,'r',1); var rf={ref:{}}; rf.ref[id]={f:entry.by,t:entry.to,n:entry.n,h:entry.hot?'Hot':'Warm',s:0}; await K.save('main',{x:rf}); }
      if(a==='biz') up(entry.to,'b',entry.amt);
      if(a==='oto'){ [entry.by,entry.to,entry.third].filter(Boolean).forEach(function(i){ up(i,'o',1); }); var met={}; met[entry.by<entry.to?entry.by+'~'+entry.to:entry.to+'~'+entry.by]=day; await K.save('main',{x:{met:met}}); }
      if(Object.keys(p).length) await K.save('w-'+wd,p); }
    var f=card(el('b','','Add '+(a==='vis'?'A Visitor':a==='ref'?'A Referral':a==='biz'?'Closed Business':'A One-To-One')));
    if(a==='vis'){ add(f,pick('vby','Invited By',team),K.field('Visitor Name',txt('vn','Name')),K.field('Category',K.select([['','Choose Category']].concat((fw.cats||CATS.join('\n')).split(/\n|,/).map(function(c){ return c.trim(); }).filter(Boolean).map(function(c){ return [c,'\u2605 '+c]; })).concat([['Other','Other']]),st.vc||'',function(v){ st.vc=v; },'Category')),
        pick('vbud','Buddy (If Invited Together)',[{id:'',n:'No Buddy'}].concat(team),st.vby),tick('early','Confirmed 2 Days Early'),
        btn('Add Visitor',function(){ var v=tc(st.vn||''); if(!v){ K.toast('Write The Name'); return; } var e={by:st.vby,n:v,cat:st.vc||'Other',early:st.early?1:0,buddy:st.vbud||''}; st.vn=''; st.vc=''; st.early=false; st.vbud=''; save(e,'Points Added'); },'primary'));
      r.append(f); var vl=card(el('b','','Visitors This Week')); s.list.forEach(function(q){ vl.append(row(who(q.n,q.cat+' \u00B7 by '+nm(q.by)),btn(q.ind?'\u2713 Member':'Mark Inducted',function(){ var o={vs:{}}; o.vs[q.id]=q.ind?null:'Joined'; if(!q.att){ var l={}; l[start]={}; l[start][focus]={vis:{}}; l[start][focus].vis[q.id]={ind:q.ind?null:1}; o.x={fw:{log:l}}; } K.save('main',o,'Updated'); },q.ind?'tk-on':''))); }); if(!s.count) vl.append(line('None yet.')); r.append(vl); }
    if(a==='ref'){ add(f,pick('rby','From',team),pick('rto','To',ms,st.rby),K.field('Person Referred',txt('rn','Name')),tick('hot','Hot Referral'),tick('dream','It Is Their Dream Client'),
        btn('Add Referral',function(){ var v=tc(st.rn||''); if(!v){ K.toast('Write The Name'); return; } var e={by:st.rby,to:st.rto,n:v,hot:st.hot?1:0,dream:st.dream?1:0}; st.rn=''; st.hot=st.dream=false; save(e,'Points Added'); },'primary'));
      r.append(f); var rl=card(el('b','','Referrals This Week')); s.list.forEach(function(q){ rl.append(row(who(q.n,nm(q.by)+' \u2192 '+nm(q.to)+(q.hot?' \u00B7 Hot':'')),btn(q.closed?'\u2713 Business':'Mark Closed',function(){ put(['log',start,focus,'ref',q.id,'closed'],q.closed?null:1,'Updated'); },q.closed?'tk-on':''))); }); if(!s.count) rl.append(line('None yet.')); r.append(rl); }
    if(a==='biz'){ add(f,pick('bby','Business Given By',team),pick('bto','Received By',ms,st.bby),K.field('Amount (\u20B9)',txt('ba','Amount In Rupees','numeric')),tick('first','First Deal Between These Two'),tick('rep','Repeat Customer'),
        btn('Add Business',function(){ var v=K.num(st.ba); if(!v){ K.toast('Enter An Amount'); return; } var e={by:st.bby,to:st.bto,amt:v,first:st.first?1:0,repeat:st.rep?1:0}; st.ba=''; st.first=st.rep=false; save(e,'Points Added'); },'primary'));
      r.append(f); var bl=card(el('b','','Business This Week: '+K.money(s.list.reduce(function(t,q){ return t+(q.amt||0); },0)))); s.list.forEach(function(q){ bl.append(row(who(nm(q.by)+' \u2192 '+nm(q.to),q.repeat?'Repeat Customer':''),el('b','',K.money(q.amt)))); }); if(!s.count) bl.append(line('None yet.')); r.append(bl); }
    if(a==='oto'){ add(f,pick('oby','Team Member',team),pick('oto','Met With',ms,st.oby),pick('o3','Third Person (Trio)',[{id:'',n:'No Third Person'}].concat(ms.filter(function(m){ return m.id!==st.oby; })),st.oto),tick('visit','Met At Their Workplace'),tick('born','It Led To A Referral'),
        btn('Add One-To-One',function(){ var e={by:st.oby,to:st.oto,third:st.o3||'',visit:st.visit?1:0,born:st.born?1:0}; st.o3=''; st.visit=st.born=false; save(e,'Points Added'); },'primary'));
      r.append(f); var pp=card(el('b','','\uD83D\uDEC2 Team Passport'),line('A stamp for every team mate met this week.')); team.forEach(function(m){ var seen={}; s.list.forEach(function(q){ var g=[q.by,q.to,q.third]; if(g.indexOf(m.id)>=0) g.forEach(function(i){ seen[i]=1; }); });
        pp.append(row(el('span','',m.n),el('b','',team.filter(function(o){ return o.id!==m.id; }).map(function(o){ return seen[o.id]?'\u2705':'\u2B1C'; }).join(' ')))); }); r.append(pp); }

    /* ---- plays and strategies, switched on by the coordinators ---- */
    var IDEAS={vis:[['Team Goal Unlock','Reach the visitor goal: +'+5*n+' for the team.'],['Early Bird','Visitor confirmed 2 days early: +'+n+'.'],['Empty Seat Filled','Visitor from a category the team is missing: +'+2*n+'.'],['Buddy Invite','Two members invite one visitor together: +'+n+'. Helps shy members.'],['Five Day Plan','One small task a day: +'+n+' for each day done.']],
      ref:[['Hot Counts Double','A hot referral: +'+n+' extra.'],['Referral Relay','Passed inside the team: +'+n+'. Everyone receives one: +'+5*n+'.'],['Money On The Table','Referral becomes business: +'+3*n+'.'],['Dream Client Hunt','Find a team mate\u2019s dream client: +'+3*n+'.'],['Outside Reach','Referral to someone outside the team: +'+n+'.']],
      biz:[['Value Ladder','+'+n+' for every \u20B925,000 in a deal.'],['First Handshake','First deal between two members: +'+2*n+'.'],['Big Ticket','A deal of \u20B91,00,000 or more: +'+3*n+'.'],['Repeat Customer','Business from a repeat customer: +'+n+'.'],['Spread The Business','Business given outside the team: +'+n+'.']],
      oto:[['Team Passport','Meet every team mate in the week: +'+3*n+'.'],['Trio Meet','Three people in one meeting: +'+2*n+'.'],['Workplace Visit','Meet at their workplace: +'+n+'.'],['Meeting To Referral','Meeting leads to a referral: +'+2*n+'.'],['Step Outside','Meet someone outside the team: +'+n+'.']]};
    var core=card(el('b','','Main Rules'),line(n+' for every '+(a==='vis'?'visitor':a==='ref'?'referral':a==='biz'?'business deal':'one-to-one')+'.'),a==='vis'?line(n+' extra for a Top 15 category, '+n+' extra for an induction.'):null,line('2X only if every member takes part at least once.')); r.append(core);
    var bk=card(el('b','','Extra Plays And Strategies'),line('Switch on the ones you want for points.'));
    IDEAS[a].forEach(function(q,i){ bk.append(row(who((i+1)+'. '+q[0],q[1]),btn(on(a,i)?'\u2713 On':'Off',function(){ put(['on',a,'p'+i],on(a,i)?null:1); },on(a,i)?'tk-on':''))); });
    if(a==='vis'&&on(a,4)){ var done=(((fw.plan||{})[start]||{})[focus])||{}; PLAN.forEach(function(t,i){ bk.append(row(el('span','','Day '+(i+1)+': '+t),btn(done['d'+i]?'\u2713 Done':'Mark',function(){ put(['plan',start,focus,'d'+i],done['d'+i]?null:1); },done['d'+i]?'tk-on':''))); }); }
    if(a==='ref'&&on(a,3)){ var dr=fw.dream||{}; add(bk,el('b','','Dream Client List'),pick('dm','Member',team),K.field('Dream Client',txt('dt','Example: A Hospital Owner')),btn('Save Dream Client',function(){ var v=tc(st.dt||''); if(!v) return; st.dt=''; put(['dream',st.dm],v,'Saved'); }));
      team.forEach(function(m){ if(dr[m.id]) bk.append(line(m.n+': '+dr[m.id])); }); }
    if(a==='vis'&&on(a,2)){ var seats=((x.seat||{})[focus])||{}; bk.append(el('b','','Categories This Team Is Missing'));
      Object.keys(seats).forEach(function(k){ bk.append(row(el('span','',seats[k]),btn('Remove',function(){ var o={seat:{}}; o.seat[focus]={}; o.seat[focus][k]=null; K.save('main',{x:o},'Removed'); }))); });
      add(bk,K.field('Add A Category',txt('seat','Example: Interior Designer')),btn('Add Category',function(){ var v=tc(st.seat||''); if(!v) return; st.seat=''; var o={seat:{}}; o.seat[focus]={}; o.seat[focus][K.newId()]=v; K.save('main',{x:o},'Added'); })); }
    r.append(bk);

    var set=card(el('b','','\u2699 Set By Growth Coordinators'),K.field('N Points For '+NAMES[a],txt('n'+a,String(n),'numeric')),K.field('Team Goal For The Week',txt('g'+a,String(goal(focus,a)),'numeric')),
      btn('Save Points And Goal',function(){ var p=K.num(st['n'+a]), g=K.num(st['g'+a]); if(!p&&!g){ K.toast('Enter Points Or Goal'); return; } var o={}; if(p) o.n=at([a],p); if(g) o.goal=at([a],g); st['n'+a]=st['g'+a]=''; K.save('main',{x:{fw:o}},'Saved'); },'primary'));
    if(a==='vis'){ var ta=el('textarea','tk-in'); ta.rows=6; ta.setAttribute('aria-label','Top 15 categories'); ta.value=st.tc!==undefined?st.tc:(fw.cats||CATS.join('\n')); ta.oninput=function(){ st.tc=ta.value; };
      add(set,K.field('Top 15 Focused Categories (One Per Line)',ta),btn('Save Categories',function(){ var v=String(st.tc===undefined?'':st.tc).split('\n').map(tc).filter(Boolean).slice(0,15).join('\n'); if(!v) return; delete st.tc; put(['cats'],v,'Categories Saved'); })); }
    r.append(set);
  }
  /* an entry made in Growth Tools also counts for the team whose focus week it is today */
  main.record=async function(K,a,entry){ var x=(K.main().x)||{}, fw=x.fw||{}, teams=K.main().teams||{}; if(!fw.start) return;
    var t=K.today(), order=orderOf(teams,fw);
    for(var i=0;i<order.length;i++){ var s=plusD(fw.start,7*i); if(t<s||t>plusD(s,6)) continue; var m=teams[order[i]].m||{};
      if(a==='oto'&&!m[entry.by]&&m[entry.to]){ var swap=entry.by; entry.by=entry.to; entry.to=swap; }
      if(!m[entry.by]) return; entry.d=t; var l={}; l[s]={}; l[s][order[i]]={}; l[s][order[i]][a]={}; l[s][order[i]][a][K.newId()]=entry; await K.save('main',{x:{fw:{log:l}}}); return; } };
  return main;
})();
