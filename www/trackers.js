/* Growth, Renewal, Go Green and Dance Card trackers (Owner only). Members, visitors and absences come from Attendance Tracker.
   What the Owner types is kept under cr/trk/<chapter>/, which the database rules allow only the Owner to read or write:
     cr/trk/<chapter>/main      targets, points chart, power teams, visitor status, renewals, one-to-ones, GAINS profiles
     cr/trk/<chapter>/w-<date>  that week's figures for each member */
window.Trackers=function(H){
  var TABS={gt:[['home','Growth Tracker'],['cr','Power Teams'],['vis','Visitor Tracker'],['sum','Summary And Targets']],
    rt:[['home','Renewal Tracker'],['week','Due List'],['phone','Follow-Ups'],['sum','Summary']],
    gg:[['home','Go Green'],['list','Scorecard'],['plan','Action Plan'],['sum','Summary And Targets']],
    dn:[['home','Dance Card'],['week','Schedule'],['dc','GAINS Profile'],['sum','Summary']]};
  var WEEK=[['g','Referrals Given'],['r','Referrals Received'],['o','One-To-Ones'],['b','Business Closed (\u20B9)'],['t','Testimonials'],['u','Training Credits']];
  var TG={ref:['Referrals',100],one:['One-To-Ones',80],biz:['Business Closed',1500000],vis:['Visitors',25],mem:['Members',40]};
  var VS=['Visited','Called','Application Given','Joined','Not Joining'], RS=['Not Contacted','Thinking','Will Renew','Renewed','Lapsed'], WHY=['Not Given','Business Too Busy','Not Enough Referrals','Moved City','Other'];
  var GAINS=[['G','Goals'],['A','Accomplishments'],['I','Interests'],['N','Networks'],['S','Skills']];
  var S={app:'gt',tab:{gt:0,rt:0,gg:0,dn:0},root:null,sheets:null,sid:'',weeks:{},asks:{},trk:{},loaded:'',open:'',who:'',date:'',months:1,days:30,err:''};

  function el(t,c,x){ var e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; }
  function add(p){ for(var i=1;i<arguments.length;i++){ var x=arguments[i]; if(x!=null&&x!==false) p.append(x); } return p; }
  function card(){ var c=el('div','tk-c'); return add.apply(null,[c].concat([].slice.call(arguments))); }
  function btn(t,f,c){ var b=el('button','btn small'+(c?' '+c:''),t); b.type='button'; b.onclick=f; return b; }
  function line(t){ return el('div','tk-m',t); }
  function head(t){ return el('h2','tk-h',t); }
  function row(a,b){ return add(el('div','tk-r'),a,b); }
  function who(n,sub){ var d=el('span','tk-w'); add(d,el('b','',n),sub?line(sub):null); return d; }
  function tap(r,f){ r.classList.add('tk-tap'); r.setAttribute('role','button'); r.tabIndex=0; r.onclick=f; r.onkeydown=function(e){ if(e.key==='Enter') f(); }; return r; }
  function pill(c,t){ return el('span','tk-p '+c,t); }
  function money(n){ return '\u20B9'+Math.round(n||0).toLocaleString('en-IN'); }
  function num(v){ return Math.max(0,parseFloat(String(v).replace(/[,\s\u20B9]/g,''))||0); }
  function pad(n){ return (n<10?'0':'')+n; }
  function iso(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  function pdate(k){ var q=String(k).split('-'); return new Date(+q[0],+q[1]-1,+q[2]); }
  function today(){ return iso(new Date()); }
  function fd(k){ var d=pdate(k); return isNaN(d.getTime())?String(k):d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}); }
  function since(months){ var t=new Date(); return iso(new Date(t.getFullYear(),t.getMonth()-months,t.getDate())); }
  function within(d,months){ return d>since(months)&&d<=today(); }
  function ten(p){ var d=String(p||'').replace(/\D/g,''); return d.length>=10?d.slice(-10):''; }
  function full(p){ var d=String(p||'').replace(/\D/g,''); return d.length===10?'91'+d:d; }
  function newId(){ return 'x'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36); }
  function input(v,type,label){ var i=el('input','tk-in'); i.type=type||'text'; i.value=v==null?'':v; i.maxLength=300; if(label) i.setAttribute('aria-label',label); return i; }
  function numIn(v,label){ var i=input(v,'text',label); i.inputMode='decimal'; return i; }
  function select(opts,v,f,label){ var s=el('select','tk-in'); opts.forEach(function(o){ var e=el('option','',o[1]); e.value=o[0]; s.append(e); }); s.value=v; if(f) s.onchange=function(){ f(s.value); }; if(label) s.setAttribute('aria-label',label); return s; }
  function plain(a){ return a.map(function(x){ return [x,x]; }); }
  function field(label,node){ var l=el('label','tk-f'); add(l,el('span','',label),node); return l; }
  function pair(label,node){ var l=el('label','tk-fr'); add(l,el('span','',label),node); return l; }
  function bar(label,a,t,isMoney){ var w=el('div'); var f=isMoney?money:String; add(w,row(el('span','',label),el('b','',f(a)+' / '+f(t)))); var o=el('div','tk-bar'), i=el('i'); i.style.width=Math.min(100,t?a/t*100:0)+'%'; o.append(i); w.append(o); return w; }
  function tiles(list){ var g=el('div','tk-ts'); list.forEach(function(t){ var d=el('div','tk-t'); add(d,el('b',t[2]||'',String(t[0])),el('span','',t[1])); g.append(d); }); return g; }
  function css(){ if(document.getElementById('tkCss')) return; var s=el('style'); s.id='tkCss'; s.textContent='.tk{display:flex;flex-direction:column;gap:8px}.tk-h{font-size:1rem;margin:6px 2px 0}.tk-c{border:1px solid var(--line,#ddd);border-radius:14px;padding:10px 12px;background:var(--card,#fff);display:flex;flex-direction:column;gap:6px;min-width:0}.tk-r{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:30px}.tk-c>.tk-r+.tk-r{border-top:1px solid var(--line,#ddd);padding-top:6px}.tk-w{min-width:0;overflow-wrap:anywhere}.tk-m{font-size:.8rem;opacity:.72;font-weight:400}.tk-tap{cursor:pointer}.tk-ts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.tk-t{border:1px solid var(--line,#ddd);background:var(--card,#fff);border-radius:12px;padding:9px 3px;text-align:center;min-width:0}.tk-t b{display:block;font-size:1.15rem;overflow-wrap:anywhere}.tk-t span{font-size:.72rem;opacity:.72}.tk-t b.G{color:#2e8b57}.tk-t b.A{color:#b97f0e}.tk-t b.R{color:#c0453f}.tk-p{border-radius:99px;color:#fff;font-size:.72rem;font-weight:700;padding:3px 10px;white-space:nowrap}.tk-p.G{background:#2e8b57}.tk-p.A{background:#96660a}.tk-p.R{background:#b03a3a}.tk-p.N{background:#66766b}.tk .tk-in{width:100%;box-sizing:border-box;margin:0;text-transform:none;min-height:42px}.tk input[type=date],.tk input[type=time]{-webkit-appearance:none;appearance:none;display:block;min-width:0;max-width:100%}.tk-f{display:flex;flex-direction:column;gap:3px;font-size:.82rem;font-weight:700;margin:0}.tk-fr{display:grid;grid-template-columns:minmax(0,1fr) 120px;align-items:center;gap:8px;font-size:.88rem;margin:0}.tk-fr .tk-in{text-align:center}.tk button.btn{margin:0;min-height:40px}.tk button.btn.primary{width:100%}.tk-two{display:flex;gap:6px}.tk-two>*{flex:1}.tk button.tk-on{background:#f5ecd0;color:#1b4332;border:2px solid #1b4332;font-weight:700}.tk-bar{background:rgba(127,127,127,.2);border-radius:9px;height:9px;margin-top:2px}.tk-bar i{display:block;height:9px;border-radius:9px;background:#2e8b57}.tk-sc{display:flex;align-items:center;gap:6px;flex:none}.tk-top{display:flex;gap:12px;align-items:center}.tk-top>div:last-child{flex:1;min-width:0}.tk-ring{flex:none;display:flex}.tk-ok{color:#2e8b57}.tk-short{color:#c0453f}.tk-ch{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}.tk .tk-ch button{border:2px solid var(--line,#ddd);background:var(--card,#fff);color:inherit;border-radius:12px;padding:6px 0;font-size:.62rem!important;line-height:1.35;letter-spacing:-.01em;font-weight:700;margin:0;min-width:0}.tk-ch span{display:block;white-space:nowrap}.tk .tk-ch button[aria-pressed=true]{background:#f5ecd0;color:#1b4332;border-color:#1b4332}.tk-ch i{display:block;width:15px;height:15px;border-radius:50%;margin:0 auto 3px}.tk-st{display:flex;gap:9px;align-items:flex-start;border-top:1px solid var(--line,#ddd);padding-top:6px}.tk-no{flex:none;width:26px;height:26px;border-radius:50%;background:#1b4332;color:#f5ecd0;display:flex;align-items:center;justify-content:center;font-size:.8rem;font-weight:800}.tk-mix{display:grid;grid-template-columns:minmax(0,1fr) 44px 40px 44px;gap:5px;align-items:center;text-align:left;border-top:1px solid var(--line,#ddd);padding-top:6px}.tk-mix>b{text-align:center}.tk .tk-mix button.btn{padding:0;font-size:1.35rem!important;font-weight:800;min-width:0;width:100%}.tk-mix button:disabled{opacity:.35}.tk-bar.tk-2{position:relative;overflow:hidden}.tk-bar.tk-2 i{position:absolute;left:0;top:0}.tk-bar.tk-2 i:first-child{background:#9fd0b2}.tk-bar.tk-2 i:last-child{background:#2e6849}'; document.head.append(s); }

  /* ---- data ---- */
  function main(){ return S.trk.main||{}; }
  function sheet(){ return (S.sheets&&S.sheets[S.sid])||{}; }
  function sids(){ return Object.keys(S.sheets||{}).filter(function(k){ return S.sheets[k]&&S.sheets[k].n; }).sort(function(a,b){ return String(S.sheets[a].n).localeCompare(String(S.sheets[b].n)); }); }
  function members(){ var m=sheet().mem||{}; return Object.keys(m).filter(function(k){ return m[k]&&m[k].n; }).map(function(k){ return {id:k,n:m[k].n,ph:m[k].ph||'',o:m[k].o||0}; }).sort(function(a,b){ return (a.o-b.o)||String(a.n).localeCompare(String(b.n)); }); }
  function byId(id){ return members().filter(function(m){ return m.id===id; })[0]; }
  function nameOf(id){ var m=sheet().mem||{}, p=sheet().pool||{}; return (m[id]&&m[id].n)||(p[id]&&p[id].n)||'Former Member'; }
  function catMap(){ var o={}; (H.contacts?H.contacts():[]).forEach(function(c){ var k=ten(c.ph); if(k&&c.bc) o[k]=c.bc; }); return o; }
  function weekOf(date){ return S.trk['w-'+date]||{}; }
  function weekDates(){ return Object.keys(S.trk).filter(function(k){ return k.indexOf('w-')===0; }).map(function(k){ return k.slice(2); }); }
  function meetDates(){ return Object.keys(S.weeks).filter(function(d){ return S.weeks[d]&&S.weeks[d].ord; }).sort(); }
  /* the latest meeting up to today; a chapter with no meeting saved yet starts on today */
  function lastMeeting(){ var d=meetDates().filter(function(x){ return x<=today(); }); return d.length?d[d.length-1]:today(); }
  /* visitors as Attendance has them: added by the coordinator (atw) or by the member (atq) */
  function visitors(){ var found={}, gone={}, ph={};
    var mem=Object.assign({},sheet().pool||{},sheet().mem||{}); Object.keys(mem).forEach(function(id){ var k=ten(mem[id]&&mem[id].ph); if(k) ph[k]=id; });
    Object.keys(S.weeks).forEach(function(d){ var rec=(S.weeks[d]&&S.weeks[d].rec)||{}; Object.keys(rec).forEach(function(mid){ var r=rec[mid]||{}; Object.keys(r.vis||{}).forEach(function(v){ if(r.vis[v]&&r.vis[v].n) found[v]={id:v,d:d,by:mid,v:r.vis[v]}; }); Object.keys(r.vx||{}).forEach(function(v){ gone[v]=1; }); }); });
    Object.keys(S.asks).forEach(function(x){ var a=S.asks[x]; if(!a||!a.vis) return; var mid=ph[ten(a.ph)]; if(!mid) return; Object.keys(a.vis).forEach(function(v){ if(a.vis[v]&&a.vis[v].n) found[v]={id:v,d:x.slice(0,10),by:mid,v:a.vis[v]}; }); });
    var have={}; Object.keys(found).forEach(function(k){ have[found[k].by+'|'+String(found[k].v.n).toLowerCase()]=1; });
    var log=((main().x||{}).fw||{}).log||{}; Object.keys(log).forEach(function(ws){ Object.keys(log[ws]||{}).forEach(function(tm){ var l=(log[ws][tm]||{}).vis||{}; Object.keys(l).forEach(function(v){ var q=l[v]; if(q&&q.n&&!have[q.by+'|'+String(q.n).toLowerCase()]) found[v]={id:v,d:q.d||ws,by:q.by,fw:1,v:{n:q.n,b:q.cat||''}}; }); }); });
    return Object.keys(found).filter(function(k){ return !gone[k]; }).map(function(k){ return found[k]; }).sort(function(a,b){ return b.d.localeCompare(a.d)||String(a.v.n).localeCompare(String(b.v.n)); }); }
  /* each member's totals over the last months */
  function totals(months){ var T={}; var of=function(id){ return T[id]||(T[id]={g:0,r:0,o:0,b:0,t:0,u:0,v:0,ab:0}); };
    weekDates().forEach(function(d){ if(!within(d,months)) return; var w=weekOf(d); Object.keys(w).forEach(function(id){ var x=w[id]||{}; WEEK.forEach(function(f){ of(id)[f[0]]+=x[f[0]]||0; }); }); });
    Object.keys(S.weeks).forEach(function(d){ if(!within(d,months)) return; var rec=(S.weeks[d]&&S.weeks[d].rec)||{}; Object.keys(rec).forEach(function(id){ if(rec[id]&&rec[id].a==='Absent') of(id).ab++; }); });
    visitors().forEach(function(v){ if(within(v.d,months)) of(v.by).v++; });
    members().forEach(function(m){ of(m.id); }); return T; }
  function target(k){ var t=(main().tg||{})[k]; return t==null?TG[k][1]:t; }
  /* renewal: the date the membership runs out, typed by the Owner */
  function ren(id){ var r=(main().ren||{})[id]||{}, due=r.due||'', days=due?Math.round((pdate(due)-pdate(today()))/864e5):null, st=r.s||'Not Contacted';
    if(st==='Renewed'&&days!=null&&days<=90) st='Not Contacted'; /* the next year's renewal has come round */
    return {due:due,days:days,s:st,fee:r.fee||'Pending',why:r.why||'Not Given',notes:r.notes||{}}; }
  function lapsed(r){ return r.s==='Lapsed'||(r.s!=='Renewed'&&r.days!=null&&r.days<0); }
  function duePill(r){ return r.s==='Lapsed'?pill('R','Lapsed'):r.s==='Renewed'?pill('G','Renewed'):r.days==null?pill('N','No Date'):r.days<0?pill('R','Overdue '+(-r.days)+' Days'):r.days===0?pill('R','Due Today'):pill(r.days<=30?'R':r.days<=60?'A':'N','Due In '+r.days+' Days'); }

  /* ---- save ---- */
  function merge(a,b){ var r=Object.assign({},a||{}); Object.keys(b).forEach(function(k){ var v=b[k]; if(v===null) delete r[k]; else if(v&&typeof v==='object') r[k]=merge(r[k]&&typeof r[k]==='object'?r[k]:{},v); else r[k]=v; }); return r; }
  async function save(part,patch,msg){ if(H.tabLv&&H.tabLv(S.app,S.tab[S.app])<2){ H.toast('View Only: Nothing Is Saved.'); return false; } var sid=S.sid, ok=false; try{ ok=await H.put('cr/trk/'+sid+'/'+part,patch,{}); }catch(e){}
    if(!ok){ H.toast(window.crPreview?'View only: nothing is saved.':'Not saved. Check your internet and try again.'); return false; }
    if(S.sid===sid){ S.trk[part]=merge(S.trk[part],patch); if(msg) H.toast(msg); draw(); } return true; }

  /* ---- load: the copy on the phone shows first, the newest follows ---- */
  function typing(){ var a=document.activeElement; return !!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&S.root&&S.root.contains(a)); }
  function live(){ return S.root&&S.root.isConnected; }
  var opening='';
  async function open(){ var u=H.uid();
    if(!S.sheets||S.u!==u){ S.u=u; S.loaded=''; try{ var sh=await H.list('cr/att/',function(m){ S.sheets=m; if(live()&&!typing()) open(); }); S.sheets=sh; }catch(e){ S.err='Could not load. Check your internet.'; draw(); return; } }
    var k=sids(); if(!S.sheets[S.sid]) S.sid=k[0]||'';
    if(!S.sid){ draw(); return; }
    /* read again each time a tracker is opened, so what Attendance saved meanwhile shows; the screen stays up while that happens */
    var sid=S.sid; if(S.loaded===sid) draw(); if(opening===sid) return; opening=sid;
    var newer={}, done=false, show=function(){ if(live()&&!typing()) draw(); };
    var take=function(name){ return function(m){ newer[name]=m; if(done&&S.sid===sid){ S[name]=m; show(); } }; };
    try{ var got=await Promise.all([H.list('cr/trk/'+sid+'/',take('trk')),H.list('cr/atw/'+sid+'/',take('weeks')),H.list('cr/atq/'+sid+'/',take('asks'))]);
      done=true; if(S.sid===sid){ var first=S.loaded!==sid; S.trk=newer.trk||got[0]||{}; S.weeks=newer.weeks||got[1]||{}; S.asks=newer.asks||got[2]||{}; S.loaded=sid; S.err=''; if(first){ S.open=''; S.who=''; S.date=''; draw(); } else show(); } }catch(e){ if(S.sid===sid){ S.err='Could not load. Check your internet.'; draw(); } }
    opening=''; if(S.sid!==sid) open(); }

  /* ---- shared pieces ---- */
  function chapters(){ var k=sids(); if(k.length<2) return null; return card(field('Chapter',select(k.map(function(id){ return [id,S.sheets[id].n]; }),S.sid,function(id){ if(id===S.sid) return; document.activeElement&&document.activeElement.blur(); pickSheet(id); },'Chapter'))); }
  function pickSheet(id){ S.sid=id; S.loaded=''; S.trk={}; S.weeks={}; S.asks={}; draw(); open(); }
  function periods(){ var g=el('div','tk-two'); [1,6,12].forEach(function(n){ var b=btn(n+(n===1?' Month':' Months'),function(){ S.months=n; draw(); },S.months===n?'tk-on':''); b.setAttribute('aria-pressed',S.months===n); g.append(b); }); return g; }
  function memberPick(){ var ms=members(); if(!byId(S.who)) S.who=ms[0]?ms[0].id:''; return select(ms.map(function(m){ return [m.id,m.n]; }),S.who,function(v){ S.who=v; draw(); },'Member'); }
  function go(tab,id){ S.tab[S.app]=tab; if(id) S.who=id; draw(); try{ window.scrollTo(0,0); }catch(e){} if(H.navDraw) H.navDraw(); }
  function share(title,rows){ var g=el('div','tk-two');
    add(g,btn('Share On WhatsApp',function(){ H.waShare('*'+sheet().n+' - '+title+'*\n'+fd(today())+'\n\n'+rows.map(function(r){ return r[0]+': '+r[1]; }).join('\n')+'\n\nSoftware Generated By Chirag Dand \uD83E\uDEB4\uD83E\uDEB4'); }),
      btn('Download PDF',function(){ H.pdf(sheet().n+' - '+title,rows.concat([['Software Generated By Chirag Dand',fd(today())]]),title.replace(/[^\w ]+/g,'')+' '+today()+'.pdf'); })); return g; }
  function contact(m,msg){ var g=el('div','tk-two'); if(!ten(m.ph)) return line('No phone number saved for '+m.n+'.');
    add(g,btn('Call',function(){ location.href='tel:+'+full(m.ph); }),btn('WhatsApp',function(){ try{ window.open('https://wa.me/'+full(m.ph)+'?text='+encodeURIComponent(msg),'_blank','noopener'); }catch(e){} })); return g; }

  /* ---- Growth Tracker ---- */
  function gtHome(r){ var ms=members(); if(!S.date) S.date=lastMeeting(); var w=weekOf(S.date), sum=function(k){ return ms.reduce(function(a,m){ return a+((w[m.id]||{})[k]||0); },0); };
    var vs=visitors().filter(function(v){ return v.d===S.date; }), di=input(S.date,'date','Meeting date'); di.onchange=function(){ if(di.value){ S.date=di.value; S.open=''; di.blur(); draw(); } };
    add(r,head('Growth Team'),card(field('Meeting Date',di)),tiles([[sum('g'),'Referrals'],[sum('o'),'One-To-Ones'],[vs.length,'Visitors'],[money(sum('b')),'Business Closed'],[Object.keys(main().teams||{}).length,'Power Teams'],[ms.length,'Members']]));
    ms.forEach(function(m,i){ var openIt=S.open===m.id, h=tap(row(el('b','',(i+1)+'. '+m.n),el('span','',openIt?'\u25BE':(w[m.id]?'\u2713 \u25B8':'\u25B8'))),function(){ S.open=openIt?'':m.id; draw(); }), c=card(h); h.setAttribute('aria-expanded',openIt);
      if(openIt){ var ins={}; WEEK.forEach(function(f){ ins[f[0]]=numIn((w[m.id]||{})[f[0]]||'',f[1]); c.append(pair(f[1],ins[f[0]])); });
        var rec=(((S.weeks[S.date]||{}).rec)||{})[m.id]||{};
        var a=input(vs.filter(function(v){ return v.by===m.id; }).length,'text','Visitors'); a.readOnly=true; var at=input(rec.a||'Not Marked','text','Attendance'); at.readOnly=true; add(c,pair('Visitors',a),pair('Attendance',at));
        var date=S.date; c.append(btn('Save',function(){ var one={}; WEEK.forEach(function(f){ one[f[0]]=num(ins[f[0]].value); }); var p={}; p[m.id]=one; document.activeElement&&document.activeElement.blur(); save('w-'+date,p,'Saved'); },'primary')); }
      r.append(c); }); }
  function gtTeams(r){ var T=totals(1), cats=catMap(), teams=main().teams||{}; r.append(head('Power Teams'));
    Object.keys(teams).sort(function(a,b){ return String(teams[a].n).localeCompare(String(teams[b].n)); }).forEach(function(k){ var t=teams[k], ids=members().filter(function(m){ return (t.m||{})[m.id]; }), g=0, b=0; ids.forEach(function(m){ g+=T[m.id].g; b+=T[m.id].b; });
      var c=card(row(el('b','',t.n),el('b','',money(b))),line(g+' referrals given by the team in the last month'));
      ids.forEach(function(m){ c.append(row(who(m.n,cats[ten(m.ph)]),btn('Remove',function(){ var p={teams:{}}; p.teams[k]={m:{}}; p.teams[k].m[m.id]=null; save('main',p); }))); });
      var rest=members().filter(function(m){ return !(t.m||{})[m.id]; });
      if(rest.length) c.append(select([['','+ Add A Member']].concat(rest.map(function(m){ var bc=cats[ten(m.ph)]; return [m.id,m.n+(bc?' ('+bc+')':'')]; })),'',function(v){ if(!v) return; document.activeElement&&document.activeElement.blur(); var p={teams:{}}; p.teams[k]={m:{}}; p.teams[k].m[v]=1; save('main',p); },'Add a member to '+t.n));
      c.append(btn('Delete Team',function(){ if(!window.confirm('Delete the power team "'+t.n+'"? Its members stay in the chapter.')) return; var p={teams:{}}; p.teams[k]=null; save('main',p,'Team deleted'); })); r.append(c); });
    var n=input('','text','New power team name'); n.placeholder='Health And Wellness';
    r.append(card(field('New Power Team Name',n),btn('Add Power Team',function(){ var v=n.value.trim(); if(!v){ H.toast('Enter a team name'); return; } var p={teams:{}}; p.teams[newId()]={n:v}; n.blur(); save('main',p,'Power team added'); },'primary'))); }
  function gtVisitors(r){ var vs=visitors(), st=main().vs||{}, of=function(v){ return st[v.id]||'Visited'; };
    add(r,head('Visitor Tracker'),line('Visitors entered in Attendance Tracker or Focus Week Points appear here.'),tiles([[vs.length,'Visitors'],[vs.filter(function(v){ return of(v)==='Joined'; }).length,'Joined'],[vs.filter(function(v){ return of(v)!=='Joined'&&of(v)!=='Not Joining'; }).length,'To Follow Up']]));
    if(!vs.length) r.append(card(line('No visitors yet.')));
    vs.forEach(function(v){ var s=of(v), c=card(row(who(v.v.n,[v.v.b||'No business name','Invited by '+nameOf(v.by),fd(v.d)].join(' \u00B7 ')),pill(s==='Joined'?'G':s==='Not Joining'?'R':'A',s)),
        select(plain(VS),s,function(x){ document.activeElement&&document.activeElement.blur(); var p={vs:{}}; p.vs[v.id]=x; save('main',p,'Saved'); },'Status of '+v.v.n));
      if(ten(v.v.p)) c.append(contact({n:v.v.n,ph:v.v.p},'Dear '+v.v.n+', thank you for visiting our BNI chapter. We look forward to seeing you again.')); r.append(c); }); }
  function gtSum(r){ var T=totals(S.months), ms=members(), all=function(k){ return ms.reduce(function(a,m){ return a+T[m.id][k]; },0); }, m=S.months;
    var have={ref:all('g'),one:all('o'),biz:all('b'),vis:visitors().filter(function(v){ return within(v.d,m); }).length,mem:ms.length};
    var want=function(k){ return k==='mem'?target(k):target(k)*m; };
    add(r,head('Summary And Targets'),periods()); var c=card(el('b','','Chapter Against Target')); Object.keys(TG).forEach(function(k){ c.append(bar(TG[k][0],have[k],want(k),k==='biz')); }); r.append(c);
    r.append(share('Growth Summary ('+m+(m===1?' Month':' Months')+')',Object.keys(TG).map(function(k){ var f=k==='biz'?function(x){ return 'Rs '+Math.round(x).toLocaleString('en-IN'); }:String; return [TG[k][0],f(have[k])+' of '+f(want(k))]; })));
    var ins={}, t=card(el('b','','Monthly Targets')); Object.keys(TG).forEach(function(k){ ins[k]=numIn(target(k),'Target '+TG[k][0]); t.append(pair(TG[k][0],ins[k])); });
    t.append(btn('Save Targets',function(){ var p={tg:{}}; Object.keys(TG).forEach(function(k){ p.tg[k]=num(ins[k].value); }); document.activeElement&&document.activeElement.blur(); save('main',p,'Targets saved'); },'primary')); r.append(t); }

  /* ---- Renewal Tracker ---- */
  function rtHome(r){ var ms=members(), R=ms.map(function(m){ return {m:m,r:ren(m.id)}; });
    if(RG) RG.upload(r);
    add(r,head('Renewals At A Glance'),tiles([[R.filter(function(x){ return !lapsed(x.r)&&x.r.s!=='Renewed'&&x.r.days!=null&&x.r.days<=90; }).length,'Due In 90 Days'],[R.filter(function(x){ return x.r.s==='Renewed'; }).length,'Renewed'],[R.filter(function(x){ return lapsed(x.r); }).length,'Lapsed']]));
    var need=R.filter(function(x){ return lapsed(x.r)||(x.r.s!=='Renewed'&&x.r.days!=null&&x.r.days<=30); }).sort(function(a,b){ return (a.r.days==null?0:a.r.days)-(b.r.days==null?0:b.r.days); });
    var c=card(el('b','','Needs Attention Now')); need.forEach(function(x){ c.append(tap(row(who(x.m.n,x.r.s),duePill(x.r)),function(){ go(2,x.m.id); })); }); if(!need.length) c.append(line('Nothing is due in the next 30 days.')); r.append(c);
    if(RG) RG.list(r);
    var none=R.filter(function(x){ return !x.r.due; }); if(none.length){ var n=card(el('b','','No Renewal Date Yet ('+none.length+')'),line('Tap a name and enter the date.')); none.forEach(function(x){ n.append(tap(row(who(x.m.n),el('span','','\u25B8')),function(){ go(2,x.m.id); })); }); r.append(n); } }
  function rtDue(r){ var g=el('div','tk-two'); [30,60,90].forEach(function(d){ var b=btn(d+' Days',function(){ S.days=d; draw(); },S.days===d?'tk-on':''); b.setAttribute('aria-pressed',S.days===d); g.append(b); });
    var cats=catMap(), c=card(); members().map(function(m){ return {m:m,r:ren(m.id)}; }).filter(function(x){ return x.r.due&&x.r.s!=='Renewed'&&x.r.days<=S.days; }).sort(function(a,b){ return a.r.days-b.r.days; })
      .forEach(function(x){ var bc=cats[ten(x.m.ph)]; c.append(tap(row(who(x.m.n,(bc?bc+' \u00B7 ':'')+'Fee '+x.r.fee),duePill(x.r)),function(){ go(2,x.m.id); })); });
    if(!c.childNodes.length) c.append(line('Nobody is due in '+S.days+' days.')); add(r,head('Due List'),g,c); formsBelow(r); }
  /* the Forms card with the renewal forms sits under the Due List, also while the chapter has no members yet */
  function formsBelow(r){ if(S.app==='rt'&&S.tab.rt===1&&H.formsCard) r.append(H.formsCard()); }
  function rtFollow(r){ var pick=memberPick(), m=byId(S.who); if(!m) return; var x=ren(m.id), put=function(o,msg){ var p={ren:{}}; p.ren[m.id]=o; document.activeElement&&document.activeElement.blur(); save('main',p,msg||'Saved'); };
    var di=input(x.due,'date','Renewal date'); di.onchange=function(){ if(di.value) put({due:di.value,s:x.s}); };
    var c=card(row(el('b','',m.n),duePill(x)),field('Renewal Date',di),field('Status',select(plain(RS),x.s,function(v){
        if(v==='Renewed'){ if(x.due&&x.days<=90){ var d=pdate(x.due); d.setFullYear(d.getFullYear()+1); put({s:v,due:iso(d),fee:'Paid'},'Renewed. Next date is '+fd(iso(d))); } else put({s:v}); } else put({s:v}); })),
      field('Fee',select(plain(['Pending','Paid']),x.fee,function(v){ put({fee:v}); })));
    if(x.s==='Lapsed') c.append(field('Why They Left',select(plain(WHY),x.why,function(v){ put({why:v}); })));
    var nt=el('textarea','tk-in'); nt.rows=2; nt.maxLength=500; nt.placeholder='What was said'; c.append(field('Call Note',nt),btn('Save Note',function(){ var v=nt.value.trim(); if(!v){ H.toast('Type a note first'); return; } var o={notes:{}}; o.notes[newId()]={t:v,at:Date.now()}; put(o,'Note saved'); },'primary'));
    Object.keys(x.notes).map(function(k){ return x.notes[k]; }).sort(function(a,b){ return b.at-a.at; }).forEach(function(n){ c.append(row(el('span','tk-w',n.t),line(fd(iso(new Date(n.at)))))); });
    add(r,head('Follow-Ups'),pick);
    if(RG) RG.follow(r,m);
    add(r,c,contact(m,'Dear '+m.n+', your BNI membership '+(x.due?'is due for renewal on '+fd(x.due):'renewal is coming up')+'. We would love to have you continue.')); }
  function rtSum(r){ var ms=members(), R=ms.map(function(m){ return ren(m.id); }), n=function(f){ return R.filter(f).length; };
    var done=n(function(x){ return x.s==='Renewed'; }), lost=n(lapsed), will=n(function(x){ return x.s==='Will Renew'; }), paid=n(function(x){ return x.fee==='Paid'; }), rate=done+lost?Math.round(done/(done+lost)*100):0;
    var c=card(el('b','','Renewal Rate: '+(done+lost?rate+'%':'Nothing Renewed Or Lapsed Yet')),bar('Renewed',done,ms.length),bar('Will Renew',will,ms.length),bar('Lapsed',lost,ms.length),bar('Fees Paid',paid,ms.length));
    var why=card(el('b','','Why Members Left')), any=0; WHY.forEach(function(w){ var k=n(function(x){ return x.s==='Lapsed'&&x.why===w; }); if(k){ any=1; why.append(row(el('span','',w),el('b','',String(k)))); } }); if(!any) why.append(line('No member is marked Lapsed.'));
    if(RX&&RG) RX.show(r,RG.got);
    add(r,head('Renewal Summary'),c,why,share('Renewal Summary',[['Members',String(ms.length)],['Renewed',String(done)],['Will Renew',String(will)],['Lapsed',String(lost)],['Fees Paid',String(paid)]])); }

  /* ---- Go Green: 100 points over the last six months ---- */
  /* key, name, most points, how easy, steps as "amount in six months=points" (attendance: percent) */
  var ACT=[['o','One-To-Ones',20,'Easiest','7=5, 13=10, 20=15, 26=20'],
    ['r','Referrals Given',25,'Easy','13=5, 20=10, 23=15, 26=20, 32=25'],
    ['b','Business Closed (\u20B9 Lakh)',5,'Medium','1=1, 3=2, 6=3, 12=4, 25=5'],
    ['u','Training Credits',10,'Medium','7=5, 13=10'],
    ['v','Visitors',25,'Harder','1=5, 2=10, 3=15, 4=20, 5=25'],
    ['a','Attendance (%)',10,'Must Do','88=5, 96=10'],
    ['s','Members Sponsored',5,'Hardest','1=5']];
  var LIGHT=[['Grey',0,'#66766b'],['Red',30,'#b03a3a'],['Amber',50,'#96660a'],['Green',70,'#2e8b57'],['Star',85,'#5b3f9e'],['Centurion',100,'#0d6f78']];
  var GG={t:3,weeks:4,x:null,of:''}, PLAN=['o','r','u','b','v','s'];
  function act(k){ return ACT.filter(function(a){ return a[0]===k; })[0]; }
  /* "7=5, 13=10" as pairs; null if it cannot be read */
  function parseSteps(text,max){ var out=[]; var ok=String(text).split(',').every(function(part){ var m=/^\s*(\d+(?:\.\d+)?)\s*=\s*(\d+)\s*$/.exec(part); if(!m||+m[1]<=0||+m[2]>max) return false; out.push([+m[1],+m[2]]); return true; });
    return ok&&out.length?out.sort(function(a,b){ return a[0]-b[0]; }):null; }
  function stepText(k){ var t=((main().gg||{}).steps||{})[k]; return t&&parseSteps(t,act(k)[2])?t:act(k)[4]; }
  function steps(k){ return parseSteps(stepText(k),act(k)[2]); }
  function ptsOf(k,c){ var p=0; steps(k).forEach(function(s){ if((c[k]||0)>=s[0]) p=Math.max(p,s[1]); }); return p; }
  function total(c){ return Math.min(100,ACT.reduce(function(a,d){ return a+ptsOf(d[0],c); },0)); }
  function light(s){ var x=LIGHT[0]; LIGHT.forEach(function(l){ if(s>=l[1]) x=l; }); return x; }
  function lightPill(s){ var p=el('span','tk-p',light(s)[0]); p.style.background=light(s)[2]; return p; }
  function scorePill(s){ var w=el('span','tk-sc'); add(w,el('b','',String(s)),lightPill(s)); return w; }
  /* what each member has done in the six months up to a date */
  function six(end){ end=end||today(); var e=pdate(end), from=iso(new Date(e.getFullYear(),e.getMonth()-6,e.getDate())), C={}, inside=function(d){ return d>from&&d<=end; };
    var of=function(id){ return C[id]||(C[id]={o:0,r:0,b:0,u:0,v:0,s:0,a:0,met:0,seen:0}); };
    weekDates().forEach(function(d){ if(!inside(d)) return; var w=weekOf(d); Object.keys(w).forEach(function(id){ var x=w[id]||{}, c=of(id); c.o+=x.o||0; c.r+=x.g||0; c.b+=(x.b||0)/1e5; c.u+=x.u||0; }); });
    Object.keys(S.weeks).forEach(function(d){ if(!inside(d)) return; var rec=(S.weeks[d]&&S.weeks[d].rec)||{}; Object.keys(rec).forEach(function(id){ var a=rec[id]&&rec[id].a; if(!a) return; var c=of(id); c.met++; if(a!=='Absent') c.seen++; }); });
    var vs=main().vs||{}; visitors().forEach(function(v){ if(!inside(v.d)) return; var c=of(v.by); c.v++; if(vs[v.id]==='Joined') c.s++; });
    members().forEach(function(m){ var c=of(m.id); c.a=c.met?Math.floor(c.seen*100/c.met):0; });
    return C; }
  function ranking(C){ return members().map(function(m){ return {m:m,s:total(C[m.id])}; }).sort(function(a,b){ return b.s-a.s||String(a.m.n).localeCompare(String(b.m.n)); }); }
  function room(k){ var w=GG.weeks; return ({o:2*w,r:2*w,b:3*w,u:w,v:Math.ceil(w/2),s:1})[k]; }
  function after(c,x){ var o=Object.assign({},c); Object.keys(x).forEach(function(k){ o[k]=(o[k]||0)+x[k]; }); return o; }
  function nextStep(k,have){ return steps(k).filter(function(s){ return s[0]>have; })[0]; }
  /* the easiest activity first, one points step at a time, until the target is reached */
  function recommend(c){ var x={}, goal=LIGHT[GG.t][1];
    PLAN.forEach(function(k){ while(total(after(c,x))<goal){ var n=nextStep(k,(c[k]||0)+(x[k]||0)); if(!n) break; var more=Math.ceil(n[0]-(c[k]||0)); if(more>room(k)) break; x[k]=more; } });
    return x; }
  function ring(s,sub){ var C=2*Math.PI*46, d=el('div','tk-ring'); d.innerHTML='<svg width="108" height="108" viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="46" fill="none" stroke="rgba(127,127,127,.22)" stroke-width="11"/>'+(s?'<circle cx="56" cy="56" r="46" fill="none" stroke="'+light(s)[2]+'" stroke-width="11" stroke-linecap="round" stroke-dasharray="'+C*s/100+' '+C+'" transform="rotate(-90 56 56)"/>':'')+'<text x="56" y="60" text-anchor="middle" font-size="30" font-weight="800" fill="currentColor">'+(+s)+'</text><text x="56" y="77" text-anchor="middle" font-size="11" fill="currentColor">'+sub+'</text></svg>'; return d; }
  function memberRows(c,list){ list.forEach(function(x){ c.append(tap(row(who(x.m.n),scorePill(x.s)),function(){ go(2,x.m.id); })); }); }
  function ggHome(r){ var list=ranking(six()), n=function(f){ return list.filter(function(x){ return f(x.s); }).length; }, avg=list.length?Math.round(list.reduce(function(a,x){ return a+x.s; },0)/list.length):0;
    var top=el('div','tk-top'), t=el('div'); add(t,el('b','',n(function(s){ return s>=70; })+' Of '+list.length),line('members are Green or higher')); add(top,ring(avg,'average'),t);
    add(r,head('Chapter Today'),card(top),tiles([[n(function(s){ return s<50; }),'Red And Grey','R'],[n(function(s){ return s>=50&&s<70; }),'Amber','A'],[n(function(s){ return s>=70; }),'Green Plus','G']]));
    var c=card(el('b','','Closest To Green')); memberRows(c,list.filter(function(x){ return x.s<70; }).slice(0,3)); if(c.childNodes.length<2) c.append(line('Everyone is Green.')); r.append(c); }
  function ggCard(r){ var c=card(el('b','','Last 6 Months'),line('Tap a member to open the action plan.')), list=ranking(six());
    list.forEach(function(x,i){ c.append(tap(row(who((i+1)+'. '+x.m.n),scorePill(x.s)),function(){ go(2,x.m.id); })); }); add(r,head('Scorecard'),c); }
  function ggPlan(r){ var pick=memberPick(), m=byId(S.who); if(!m) return; var c=six()[m.id];
    var key=S.sid+'/'+m.id; if(GG.of!==key){ GG.of=key; GG.x=null; }
    var x=GG.x||recommend(c), then=after(c,x), now=total(c), end=total(then), goal=LIGHT[GG.t], ok=end>=goal[1];
    var top=el('div','tk-top'), side=el('div'); add(side,row(line('Today'),scorePill(now)),row(line('After The Plan'),scorePill(end)),el('b',ok?'tk-ok':'tk-short',ok?'\u2713 Reaches '+goal[0]:(goal[1]-end)+' Points Short Of '+goal[0])); add(top,ring(end,'projected'),side);
    var chips=el('div','tk-ch'); LIGHT.forEach(function(l,i){ if(!i) return; var b=el('button'), num=el('span','',l[1]+(l[1]<100?'+':'')), dot=el('i'); b.type='button'; dot.style.background=l[2]; add(b,dot,el('span','',l[0]),num); b.setAttribute('aria-pressed',GG.t===i); b.onclick=function(){ GG.t=i; GG.x=null; draw(); }; chips.append(b); });
    var wk=el('div','tk-two'); [4,8,13].forEach(function(w){ var b=btn('In '+w+' Weeks',function(){ GG.weeks=w; GG.x=null; draw(); },GG.weeks===w?'tk-on':''); b.setAttribute('aria-pressed',GG.weeks===w); wk.append(b); });
    var plan=card(el('b','','2. '+(GG.x?'Your':'Recommended')+' Plan')), said=[], no=0;
    var item=function(title,sub){ var d=el('div','tk-st'); add(d,el('span','tk-no',String(++no)),who(title,sub)); plan.append(d); said.push(no+'. '+title); };
    if(c.met&&ptsOf('a',c)<act('a')[2]) item('Attend Every Meeting','Attendance is '+c.a+'% now \u00B7 Must Do');
    PLAN.forEach(function(k){ if(!(x[k]>0)) return; var d=act(k), a=x[k], rate=Math.round(a/GG.weeks*10)/10;
      item(k==='b'?'\u20B9'+a+' Lakh More Business':a+' More '+d[1],(k==='s'?'Within the period':'About '+rate+(k==='b'?' lakh':'')+' a week')+' \u00B7 '+d[3]+' \u00B7 +'+(ptsOf(k,then)-ptsOf(k,c))+' points'); });
    if(!no) plan.append(line(ok?'Nothing extra is needed. Keep attending every meeting.':'No extra activity chosen.'));
    if(!ok&&!GG.x) plan.append(line('This target cannot be reached in '+GG.weeks+' weeks. Allow more time.'));
    var help=(main().help||{})[m.id]||'';
    var msg='Dear '+m.n+', your Go Green score today is '+now+' ('+light(now)[0]+'). Target: '+goal[0]+' in '+GG.weeks+' weeks.'+(said.length?'\n'+said.join('\n'):'')+'\nScore after the plan: '+end+'.'+(help?'\n'+nameOf(help)+' is helping you.':'')+'\n\nSoftware Generated By Chirag Dand \uD83E\uDEB4\uD83E\uDEB4';
    plan.append(btn('Send Plan On WhatsApp',function(){ if(!ten(m.ph)){ H.waShare(msg); return; } try{ window.open('https://wa.me/'+full(m.ph)+'?text='+encodeURIComponent(msg),'_blank','noopener'); }catch(e){} },'primary'));
    var mix=card(el('b','','3. Try A Different Mix'),line('Tap + or \u2212 and the score above changes.'));
    PLAN.forEach(function(k){ var d=act(k), v=x[k]||0, n=nextStep(k,(c[k]||0)+v);
      var change=function(by){ var o=Object.assign({},x); o[k]=Math.max(0,v+by); GG.x=o; draw(); };
      var less=btn('\u2212',function(){ change(-1); }), more=btn('+',function(){ change(1); }); less.disabled=!v; less.setAttribute('aria-label','Less '+d[1]); more.setAttribute('aria-label','More '+d[1]);
      var g=el('div','tk-mix'); add(g,who(d[1],n?'Next points at +'+Math.ceil(n[0]-(c[k]||0)-v):'Full points'),less,el('b','','+'+v),more); mix.append(g); });
    if(GG.x) mix.append(btn('Back To Recommended Plan',function(){ GG.x=null; draw(); }));
    var br=card(el('b','','4. Score Breakdown'),line('Dark: today \u00B7 Light: added by the plan'));
    ACT.forEach(function(d){ var k=d[0], a=ptsOf(k,c), b=ptsOf(k,then), w=el('div'), o=el('div','tk-bar tk-2'), lit=el('i'), dark=el('i'); lit.style.width=b/d[2]*100+'%'; dark.style.width=a/d[2]*100+'%'; add(o,lit,dark);
      add(w,row(el('span','',d[1].replace(' (\u20B9 Lakh)','').replace(' (%)','')),el('b','',a+(b!==a?' \u2192 '+b:'')+' / '+d[2])),o); br.append(w); });
    var h=card(field('Who Is Helping',select([['','Not Assigned']].concat(members().filter(function(y){ return y.id!==m.id; }).map(function(y){ return [y.id,y.n]; })),help,function(v){ document.activeElement&&document.activeElement.blur(); var p={help:{}}; p.help[m.id]=v||null; save('main',p,'Saved'); })));
    add(r,head('Action Plan'),pick,card(top),card(el('b','','1. Choose Your Target'),chips,wk),plan,mix,br,h); }
  function ggSum(r){ var ms=members(), t=new Date(), c=card(el('b','','Members Green Or Higher, By Month')), rows=[], any=weekDates().concat(meetDates()).sort()[0];
    for(var i=5;i>=0;i--){ var last=iso(new Date(t.getFullYear(),t.getMonth()-i+1,0)); if(!any||any>last) continue; var C=six(i?last:today()), n=ms.filter(function(m){ return total(C[m.id])>=70; }).length, name=pdate(last).toLocaleDateString('en-GB',{month:'short',year:'numeric'}); c.append(bar(name,n,ms.length)); rows.push([name,n+' of '+ms.length+' Green or higher']); }
    if(!rows.length) c.append(line('Enter figures in Growth Tracker to see each month here.'));
    add(r,head('Summary And Targets'),c,share('Go Green Summary',rows.concat(ranking(six()).map(function(x){ return [x.m.n,x.s+' ('+light(x.s)[0]+')']; }))));
    var ins={}, p=card(el('b','','Points Chart'),line('Six-month totals needed for each score, written as amount=points. The figures filled in are provisional: replace them with your chapter\u2019s chart.'));
    ACT.forEach(function(d){ ins[d[0]]=input(stepText(d[0]),'text','Points chart for '+d[1]); p.append(field(d[1]+' \u00B7 Most '+d[2]+' Points',ins[d[0]])); });
    p.append(btn('Save Points Chart',function(){ var q={}, bad=''; ACT.forEach(function(d){ var v=ins[d[0]].value.trim(); if(!parseSteps(v,d[2])) bad=bad||d[1]; q[d[0]]=v; }); if(bad){ H.toast('Check '+bad+'. Write it like 7=5, 13=10'); return; } document.activeElement&&document.activeElement.blur(); save('main',{gg:{steps:q}},'Points chart saved'); },'primary')); r.append(p); }

  /* ---- Dance Card (one-to-ones) ---- */
  function meets(){ var m=main().meet||{}; return Object.keys(m).map(function(k){ return Object.assign({id:k},m[k]); }).filter(function(x){ return x.a&&x.b; }).sort(function(a,b){ return (a.d+a.t).localeCompare(b.d+b.t); }); }
  function metWith(id){ var o={}; meets().forEach(function(x){ if(!x.done) return; if(x.a===id) o[x.b]=1; if(x.b===id) o[x.a]=1; }); return o; }
  function ftime(t){ var h=+String(t).slice(0,2); return (h%12||12)+':'+String(t).slice(3,5)+' '+(h<12?'AM':'PM'); }
  function dnHome(r){ var ms=members(), all=meets(), up=all.filter(function(x){ return !x.done; }), ids={}; ms.forEach(function(m){ ids[m.id]=1; });
    var pairs={}; all.forEach(function(x){ if(x.done&&ids[x.a]&&ids[x.b]) pairs[[x.a,x.b].sort().join('|')]=1; });
    add(r,head('One-To-Ones'),tiles([[up.length,'Coming Up'],[all.length-up.length,'Done'],[Math.max(0,ms.length*(ms.length-1)/2-Object.keys(pairs).length),'Pairs Pending']]));
    var c=card(el('b','','Coming Up')); up.forEach(function(x){ var b=el('span','tk-two'); add(b,btn('Done',function(){ var p={meet:{}}; p.meet[x.id]={done:true}; save('main',p,'Marked done'); }),btn('\u2715',function(){ if(!window.confirm('Cancel this one-to-one?')) return; var p={meet:{}}; p.meet[x.id]=null; save('main',p,'Removed'); })); b.lastChild.setAttribute('aria-label','Cancel');
      c.append(row(who(nameOf(x.a)+' & '+nameOf(x.b),[fd(x.d),ftime(x.t),x.w].join(' \u00B7 ')),b)); }); if(!up.length) c.append(line('Nothing planned. Tap Schedule.')); r.append(c); }
  function dnPlan(r){ var ms=members(); if(ms.length<2){ add(r,head('Schedule A One-To-One'),card(line('Add at least two members in Attendance Tracker.'))); return; }
    var o=ms.map(function(m){ return [m.id,m.n]; }), a=select(o,byId(S.who)?S.who:ms[0].id,null,'Member'), b=select(o,ms.filter(function(m){ return m.id!==a.value; })[0].id,null,'Meets with'), d=input(today(),'date','Date'), t=input('11:00','time','Time'), w=select(plain(['Cafe','Office','Zoom','Google Meet','WhatsApp Call','Phone Call']),'Cafe',null,'Place');
    add(r,head('Schedule A One-To-One'),card(field('Member',a),field('Meets With',b),field('Date',d),field('Time',t),field('Place',w),btn('Save',async function(){ if(a.value===b.value){ H.toast('Choose two different members'); return; } if(!d.value||!t.value){ H.toast('Pick a date and time'); return; }
      var x={a:a.value,b:b.value,d:d.value,t:t.value.slice(0,5),w:w.value,done:false}, p={meet:{}}; p.meet[newId()]=x; document.activeElement&&document.activeElement.blur(); if(await save('main',p,'Saved. Send the message from the card below.')){ S.last=x; draw(); } },'primary')));
    var l=S.last; if(l&&byId(l.a)&&byId(l.b)){ var msg='One-to-one: '+nameOf(l.a)+' and '+nameOf(l.b)+'\n'+fd(l.d)+', '+ftime(l.t)+'\nPlace: '+l.w;
      [l.a,l.b].forEach(function(id){ r.append(card(el('b','','Send To '+nameOf(id)),contact(byId(id),msg))); }); } }
  function dnGains(r){ var pick=memberPick(), m=byId(S.who); if(!m) return; var g=(main().gains||{})[m.id]||{}, ins={}, c=card(who(m.n,catMap()[ten(m.ph)]));
    GAINS.forEach(function(f){ var t=el('textarea','tk-in'); t.rows=2; t.maxLength=1000; t.value=g[f[0]]||''; ins[f[0]]=t; c.append(field(f[1],t)); });
    c.append(btn('Save Profile',function(){ var p={gains:{}}; p.gains[m.id]={}; GAINS.forEach(function(f){ p.gains[m.id][f[0]]=ins[f[0]].value.trim(); }); document.activeElement&&document.activeElement.blur(); save('main',p,'Profile saved'); },'primary')); add(r,head('GAINS Profile'),pick,c); }
  function dnSum(r){ var pick=memberPick(), m=byId(S.who); if(!m) return; var met=metWith(m.id), rest=members().filter(function(x){ return x.id!==m.id; }), n=rest.filter(function(x){ return met[x.id]; }).length;
    var c=card(bar('Members Met',n,rest.length)); rest.forEach(function(x){ c.append(row(who(x.n),met[x.id]?pill('G','Met'):pill('N','Pending'))); });
    add(r,head('Who Has Met Whom'),pick,c,share('One-To-Ones Of '+m.n,rest.map(function(x){ return [x.n,met[x.id]?'Met':'Pending']; }))); }

  var RG=window.RenList?window.RenList({H:H,S:S,el:el,add:add,btn:btn,card:card,line:line,head:head,row:row,pill:pill,field:field,input:input,select:select,fd:fd,iso:iso,pdate:pdate,today:today,ten:ten,full:full,tap:tap,save:save,members:members,sheet:sheet,go:go,chapter:pickSheet,cleared:function(){ if(RX) RX.reset(); },redraw:function(){ if(live()&&!typing()&&!document.querySelector('dialog[open]')) draw(); },openCase:function(m,f,g){ if(RX) RX.view(m,f,g); }}):null;
  var RX=window.RenRecv&&!H.limited?window.RenRecv({H:H,S:S,members:members,sheet:sheet,rec:function(id){ return (main().ren||{})[id]||{}; },redraw:function(){ if(live()&&!typing()&&!document.querySelector('dialog[open]')) draw(); },reload:function(){ if(RG) RG.load(true); }}):null;
  var VIEWS={gt:[gtHome,gtTeams,gtVisitors,gtSum],rt:[rtHome,rtDue,rtFollow,rtSum],gg:[ggHome,ggCard,ggPlan,ggSum],dn:[dnHome,dnPlan,dnGains,dnSum]};
  function draw(){ var r=S.root; if(!r||!r.isConnected) return; css(); var y=window.scrollY; r.textContent=''; r.className='tk';
    if(S.err) r.append(card(line(S.err),btn('Try Again',function(){ S.err=''; S.loaded=''; S.sheets=null; open(); })));
    if(S.app==='dn'&&S.tab.dn===0){ var link='https://oxygenplanterium-bit.github.io/Contact-Reporter/dancecard.html'; r.append(card(el('b','','Dance Card App'),line('Your own card, member matches and one-to-ones.'),btn('Open My Dance Card',function(){ location.href='dancecard.html#lr'; },'primary'),btn('Share Install Link',function(){ H.waShare('Install the Dance Card app and fill your card: '+link); }))); }
    if(!S.sheets){ if(!S.err) r.append(card(line('Loading...'))); return; }
    if(!S.sid){ r.append(card(el('b','','No Chapter Yet'),line('Add a chapter and its members in Attendance Tracker. They will appear here.'))); formsBelow(r); return; }
    add(r,chapters());
    if(S.loaded!==S.sid){ if(!S.err) r.append(card(line('Loading...'))); return; }
    if(!members().length){ r.append(card(el('b','','No Members Yet'),line('Add members to this chapter in Attendance Tracker.'))); formsBelow(r); return; }
    if(H.tabLv&&!(H.tabLv(S.app,S.tab[S.app])>0)){ var first=[0,1,2,3].filter(function(i){ return H.tabLv(S.app,i)>0; })[0]; if(first===undefined){ r.append(card(line('No screens are switched on for you here.'))); return; } S.tab[S.app]=first; }
    if(S.app==='rt'&&RG){ if(RG.checking()&&S.tab.rt===0){ RG.check(r); window.scrollTo(0,y); return; } RG.load(); }
    if(S.app==='gt'&&S.tab.gt===0&&!H.limited&&window.FocusWeek){ var g=el('div','tk-two'); [['Weekly Figures',0],['Focus Week Points',1],['Growth Tools',2]].forEach(function(s){ var b=btn(s[0],function(){ S.fw=s[1]; draw(); },(S.fw||0)===s[1]?'tk-on':''); b.setAttribute('aria-pressed',(S.fw||0)===s[1]); g.append(b); }); r.append(g);
      if(S.fw){ var K={el:el,add:add,card:card,btn:btn,line:line,row:row,who:who,tap:tap,input:input,select:select,field:field,tiles:tiles,bar:bar,share:share,money:money,num:num,ten:ten,newId:newId,today:today,fd:fd,
        head:head,main:main,members:members,totals:totals,visitors:visitors,weekOf:weekOf,date:lastMeeting,cats:catMap,save:save,draw:draw,toast:H.toast,wa:H.waShare,
        waTo:function(ph,t){ try{ window.open('https://wa.me/'+full(ph)+'?text='+encodeURIComponent(t),'_blank','noopener'); }catch(e){} }};
        if(S.fw===2) window.GrowthIdeas.show(r,K); else window.FocusWeek(r,K); window.scrollTo(0,y); return; } }
    VIEWS[S.app][S.tab[S.app]](r); window.scrollTo(0,y); }

  return { redraw:function(){ if(live()&&!typing()&&!document.querySelector('dialog[open]')) draw(); },
    mount:function(node,app){ if(S.app!==app){ S.open=''; } S.app=app; S.root=node; css(); draw(); open(); },
    /* the four buttons in the app header */
    nav:function(app){ return TABS[app].map(function(t,i){ return [t[0],t[1],function(){ S.app=app; go(i); },S.tab[app]===i]; }).filter(function(x,i){ return !H.tabLv||H.tabLv(app,i)>0; }); },
    home:function(app){ S.tab[app]=0; } };
};
