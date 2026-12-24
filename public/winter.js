/* 첫 화면(대회 선택)과 2027 겨울 스크린대회 화면.
   app.js의 render()가 #fall 이 아닐 때 W27.render(app, view)를 부른다.
   2026-12-24 참가자 확정: 접수 화면을 없애고 아래 확정 팀(TEAMS27)으로 리그를 운영한다. */
(function(){
'use strict';

/* 확정 팀 (운영진 표, 2026-12-24). 순서 = 핸디 순위.
   [1티어 이름, 핸디, 2티어 이름, 핸디, 합계(소수점 첫째 자리 반올림), 보정치] — 숫자는 표 그대로 옮김 */
var TEAMS27=[
  ['후탁',-10.7,'근규',-2.5,-13,0],
  ['진혁',-4.9,'대훈',-4.4,-9,-4],
  ['경주',-5.0,'대섭',-4.2,-9,-4],
  ['상욱',-9.0,'강환',-0.1,-9,-4],
  ['승두',-5.0,'인원',-3.9,-9,-4],
  ['성록',-5.4,'이정',-3.1,-9,-5],
  ['명운',-9.9,'선민',1.5,-8,-5],
  ['석주',-5.6,'시온',-0.3,-6,-7],
  ['소연',-12.0,'소은',6.4,-6,-7],
  ['태형',-1.5,'민정',-1.5,-3,-10],
  ['준호',1.0,'동진',6.3,7,-20]
];

var E={matches:[],loaded:false,err:''}, timer=null, busy=false;

function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function pad(n){return (n<10?'0':'')+n;}
function fmtHandi(h){h=Number(h);return (h>0?'+':h<0?'-':'')+Math.abs(h).toFixed(1);}
function fmtInt(h){h=Number(h);return (h>0?'+':h<0?'-':'')+Math.abs(h);}
function getPin(){try{return localStorage.getItem('dpga-pin')||'';}catch(_){return '';}}
function setPin(p){try{if(p)localStorage.setItem('dpga-pin',p);else localStorage.removeItem('dpga-pin');}catch(_){}}
function toast(msg){var t=document.querySelector('.toast');if(t)t.remove();t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=msg;document.body.appendChild(t);setTimeout(function(){t.remove();},2800);}
function todayStr(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function wd(ds){return '일월화수목금토'[new Date(ds+'T00:00:00').getDay()];}

/* 팀 번호 T1~T11 = 표의 핸디 순위. 경기에는 번호만 저장한다 */
function teamMap(){
  var map={},order=[];
  TEAMS27.forEach(function(t,i){var k='T'+(i+1);map[k]={k:k,rank:i+1,title:t[0]+t[2],p1:t[0],h1:t[1],p2:t[2],h2:t[3],sum:t[4],adj:t[5]};order.push(k);});
  return {map:map,order:order};
}
var TM=teamMap();
function tName(k){var t=TM.map[k];return t?t.title:k;}
function tMembers(k){var t=TM.map[k];return t?t.p1+' '+fmtHandi(t.h1)+' · '+t.p2+' '+fmtHandi(t.h2):'';}
function tAdj(k){var t=TM.map[k];return t?(t.adj?fmtInt(t.adj):'0'):'';}

function homeHtml(){
  return '<div class="wrap"><div class="head"><h1>D-PGA 스크린대회</h1><p class="sub">대회를 골라 들어가세요</p></div>'+
    '<div class="pick">'+
      '<a class="pickc new" href="#winter"><span class="pill go">진행 중</span><b>2027 겨울 스크린대회</b><span>2027년 1~2월 · 2:2 포썸 스트로크</span></a>'+
      '<a class="pickc" href="#fall"><span class="pill done">진행 중</span><b>2026 스크린대회</b><span>2026년 11~12월 · D리그·P리그 경기현황</span></a>'+
    '</div></div>';
}

/* 참가 팀 표: 순위 · 팀 이름 · 1티어 · 2티어 · 합계 · 보정치 */
function teamsHtml(){
  return '<section><div class="sec-h"><h2>참가 팀</h2><span class="sub">'+TEAMS27.length+'팀</span></div><div class="tblwrap"><table class="etbl t27"><thead><tr><th>#</th><th>팀</th><th>1티어</th><th>2티어</th><th>합계</th><th>보정치</th></tr></thead><tbody>'+
    TM.order.map(function(k){var t=TM.map[k];return '<tr><td class="no">'+t.rank+'</td><td class="nm">'+esc(t.title)+'</td><td>'+esc(t.p1)+' <small>'+fmtHandi(t.h1)+'</small></td><td>'+esc(t.p2)+' <small>'+fmtHandi(t.h2)+'</small></td><td class="hd">'+fmtInt(t.sum)+'</td><td class="adj">'+tAdj(k)+'</td></tr>';}).join('')+
    '</tbody></table></div></section>';
}

/* ---- 리그: 순위표 · 경기 달력 · 경기 일정·결과 · 경기 추가 ---- */
var LM={month:null,open:null,armDel:false};
var WADD={date:'',a:'',b:'',time:'20:00'};
function mWinner(m){return m.r==='A'?m.a:m.r==='B'?m.b:null;}
function sortedM(){return (E.matches||[]).slice().sort(function(x,y){return (x.date+x.time).localeCompare(y.date+y.time);});}

function standingsW(){
  var rows=TM.order.map(function(k,i){return {k:k,w:0,d:0,l:0,i:i};}),by={};
  rows.forEach(function(r){by[r.k]=r;});
  (E.matches||[]).forEach(function(m){
    if(!m.r||!by[m.a]||!by[m.b])return;
    if(m.r==='D'){by[m.a].d++;by[m.b].d++;}else{var w=mWinner(m),l=w===m.a?m.b:m.a;by[w].w++;by[l].l++;}
  });
  rows.forEach(function(r){r.pt=r.w*3+r.d;});
  /* 승자승: 승점이 같은 팀끼리의 경기에서 얻은 승점 (그래도 같으면 연장전은 운영진 판단) */
  rows.forEach(function(r){
    var tied=rows.filter(function(o){return o.pt===r.pt;}).map(function(o){return o.k;});r.h2h=0;
    if(tied.length<2)return;
    (E.matches||[]).forEach(function(m){
      if(!m.r||tied.indexOf(m.a)<0||tied.indexOf(m.b)<0)return;
      if(m.r==='D'){if(m.a===r.k||m.b===r.k)r.h2h+=1;}else if(mWinner(m)===r.k)r.h2h+=3;
    });
  });
  function cmp(x,y){return (y.pt-x.pt)||(y.h2h-x.h2h)||(y.w-x.w)||(x.l-y.l);}
  rows.sort(function(x,y){return cmp(x,y)||(x.i-y.i);});
  rows.forEach(function(r){r.rank=1+rows.filter(function(o){return cmp(o,r)<0;}).length;});
  return rows;
}
function standingsHtml(){
  return '<section><div class="sec-h"><h2>순위표</h2></div><div class="tbl"><table><thead><tr><th>순위</th><th style="text-align:left;padding-left:6px">팀</th><th>승</th><th>무</th><th>패</th><th>승점</th></tr></thead><tbody>'+
    standingsW().map(function(r){var t=TM.map[r.k];return '<tr class="'+(r.rank===1&&(r.w+r.d+r.l)?'top':'')+'"><td class="rk">'+r.rank+'</td><td class="tm"><b>'+esc(t.title)+'</b><small>'+esc(tMembers(r.k))+' · 보정치 '+tAdj(r.k)+'</small></td><td class="w">'+r.w+'</td><td class="dr">'+r.d+'</td><td class="l">'+r.l+'</td><td class="pt">'+r.pt+'</td></tr>';}).join('')+
    '</tbody></table></div></section>';
}
function monthsW(){var set={'2027-01':1,'2027-02':1};(E.matches||[]).forEach(function(m){set[m.date.slice(0,7)]=1;});return Object.keys(set).sort();}
function calHtml(){
  var ms=monthsW();if(ms.indexOf(LM.month)<0){var t0=todayStr().slice(0,7);LM.month=ms.indexOf(t0)>=0?t0:ms[0];}
  var y=+LM.month.slice(0,4),mo=+LM.month.slice(5,7),first=new Date(y,mo-1,1),start=new Date(y,mo-1,1-first.getDay()),last=new Date(y,mo,0),cells=Math.ceil((first.getDay()+last.getDate())/7)*7;
  var byDate={};sortedM().forEach(function(m){(byDate[m.date]=byDate[m.date]||[]).push(m);});
  var t=todayStr(),h='';
  ['일','월','화','수','목','금','토'].forEach(function(d,i){h+='<div class="dow'+(i===0?' sun':i===6?' sat':'')+'">'+d+'</div>';});
  for(var i=0;i<cells;i++){
    var d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),ds=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
    h+='<div class="day'+(d.getMonth()!==mo-1?' out':'')+(ds===t?' today':'')+'"><span class="n">'+d.getDate()+'</span>';
    (byDate[ds]||[]).forEach(function(m){
      var w=mWinner(m),A=esc(tName(m.a)),B=esc(tName(m.b)),inner;
      if(m.r==='D')inner='<span class="nm">'+A+'</span>·<wbr><span class="nm">'+B+'</span> <span class="dw nm">무</span>';
      else if(m.r)inner='<span class="wn nm">'+(w===m.a?A:B)+' 승</span> <span class="nm ls">'+(w===m.a?B:A)+'</span>';
      else inner='<span class="nm">'+A+'</span>·<wbr><span class="nm">'+B+'</span>';
      h+='<button class="chip K" data-wm="'+esc(m.id)+'"><span class="t">'+m.time+'</span>'+inner+'</button>';
    });
    h+='</div>';
  }
  var idx=ms.indexOf(LM.month);
  return '<section><div class="sec-h"><h2>경기 달력</h2></div><div class="cal"><div class="cal-top"><button class="navb" data-wnav="-1" aria-label="이전 달"'+(idx<=0?' disabled':'')+'>‹</button><strong>'+y+'년 '+mo+'월</strong><button class="navb" data-wnav="1" aria-label="다음 달"'+(idx>=ms.length-1?' disabled':'')+'>›</button></div><div class="grid">'+h+'</div></div></section>';
}
function foldOpenW(){try{return localStorage.getItem('dpga-w27-fold')==='open';}catch(_){return false;}}
function listWHtml(){
  var ms=sortedM(),groups={},order=[],t=todayStr(),done=ms.filter(function(m){return m.r;}).length,open=foldOpenW();
  ms.forEach(function(m){if(!groups[m.date]){groups[m.date]=[];order.push(m.date);}groups[m.date].push(m);});
  var body=!ms.length?'<p class="empty">'+(E.loaded?'아직 등록된 경기가 없어요':(E.err?esc(E.err):'경기 일정을 불러오는 중…'))+'</p>':order.map(function(ds){
    return '<div class="dgroup"><div class="date-h"><b>'+(+ds.slice(5,7))+'/'+(+ds.slice(8,10))+'</b><span>('+wd(ds)+')</span>'+(ds===t?'<span class="td">오늘</span>':'')+'</div><div class="rows">'+
      groups[ds].map(function(m){
        var w=mWinner(m);
        function nm(k){return '<span class="'+(m.r&&m.r!=='D'?(k===w?'wn':'ls'):'')+'">'+esc(tName(k))+'</span>';}
        var pill=m.r==='D'?'<span class="pill draw">무승부</span>':m.r?'<span class="pill done">'+esc(tName(w))+' 승</span>':'<span class="pill go">결과 입력</span>';
        return '<button class="row w3" data-wm="'+esc(m.id)+'"><span class="tm">'+m.time+'</span><span class="vs">'+nm(m.a)+'<span class="x">vs</span>'+nm(m.b)+'</span>'+pill+'</button>';
      }).join('')+'</div></div>';
  }).join('');
  return '<section><button class="fold" data-wfold="1" aria-expanded="'+open+'"><h2>경기 일정·결과</h2><span class="sub">'+done+' / '+ms.length+'경기 종료</span><span class="chev" aria-hidden="true">'+(open?'접기 ▲':'펼치기 ▼')+'</span></button><div class="list"'+(open?'':' hidden')+'>'+body+'</div></section>';
}
function teamOptsW(sel){return TM.order.map(function(k){var t=TM.map[k];return '<option value="'+k+'"'+(k===sel?' selected':'')+'>'+esc(t.title+' (보정치 '+tAdj(k)+')')+'</option>';}).join('');}
function addWHtml(){
  if(!WADD.date)WADD.date=todayStr();
  if(!TM.map[WADD.a])WADD.a=TM.order[0];
  if(!TM.map[WADD.b])WADD.b=TM.order[1];
  return '<section><div class="sec-h"><h2>경기 추가</h2></div><form class="add" id="wmf" novalidate>'+
    '<label>날짜<input id="wm-date" type="date" value="'+esc(WADD.date)+'"></label><label>시간<input id="wm-time" type="time" value="'+esc(WADD.time)+'"></label>'+
    '<label class="full">팀1<select id="wm-a">'+teamOptsW(WADD.a)+'</select></label><label class="full">팀2<select id="wm-b">'+teamOptsW(WADD.b)+'</select></label>'+
    (getPin()?'':'<label class="full pinl">입력 PIN<input id="wm-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="숫자 4자리"></label>')+
    '<button class="btn main full" type="submit">경기 추가</button></form></section>';
}
function leagueHtml(){return standingsHtml()+calHtml()+listWHtml()+teamsHtml()+addWHtml();}
function winterHtml(){
  return '<div class="wrap"><a class="back" href="#">‹ 대회 선택</a>'+
    '<div class="head"><div><h1>D-PGA 2027 겨울 스크린대회</h1><p class="sub">2:2 포썸 스트로크 · 승 3점, 무 1점, 패 0점</p></div></div>'+
    '<div id="w27-league" class="w27league">'+leagueHtml()+'</div></div>';
}
function readWAdd(){var g=function(id){var el=document.getElementById(id);return el?el.value:null;};if(!document.getElementById('wmf'))return;WADD={date:g('wm-date'),time:(g('wm-time')||'').slice(0,5),a:g('wm-a'),b:g('wm-b')};}
/* redraw keeps what is being typed in 경기 추가 (the page refreshes every 20 seconds) */
function refreshLeague(){var el=document.getElementById('w27-league');if(!el)return;readWAdd();var pv=(document.getElementById('wm-pin')||{}).value||'';el.innerHTML=leagueHtml();var np=document.getElementById('wm-pin');if(np&&pv)np.value=pv;}

function load(){
  return fetch('/api/w27',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();})
    .then(function(j){E.matches=j.matches||[];E.loaded=true;E.err='';refreshLeague();})
    .catch(function(){E.err='경기 일정을 불러오지 못했어요. 잠시 후 새로고침해 주세요.';refreshLeague();});
}
function post(body){
  busy=true;
  return fetch('/api/w27',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {s:r.status,j:j};});})
    .then(function(x){busy=false;if(x.s===200&&x.j.matches){E.matches=x.j.matches;E.loaded=true;}return x;})
    .catch(function(){busy=false;return {s:0,j:{error:'인터넷 연결을 확인해 주세요'}};});
}

function sheetW(id){
  LM.open=id;LM.armDel=false;
  var old=document.querySelector('.scrim');if(old)old.remove();
  var m=(E.matches||[]).filter(function(x){return x.id===id;})[0];if(!m){LM.open=null;return;}
  var d=new Date(m.date+'T00:00:00');
  var h='<div class="scrim" id="wm-scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="경기 결과">'+
    '<div class="meta">'+(d.getMonth()+1)+'월 '+d.getDate()+'일 ('+wd(m.date)+') '+m.time+'</div>'+
    '<div class="big">'+esc(tName(m.a))+'<span class="x">vs</span>'+esc(tName(m.b))+'</div>'+
    '<div class="members"><div>'+esc(tMembers(m.a))+'<br>보정치 '+esc(tAdj(m.a))+'</div><div style="text-align:right">'+esc(tMembers(m.b))+'<br>보정치 '+esc(tAdj(m.b))+'</div></div>'+
    '<div class="choice"><button data-wr="A" class="'+(m.r==='A'?'on':'')+'">'+esc(tName(m.a))+'<small>승</small></button><button data-wr="D" class="mid '+(m.r==='D'?'on':'')+'">무<small>무승부</small></button><button data-wr="B" class="'+(m.r==='B'?'on':'')+'">'+esc(tName(m.b))+'<small>승</small></button></div>'+
    (getPin()?'':'<label class="pinl">입력 PIN<input id="wm-spin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="숫자 4자리"></label>')+
    '<div class="btns"><button class="btn ghost" id="wm-close" style="flex:1">닫기</button>'+(m.r?'<button class="btn danger" data-wr="">결과 지우기</button>':'')+'<button class="btn danger" id="wm-del">경기 삭제</button></div></div></div>';
  document.body.insertAdjacentHTML('beforeend',h);
}
function closeW(){LM.open=null;var s=document.querySelector('.scrim');if(s)s.remove();}
function pinFrom(id){var p=getPin();if(p)return p;var el=document.getElementById(id);p=el?el.value.trim():'';if(!/^\d{4,8}$/.test(p)){toast('입력 PIN(숫자 4자리)을 넣어 주세요');if(el)el.focus();return null;}return p;}
function sendW(body,okMsg){
  if(busy)return Promise.resolve(false);
  toast('저장 중…');
  return post(body).then(function(x){
    if(x.s===200){setPin(body.pin);closeW();refreshLeague();toast(okMsg);return true;}
    if(x.s===401){setPin('');toast('PIN이 맞지 않아요. 다시 입력해 주세요');if(LM.open)sheetW(LM.open);refreshLeague();return false;}
    toast(x.j.error||'저장하지 못했어요. 잠시 후 다시 해 주세요');return false;
  });
}

function render(app,view){
  clearInterval(timer);timer=null;LM.open=null;
  if(view==='winter'){
    app.innerHTML=winterHtml();
    load();
    timer=setInterval(function(){if(!document.hidden&&!busy&&!LM.open)load();},20000);
  } else app.innerHTML=homeHtml();
}

document.addEventListener('click',function(e){
  var t=e.target;
  if(!document.getElementById('w27-league')&&!document.getElementById('wm-scrim'))return;
  var nav=t.closest('[data-wnav]');if(nav){var ms=monthsW();LM.month=ms[Math.max(0,Math.min(ms.length-1,ms.indexOf(LM.month)+(+nav.dataset.wnav)))];refreshLeague();return;}
  var fb=t.closest('[data-wfold]');if(fb){try{localStorage.setItem('dpga-w27-fold',foldOpenW()?'closed':'open');}catch(_){}refreshLeague();return;}
  var mb=t.closest('[data-wm]');if(mb){sheetW(mb.dataset.wm);return;}
  if(t.id==='wm-scrim'||t.id==='wm-close'){closeW();return;}
  var rb=t.closest('[data-wr]');
  if(rb&&LM.open){var pin=pinFrom('wm-spin');if(!pin)return;var v=rb.dataset.wr||null,m=(E.matches||[]).filter(function(x){return x.id===LM.open;})[0];
    sendW({op:'m_result',id:LM.open,r:v,pin:pin},v===null?'결과를 지웠어요':v==='D'?'무승부로 저장했어요':tName(v==='A'?m.a:m.b)+' 승으로 저장했어요');return;}
  if(t.id==='wm-del'&&LM.open){var pin2=pinFrom('wm-spin');if(!pin2)return;if(!LM.armDel){LM.armDel=true;t.textContent='한 번 더 누르면 삭제';return;}sendW({op:'m_delete',id:LM.open,pin:pin2},'경기를 삭제했어요');}
});
document.addEventListener('change',function(e){if(e.target.closest&&e.target.closest('#wmf'))readWAdd();});
document.addEventListener('input',function(e){if(e.target.closest&&e.target.closest('#wmf'))readWAdd();});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&LM.open)closeW();});
document.addEventListener('submit',function(e){
  if(e.target.id!=='wmf')return;e.preventDefault();
  readWAdd();
  if(WADD.a===WADD.b){toast('서로 다른 두 팀을 골라 주세요');return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(WADD.date||'')||!/^\d{2}:\d{2}$/.test(WADD.time||'')){toast('날짜와 시간을 넣어 주세요');return;}
  var pin=pinFrom('wm-pin');if(!pin)return;
  var ds=WADD.date;
  sendW({op:'m_add',a:WADD.a,b:WADD.b,date:WADD.date,time:WADD.time,pin:pin},'경기를 추가했어요').then(function(ok){if(ok){LM.month=ds.slice(0,7);refreshLeague();}});
});

window.W27={render:render};
})();
