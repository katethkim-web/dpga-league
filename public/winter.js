/* 첫 화면(대회 선택)과 2027 겨울 스크린대회 접수 화면.
   app.js의 render()가 #fall 이 아닐 때 W27.render(app, view)를 부른다. */
(function(){
'use strict';
var ACCOUNT='351-0536-1100-33', BANK='농협', HOLDER='이명운', FEE='5만원';
var E={entries:[],counts:null,unlocked:false,loaded:false,err:''}, timer=null, busy=false;
var F={name:'',gender:'M',sign:'-',num:''}; // form state survives list refreshes

function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function pad(n){return (n<10?'0':'')+n;}
function fmtHandi(h){h=Number(h);return (h>0?'+':h<0?'-':'')+Math.abs(h).toFixed(1);}
function fmtAt(iso){var d=new Date(iso);return d.getFullYear()+'.'+pad(d.getMonth()+1)+'.'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());}
function gName(g){return g==='M'?'남':'여';}
function getPin(){try{return localStorage.getItem('dpga-pin')||'';}catch(_){return '';}}
function setPin(p){try{if(p)localStorage.setItem('dpga-pin',p);else localStorage.removeItem('dpga-pin');}catch(_){}}
function toast(msg){var t=document.querySelector('.toast');if(t)t.remove();t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=msg;document.body.appendChild(t);setTimeout(function(){t.remove();},2800);}

/* 팀 매칭(예정): 성별마다 핸디 순으로 줄 세우고 맨 위+맨 아래, 그다음 위+그다음 아래 …
   홀수면 그 성별에서 가장 늦게 접수한 사람은 짝이 없어 대기. */
function teamHandi(p){return Math.round((Number(p[0].handi)+Number(p[1].handi))*10)/10;} /* 팀 핸디 = 두 사람 핸디의 합 */
function fmtTeam(h){return (h>0?"+":h<0?"-":"")+Math.abs(h).toFixed(1);} /* sum of one-decimal handicaps: one decimal, e.g. -2.1 */
/* 이번 대회(2027 겨울)에서만 미리 정해 둔 팀. 두 사람이 모두 같은 성별로 접수했을 때만 묶고, 나머지는 아래 규칙으로 짝을 짓는다 */
var FIXED_PAIRS=[['손동진','염준호']];
function teams(){
  var out={M:{teams:[],wait:null},F:{teams:[],wait:null}};
  ['M','F'].forEach(function(g){
    var ps=E.entries.filter(function(e){return e.gender===g;}); // already in 접수 순서
    var fixed=[];
    FIXED_PAIRS.forEach(function(fp){
      var a=ps.filter(function(e){return e.name===fp[0];})[0],b=ps.filter(function(e){return e.name===fp[1];})[0];
      if(a&&b){fixed.push(Number(a.handi)<=Number(b.handi)?[a,b]:[b,a]);ps=ps.filter(function(e){return e!==a&&e!==b;});}
    });
    if(ps.length%2){out[g].wait=ps[ps.length-1];ps=ps.slice(0,-1);}
    ps=ps.slice().sort(function(a,b){return Number(a.handi)-Number(b.handi);});
    for(var i=0;i<ps.length/2;i++)out[g].teams.push([ps[i],ps[ps.length-1-i]]);
    fixed.forEach(function(p){p.fixed=true;out[g].teams.push(p);});
  });
  return out;
}

function homeHtml(){
  return '<div class="wrap"><div class="head"><h1>D-PGA 스크린대회</h1><p class="sub">대회를 골라 들어가세요</p></div>'+
    '<div class="pick">'+
      '<a class="pickc new" href="#winter"><span class="pill go">접수 중</span><b>2027 겨울 스크린대회</b><span>2027년 1~2월 · 2:2 포썸 스트로크</span></a>'+
      '<a class="pickc" href="#fall"><span class="pill done">진행 중</span><b>2026 스크린대회</b><span>2026년 11~12월 · D리그·P리그 경기현황</span></a>'+
    '</div></div>';
}

function countsLine(){
  if(!E.loaded)return '';
  var c={count:E.entries.length,m:E.entries.filter(function(e){return e.gender==='M';}).length};
  var m=c.m, f=c.count-c.m;
  return '<p class="sub" style="margin:0">총 '+c.count+'명 · 남 '+m+' · 여 '+f+'</p>';
}
/* 접수 명단·팀 매칭은 누구나 본다. 엑셀·접수 취소는 입력 PIN을 넣은 사람만 */
function lockBox(){
  return '<div class="lockbox"><p class="bnote" style="margin:0">엑셀 내려받기·접수 취소는 관리자만 할 수 있어요</p>'+
    '<div class="hrow2"><input id="w-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="입력 PIN" aria-label="입력 PIN"><button class="btn ghost" id="w-unlock" type="button">관리자 보기</button></div></div>';
}
function listHtml(){
  if(!E.loaded)return '<p class="empty">'+(E.err?esc(E.err):'접수 명단을 불러오는 중…')+'</p>';
  if(!E.entries.length)return '<p class="empty">아직 접수한 사람이 없어요. 첫 번째로 접수해 주세요.</p>'+(E.unlocked?'':lockBox());
  var rows=E.entries.map(function(e,i){
    return '<tr><td class="no">'+(i+1)+'</td><td class="nm">'+esc(e.name)+'</td><td>'+gName(e.gender)+'</td><td class="hd">'+fmtHandi(e.handi)+'</td><td class="at">'+fmtAt(e.created_at)+'</td>'+
      (E.unlocked?'<td><button class="btn danger xs" data-del="'+esc(e.id)+'">취소</button></td>':'')+'</tr>';
  }).join('');
  var table='<div class="tblwrap"><table class="etbl"><thead><tr><th>#</th><th>이름</th><th>성별</th><th>핸디</th><th>접수 시각</th>'+(E.unlocked?'<th></th>':'')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
  var tm=teams();
  function teamList(g){
    var t=tm[g];
    if(!t.teams.length&&!t.wait)return '';
    return '<div class="tgroup"><h3>'+gName(g)+'자 팀</h3>'+t.teams.map(function(p,i){
      return '<div class="tm2"><span class="tno">'+gName(g)+(i+1)+(p.fixed?' <em class="fx">고정</em>':'')+'</span><span>'+esc(p[0].name)+' <small>'+fmtHandi(p[0].handi)+'</small></span><span class="x">+</span><span>'+esc(p[1].name)+' <small>'+fmtHandi(p[1].handi)+'</small></span><span class="th">팀 핸디 <b>'+fmtTeam(teamHandi(p))+'</b></span></div>';
    }).join('')+(t.wait?'<p class="bnote">짝 대기: '+esc(t.wait.name)+' ('+fmtHandi(t.wait.handi)+')</p>':'')+'</div>';
  }
  return countsLine()+table+
    '<section class="teams"><div class="sec-h"><h2>팀 매칭 (예정)</h2></div>'+teamList('M')+teamList('F')+'</section>'+(E.unlocked?'':lockBox());
}
function headBtns(){
  return E.unlocked?'<span class="hbtns"><button class="copyb" id="w-xlsx" type="button">엑셀로 내려받기</button><button class="linkb" id="w-lock" type="button">닫기</button></span>':'';
}

function winterHtml(){
  return '<div class="wrap"><a class="back" href="#">‹ 대회 선택</a>'+
    '<div class="head"><div><h1>D-PGA 2027 겨울 스크린대회</h1><p class="sub">2:2 포썸 스트로크</p></div></div>'+
    '<section><div class="sec-h"><h2>참가 접수</h2></div>'+
    '<div class="fee"><span>참가비 <b>'+FEE+'</b> · '+BANK+' '+ACCOUNT+' '+HOLDER+'</span><button class="copyb" id="copy-acc" type="button" aria-label="계좌번호 복사">복사</button></div>'+
    '<form class="add" id="w27f" novalidate>'+
      '<label class="full">이름<input id="w-name" type="text" maxlength="20" autocomplete="name" placeholder="예) 이명운" value="'+esc(F.name)+'"></label>'+
      '<div class="full fld"><span class="lbl">성별</span><div class="seg" role="radiogroup" aria-label="성별">'+
        ['M','F'].map(function(g){return '<button type="button" class="segb'+(F.gender===g?' on':'')+'" data-g="'+g+'" role="radio" aria-checked="'+(F.gender===g)+'">'+gName(g)+'</button>';}).join('')+'</div></div>'+
      '<div class="full fld"><span class="lbl">G핸디 (오늘 기준)</span><div class="hrow"><div class="seg sign" role="radiogroup" aria-label="부호">'+
        ['+','-'].map(function(s){return '<button type="button" class="segb'+(F.sign===s?' on':'')+'" data-s="'+s+'" role="radio" aria-checked="'+(F.sign===s)+'">'+(s==='-'?'−':'+')+'</button>';}).join('')+
        '</div><input id="w-num" type="text" inputmode="decimal" placeholder="예) 14.1" value="'+esc(F.num)+'" aria-label="핸디 숫자"></div></div>'+
      '<button class="btn main full" type="submit">접수하기</button>'+
    '</form><p class="bnote">인원은 2의 배수로 커트합니다</p></section>'+
    '<section><div class="sec-h" id="w27-head"><h2>접수 명단</h2>'+headBtns()+'</div>'+
    '<div id="w27-list" class="w27list">'+listHtml()+'</div></section></div>';
}

function refreshList(){
  var el=document.getElementById('w27-list'),pinEl=document.getElementById('w-pin'),typed=pinEl?pinEl.value:'';
  if(el)el.innerHTML=listHtml();
  var h=document.getElementById('w27-head');if(h)h.innerHTML='<h2>접수 명단</h2>'+headBtns();
  var np=document.getElementById('w-pin');if(np&&typed)np.value=typed; /* keep a PIN being typed across refreshes */
}
function unlock(pin,quiet){
  return post({op:'list',pin:pin}).then(function(x){
    if(x.s===200){setPin(pin);E.unlocked=true;E.err='';refreshList();return true;}
    if(x.s===401)setPin('');
    E.unlocked=false;refreshList();
    if(!quiet)toast(x.j.error||'명단을 불러오지 못했어요');
    return false;
  });
}
function load(){
  return fetch('/api/w27',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();})
    .then(function(j){E.entries=j.entries||[];E.loaded=true;E.err='';refreshList();})
    .catch(function(){E.err='접수 명단을 불러오지 못했어요. 잠시 후 새로고침해 주세요.';refreshList();});
}
function post(body){
  busy=true;
  return fetch('/api/w27',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {s:r.status,j:j};});})
    .then(function(x){busy=false;if(x.s===200&&x.j.entries){E.entries=x.j.entries;E.loaded=true;}if(x.s===200&&x.j.counts){E.counts=x.j.counts;}return x;})
    .catch(function(){busy=false;return {s:0,j:{error:'인터넷 연결을 확인해 주세요'}};});
}

function render(app,view){
  clearInterval(timer);timer=null;
  if(view==='winter'){
    app.innerHTML=winterHtml();
    load(); if(getPin()&&!E.unlocked)unlock(getPin(),true);
    timer=setInterval(function(){if(!document.hidden&&!busy)load();},20000);
  } else app.innerHTML=homeHtml();
}

document.addEventListener('click',function(e){
  var t=e.target;
  if(!document.getElementById('w27f'))return;
  var gb=t.closest('[data-g]');if(gb){F.gender=gb.dataset.g;document.querySelectorAll('[data-g]').forEach(function(b){var on=b===gb;b.classList.toggle('on',on);b.setAttribute('aria-checked',on);});return;}
  var sb=t.closest('[data-s]');if(sb){F.sign=sb.dataset.s;document.querySelectorAll('[data-s]').forEach(function(b){var on=b===sb;b.classList.toggle('on',on);b.setAttribute('aria-checked',on);});return;}
  if(t.id==='w-xlsx'){downloadXlsx();return;}
  if(t.id==='copy-acc'){
    var fallback=function(){toast('계좌번호: '+ACCOUNT+' ('+BANK+' '+HOLDER+')');};
    try{navigator.clipboard.writeText(ACCOUNT).then(function(){toast('계좌번호를 복사했어요 · '+BANK+' '+HOLDER);},fallback);}catch(_){fallback();}
    return;
  }
  if(t.id==='w-unlock'){var pe=document.getElementById('w-pin'),pv=pe?pe.value.trim():'';if(!/^\d{4,8}$/.test(pv)){toast('입력 PIN을 넣어 주세요');if(pe)pe.focus();return;}unlock(pv);return;}
  if(t.id==='w-lock'){E.unlocked=false;setPin('');refreshList();toast('관리자 보기를 닫았어요 (이 기기의 PIN도 지웠어요)');return;}
  var del=t.closest('[data-del]');
  if(del){
    var pin=getPin();
    if(del.dataset.armed!=='1'){del.dataset.armed='1';del.textContent='한 번 더';return;}
    post({op:'remove',id:del.dataset.del,pin:pin}).then(function(x){
      if(x.s===200){refreshList();toast('접수를 취소했어요');}
      else{if(x.s===401){setPin('');E.unlocked=false;}toast(x.j.error||'취소하지 못했어요');refreshList();}
    });
  }
});
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.id==='w-pin'){e.preventDefault();var b=document.getElementById('w-unlock');if(b)b.click();}});
document.addEventListener('input',function(e){
  if(e.target.id==='w-name')F.name=e.target.value;
  if(e.target.id==='w-num'){var v=e.target.value.replace(/[^0-9.]/g,'').replace(/(\..*)\./g,'$1');if(v!==e.target.value)e.target.value=v;F.num=v;}
});
document.addEventListener('submit',function(e){
  if(e.target.id!=='w27f')return;e.preventDefault();
  if(busy)return;
  var name=F.name.replace(/\s+/g,' ').trim();
  if(!name){toast('이름을 넣어 주세요');document.getElementById('w-name').focus();return;}
  if(!/^\d{1,2}(\.\d)?$/.test(F.num)){toast('핸디 숫자를 넣어 주세요 (예: 14.1)');document.getElementById('w-num').focus();return;}
  var handi=Number(F.num)*(F.sign==='-'?-1:1);
  toast('접수 중…');
  post({op:'join',name:name,gender:F.gender,handi:handi}).then(function(x){
    if(x.s===200){load();toast(name+' 님 접수됐어요 ('+gName(F.gender)+' · '+fmtHandi(handi)+')');F.name='';F.num='';document.getElementById('w-name').value='';document.getElementById('w-num').value='';}
    else toast(x.j.error||'접수하지 못했어요. 잠시 후 다시 해 주세요');
  });
});

/* 엑셀 내려받기: SheetJS(public/vendor)를 처음 누를 때만 불러와 .xlsx 를 만든다. 시트 = 접수 명단, 팀 매칭 */
function loadXlsx(){
  if(window.XLSX)return Promise.resolve(window.XLSX);
  return new Promise(function(ok,no){var sc=document.createElement('script');sc.src='/vendor/xlsx-0.18.5.full.min.js';sc.onload=function(){ok(window.XLSX);};sc.onerror=no;document.head.appendChild(sc);});
}
function downloadXlsx(){
  if(!E.unlocked){toast('입력 PIN을 넣고 관리자 보기를 먼저 눌러 주세요');return;}
  if(!E.entries.length){toast('아직 접수한 사람이 없어요');return;}
  toast('엑셀 파일을 만드는 중…');
  loadXlsx().then(function(X){
    var HF='+0.0;-0.0;0.0', TF='+0.0;-0.0;0.0';
    var rows=[['번호','이름','성별','G핸디','접수 시각']].concat(E.entries.map(function(e,i){return [i+1,e.name,gName(e.gender),Number(e.handi),fmtAt(e.created_at)];}));
    var ws1=X.utils.aoa_to_sheet(rows);
    for(var r=1;r<rows.length;r++){var c=ws1[X.utils.encode_cell({r:r,c:3})];if(c)c.z=HF;}
    ws1['!cols']=[{wch:6},{wch:12},{wch:6},{wch:8},{wch:18}];
    var tm=teams(),trows=[['팀','선수1','핸디1','선수2','핸디2','팀 핸디']];
    ['M','F'].forEach(function(g){
      tm[g].teams.forEach(function(p,i){trows.push([gName(g)+(i+1)+(p.fixed?' (고정)':''),p[0].name,Number(p[0].handi),p[1].name,Number(p[1].handi),teamHandi(p)]);});
      if(tm[g].wait)trows.push([gName(g)+' 짝 대기',tm[g].wait.name,Number(tm[g].wait.handi),'','','']);
    });
    var ws2=X.utils.aoa_to_sheet(trows);
    for(var t=1;t<trows.length;t++){[2,4].forEach(function(ci){var c=ws2[X.utils.encode_cell({r:t,c:ci})];if(c&&c.t==='n')c.z=HF;});var c5=ws2[X.utils.encode_cell({r:t,c:5})];if(c5&&c5.t==='n')c5.z=TF;}
    ws2['!cols']=[{wch:10},{wch:12},{wch:8},{wch:12},{wch:8},{wch:9}];
    var wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws1,'접수 명단');X.utils.book_append_sheet(wb,ws2,'팀 매칭');
    var d=new Date(),stamp=d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'_'+pad(d.getHours())+pad(d.getMinutes());
    var blob=new Blob([X.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='DPGA_2027_winter_entries_'+stamp+'.xlsx'; /* ASCII name: some browsers drop non-ASCII download names */
    document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},4000);
    toast('엑셀 파일을 내려받았어요 ('+E.entries.length+'명)');
  }).catch(function(){toast('엑셀 파일을 만들지 못했어요. 잠시 후 다시 해 주세요');});
}

window.W27={render:render};
})();
