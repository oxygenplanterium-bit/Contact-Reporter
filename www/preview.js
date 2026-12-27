/* Owner's User Mode: while looking at the app as one person, everything this phone stores is kept in a
   separate corner, so the owner's own saved data and unsent changes are never touched. Loaded before anything else. */
(function(){
  var id=''; try{ id=sessionStorage.getItem('crAs')||''; }catch(e){}
  if(!id) return;
  var P='pv|'+id+'|', KEEP={'sb-contactreporter-auth':1,'crTheme':1,'crViewAs':1};
  var S=Storage.prototype, get=S.getItem, set=S.setItem, rem=S.removeItem;
  var key=function(store,k){ return store===window.localStorage&&!KEEP[k]?P+k:k; };
  S.getItem=function(k){ return get.call(this,key(this,String(k))); };
  S.setItem=function(k,v){ return set.call(this,key(this,String(k)),v); };
  S.removeItem=function(k){ return rem.call(this,key(this,String(k))); };
  if(window.IDBFactory){ var open=IDBFactory.prototype.open; IDBFactory.prototype.open=function(n,v){ n='pv_'+id+'_'+n; return v===undefined?open.call(this,n):open.call(this,n,v); }; }
  try{ localStorage.setItem('crPolicy_'+id,'1'); localStorage.setItem('crTour','1'); }catch(e){}
  window.crPreview={id:id, people:[], exit:function(mode){ try{ sessionStorage.removeItem('crAs'); set.call(localStorage,'crMode',mode||'owner'); }catch(e){} location.reload(); }};
})();
