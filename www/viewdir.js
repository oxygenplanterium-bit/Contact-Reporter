/* Who the owner can view as: Members and Coordinators chapter wise, and all app Users. */
(function(){
  var ten=function(p){ var d=String(p||'').replace(/\D/g,'').slice(-10); return d.length===10?d:''; };
  var low=function(s){ return String(s||'').toLowerCase().replace(/\s+/g,' ').trim(); };
  var chKey=function(s){ return low(s).replace(/\s*chapter$/,''); };
  var by=function(a,b){ return a.localeCompare(b); };
  /* d: {contacts:[{id,n,p,bc}], users:{id:user}, att:{sid:sheet}, mescfg:{sid:cfg}, ids:[logins that can be viewed]} */
  window.crViewDir=function(d){
    var users=d.users||{}, can={}, byPhone={};
    (d.ids||[]).forEach(function(id){ can[id]=true; var ph=ten((users[id]||{}).ph); if(ph&&!byPhone[ph]) byPhone[ph]=id; });
    var people=[], idx={};
    /* one person per phone number, or contact id, or name */
    function person(x){ var ph=ten(x.ph), keys=[]; if(ph) keys.push('p:'+ph); if(x.cid) keys.push('c:'+x.cid); if(x.uid) keys.push('u:'+x.uid);
      var p=null; keys.forEach(function(k){ p=p||idx[k]; }); if(!p&&!keys.length) p=idx['n:'+low(x.n)];
      if(!p){ p={n:x.n,ph:ph,uid:'',bc:'',ch:[],roles:[]}; people.push(p); }
      if(!p.ph) p.ph=ph; if(x.uid&&can[x.uid]) p.uid=x.uid; if(x.bc&&!p.bc) p.bc=x.bc;
      keys.forEach(function(k){ idx[k]=p; }); if(!idx['n:'+low(p.n)]) idx['n:'+low(p.n)]=p; return p; }
    (d.contacts||[]).forEach(function(c){ if(c&&c.n) person({n:c.n,ph:c.p,cid:c.id,bc:c.bc}); });
    var names={};
    function inCh(p,key){ if(p.ch.indexOf(key)<0) p.ch.push(key); }
    Object.keys(d.att||{}).forEach(function(sid){ var sh=d.att[sid]||{}; if(!sh.n) return; var key=chKey(sh.n); names[key]=/chapter/i.test(sh.n)?sh.n:sh.n+' Chapter';
      var all=Object.assign({},sh.pool||{},sh.mem||{});
      Object.keys(all).forEach(function(cid){ var m=all[cid]; if(m&&m.n) inCh(person({n:m.n,ph:m.ph,cid:cid}),key); });
      function role(title,n,cid,uid){ if(!n&&uid) n=(users[uid]||{}).n; if(!n) return; var p=person({n:n,cid:cid,uid:uid,ph:((all[cid]||{}).ph)||((users[uid]||{}).ph)}); p.roles.push({t:title,k:key}); }
      if(Array.isArray(sh.rl)) sh.rl.forEach(function(r){ (Array.isArray(r.m)?r.m:[]).forEach(function(m){ role(r.n,m.n,m.id,m.u); }); });
      else { if(sh.co) role('Attendance Coordinator',sh.cn,'',sh.co); var o=sh.ob||{}, on=sh.obn||{}; [['pr','President'],['vp','Vice President'],['st','Secretary / Treasurer (ST)']].forEach(function(x){ if(o[x[0]]) role(x[1],on[x[0]],'',o[x[0]]); }); }
      var mc=(d.mescfg||{})[sid];
      if(mc&&(mc.mc||mc.mp)){ var u=mc.mc||byPhone[ten(mc.mp)]||'', n=mc.mn||(users[u]||{}).n; if(n||u){ var p=person({n:n||'',uid:u,ph:mc.mp||(users[u]||{}).ph}); if(!p.roles.some(function(r){ return r.k===key&&/MES/i.test(r.t); })) p.roles.push({t:'MES Coordinator',k:key}); } }
    });
    /* logins: by the phone number when a role did not name one */
    people.forEach(function(p){ if(!p.uid&&p.ph&&byPhone[p.ph]) p.uid=byPhone[p.ph];
      if(!p.ch.length&&low(p.bc)){ var k=chKey(p.bc); if(!names[k]) names[k]=/chapter/i.test(p.bc)?p.bc:p.bc+' Chapter'; p.ch.push(k); } });
    function row(p,sub){ return {id:p.uid,label:p.n,sub:p.uid?sub:'No app login',off:!p.uid}; }
    function roleText(p,key){ var out=[]; p.roles.forEach(function(r){ var t=r.k===key?r.t:r.t+' ('+String(names[r.k]||'').replace(/\s*chapter$/i,'')+')'; if(out.indexOf(t)<0) out.push(t); }); return out.join(', '); }
    function grouped(list){ var out=[], keys=Object.keys(names).sort(function(a,b){ return by(names[a],names[b]); });
      keys.concat(['']).forEach(function(k){ var l=list.filter(function(p){ return k?p.ch.indexOf(k)>=0:!p.ch.length; }).sort(function(a,b){ return by(a.n,b.n); });
        if(!l.length) return; out.push({head:true,label:(k?names[k]:'No Chapter')+' ('+l.length+')'}); l.forEach(function(p){ out.push(row(p,roleText(p,k))); }); });
      return out; }
    var us=(d.ids||[]).map(function(id){ var u=users[id]||{}; return {id:id,label:u.n||'User',sub:u.rl==='su'?'SuperUser':u.mn===true?'Main User / Captain':'User'}; }).sort(function(a,b){ return by(a.label,b.label); });
    return [['Members',grouped(people)],['Coordinators',grouped(people.filter(function(p){ return p.roles.length; }))],['Users',us]];
  };
})();
