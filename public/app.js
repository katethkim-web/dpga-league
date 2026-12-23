(function(){
'use strict';
var TEAMS = {
  D:[{name:'팀시온',members:['이병주','신대섭','최시온']},{name:'팀지수',members:['김진혁','서인원','신지수']},{name:'팀경일',members:['이후탁','현강환','김경일']},{name:'팀문석',members:['오지훈','정동헌','최문석']},{name:'팀태형',members:['한상욱','김선민','김태형']}],
  P:[{name:'팀가영',members:['이명운','안경주','김가영']},{name:'팀대훈',members:['문성록','염준호','이대훈']},{name:'팀선우',members:['김소연','이석주','이선우']},{name:'팀근규',members:['송이정','강승두','박근규']},{name:'팀재호',members:['윤동철','박  민','김재호']}]
};
var LG = {D:'D리그',P:'P리그',WC:'와카전',SF:'4강전',R:'패자부활전',F:'결승전'};
var TAG = {D:'D',P:'P',WC:'와카',SF:'4강',R:'부활',F:'결승'};
var TBD = '미정';
var COURSES = ['스릭슨브레이브(스릭슨/젝시오)','포도cc(포도/자두)','스카이뷰cc','장수cc','하이원cc','세종에머슨cc(레이크/밸리)','소피아그린(세종/여강)','골프존카운티 안성H'];
var WHEEL_LABEL = ['스릭슨브레이브','포도cc','스카이뷰cc','장수cc','하이원cc','세종에머슨cc','소피아그린','안성H'];
function lastSpin(){try{return JSON.parse(localStorage.getItem('dpga-spin')||'null');}catch(_){return null;}}
/* Each team excludes up to 2 courses, or picks 'none' (코스제외없음). null = not chosen yet. */
var NONE = 'none';
var ex = [null, null];
(function(){var l=lastSpin();if(l&&Array.isArray(l.ex)&&l.ex.length===2)ex=l.ex;})();
function pool(){var out=[];for(var i=0;i<COURSES.length;i++){if(!exList(0).concat(exList(1)).some(function(x){return x===i;}))out.push(i);}return out;}
function exList(t){return Array.isArray(ex[t])?ex[t]:[];}
function restRot(){var l=lastSpin(),pl=pool(),seg=360/pl.length,k=l?pl.indexOf(COURSES.indexOf(l.course)):-1;return k<0?-seg/2:-(k*seg+seg/2);}
var wheelRot = restRot(), spinning = false;
function saveSpin(v){try{localStorage.setItem('dpga-spin',JSON.stringify(v));}catch(_){}}
function isPO(lg){return lg==='WC'||lg==='SF'||lg==='R'||lg==='F';}
function is3(lg){return lg==='R'||lg==='F';} /* 패자부활전·결승: three teams, 1st place only */
function slots(m){return is3(m.lg)?['a','b','c']:['a','b'];}
function teamsOf(m){return slots(m).map(function(k){return m[k]||TBD;});}
function hasTbd(m){return teamsOf(m).indexOf(TBD)>=0;}
function winWord(m){return m.lg==='F'?'우승':m.lg==='R'?'1등':'승';}
function kls(lg){return isPO(lg)?'K':lg;}
function teamInfo(n){var all=TEAMS.D.concat(TEAMS.P);return all.filter(function(t){return t.name===n;})[0];}
function teamOpts(lg,sel){
  function o(n){return '<option'+(n===sel?' selected':'')+'>'+esc(n)+'</option>';}
  if(!isPO(lg))return TEAMS[lg].map(function(t){return o(t.name);}).join('');
  return o(TBD)+'<optgroup label="D리그">'+TEAMS.D.map(function(t){return o(t.name);}).join('')+'</optgroup><optgroup label="P리그">'+TEAMS.P.map(function(t){return o(t.name);}).join('')+'</optgroup>';
}
var S = {matches:[]}, loaded=false, loadErr='', month=null, openId=null, armDel=false, busy=false;
var app = document.getElementById('app');

function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function short(n){return n.replace(/^팀/,'');}
function pad(n){return (n<10?'0':'')+n;}
function todayStr(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function sorted(){return S.matches.slice().sort(function(x,y){return (x.date+x.time).localeCompare(y.date+y.time);});}
function wd(ds){var d=new Date(ds+'T00:00:00');return '일월화수목금토'[d.getDay()];}
function mmdd(ds){return ds.slice(5,7)+'-'+ds.slice(8,10);}
function korTime(t){var h=+t.slice(0,2),m=+t.slice(3,5);return h+'시'+(m?m+'분':'');}
function winner(m){return m.r==='A'?m.a:m.r==='B'?m.b:m.r==='C'?m.c:null;}
/* ---- bracket: fill '미정' slots from earlier results (WC from league 3rd places; 부활전 = 4강 패자+와카 승자; 결승 = 4강 승자+부활전 1등) ---- */
function byStage(lg){return S.matches.filter(function(m){return m.lg===lg;}).sort(function(x,y){return (x.date+x.time).localeCompare(y.date+y.time);});}
function leagueLeft(lg){return S.matches.filter(function(m){return m.lg===lg&&!m.r;}).length;}
function seeds(){
  var d=standings('D'),p=standings('P');
  return {D:d.slice(0,3).map(function(r){return r.name;}),P:p.slice(0,3).map(function(r){return r.name;}),final:leagueLeft('D')===0&&leagueLeft('P')===0};
}
function decided(lg){return byStage(lg).filter(function(m){return m.r&&m.r!=='D'&&!hasTbd(m);});}
function losersOf(m){var w=winner(m);return teamsOf(m).filter(function(t){return t!==w;});}
function fillSlots(m,cands){
  var used=teamsOf(m).filter(function(t){return t!==TBD;});
  cands=cands.filter(function(t){return t&&used.indexOf(t)<0;});
  slots(m).forEach(function(k){if((m[k]||TBD)===TBD&&cands.length){m[k]=cands.shift();m.auto=m.auto||{};m.auto[k]=1;}});
}
function bracketPeople(){
  var sd=seeds(),sf=decided('SF'),wc=decided('WC'),rr=decided('R');
  return {
    wc: sd.final?[sd.D[2],sd.P[2]]:[],
    sf: sd.final?[[sd.D[0],sd.P[1]],[sd.D[1],sd.P[0]]]:[],
    r: sf.reduce(function(a,m){return a.concat(losersOf(m));},[]).concat(wc.map(winner)),
    f: sf.map(winner).concat(rr.map(winner))
  };
}
function setMatches(raw){
  S.raw=raw;
  S.matches=raw.map(function(m){var v=Object.assign({},m);if(is3(v.lg)&&!v.c)v.c=TBD;return v;});
  var bp=bracketPeople(); byStage('WC').forEach(function(m){fillSlots(m,bp.wc.slice());});
  var sfp=bracketPeople().sf;
  byStage('SF').forEach(function(m){
    var named=teamsOf(m).filter(function(t){return t!==TBD;});
    var pair=sfp.filter(function(pr){return named.every(function(t){return pr.indexOf(t)>=0;});})[0];
    if(pair){fillSlots(m,pair.slice());sfp=sfp.filter(function(pr){return pr!==pair;});}
  });
  bp=bracketPeople(); byStage('R').forEach(function(m){fillSlots(m,bp.r.slice());});
  bp=bracketPeople(); byStage('F').forEach(function(m){fillSlots(m,bp.f.slice());});
}
/* 예선(리그전) and 결선 lists fold separately; each viewer's choice is remembered on their device */
var FOLDS={q:{title:'예선 일정·결과',pick:function(m){return !isPO(m.lg);}},f:{title:'결선 일정·결과',pick:function(m){return isPO(m.lg);}}};
var foldOpen={};
/* folded by default; opens only if this viewer opened it before */
Object.keys(FOLDS).forEach(function(k){try{foldOpen[k]=localStorage.getItem('dpga-fold-'+k)==='open';}catch(_){foldOpen[k]=false;}});
function foldHtml(k){
  var f=FOLDS[k],ms=S.matches.filter(f.pick),done=ms.filter(function(m){return m.r;}).length,open=foldOpen[k];
  return '<section><button class="fold" data-fold="'+k+'" aria-expanded="'+open+'" aria-controls="list-'+k+'"><h2>'+f.title+'</h2><span class="sub">'+done+' / '+ms.length+'경기 종료</span><span class="chev" aria-hidden="true">'+(open?'접기 ▲':'펼치기 ▼')+'</span></button>'+
    '<div class="list" id="list-'+k+'"'+(open?'':' hidden')+'>'+(ms.length?listHtml(f.pick):'<p class="empty">아직 등록된 경기가 없어요</p>')+'</div></section>';
}
function byId(id){return S.matches.filter(function(x){return x.id===id;})[0];}

/* PIN: kept only in this browser for convenience */
function getPin(){try{return localStorage.getItem('dpga-pin')||'';}catch(_){return '';}}
function setPin(p){try{if(p)localStorage.setItem('dpga-pin',p);else localStorage.removeItem('dpga-pin');}catch(_){}}

function standings(lg){
  var rows=TEAMS[lg].map(function(t,i){return {name:t.name,members:t.members,w:0,d:0,l:0,i:i};});
  var by={}; rows.forEach(function(r){by[r.name]=r;});
  S.matches.forEach(function(m){
    if(m.lg!==lg||!m.r||!by[m.a]||!by[m.b])return;
    if(m.r==='D'){by[m.a].d++;by[m.b].d++;}
    else {var w=m.r==='A'?m.a:m.b,l=m.r==='A'?m.b:m.a;by[w].w++;by[l].l++;}
  });
  rows.forEach(function(r){r.pt=r.w*3+r.d;});
  /* 승자승: among teams level on points, rank by points earned in the matches between those teams only */
  rows.forEach(function(r){
    var tied=rows.filter(function(o){return o.pt===r.pt;}).map(function(o){return o.name;});
    r.h2h=0;
    if(tied.length<2)return;
    S.matches.forEach(function(m){
      if(m.lg!==lg||!m.r||tied.indexOf(m.a)<0||tied.indexOf(m.b)<0)return;
      if(m.r==='D'){if(m.a===r.name||m.b===r.name)r.h2h+=1;}
      else if((m.r==='A'?m.a:m.b)===r.name)r.h2h+=3;
    });
  });
  function cmp(x,y){return (y.pt-x.pt)||(y.h2h-x.h2h)||(y.w-x.w)||(x.l-y.l);}
  rows.sort(function(x,y){return cmp(x,y)||(x.i-y.i);});
  rows.forEach(function(r){r.rank=1+rows.filter(function(o){return cmp(o,r)<0;}).length;});
  return rows;
}


function vsHtml(m){
  var w=winner(m);
  function nm(n){var c=!m.r||m.r==='D'?'':(n===w?'wn':'ls');return '<span class="'+c+'">'+esc(n)+'</span>';}
  return teamsOf(m).map(nm).join('<span class="x">vs</span>');
}
function resultPill(m){
  if(m.r==='D')return '<span class="pill draw">무승부</span>';
  if(m.r)return '<span class="pill done">'+esc(short(winner(m)))+' '+winWord(m)+'</span>';
  if(hasTbd(m))return '<span class="pill wait">팀 미정</span>';
  return '<span class="pill go">결과 입력</span>';
}
function monthsAvail(){
  var set={'2026-11':1,'2026-12':1}; S.matches.forEach(function(m){set[m.date.slice(0,7)]=1;});
  return Object.keys(set).sort();
}

function calendarHtml(){
  var ms=monthsAvail(); if(ms.indexOf(month)<0)month=ms[0];
  var y=+month.slice(0,4),mo=+month.slice(5,7);
  var first=new Date(y,mo-1,1),start=new Date(y,mo-1,1-first.getDay());
  var last=new Date(y,mo,0),cells=Math.ceil((first.getDay()+last.getDate())/7)*7;
  var byDate={}; sorted().forEach(function(m){(byDate[m.date]=byDate[m.date]||[]).push(m);});
  var t=todayStr(),h='';
  ['일','월','화','수','목','금','토'].forEach(function(d,i){h+='<div class="dow'+(i===0?' sun':i===6?' sat':'')+'">'+d+'</div>';});
  for(var i=0;i<cells;i++){
    var d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);
    var ds=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
    h+='<div class="day'+(d.getMonth()!==mo-1?' out':'')+(ds===t?' today':'')+'"><span class="n">'+d.getDate()+'</span>';
    (byDate[ds]||[]).forEach(function(m){
      var w=winner(m),inner;
      var N=function(n,c){return '<span class="nm'+(c?' '+c:'')+'">'+esc(short(n))+'</span>';};
      if(m.r==='D')inner=N(m.a)+'·<wbr>'+N(m.b)+' <span class="dw nm">무</span>';
      else if(m.r)inner='<span class="wn nm">'+esc(short(w))+' '+winWord(m)+'</span> '+losersOf(m).map(function(t){return N(t,'ls');}).join('·<wbr>');
      else inner=teamsOf(m).map(function(t){return N(t);}).join('·<wbr>');
      h+='<button class="chip '+kls(m.lg)+'" data-id="'+esc(m.id)+'" aria-label="'+esc(LG[m.lg]+' '+teamsOf(m).join(' 대 '))+'"><span class="t">'+TAG[m.lg]+' '+m.time+'</span>'+inner+'</button>';
    });
    h+='</div>';
  }
  var idx=ms.indexOf(month);
  return '<div class="cal"><div class="cal-top"><button class="navb" data-nav="-1" aria-label="이전 달"'+(idx<=0?' disabled':'')+'>‹</button><strong>'+y+'년 '+mo+'월</strong><button class="navb" data-nav="1" aria-label="다음 달"'+(idx>=ms.length-1?' disabled':'')+'>›</button></div><div class="grid">'+h+'</div></div>';
}

function tableHtml(lg){
  var rows=standings(lg).map(function(r){
    return '<tr class="'+(r.rank===1?'top':'')+'"><td class="rk">'+r.rank+'</td><td class="tm"><b>'+esc(r.name)+'</b><small>'+esc(r.members.join(' · '))+'</small></td><td class="w">'+r.w+'</td><td class="dr">'+r.d+'</td><td class="l">'+r.l+'</td><td class="pt">'+r.pt+'</td></tr>';
  }).join('');
  return '<div class="tbl"><div class="tbl-h '+lg+'"><span class="tag '+lg+'">'+lg+'</span>'+LG[lg]+'</div><table><thead><tr><th>순위</th><th style="text-align:left;padding-left:6px">팀</th><th>승</th><th>무</th><th>패</th><th>승점</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}

function listHtml(pick){
  var t=todayStr(),groups={},order=[];
  sorted().filter(pick).forEach(function(m){if(!groups[m.date]){groups[m.date]=[];order.push(m.date);}groups[m.date].push(m);});
  if(!order.length)return '<p class="empty">'+(loaded?'등록된 경기가 없습니다.':'경기 일정을 불러오는 중…')+'</p>';
  return order.map(function(ds){
    return '<div class="dgroup"><div class="date-h"><b>'+(+ds.slice(5,7))+'/'+(+ds.slice(8,10))+'</b><span>('+wd(ds)+')</span>'+(ds===t?'<span class="td">오늘</span>':'')+'</div><div class="rows">'+
      groups[ds].map(function(m){return '<button class="row" data-id="'+esc(m.id)+'"><span class="tm">'+m.time+'</span><span class="tag '+kls(m.lg)+'">'+TAG[m.lg]+'</span><span class="vs">'+vsHtml(m)+'</span>'+resultPill(m)+'</button>';}).join('')+
    '</div></div>';
  }).join('');
}

/* The add form keeps what the user is typing in ADD, so the 20-second refresh (which redraws the page) never wipes it. */
var ADD={lg:'D',date:todayStr(),a:null,b:null,c:'미정',time:'20:00'};
function addHtml(){
  var lgs=[['D','D리그'],['P','P리그'],['WC','와카전'],['SF','4강전'],['R','패자부활전(3팀)'],['F','결승전(3팀)']];
  return '<section><div class="sec-h"><h2>경기 추가</h2></div>'+
  '<form class="add" id="addf" novalidate><label>리그<select id="add-lg">'+lgs.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===ADD.lg?' selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></label>'+
  '<label>날짜<input id="add-date" type="date" value="'+esc(ADD.date)+'" required></label>'+
  '<label>팀1<select id="add-a">'+teamOpts(ADD.lg,ADD.a)+'</select></label><label>팀2<select id="add-b">'+teamOpts(ADD.lg,ADD.b)+'</select></label>'+
  '<label class="full" id="add-cl"'+(is3(ADD.lg)?'':' hidden')+'>팀3<select id="add-c">'+teamOpts('R',ADD.c)+'</select></label>'+
  '<label class="full">시간<input id="add-time" type="time" value="'+esc(ADD.time)+'" required></label>'+
  '<button class="btn main full" type="submit">경기 추가</button></form></section>';
}
var addFresh=false;
function readAdd(){
  if(addFresh){addFresh=false;return;}
  var g=function(id){var el=document.getElementById(id);return el?el.value:null;};
  if(!document.getElementById('addf'))return;
  ADD={lg:g('add-lg'),date:g('add-date'),a:g('add-a'),b:g('add-b'),c:g('add-c'),time:g('add-time')};
}

/* ---- course roulette: runs only in this browser, nothing is saved to the server ---- */
function exChipsHtml(t){
  var sel=ex[t],h='';
  COURSES.forEach(function(c,i){var on=Array.isArray(sel)&&sel.indexOf(i)>=0;h+='<button class="exchip'+(on?' on':'')+'" data-ex="'+t+'" data-i="'+i+'" aria-pressed="'+on+'">'+esc(WHEEL_LABEL[i])+'</button>';});
  h+='<button class="exchip none'+(sel===NONE?' on':'')+'" data-ex="'+t+'" data-i="none" aria-pressed="'+(sel===NONE)+'">코스제외없음</button>';
  return h;
}
function exSummary(t){var s=ex[t];if(s===NONE)return '제외 없음';if(!s||!s.length)return '아직 안 고름';return s.map(function(i){return WHEEL_LABEL[i];}).join(', ')+' 제외';}
/* Spinning is allowed once either team has chosen anything (코스제외없음 alone is enough); an unchosen team excludes nothing. No PIN. */
function ready(){return ex.some(function(s){return s===NONE||(Array.isArray(s)&&s.length>0);});}
function spinResultHtml(){
  var l=lastSpin();
  if(l&&l.ex&&JSON.stringify(l.ex)===JSON.stringify(ex))return '결과: <b>'+esc(l.course)+'</b><small>'+esc(l.at)+'</small>';
  return ready()?'남은 코스 '+pool().length+'개로 돌릴 준비가 됐어요':'제외할 코스를 고르거나 코스제외없음을 눌러 주세요 (팀마다 최대 2개)';
}
function rouletteHtml(){
  return '<section id="roulette"><div class="sec-h"><h2>코스 룰렛</h2><span class="sub">팀마다 코스를 최대 2개 빼고 돌려요</span></div>'+
   '<div class="roul">'+
   [0,1].map(function(t){return '<div class="exbox"><div class="exhead"><b>'+(t+1)+'팀 제외 코스</b><span id="exsum'+t+'">'+esc(exSummary(t))+'</span></div><div class="exchips">'+exChipsHtml(t)+'</div></div>';}).join('')+
   '<div class="wheelbox"><div class="pointer" aria-hidden="true"></div><div class="wheelclip"><canvas id="wheel" width="560" height="560" role="img" aria-label="코스 룰렛"></canvas></div></div>'+
   '<p class="spinres" id="spin-result" aria-live="polite">'+spinResultHtml()+'</p>'+
   '<div class="btns"><button class="btn main" id="spin" style="flex:1"'+(spinning?' disabled':'')+'>룰렛 돌리기</button><button class="btn ghost" id="exreset">다시 고르기</button></div>'+
   '</div></section>';
}
function refreshRoulette(){
  var sec=document.getElementById('roulette'); if(!sec)return;
  var tmp=document.createElement('div');tmp.innerHTML=rouletteHtml();sec.replaceWith(tmp.firstChild);drawWheel();
}
function toggleEx(t,v){
  if(spinning)return;
  var cur=ex[t];
  if(v===NONE){ex[t]=(cur===NONE)?null:NONE;}
  else{
    var i=+v,arr=Array.isArray(cur)?cur.slice():[];
    var at=arr.indexOf(i);
    if(at>=0)arr.splice(at,1);
    else{if(arr.length>=2){toast('팀마다 최대 2개까지 뺄 수 있어요');return;}arr.push(i);arr.sort(function(a,b){return a-b;});}
    ex[t]=arr.length?arr:null;
  }
  wheelRot=restRot();refreshRoulette();
}
function cssVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
function drawWheel(){
  var c=document.getElementById('wheel'); if(!c)return;
  var pl=pool(),n=pl.length,g=c.getContext('2d'),R=c.width/2,seg=2*Math.PI/n;
  var fills=[cssVar('--turf'),cssVar('--d'),cssVar('--p'),cssVar('--k')];
  g.clearRect(0,0,c.width,c.height);
  for(var k=0;k<n;k++){
    var a0=-Math.PI/2+k*seg, col=k%4;
    if(k===n-1&&col===0)col=2; /* keep the last slice from matching the first */
    g.beginPath();g.moveTo(R,R);g.arc(R,R,R-6,a0,a0+seg);g.closePath();
    g.fillStyle=fills[col];g.fill();g.lineWidth=3;g.strokeStyle=cssVar('--surface');g.stroke();
    var mid=a0+seg/2,left=Math.cos(mid+wheelRot*Math.PI/180)<-0.01; /* flip labels that sit on the left at rest so they read upright */
    g.save();g.translate(R,R);g.rotate(left?mid+Math.PI:mid);g.textBaseline='middle';
    g.fillStyle='#ffffff';g.font='700 26px "IBM Plex Sans KR", sans-serif';
    if(left){g.textAlign='left';g.fillText(WHEEL_LABEL[pl[k]],-(R-26),0);}else{g.textAlign='right';g.fillText(WHEEL_LABEL[pl[k]],R-26,0);}
    g.restore();
  }
  g.beginPath();g.arc(R,R,34,0,2*Math.PI);g.fillStyle=cssVar('--surface');g.fill();
  c.style.transition='none';c.style.transform='rotate('+wheelRot+'deg)';
}
function doSpin(){
  if(spinning)return;
  if(!ready()){toast('제외할 코스를 고르거나 코스제외없음을 눌러 주세요');return;}
  var pl=pool(),n=pl.length,seg=360/n,k;
  try{var u=new Uint32Array(1);crypto.getRandomValues(u);k=u[0]%n;}catch(_){k=Math.floor(Math.random()*n);}
  var course=COURSES[pl[k]];
  var target=-(k*seg+seg/2)+(Math.random()-.5)*seg*0.6;
  var final=wheelRot+5*360+(((target-wheelRot)%360)+360)%360;
  var c=document.getElementById('wheel'),btn=document.getElementById('spin');
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var d=new Date();
  var done=function(){
    wheelRot=final%360;spinning=false;
    saveSpin({course:course,ex:ex,at:(d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())+'에 돌림 · 1팀 '+(ex[0]?exSummary(0):'제외 없음')+' · 2팀 '+(ex[1]?exSummary(1):'제외 없음')});
    refreshRoulette();toast(course+' 당첨!');
  };
  spinning=true;if(btn)btn.disabled=true;
  document.querySelectorAll('.exchip').forEach(function(b){b.disabled=true;});
  var r0=document.getElementById('spin-result');if(r0)r0.textContent='돌아가는 중…';
  if(!c||reduce){done();return;}
  c.style.transition='transform 4.2s cubic-bezier(.12,.72,.12,1)';c.style.transform='rotate('+final+'deg)';
  setTimeout(done,4300);
}

function bracketHtml(){
  var sd=seeds(),bp=bracketPeople();
  function nm(t,ph){return t?'<b>'+esc(t)+'</b>':'<i>'+esc(ph)+'</i>';}
  function stageMatches(lg){
    var ms=byStage(lg);
    if(!ms.length)return '<p class="bnote">경기 미등록</p>';
    return ms.map(function(m){
      var w=winner(m);
      return '<button class="bm" data-id="'+esc(m.id)+'"><span class="bd">'+(+m.date.slice(5,7))+'/'+(+m.date.slice(8,10))+' '+m.time+'</span>'+
        teamsOf(m).map(function(t){return '<span class="'+(w?(t===w?'wn':'ls'):'')+'">'+esc(t)+'</span>';}).join('<span class="x">vs</span>')+
        (w?'<span class="pill done">'+esc(short(w))+' '+winWord(m)+'</span>':'')+'</button>';
    }).join('');
  }
  function list(arr,phs){return phs.map(function(ph,i){return nm(arr[i],ph);}).join('<span class="x">·</span>');}
  /* 와카전 3위 팀 is shown by name only once that league has finished; 3위 can still change before then */
  return '<section><div class="sec-h"><h2>결선 대진표</h2></div><div class="bracket">'+
    '<div class="bstage"><h3>4강전 <small>D1위 vs P2위 · D2위 vs P1위 · 승자는 결승 직행</small></h3><p class="bseed">'+list([sd.D[0],sd.P[1]],['D리그 1위팀','P리그 2위팀']).replace('<span class="x">·</span>','<span class="x">vs</span>')+'<br>'+list([sd.D[1],sd.P[0]],['D리그 2위팀','P리그 1위팀']).replace('<span class="x">·</span>','<span class="x">vs</span>')+'</p>'+stageMatches('SF')+'</div>'+
    '<div class="bstage"><h3>와일드카드전 <small>각 리그 3위 · 승자는 패자부활전</small></h3><p class="bseed">'+list([leagueLeft('D')?null:sd.D[2],leagueLeft('P')?null:sd.P[2]],['D리그 3위팀','P리그 3위팀'])+'</p>'+stageMatches('WC')+'</div>'+
    '<div class="bstage"><h3>패자부활전 <small>3팀 · 1등은 결승 진출</small></h3><p class="bseed">'+list(bp.r,['4강 패자','4강 패자','와카 승자'])+'</p>'+stageMatches('R')+'</div>'+
    '<div class="bstage fin"><h3>결승전 <small>3팀</small></h3><p class="bseed">'+list(bp.f,['4강 승자','4강 승자','부활전 1등'])+'</p>'+stageMatches('F')+'</div>'+
  '</div></section>';
}

function view(){var h=(location.hash||'').replace('#','');return h==='fall'||h==='winter'?h:'home';}
function render(){
  if(view()!=='fall'){closeSheet();if(window.W27)window.W27.render(app,view());return;}
  var y=window.scrollY;
  readAdd();
  app.innerHTML='<div class="wrap">'+
   '<a class="back" href="#">‹ 대회 선택</a><div class="head"><div><h1>D-PGA 스크린대회 경기현황</h1><p class="sub">2026년 11~12월 · D리그·P리그 각 5팀 · 승 3점, 무 1점, 패 0점</p></div>'+
   (loadErr?'<p class="err">'+esc(loadErr)+'</p>':'')+'</div>'+
   '<section><div class="sec-h"><h2>순위표</h2></div><div class="tables">'+tableHtml('D')+tableHtml('P')+'</div></section>'+
   bracketHtml()+
   '<section><div class="sec-h"><h2>경기 달력</h2><div class="legend"><span><i style="background:var(--d)"></i>D리그</span><span><i style="background:var(--p)"></i>P리그</span><span><i style="background:var(--k)"></i>결선</span><span><i style="background:var(--today)"></i>오늘</span></div></div>'+calendarHtml()+'</section>'+
   foldHtml('q')+foldHtml('f')+
   addHtml()+
   (getPin()?'<p class="sub" style="text-align:center">이 기기에 입력 PIN이 저장돼 있어요 · <button class="linkb" id="forget">PIN 지우기</button></p>':'')+
  rouletteHtml()+
  '</div>';
  window.scrollTo(0,y);
  drawWheel();
  if(openId)sheet(openId);
}

function sheet(id){
  openId=id; armDel=false;
  var m=byId(id), old=document.querySelector('.scrim'); if(old)old.remove();
  if(!m){openId=null;return;}
  var tl=teamsOf(m),tbd=hasTbd(m),three=is3(m.lg);
  var d=new Date(m.date+'T00:00:00');
  var h='<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="경기 결과">'+
    '<div class="meta"><span class="tag '+kls(m.lg)+'">'+LG[m.lg]+'</span>'+(d.getMonth()+1)+'월 '+d.getDate()+'일 ('+wd(m.date)+') '+korTime(m.time)+'</div>'+
    '<div class="big">'+tl.map(esc).join('<span class="x">vs</span>')+'</div>'+
    '<div class="members'+(three?' m3':'')+'">'+tl.map(function(t){var i=teamInfo(t);return '<div>'+esc(i?i.members.join(', '):'')+'</div>';}).join('')+'</div>'+
    (m.auto?'<p class="sub" style="margin:0">미정이던 팀을 결선 결과에 따라 자동으로 채웠어요. 결과를 저장하면 이 대진도 함께 저장돼요.</p>':'')+
    (tbd?'<p class="sub" style="margin:0">대진이 정해지면 아래에서 팀을 고르고 팀 저장을 누르세요. 그다음 결과를 입력할 수 있어요.</p>':
    (three?'<div class="choice c3">'+['A','B','C'].map(function(k,i){return '<button data-r="'+k+'" class="'+(m.r===k?'on':'')+'">'+esc(tl[i])+'<small>'+winWord(m)+'</small></button>';}).join('')+'</div>':
    '<div class="choice"><button data-r="A" class="'+(m.r==='A'?'on':'')+'">'+esc(m.a)+'<small>승</small></button><button data-r="D" class="mid '+(m.r==='D'?'on':'')+'">무<small>무승부</small></button><button data-r="B" class="'+(m.r==='B'?'on':'')+'">'+esc(m.b)+'<small>승</small></button></div>'))+
    (isPO(m.lg)?'<div class="teamedit'+(three?' t3':'')+'">'+slots(m).map(function(k,i){return '<select id="ed-'+k+'" aria-label="팀'+(i+1)+'">'+teamOpts(m.lg,m[k])+'</select>';}).join('')+'<button class="btn ghost" id="saveteams">팀 저장</button></div>':'')+
    (getPin()?'':'<label class="pinl">입력 PIN<input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="숫자 4자리"></label>')+
    '<div class="btns"><button class="btn ghost" data-close style="flex:1">닫기</button>'+(m.r?'<button class="btn danger" data-r="">결과 지우기</button>':'')+'<button class="btn danger" id="delm">경기 삭제</button></div>'+
    '</div></div>';
  document.body.insertAdjacentHTML('beforeend',h);
  var f=document.getElementById('pin')||document.querySelector('.sheet button'); if(f)f.focus();
}
function closeSheet(){openId=null;var s=document.querySelector('.scrim');if(s)s.remove();}

var tEl=null,tTimer=null;
function toast(msg){if(tEl)tEl.remove();tEl=document.createElement('div');tEl.className='toast';tEl.setAttribute('role','status');tEl.textContent=msg;document.body.appendChild(tEl);clearTimeout(tTimer);tTimer=setTimeout(function(){if(tEl){tEl.remove();tEl=null;}},2800);}

function load(){
  if(view()!=='fall')return Promise.resolve();
  return fetch('/api/state',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error();return r.json();})
  .then(function(j){setMatches(j.matches||[]);loaded=true;loadErr='';if(!busy&&!spinning)render();})
  .catch(function(){loadErr='결과를 불러오지 못했어요. 잠시 후 새로고침해 주세요.';render();});
}

function pinFromSheet(){
  var p=getPin(); if(p)return p;
  var el=document.getElementById('pin'); p=el?el.value.trim():'';
  if(!/^\d{4,8}$/.test(p)){toast('입력 PIN(숫자 4자리)을 넣어 주세요');if(el)el.focus();return null;}
  return p;
}

function send(body,okMsg){
  if(busy)return Promise.resolve(false);
  busy=true; toast('저장 중…');
  return fetch('/api/update',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
  .then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {s:r.status,j:j};});})
  .then(function(x){
    busy=false;
    if(x.s===200){setPin(body.pin);if(x.j.matches)setMatches(x.j.matches);closeSheet();render();toast(okMsg);return true;}
    if(x.s===401){setPin('');toast('PIN이 맞지 않아요. 다시 입력해 주세요');if(openId)sheet(openId);return false;}
    if(x.s===429){toast('PIN을 여러 번 틀려서 10분 동안 입력이 잠겼어요');return false;}
    toast(x.j.error||'저장하지 못했어요. 잠시 후 다시 눌러 주세요');return false;
  }).catch(function(){busy=false;toast('인터넷 연결을 확인해 주세요');return false;});
}

document.addEventListener('click',function(e){
  if(view()!=='fall')return; /* the winter page (winter.js) handles its own clicks */
  var t=e.target;
  var nav=t.closest('[data-nav]'); if(nav){var ms=monthsAvail();month=ms[Math.max(0,Math.min(ms.length-1,ms.indexOf(month)+(+nav.dataset.nav)))];render();return;}
  var row=t.closest('.chip,.row,.bm'); if(row){sheet(row.dataset.id);return;}
  if(t.id==='scrim'||t.closest('[data-close]')){closeSheet();return;}
  var fb=t.closest('[data-fold]');if(fb){var k=fb.dataset.fold;foldOpen[k]=!foldOpen[k];try{localStorage.setItem('dpga-fold-'+k,foldOpen[k]?'open':'closed');}catch(_){}render();return;}
  if(t.id==='forget'){setPin('');render();toast('이 기기의 PIN을 지웠어요');return;}
  var rb=t.closest('[data-r]');
  if(rb&&openId){
    var m=byId(openId),v=rb.dataset.r||null,pin=pinFromSheet(); if(!pin)return;
    var who={A:m.a,B:m.b,C:m.c}[v];
    var msg=v===null?'결과를 지웠어요':v==='D'?'무승부로 저장했어요':who+' '+winWord(m)+'으로 저장했어요';
    var body={pin:pin,op:'result',id:m.id,r:v};
    if(m.auto){body.a=m.a;body.b=m.b;if(is3(m.lg))body.c=m.c;}
    send(body,msg);return;
  }
  if(t.id==='spin'){doSpin();return;}
  var xc=t.closest('[data-ex]'); if(xc){toggleEx(+xc.dataset.ex,xc.dataset.i);return;}
  if(t.id==='exreset'){if(spinning)return;ex=[null,null];wheelRot=restRot();refreshRoulette();return;}
  if(t.id==='saveteams'&&openId){
    var em=byId(openId),vals=slots(em).map(function(k){return document.getElementById('ed-'+k).value;}),pin3=pinFromSheet(); if(!pin3)return;
    var nn=vals.filter(function(t){return t!==TBD;});
    if(nn.some(function(t,i){return nn.indexOf(t)!==i;})){toast('서로 다른 팀을 골라 주세요');return;}
    send({pin:pin3,op:'teams',id:openId,a:vals[0],b:vals[1],c:vals[2]||null},'대진을 저장했어요');return;
  }
  if(t.id==='delm'&&openId){
    var pin2=pinFromSheet(); if(!pin2)return;
    if(!armDel){armDel=true;t.textContent='한 번 더 누르면 삭제';return;}
    send({pin:pin2,op:'delete',id:openId},'경기를 삭제했어요');return;
  }
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeSheet();});
document.addEventListener('input',function(e){if(e.target.closest&&e.target.closest('#addf'))readAdd();});
document.addEventListener('change',function(e){
  if(e.target.id==='add-lg'){
    var o=teamOpts(e.target.value);
    document.getElementById('add-a').innerHTML=o;document.getElementById('add-b').innerHTML=o;document.getElementById('add-c').innerHTML=teamOpts('R');
    document.getElementById('add-cl').hidden=!is3(e.target.value);
  }
  if(e.target.closest&&e.target.closest('#addf'))readAdd();
});
document.addEventListener('submit',function(e){
  if(e.target.id!=='addf')return; e.preventDefault();
  var lg=document.getElementById('add-lg').value,a=document.getElementById('add-a').value,b=document.getElementById('add-b').value,
      ds=document.getElementById('add-date').value,tm=(document.getElementById('add-time').value||'').slice(0,5);
  var c=is3(lg)?document.getElementById('add-c').value:null;
  var named=[a,b].concat(c?[c]:[]).filter(function(t){return t!==TBD;});
  if(named.some(function(t,i){return named.indexOf(t)!==i;})){toast('서로 다른 팀을 골라 주세요');return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(ds)||!/^\d{2}:\d{2}$/.test(tm)){toast('날짜와 시간을 넣어 주세요');return;}
  var pin=getPin();
  if(!pin){
    var box=document.getElementById('add-pin');
    if(!box){e.target.insertAdjacentHTML('beforeend','<label class="full pinl" id="add-pinl">입력 PIN<input id="add-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="숫자 4자리"></label>');document.getElementById('add-pin').focus();toast('입력 PIN을 넣고 다시 눌러 주세요');return;}
    pin=box.value.trim(); if(!/^\d{4,8}$/.test(pin)){toast('입력 PIN(숫자 4자리)을 넣어 주세요');box.focus();return;}
  }
  send({pin:pin,op:'add',lg:lg,a:a,b:b,c:c,date:ds,time:tm},'경기를 추가했어요').then(function(ok){if(ok){ADD={lg:lg,date:ds,a:null,b:null,c:'미정',time:tm};addFresh=true;month=ds.slice(0,7);render();}});
});

var t0=todayStr().slice(0,7); month=monthsAvail().indexOf(t0)>=0?t0:'2026-11';
render(); load();
window.addEventListener('hashchange',function(){window.scrollTo(0,0);render();load();});
setInterval(function(){if(!document.hidden&&!openId&&!busy&&!spinning)load();},20000);
document.addEventListener('visibilitychange',function(){if(!document.hidden&&!openId)load();});
})();
