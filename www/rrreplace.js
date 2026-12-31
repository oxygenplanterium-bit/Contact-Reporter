/* Replace an RR or RM form from a changed Word file: read the .docx, compare it with the file the form was made from, apply what differs. */
(function(){
var W='http://schemas.openxmlformats.org/wordprocessingml/2006/main', MC='http://schemas.openxmlformats.org/markup-compatibility/2006';
async function unzip(buf,want){
  var u=new Uint8Array(buf),v=new DataView(buf),e=-1;
  for(var i=u.length-22;i>=0&&i>u.length-66000;i--){ if(v.getUint32(i,true)===0x06054b50){e=i;break} }
  if(e<0) throw new Error('not a zip');
  var n=v.getUint16(e+10,true),p=v.getUint32(e+16,true);
  for(var k=0;k<n;k++){
    var method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
    var name=new TextDecoder().decode(u.subarray(p+46,p+46+nl));
    if(name===want){
      var start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true),data=u.slice(start,start+size);
      if(method===0) return new TextDecoder().decode(data);
      return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    p+=46+nl+xl+cl;
  }
  throw new Error('no document');
}
function clean(t){
  t=t.replace(/_{3,}/g,'______').replace(/\s+/g,' ').trim();
  t=t.replace(/^(\(\s*(\d{1,2}|[a-j])\s*\)|\d{1,2}\s*\.(?!\d)|[a-j]\s*\.(?!\w))\s*/i,'');
  return t;
}
/* every paragraph of the Word file as one line, in reading order */
async function lines(buf){
  var x=new DOMParser().parseFromString(await unzip(buf,'word/document.xml'),'application/xml'),out=[];
  Array.prototype.forEach.call(x.getElementsByTagNameNS(W,'p'),function(p){
    for(var a=p.parentNode;a;a=a.parentNode) if(a.namespaceURI===MC&&a.localName==='Fallback') return;
    var t='';
    Array.prototype.forEach.call(p.getElementsByTagName('*'),function(n){
      if(n.namespaceURI!==W) return;
      var up=n.parentNode; while(up&&!(up.localName==='p'&&up.namespaceURI===W)) up=up.parentNode; if(up!==p) return;
      if(n.localName==='t') t+=n.textContent; else if((n.localName==='tab'&&n.parentNode.localName==='r')||n.localName==='br') t+=' ';
    });
    t=clean(t);
    if(t.length>2&&!/^[\W_\d]+$/.test(t)) out.push(t);
  });
  return out;
}
function words(t){return String(t).toLowerCase().replace(/[’']/g,'').match(/[\p{L}\p{N}]+/gu)||[]}
function like(a,b){var A=words(a),B=words(b);if(!A.length||!B.length)return 0;var m={},n=0;A.forEach(function(w){m[w]=(m[w]||0)+1});B.forEach(function(w){if(m[w]){m[w]--;n++}});return 2*n/(A.length+B.length)}
function same(a,b){return words(a).join(' ')===words(b).join(' ')&&(a.match(/______/g)||[]).length===(b.match(/______/g)||[]).length}
/* what differs between the old file and the new one */
function diff(a,b){
  var n=a.length,m=b.length,L=[],i,j;
  for(i=n;i>=0;i--){L[i]=[];for(j=m;j>=0;j--)L[i][j]=(i===n||j===m)?0:same(a[i],b[j])?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1])}
  var out=[],gi=[],gj=[],kept=0;
  function gap(){
    var used={};
    gi.forEach(function(x){var best=-1,sc=0.4;gj.forEach(function(y){if(used[y])return;var s=like(a[x],b[y]);if(s>sc){sc=s;best=y}});
      if(best<0)out.push({type:'removed',old:a[x],at:x});else{used[best]=1;out.push({type:'changed',old:a[x],text:b[best],at:x})}});
    gj.forEach(function(y){if(!used[y])out.push({type:'added',text:b[y],at:gi.length?gi[gi.length-1]:(i-1)})});
    gi=[];gj=[];
  }
  i=0;j=0;
  while(i<n||j<m){
    if(i<n&&j<m&&same(a[i],b[j])){gap();kept++;i++;j++}
    else if(j>=m||(i<n&&L[i+1][j]>=L[i][j+1]))gi.push(i++);
    else gj.push(j++);
  }
  gap();
  out.kept=n?kept/n:0; return out;
}
/* every piece of wording in a form that a line of the file can belong to */
function items(d){
  var out=[{k:'title',t:d.region+' \u2013 '+d.title},{k:'note',t:d.note}];
  d.sec.forEach(function(s,si){
    ['h','n','foot'].forEach(function(k){if(s[k])out.push({k:k,si:si,t:s[k]})});
    s.q.forEach(function(q,qi){
      out.push({k:'q',si:si,qi:qi,t:q.t});
      q.f.forEach(function(f,fi){
        if(f[1]&&f[1]!==q.t&&!/^(Answer|Blank \d|Before BNI|Now|Understanding|Position|Correct Statement|If False.*)$/.test(f[1])) out.push({k:'label',si:si,qi:qi,fi:fi,t:f[1]});
        if(f[3]&&f[3][0].length>1) f[3].forEach(function(o,oi){out.push({k:'option',si:si,qi:qi,fi:fi,oi:oi,t:o})});
      });
    });
  });
  return out;
}
function place(d,line){
  var best=null,sc=0.45,low=line.toLowerCase();
  items(d).forEach(function(it){
    var t=it.t.toLowerCase(),s=like(it.t,line);
    if(it.k==='option') s=t===low?2:0;
    else if(low.length>18&&t.indexOf(low)>=0&&t.length>low.length) s=Math.max(s,0.9);
    if(s>sc){sc=s;best=it}
  });
  return best;
}
function plan(d,base,now){
  var ch=diff(base,now);
  ch.forEach(function(c){
    if(c.type==='added'){
      for(var i=c.at;i>=0&&!c.after;i--){var it=place(d,base[i]);if(it&&it.si!=null)c.after=it}
      var sec=c.after?d.sec[c.after.si]:d.sec[0];
      c.kind=/______/.test(c.text)?'blank':(sec&&sec.q[0]&&sec.q[0].tf)?'tf':'area';
    }else c.item=place(d,c.old);
  });
  return ch;
}
function make(kind,text,id){
  var k=(text.match(/______/g)||[]).length,f=[],j;
  if(kind==='blank'){for(j=0;j<Math.max(1,k);j++)f.push([id+'_'+j,k>1?'Blank '+(j+1):'Answer','text']);return {t:text,inline:k>0,col:true,f:f}}
  if(kind==='yesno')return {t:text,f:[[id,text,'pick',['Yes','No']]]};
  if(kind==='rating')return {t:text,f:[[id,text,'pick',['1','2','3','4','5']]]};
  if(kind==='tf')return {t:text,col:true,tf:true,f:[[id,'Answer','pick',['True','False']],[id+'c','If False, State The Correct Statement','text']]};
  return {t:text,f:[[id,text,'area']]};
}
/* apply the ticked changes; returns the new form */
function apply(d0,changes){
  var d=JSON.parse(JSON.stringify(d0)),stamp='u'+Date.now().toString(36),gone=[],add=[];
  changes.forEach(function(c,n){
    if(c.off)return;
    var it=c.item;
    if(c.type==='added'){add.push([c,n]);return}
    if(!it)return;
    var q=it.qi!=null?d.sec[it.si].q[it.qi]:null;
    if(c.type==='changed'){
      var put=function(cur){var i=cur.toLowerCase().indexOf(c.old.toLowerCase());return i>=0&&cur.length>c.old.length?cur.slice(0,i)+c.text+cur.slice(i+c.old.length):c.text};
      if(it.k==='title'){var p=put(d.region+' \u2013 '+d.title).split(/\s*[\u2013\u2014]\s*/);if(p.length>1){d.region=p[0];d.title=p.slice(1).join(' \u2013 ')}else d.title=p[0]}
      else if(it.k==='note')d.note=put(d.note);
      else if(it.k==='h'||it.k==='n'||it.k==='foot')d.sec[it.si][it.k]=put(d.sec[it.si][it.k]);
      else if(it.k==='label')q.f[it.fi][1]=c.text;
      else if(it.k==='option')q.f[it.fi][3][it.oi]=c.text;
      else{
        var t=put(q.t),k=(t.match(/______/g)||[]).length;
        if(q.inline){while(q.f.length<k)q.f.push([stamp+n+'_'+q.f.length,'Blank','text']);if(k)q.f.length=k}
        if(q.f.length===1&&q.f[0][1]===q.t)q.f[0][1]=t;
        q.t=t;
      }
    }else if(it.k==='q')gone.push(q);
    else if(it.k==='label'){q.f[it.fi].drop=true}
  });
  add.forEach(function(a){
    var c=a[0],nq=make(c.kind,c.text,stamp+a[1]),si=c.after?c.after.si:0,qs=d.sec[si].q;
    var at=c.after&&c.after.qi!=null?qs.indexOf(c.ref)+1:qs.length;
    if(c.after&&c.after.qi!=null){var prev=d0.sec[si].q[c.after.qi];at=qs.length;for(var i=0;i<qs.length;i++)if(qs[i].t===prev.t||qs[i].f[0][0]===prev.f[0][0]){at=i+1;while(qs[at]&&qs[at].f[0][0].indexOf(stamp)===0)at++;break}}
    qs.splice(at,0,nq);
  });
  d.sec.forEach(function(s){s.q=s.q.filter(function(q){return gone.indexOf(q)<0});s.q.forEach(function(q){q.f=q.f.filter(function(f){return !f.drop})});s.q=s.q.filter(function(q){return q.f.length})});
  d.sec=d.sec.filter(function(s){return s.q.length});
  return d;
}
window.RRReplace={lines:lines,diff:diff,plan:plan,apply:apply};
})();

/* ---- the screens, inside MES: pick the form, check what changed, replace ---- */
(function(){
var BASE={"rm4": ["BNI Hubli Dharwad Belgaum Region–Adaptation Status", "(Growth Ambassador to interact with the member – within 4 months of", "RM 4", "induction)", "Name: Category: Date:", "Chapter:", "new member (interviewee) to be interviewed by member engagement specialist. all answers to be filled by the interviewer only.", "Position of the member on Traffic Lights", "Any Challenges / Concerns stated by the member.", "Ambassadors’ assessment of the member (Strength / Challenges)", "In 2 to 3 points give us the top reasons on how BNI is proving to be beneficial to you?", "BNI training are designed to help you maximise your benefit from BNI. Do you like participating in them?", "Were the trainings relevant? Have you put any of the inputs into practice?", "Traffic Lights and PALMS report of last 6 months’ analysis - performance/participation etc.", "Give feedback what he/she is good at and what he/she has to improve.", "Name of the Interviewer: ______ Signature: ______"], "rm5": ["BNI Hubli Dharwad Belgaum Region–Strength Assessment", "(Member Engagement Specialist to interact with the member – within 7 months from induction)", "RM 5", "Name: Category: Date:", "Chapter:", "new member (interviewee) to be interviewed by member engagement specialist. all answers to be filled by the interviewer only.", "What is that you expect from BNI?", "Any Challenges / Concerns stated by the member.", "Position of the Member on Traffic Lights", "Is he/she enjoying BNI?", "Traffic Lights and PALMS report of last one-year analysis – performance/participation etc.", "Any one suggestion they would have for the chapter", "Would they like to visit another chapter as an observer?", "What role would they like to play in the chapter?", "How effective have they been in getting business from other chapters?", "Is there anyone they would like to connect with for a 1-2-1 in the region?", "Name of the Interviewer: ______ Signature: ______"], "rm6": ["BNI Hubli Dharwad Belgaum", "Form: RM - 6", "BNI Experience Feedback form", "(On completion of 8 months of membership)", "Name: Category:", "Chapter: Mentor: Date:", "[A] Read the questions below and then evaluate the value of your BNI Membership. Your evaluation should be from before you joined BNI to now. From a scale of 0-5, 0 being the lowest to 5 being the highest truly assign a value to the success of BNI.", "Questions to evaluate", "Before", "BNI", "Now", "I speak clearly and confidently about my business", "I have a deeper understanding of many businesses", "I feel I am better connected with local business owners", "My sphere of influence has grown", "I can easily gain advice for my business", "I am comfortable at networking functions", "I feel I have a team of people helping me in business", "I have additional resources to share with my clients", "I have strong friendships", "I have strong leadership qualities", "I have strong presentation skills", "I have a quality of referrals coming to my business", "I have high quality referrals coming to my business", "I am able to ask specifically for the type of new clients I desire", "I enjoy helping others succeed in their business", "My overall business revenue is high", "Total Points -", "[B] Request you to rate the following:", "Your BNI Experience", "GOOD", "FANTASTIC", "AWESOME", "Your participation in Chapter", "COULD IMPROVE", "ACTIVE", "EXCELLENT", "Your desire to Renew Membership", "LIKELY", "MAYBE", "MOST CERTAIN", "YES", "Your recommending BNI to others", "MAYBE", "LIKELY", "YES", "MOST CERTAIN", "[C] Please indicate one action if taken by you or BNI can make a huge positive difference to the BNI experience.", "Can we share your feedback?", "YES", "Member Signature: ______"], "rm7": ["BNI Hubli Dharwad Belgaum Region–Goal Setting", "(Growth D.C. to interact with the member – within 9 months from induction)", "RM 7", "Name: Category: Date:", "Chapter:", "NEW MEMBER (INTERVIEWEE) TO BE INTERVIEWED BY THE GROWTH D.C, ALL ANSWERS TO BE FILLIED BY THE INTERVIWER ONLY.", "Tell me about 3 positive highlights of your BNI journey so far?", "What is the one thing you learnt new in your BNI journey so far?", "What is your business goal for the next year (next 12 months)?", "What percentage of it should you want to generate from BNI?", "What strategies or tools you would use to achieve it?", "What scheduling changes you need to do to achieve your goals?", "Your 3 commitments towards your BNI Chapter in the next 12 months", "Your commitments to yourself in the next 12 months", "Name of the Interviewer: ______ Signature: ______"], "rr1": ["BNI Hubli Dharwad Belgaum Region–President’s Interview", "RR 1", "(President to interview the new member – within 30 days of induction)", "Name: Category: Date:", "Chapter: Mentor:", "New Member(Interviewee) to be Interviewed by President All answers to be filled by the interviewer only", "Tell me more about your Business?", "What are the types of clients you service? Give a cross section from the lowest to most high paying clients.", "Do your customers come to you or do you make sales calls?", "What areas of Karnataka do you service the most?", "How many employees do you have?", "What did you understand by ‘GIVERS GAIN’?", "What is it that you think you can give to the members of the chapter?", "What do you like most about your membership so far?", "Who can I set a 1-2-1 with for you?", "Is there a specific result / referral he is looking for since he has joined BNI?", "To be filled by Member (New Member – Interviewer)", "I have brought ______ referrals / ______ visitors for the meeting.", "I have registered for the MSP on ______ at ______.", "My mentor is ______ and I have spoken to him / her on", "______ (date)", "______ (date)", "______ (date)", "I have done ______ 1-2-1’s and have scheduled ______ 1-2-1’s for the next week.", "To be filled by President in absence of the interviewer (New Member)", "Any Accomplishments of the new member that are noteworthy (to be mentioned when speaking to the Member)", "Please indicate 3 things you love about BNI", "Name of the Interviewer: ______ Signature: ______"], "rr2": ["BNI Hubli Dharwad Belgaum Region–Chapter Impact", "(Mentor Coordinator to interact with the new member – within 60 days of induction)", "RR 2", "Name: Category: Date:", "Chapter: Mentor:", "To be filled by the Interviewee (New member)", "On a scale of 1-5 rate your understanding in the following areas, where 1 is very poor and 5 is excellent.", "Sr. No.", "Question", "Rate", "I understand how to use the BNI Wallet/kit", "I have understood the content of the MSP Training", "I understand the policies and procedures as mentioned in the documentation", "I am satisfied with my 30 sec presentation", "I have logged in and know how to use my BNI Connect account", "I have business cards of all my fellow members in my wallet", "New Member to be interviewed by the Mentor Coordinator All answers to be filled by the interviewer only", "What social circle or other groups you belong to?", "Name the top three things you liked about BNI meeting (Besides the referrals)", "What is that you expect from BNI?", "Explain about participation and training attendance and impact", "The member is aware and is in contact regularly with his / her mentor.", "The mentee is strong in: ______", "The mentee was week in: ______", "Advice given to mentor to help strengthen: ______", "The new member has completed ______ Trainings and is aware of the upcoming training events.", "Any Challenges / Concerns stated by the member.", "Performance of the new member in regards with the Traffic Lights (More to check if the mentor did his/her job)", "Support given to improve scores on Traffic Lights (not to include what the mentee has been told directly to do)", "Is he/she getting enough referrals?", "Is he happy with the number of people who have done 1 – 2 – 1’s with him/her?", "Targets for member if he/she is non-performing", "Give feedback what he/she is good at and what he/she has to improve.", "Name of the Interviewer: ______ Signature: ______"], "rr3": ["BNI Hubli Dharwad Belgaum Region–Progression Story", "(Vice President to interact with the member – within 3 months of", "RR 3", "induction)", "Name: Category: Date:", "Chapter: Mentor:", "Q.1 & Q.2 Answers to be filled by the New Member (Interviewee) Q.3 onwards Vice President needs to conduct the interview", "Fill in the blanks: -", "There are ______ numbers of codes in the code of ethics.", "______ number of people per profession can join a chapter.", "One person can be a member in ______ no. of chapters.", "As a member I am allowed ______ absences in a rolling period of ______ months.", "Visitors can attend meetings up to ______ times.", "In case of issue with membership the matter has to be referred to ______.", "All new members must attend ______ training within ______ days of their induction.", "Meeting fees is to be paid by ______ of every month or as suggested by ______.", "Renewal is not ______.", "Fees paid to BNI are ______.", "True or False (T = true; F = false. If false, state the correct statement)", "It is good to reach as soon as the meeting starts.", "You can promote your business in other chapter meetings.", "When visiting another chapter, you can do 30/ 60 secs presentation.", "You can send a substitute any number of times", "Medical leave can be taken by submitting medical documents by doctor.", "Note: This is an assessment sheet to indicate a member’s understanding of BNI. It in itself is not all encompassing but serves to probe the understanding of the some of the key elements of the membership policies. It is for the mentor of this member to ascertain what additional information or training need to be provided to the new member.", "The member’s understanding of BNI Policies is", "Fair Good Excellent", "The member understands the various roles played in the chapter and has volunteered for or has given name for ______ position.", "What did you understand by ‘GIVERS GAIN’?", "Position of the Member on Traffic Lights", "Acknowledgements and appreciations given so far to the new member", "Is he happy with the number of people who have done 1 – 2 – 1’s with him/her?", "Is there a specific result / referral he/she is looking for since he has joined BNI?", "Is he/she enjoying BNI?", "Name of the Interviewer: ______ Signature: ______"], "rr4": ["BNI Hubli Dharwad Belgaum Region–Adaptation Status", "(Growth Ambassador to interact with the member – within 4 months of", "RR 4", "induction)", "Name: Category: Date:", "Chapter:", "New Member(Interviewee) to be interviewed by the Growth Ambassador, All answers to be filled by the interviewer only.", "Position of the member on Traffic Lights", "Any Challenges / Concerns stated by the member.", "Ambassadors’ assessment of the member (Strength / Challenges)", "In 2 to 3 points give us the top reasons on how BNI is proving to be beneficial to you?", "BNI training are designed to help you maximise your benefit from BNI. Do you like participating in them?", "Were the trainings relevant? Have you put any of the inputs into practice?", "Traffic Lights and PALMS report of last 6 months’ analysis - performance/participation etc.", "Give feedback what he/she is good at and what he/she has to improve.", "Name of the Interviewer: ______ Signature: ______"], "rr5": ["BNI Hubli Dharwad Belgaum Region–Strength Assessment", "(Member Engagement Specialist to interact with the member – within 7 months from induction)", "RR 5", "Name: Category: Date:", "Chapter: Mentor:", "New Member(Interviewee) to be interviewed by the Member Engagement Specialist All answers to be filled by the interviewer only", "What is that you expect from BNI?", "Any Challenges / Concerns stated by the member.", "Position of the Member on Traffic Lights", "Is he/she enjoying BNI?", "Traffic Lights and PALMS report of last one-year analysis – performance/participation etc.", "Any one suggestion they would have for the chapter", "Would they like to visit another chapter as an observer?", "What role would they like to play in the chapter?", "How effective have they been in getting business from other chapters?", "Is there anyone they would like to connect with for a 1-2-1 in the region?", "Name of the Interviewer: ______ Signature: ______"], "rr6": ["Form: RR - 6", "BNI Hubli Dharwad Belgaum", "BNI Experience Feedback form", "(On completion of 8 months of membership)", "Name: Category:", "Chapter: Mentor: Date:", "[A] Read the questions below and then evaluate the value of your BNI Membership. Your evaluation should be from before you joined BNI to now. From a scale of 0-5, 0 being the lowest to 5 being the highest truly assign a value to the success of BNI.", "Questions to evaluate", "Before", "BNI", "Now", "I speak clearly and confidently about my business", "I have a deeper understanding of many businesses", "I feel I am better connected with local business owners", "My sphere of influence has grown", "I can easily gain advice for my business", "I am comfortable at networking functions", "I feel I have a team of people helping me in business", "I have additional resources to share with my clients", "I have strong friendships", "I have strong leadership qualities", "I have strong presentation skills", "I have a quality of referrals coming to my business", "I have high quality referrals coming to my business", "I am able to ask specifically for the type of new clients I desire", "I enjoy helping others succeed in their business", "My overall business revenue is high", "Total Points -", "[B] Request you to rate the following:", "Your BNI Experience", "AWESOME", "FANTASTIC", "GOOD", "Your participation in Chapter", "ACTIVE", "COULD IMPROVE", "EXCELLENT", "Your desire to Renew Membership", "LIKELY", "MAYBE", "MOST CERTAIN", "YES", "Your recommending BNI to others", "MOST CERTAIN", "YES", "LIKELY", "MAYBE", "[C] Please indicate one action if taken by you or BNI can make a huge positive difference to the BNI experience.", "Can we share your feedback?", "YES", "Member Signature: ______"], "rr7": ["BNI Hubli Dharwad Belgaum Region–Goal Setting", "(Growth D.C. to interact with the member – within 9 months from induction)", "RR 7", "Name: Category: Date:", "Chapter: Mentor:", "New Member(Interviewee) to be interviewed by the Growth D.C All answers to be filled by the interviewer only", "Tell me about 3 positive highlights of your BNI journey so far?", "What is the one thing you learnt new in these 9 months?", "What is your business goal for the next year (next 12 months)?", "What percentage of it should you want to generate from BNI?", "What strategies or tools you would use to achieve it?", "What scheduling changes you need to do to achieve your goals?", "Your 3 commitments towards your BNI Chapter in the next 12 months", "Your commitments to yourself in the next 12 months", "Name of the Interviewer: ______ Signature: ______"]};
BASE.rf1=["Assessing the value of your BNI Membership!", "Read the questions below and then evaluate the value of your BNI Membership. Your evaluation should be from before you joined BNI to now. From a scale of 0 – 5, 0 being the lowest to 5 being the highest, truly assign a value to the success of BNI.", "Name :", "Chapter :", "Before Question to evaluate", "Now BNI", "I speak clearly and confidently about my business.", "I have a deeper level of understanding of many businesses.", "I feel I am better connected with local business owners.", "My sphere of influence has grown.", "I can easily gain advice for my business.", "I am comfortable at networking functions.", "I feel I have a team of people helping me in business.", "I have additional resources to share with my clients.", "I have strong friendships.", "I have strong leadership qualities.", "I have strong presentation skills.", "I have a quantity of referrals coming to my business.", "I have high quality referrals coming to my business.", "I have a high conversion rate on referrals.", "I have a high average value per client rate.", "I am able to ask specifically for the type of new clients I desire.", "I enjoy helping others succeed in their business.", "My overall business revenue is higher.", "TOTAL", "Member Signature ______"];BASE.rf2=["Member Self Appraisal Form – Renewal", "Chapter Name ______ Date ______", "Process:", "The Member fills the Self Appraisal Form and submits it along with the Renewal Application Form to the Membership Committee 120 days ahead of renewal date", "The Committee then decides on the next course of action – Approval/Coaching to help Member participate and contribute.", "The Renewal Form with Self Appraisal Sheet is reached to your DC 60 days ahead of renewal date", "Member Name: ______ Date of Renewal: ______", "Renewal Payment to Reach BNI Regional Office before - ______", "My Participation Records :", "8 Months Performance", "(32 Weeks)", "UNACCEPTABLE", "POOR", "ACCEPTABLE", "EXCELLENT", "TRAFFIC LIGHT SCORE", "Grey", "Red", "Amber", "Green", "ATTENDANCE (Abs+Sub+Late)", "REFERRALS", "VISITORS", "ADVANCE TRAININGS", "I am enclosing my BNI Membership Renewal Form and agree & commit to the following:", "Renewing Member : Name:______ Signature:______", "For Membership Committee use", "8 Months Performance", "(32 Weeks)", "UNACCEPTABLE", "POOR", "ACCEPTABLE", "EXCELLENT", "CATEGORY ISSUES", "CHAPTER POSITIONS HELD", "POSITIVE ATTITUDE", "RENEWAL APPROVED", "YES", "Committee Member 1: Name:______ Signature:______", "Committee Member 2: Name:______ Signature:______", "APPROVAL/COMMENTS by DC ______", "Name: ______ Signature: ______"];
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function btn(t,c,fn){var b=el('button','btn'+(c?' '+c:''),t);b.type='button';b.onclick=fn;return b}
var LIB=null;
async function pdfLib(){
  if(!LIB){ var at=function(f){return new URL('vendor/'+f,document.baseURI).href}; await import(at('pdf.worker.min.mjs')); LIB=await import(at('pdf.min.mjs')); }
  return LIB;
}
/* F is the MES forms store; H gives openDlg and toast; done redraws the Forms card */
async function start(H,F,file,done){
  var pdf=/\.pdf$/i.test(file.name)||file.type==='application/pdf',read;
  try{
    var buf=await file.arrayBuffer();
    if(pdf){ H.toast('Reading The PDF\u2026'); var lib=await pdfLib(); await RRPdf.lines(buf,lib,[]); read=function(base){return RRPdf.lines(buf,lib,base)}; }
    else{ var w=await RRReplace.lines(buf); read=function(){return w}; }
  }catch(e){
    H.toast(!pdf?'This File Could Not Be Read. Save It As A Word (.docx) File And Try Again.':e&&e.message==='picture'?'This PDF Is A Scan Or Photo, So Its Words Cannot Be Read Reliably. Please Use The Word File.':'This PDF Could Not Be Read. Check Your Internet, Or Use The Word File.');return}
  function dialog(){var d=el('dialog','ms ms-dlg rr-dlg');document.body.append(d);d.addEventListener('close',function(){d.remove();setTimeout(done,0)});H.openDlg(d);return d}
  function label(id){return F.builtIn().filter(function(f){return f.id===id})[0].label}
  var d=dialog(),sel=el('select');sel.setAttribute('aria-label','Form To Replace');sel.append(new Option('Select Form',''));
  var g=null,last='';F.builtIn().forEach(function(f){if(f.group!==last){last=f.group;g=el('optgroup');g.label=f.group;sel.append(g)}g.append(new Option(f.label,f.id))});
  var go=btn('Continue','primary',function(){var id=sel.value;d.close();review(id)});go.disabled=true;sel.onchange=function(){go.disabled=!sel.value};
  d.append(el('h2','','Which Form Should It Replace?'),el('div','rr-mut',file.name),sel,go,btn('Cancel','',function(){d.close()}));
  async function review(id){
    var code=label(id).split(' ')[0],cur=F.current(id),def=cur?cur.def:window.RRForms.def(id),base=cur?cur.base:BASE[id],now,ch;
    try{now=await read(base);ch=RRReplace.plan(def,base,now);if(pdf)ch=RRPdf.settle(ch,base,now)}catch(e){H.toast('This File Could Not Be Read. Please Use The Word File.');return}
    var d=dialog();d.append(el('h2','','Changes For '+code));
    if(ch.kept<0.4)d.append(el('div','rr-warn','This File Looks Very Different From '+code+'. Check That You Picked The Right Form.'));
    if(pdf)d.append(el('div','rr-warn','Read From A PDF. Please Check Each Line Before Replacing.'));
    var real=ch.filter(function(c){return c.type==='added'||c.item}),lost=ch.filter(function(c){return c.type!=='added'&&!c.item});
    d.append(el('div','rr-mut',real.length?'Untick Anything You Do Not Want. You Can Edit The New Wording.':'No Changes Found In This File.'));
    real.forEach(function(c){
      var k=el('div','rr-ch'),top=el('label','rr-tick'),cb=el('input');cb.type='checkbox';cb.checked=true;cb.onchange=function(){c.off=!cb.checked;k.style.opacity=c.off?'.5':''};
      top.append(cb,el('b','',c.type==='added'?'Added':c.type==='removed'?'Removed':'Changed'));k.append(top);
      if(c.type!=='added')k.append(el('div','rr-old',c.old));
      if(c.type!=='removed'){var t=el('textarea');t.value=c.text;t.rows=3;t.setAttribute('aria-label','New Wording');t.oninput=function(){c.text=t.value};k.append(t)}
      if(c.type==='added'){var s=el('select');s.setAttribute('aria-label','Answer Type');[['area','Answer Box'],['blank','Fill In The Blank'],['yesno','Yes / No'],['tf','True / False'],['rating','Rating 1 To 5']].forEach(function(o){s.append(new Option('Answer Type: '+o[1],o[0]))});s.value=c.kind;s.onchange=function(){c.kind=s.value};k.append(s)}
      d.append(k);
    });
    if(lost.length){var w=el('div','rr-warn','Not Applied, Because No Matching Place Was Found:');lost.forEach(function(c){w.append(el('div','','\u2022 '+(c.old||c.text)))});d.append(w)}
    var made=function(){return RRReplace.apply(def,ch)};
    var see=btn('Preview New '+code,'',function(){window.RRForms.set(id,made());F.open(id);var x=document.getElementById('dlgRR');if(x)x.addEventListener('close',function(){var c=F.current(id);window.RRForms.set(id,c?c.def:null)})});
    var rep=btn('Replace '+code,'primary',async function(){
      if(ch.kept<0.4&&rep.textContent!=='Sure? Tap Again'){rep.textContent='Sure? Tap Again';return}
      rep.disabled=true;var ok=await F.replace(id,made(),now,file.name);
      if(!ok){rep.disabled=false;H.toast('Not Saved. Check Your Internet And Try Again.');return}
      d.close();H.toast(code+' Replaced');});
    if(!real.length){see.disabled=true;rep.disabled=true}
    d.append(see,rep,btn('Cancel','',function(){d.close()}));d.scrollTop=0;
  }
}
window.RRReplace.start=start;
})();
