/* 공유 창 (2026-12-30 소유자 요청): 안드로이드 카카오톡 안 화면은 navigator.share가 없어서, 안드로이드 공유 창을 주소(intent:)로 바로 부른다. 안 뜨면 같은 페이지를 휴대폰 인터넷(크롬 등)으로 열고 거기서 보내기 창을 이어서 띄운다.
   build.py가 site.js와 meet-admin.js 앞에 붙인다. 주소의 ?share=에는 누른 버튼의 이름만 넣는다 (글은 넣지 않음: 남이 만든 글을 이 사이트의 글처럼 보이게 못 하도록) */
(function () {
  'use strict';
  if (window.PLSH) return;
  var noint = false;   // 이 휴대폰에서 공유 창을 바로 못 불렀으면 다음부터는 기다리지 않는다
  function go(url, ms, fail) {   // 앱이나 공유 창이 위에 뜨면 이 화면이 가려지거나 초점을 잃는다. 그대로면 fail
    var left = false, had = document.hasFocus(), f = function () { left = true; }; addEventListener('blur', f); document.addEventListener('visibilitychange', f);
    S.nav(url);
    setTimeout(function () { removeEventListener('blur', f); document.removeEventListener('visibilitychange', f); if (!left && !document.hidden && !(had && !document.hasFocus())) fail(); }, ms);
  }
  var ua = navigator.userAgent, en = document.documentElement.lang === 'en', q = /[?&]share=([\w.-]{1,80})/.exec(location.search), S = window.PLSH = {
    sheet: !!navigator.share && (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0 && !/Windows|CrOS/.test(ua)),   // 삼성 휴대폰은 마우스가 있는 것처럼 알려서 pointer만 보면 PC로 잘못 안다
    kakao: !navigator.share && /KAKAOTALK/i.test(ua) && /Android/i.test(ua),
    nav: function (u) { location.href = u; },
    out: function (name, text, fail) {   // 1) 안드로이드 공유 창을 바로 부르고 2) 안 뜨면 휴대폰 인터넷으로 열고 3) 그것도 안 되면 복사
      var u = new URL(location.href); u.searchParams.set('share', name);
      var web = function () { go('kakaotalk://web/openExternal?url=' + encodeURIComponent(u.href), 2000, fail); };
      if (noint) web(); else go('intent:#Intent;action=android.intent.action.SEND;type=text/plain;S.android.intent.extra.TEXT=' + encodeURIComponent(text) + ';end', 1500, function () { noint = true; web(); });
    }
  };
  if (!q) return;
  var u = new URL(location.href), n = 0; u.searchParams.delete('share'); history.replaceState(history.state, '', u.href);
  if (!S.sheet) return;
  function find() {
    var p = q[1].split('.');
    var e = p[0] === 'do' ? document.querySelector('[data-sh][data-do="' + p[1] + '"]' + (p[2] ? '[data-id="' + p[2] + '"]' : '')) : p[0] === 'meet' ? document.querySelector('.mt-card [data-share="' + p[1] + '"]') : p[0] === 'shs' ? document.querySelector('[data-shs="' + p[1] + '"]') : p[0] === 'all' ? document.getElementById('op-shall') : p[0] === 'page' ? document.querySelector('.shr[data-share]') || document.querySelector('[data-share]') : null;
    return e && !e.hidden ? e : null;   // 오픈플레이의 전체 일정 공유는 일정을 받은 뒤에 보인다
  }
  var t = setInterval(function () {   // 명단을 받은 뒤에야 버튼이 생긴다
    if (++n > 50) return clearInterval(t); if (!find()) return; clearInterval(t);
    var d = document.createElement('dialog'), b = document.createElement('button'), x = document.createElement('button'), h = document.createElement('h2');
    d.id = 'pl-sh'; d.style.cssText = 'border:0;padding:22px 18px 24px;width:min(100%,480px);max-width:none;margin:auto auto 0;background:var(--card);color:var(--ink)'; h.style.cssText = 'margin:0 0 16px;font-size:24px'; h.textContent = en ? 'Share this' : '이제 보낼 수 있어요';
    b.type = x.type = 'button'; b.className = 'btn'; x.className = 'btn ghost'; b.style.cssText = x.style.cssText = 'width:100%;min-height:56px;font-size:18px;justify-content:center'; x.style.marginTop = '10px';
    b.textContent = en ? 'Choose an app' : '보낼 앱 고르기'; x.textContent = en ? 'Close' : '닫기';
    b.onclick = function () { d.close(); var e = find(); if (e) e.click(); }; x.onclick = function () { d.close(); };
    d.appendChild(h); d.appendChild(b); d.appendChild(x); document.body.appendChild(d); d.showModal();
  }, 200);
})();
/* pickle_lab shared script: favorites (this browser only), home screen install, copy source line, offline cache */
(function(){
var ko=document.documentElement.lang!=='en';
var KEY='pl_fav';
function get(){try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return []}}
var HRT='<svg class="hrt" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5.5 15.6 3 12.4 3 8.8 3 6 5.1 4 7.6 4c1.8 0 3.4 1 4.4 2.7C13 5 14.6 4 16.4 4 18.9 4 21 6 21 8.8c0 3.6-2.5 6.8-9 11.7z"/></svg>'; /* same heart as meet.js and the map */
function put(a){try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}}

/* court, club and area lists: a heart on each card, same saved list as the map (put in here so the static pages stay small) */
document.querySelectorAll('.jump~section li[data-f]').forEach(function(l){
  var a=l.querySelector('a'),b=document.createElement('button');b.type='button';b.className='lstar';
  b.dataset.fav=a.getAttribute('href').replace(/^.*\/|\.html$/g,'');
  b.setAttribute('aria-label',a.querySelector('b').textContent+(ko?' 저장':', save'));l.appendChild(b);
});

/* favorite buttons on court pages: <button data-fav="id"> */
document.querySelectorAll('[data-fav]').forEach(function(b){
  var id=b.dataset.fav;
  function show(){var on=get().indexOf(id)>=0;b.setAttribute('aria-pressed',on)}
  b.innerHTML=HRT;b.hidden=false;show();
  b.addEventListener('click',function(){var a=get(),i=a.indexOf(id);if(i<0)a.push(id);else a.splice(i,1);put(a);show();document.dispatchEvent(new Event('plfav'))});
});

/* share button: the share sheet on phones, else copy the page address */
document.querySelectorAll('[data-share]').forEach(function(b){
  var url=location.href.split('#')[0],t=b.textContent,sheet=PLSH.sheet;
  if(!sheet&&!PLSH.kakao&&!navigator.clipboard)return;
  b.hidden=false;
  var cp=function(){if(navigator.clipboard)navigator.clipboard.writeText(url).then(function(){b.textContent=b.dataset.share;setTimeout(function(){b.textContent=t},1600)},function(){})};
  b.addEventListener('click',function(){
    if(sheet)navigator.share({title:document.querySelector('h1').textContent,url:url}).catch(function(e){if(!e||e.name!=='AbortError')cp()});else if(PLSH.kakao)PLSH.out('page',document.querySelector('h1').textContent+'\n'+url,cp);else cp();
  });
});

/* court and club pages: a small 오늘 / Today label above today's cell (Korea time) in the days row, and copy the address */
var wk=document.querySelector('.cp .week');
if(wk){var wi=(new Date(Date.now()+9*36e5).getUTCDay()+6)%7;if(wk.children[wi])wk.children[wi].insertAdjacentHTML('afterbegin','<em>'+(ko?'오늘':'Today')+'</em>')}
document.querySelectorAll('[data-copy]').forEach(function(b){var t=b.textContent;
  b.addEventListener('click',function(){if(!navigator.clipboard)return;navigator.clipboard.writeText(b.dataset.copy).then(function(){b.textContent=b.dataset.done;var nx=b.nextElementSibling;if(nx&&nx.classList.contains('ct-go'))nx.hidden=false;setTimeout(function(){b.textContent=t},1600)},function(){})})});

/* home screen: Android/desktop Chrome shows the install prompt, iPhone gets a short how-to */
var box=document.getElementById('install');
if(box){
  var btn=box.querySelector('button'),hint=box.querySelector('.ios'),ev=null;
  var standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  if(!standalone){
    addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e;box.hidden=false;btn.hidden=false});
    if(/iphone|ipad|ipod/i.test(navigator.userAgent)){box.hidden=false;hint.hidden=false}
    btn.addEventListener('click',function(){if(!ev)return;ev.prompt();ev.userChoice.then(function(){ev=null;box.hidden=true})});
    addEventListener('appinstalled',function(){box.hidden=true});
  }
}

/* schedule items (Korea date): ended ones move to the past list, newest first, and hide after data-keep */
var today=new Date(Date.now()+9*36e5).toISOString().slice(0,10);
var past=document.getElementById('past');
if(past){
  var pul=past.querySelector('ul');
  document.querySelectorAll('li[data-end]').forEach(function(li){
    if(li.dataset.end<today&&li.parentNode!==pul)pul.insertBefore(li,pul.firstChild);
    if(li.dataset.keep<today)li.hidden=true;
  });
  past.hidden=!pul.querySelector('li[data-end]:not([hidden])');
}

/* registration badge on the tournament page: before, open or closed (Korea time) */
document.querySelectorAll('.evst[data-rs]').forEach(function(b){
  var n=Date.now(),a=Date.parse(b.dataset.rs+':00+09:00'),z=Date.parse(b.dataset.re+':00+09:00');
  var k=n<a?'':n<=z?'open':'closed',over=b.dataset.ed&&b.dataset.ed<today;
  if(over||k==='closed'){var dl=b.closest('dl'),go=dl&&dl.parentNode.querySelector('.evc-go span');if(go)go.textContent=ko?'주최 측 안내 보기':'Organizer page'}
  if(over){
    b.className='evst closed';b.textContent=ko?'대회 종료':'Finished';
    return;
  }
  b.className='evst'+(k?' '+k:'');
  b.textContent=ko?(k==='open'?'접수 중':k==='closed'?'접수 마감':'접수 전'):(k==='open'?'Open':k==='closed'?'Closed':'Not open yet');
});

/* phone menu button (every page but the map page, which has its own in template.html) */
var mb=document.querySelector('.mnav'),bar=document.querySelector('.bar');
if(mb&&bar&&!document.body.dataset.view){
  var mset=function(on){bar.classList.toggle('open',on);mb.setAttribute('aria-expanded',on)};
  mb.addEventListener('click',function(){mset(!bar.classList.contains('open'))});
  document.addEventListener('click',function(e){if(bar.classList.contains('open')&&!e.target.closest('.bar nav,.mnav'))mset(false)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&bar.classList.contains('open')){mset(false);mb.focus()}});
}

/* court and club lists: name search and quick filters */
var lf=document.querySelector('.lf');
if(lf){
  var lq=lf.querySelector('input'),ln=lf.querySelector('p'),lb=[].slice.call(lf.querySelectorAll('button')),low=function(s){return s.toLowerCase().replace(/\s+/g,'')};
  var ls=[].slice.call(document.querySelectorAll('.jump~section')).map(function(s){return{s:s,j:document.querySelector('.jump a[href="#'+s.id+'"]'),r:low(s.querySelector('h2').textContent),li:[].slice.call(s.querySelectorAll('li[data-f]')).map(function(l){return{l:l,t:low(l.textContent),f:l.dataset.f.split(' ')}})}});
  var lrun=function(){
    var q=low(lq.value),on=lb.filter(function(b){return b.getAttribute('aria-pressed')==='true'}).map(function(b){return b.dataset.f}),n=0;
    ls.forEach(function(x){var k=0;
      x.li.forEach(function(i){var ok=(!q||(x.r+i.t).indexOf(q)>=0)&&on.every(function(f){return i.f.indexOf(f)>=0});i.l.hidden=!ok;if(ok)k++});
      x.s.hidden=!k;if(x.j)x.j.hidden=!k;n+=k});
    ln.textContent=q||on.length?(n?lf.dataset.n.replace('{n}',n):lf.dataset.none):'';
  };
  /* "saved" filter: there once a place on this page is saved */
  var fb=document.createElement('button');fb.type='button';fb.dataset.f='fav';fb.innerHTML=HRT+(ko?'저장':'Saved');fb.setAttribute('aria-pressed','false');lf.insertBefore(fb,ln);lb.push(fb);
  var favs=function(){var a=get(),n=0;ls.forEach(function(x){x.li.forEach(function(i){var on=a.indexOf(i.l.querySelector('.lstar').dataset.fav)>=0;if(on)n++;
      i.f=i.f.filter(function(f){return f!=='fav'}).concat(on?['fav']:[])})});
    if(!n)fb.setAttribute('aria-pressed','false');fb.hidden=!n};
  favs();document.addEventListener('plfav',function(){favs();lrun()});
  lf.hidden=false;lq.addEventListener('input',lrun);
  lb.forEach(function(b){b.addEventListener('click',function(){b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');lrun()})});
  if(lq.value)lrun(); /* text the browser kept after Back */
}

/* lists: the area on screen is marked in the row of area links, which scrolls along with it */
var jp=document.querySelector('.jump');
if(jp){
  var js=[].slice.call(document.querySelectorAll('.jump~section')),jc=null,jt=0;
  var jrun=function(){jt=0;var c=null;
    js.forEach(function(s){if(!s.hidden&&s.getBoundingClientRect().top<140)c=s});
    var a=c&&jp.querySelector('a[href="#'+c.id+'"]');if(a===jc)return;
    if(jc)jc.removeAttribute('aria-current');jc=a;if(!a)return;
    a.setAttribute('aria-current','true');
    if(jp.scrollWidth>jp.clientWidth)jp.scrollLeft=a.offsetLeft-(jp.clientWidth-a.offsetWidth)/2;
  };
  addEventListener('scroll',function(){if(!jt)jt=requestAnimationFrame(jrun)},{passive:true});
}

/* schedule page: three tournaments that have not ended, the ones taking sign-ups from everyone first (same order as build.py nx_rank) */
var nxt=document.querySelector('.nxt');
if(nxt){var nk=0,nq=0,nl=[].slice.call(nxt.querySelectorAll('li')),nr=function(l){var s=l.querySelector('.evst'),o=s&&s.classList.contains('open');
  return o?(l.dataset.lim?1:0):s&&s.classList.contains('closed')?3:2};
  nl.sort(function(a,b){return nr(a)-nr(b)||a.querySelector('time').dateTime.localeCompare(b.querySelector('time').dateTime)});
  nl.forEach(function(l){l.parentNode.appendChild(l);l.hidden=l.dataset.e<today||++nk>3;if(!l.hidden&&nr(l))nq++;
  var d=l.querySelector('.dd'),n=d&&Math.round((Date.parse(d.dataset.s)-Date.parse(today))/864e5);if(d)d.insertAdjacentHTML('afterbegin','<em>'+(n>0?'D-'+n:n===0?'D-DAY':ko?'진행 중':'On now')+'</em>')});var nh=nxt.querySelector('h2');nh.textContent=nq?nh.dataset.a:nh.dataset.o;nxt.hidden=!nk}

/* schedule page: show all tournaments or only those taking sign-ups now */
var evf=document.querySelector('.evf');
if(evf){
  var el=[].slice.call(evf.nextElementSibling.children),eo=function(l){return !!l.querySelector('.evst.open')},eb=evf.querySelectorAll('button');
  eb[0].querySelector('small').textContent=el.length;eb[1].querySelector('small').textContent=el.filter(eo).length;
  evf.hidden=!el.some(eo);
  evf.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
    eb.forEach(function(x){x.setAttribute('aria-pressed',x===b)});el.forEach(function(l){l.hidden=!!b.dataset.k&&!eo(l)})});
}

/* schedule calendar: all months at once (stacked on phones, two side by side on PC), today marked, chips open the event details */
var cal=document.querySelector('.cal');
if(cal){
  cal.classList.add('js');
  cal.querySelectorAll('.cal-d').forEach(function(d){if(d.dataset.d===today){d.classList.add('today');if(!d.classList.contains('out'))d.querySelector('.cal-n').insertAdjacentHTML('afterend','<em class="cal-td">'+(ko?'오늘':'Today')+'</em>')}else if(d.dataset.d<today)d.classList.add('past')});
  /* weeks that are over: phones fold them together with last month (site.css .wo) */
  cal.querySelectorAll('.cal-m').forEach(function(m){var ds=m.querySelectorAll('.cal-d');for(var i=0;i+6<ds.length;i+=7)if(ds[i+6].dataset.d<today)for(var k=i;k<i+7;k++)ds[k].classList.add('wo')});
  var dlg=document.querySelector('.cal-dlg');
  if(dlg&&dlg.showModal){
    cal.addEventListener('click',function(e){
      var a=e.target.closest('.cal-ev');if(!a)return;
      /* phones and wide PC screens (small months): the whole day is one button, so it opens every tournament of that day */
      var ls=(matchMedia('(max-width:560px),(min-width:1001px)').matches?[].slice.call(a.parentNode.querySelectorAll('.cal-ev')):[a]).map(function(x){return document.getElementById(x.dataset.ev)}).filter(Boolean);if(!ls.length)return;
      e.preventDefault();dlg.lastChild.innerHTML=ls.map(function(l){return l.innerHTML}).join('<hr>');dlg.showModal();dlg.scrollTop=0;ls.forEach(function(l){plView(plId(l.querySelector('[data-pl]')))});
    });
    dlg.querySelector('.cal-x').onclick=function(){dlg.close()};
    dlg.addEventListener('click',function(e){if(e.target===dlg)dlg.close()});
  }
}

/* schedule page on phones: each tournament shows its name, date, sign-up state and place; the rest opens on a tap (2026-12-29). A link to one tournament (#id) opens it */
if(cal){
  document.querySelectorAll('li.evc-li').forEach(function(li){
    var dl=li.querySelector('.evc'),st=li.querySelector('.evst'),w=li.querySelector('.evc-when');if(!dl||!w)return;
    if(st){var c=st.cloneNode(true);c.classList.add('evc-st');w.appendChild(document.createTextNode(' '));w.appendChild(c)}
    var b=document.createElement('button'),on=ko?'참가비, 접수 방법 보기':'Fees and how to enter',off=ko?'접기':'Show less';b.type='button';b.className='evc-m';b.textContent=on;b.setAttribute('aria-expanded','false');
    var nm=li.querySelector('b');if(nm)b.setAttribute('aria-label',nm.textContent+' '+on);
    dl.insertAdjacentElement('afterend',b);li.classList.add('cx');
    b.addEventListener('click',function(){var o=!li.classList.toggle('cx');b.setAttribute('aria-expanded',o);b.textContent=o?off:on;if(nm)b.setAttribute('aria-label',nm.textContent+' '+b.textContent);if(o)plView(plId(li.querySelector('[data-pl]')))});
  });
  var evOpen=function(){var t=location.hash.length>1&&document.getElementById(decodeURIComponent(location.hash.slice(1)));if(t&&t.classList.contains('cx')){t.querySelector('.evc-m').click();if(t.getBoundingClientRect)t.scrollIntoView()}};
  addEventListener('hashchange',evOpen);setTimeout(evOpen,0);
}

/* outside link buttons (KakaoTalk, Daangn, booking site, phone, map): count taps in GA4 and in our own counter (op_click, for openplay/clicks.html), by place and channel.
   Only links inside [data-pl="group|name [id]"] count; our own report channels and payment links do not. No link address is sent */
var CH=[[/^open\.kakao\.com$/,'카카오톡 오픈채팅'],[/(^|\.)kakao\.com$/,'카카오톡 채널'],[/(^|\.)instagram\.com$/,'인스타그램'],[/(^|\.)daangn\.com$/,'당근'],[/(^|\.)band\.us$/,'밴드'],
  [/^cafe\.naver\.com$/,'네이버 카페'],[/^((m\.)?(map|place)\.naver\.com|naver\.me)$/,'네이버 지도'],[/(^|\.)somoim\./,'소모임'],[/^(www|maps)\.google\.com$/,'구글 지도']];
function countOut(e){
  if(e.type==='auxclick'&&e.button!==1)return;
  var a=e.target.closest&&e.target.closest('a[href]'),w=a&&a.closest('[data-pl]');
  if(!w||a.classList.contains('op-paylink')||a.closest('.report'))return;
  var tel=a.protocol==='tel:';if(!tel&&(!/^https?:$/.test(a.protocol)||a.host===location.host))return;
  if(/open\.kakao\.com\/o\/sFnSYM0i|instagram\.com\/pickle\.lab\.korea/.test(a.href))return;
  var p=w.dataset.pl.split('|'),ch=a.dataset.ch||(tel?'전화':'');
  for(var i=0;!ch&&i<CH.length;i++)if(CH[i][0].test(a.hostname))ch=CH[i][1];
  ch=ch||'홈페이지/예약 사이트';var nm=p.slice(1).join('|');
  try{window.gtag('event','connect_'+p[0],{content_id:nm.slice(0,100),content_type:ch})}catch(x){}
  var id=(nm.match(/\[([\w-]+)\]$/)||[])[1];countOwn(id,ch);plView(id);
}
/* page views by place, for the report in clicks.html: stored through the same op_click as place id "view_<id>". Once per tab and place:
   court, club, sign-up and tournament pages here, map cards in template.html, tournament details opened from the calendar. A button tap also counts as a view */
function plView(id){if(id&&!navigator.webdriver&&!/bot|crawl|spider|slurp|headless|lighthouse/i.test(navigator.userAgent))countOwn('view_'+id,'기타')}
window.plView=plView;
function plId(el){return el&&(el.dataset.pl.match(/\[([\w-]+)\]$/)||[])[1]}
/* own counter: day, place and button only. The same button counts once per tab, and never on a device the owner switched off in clicks.html */
var CK_URL='https://zxjzglhxurfmwbzrlybt.supabase.co',CK_KEY='sb_publishable_yE2CAaUwcBmYkoVw_m2GtA_S9K6D-AI';
function countOwn(id,ch){
  if(!id||!CK_URL||!/(^|\.)playpickleballkorea\.com$/.test(location.hostname))return;
  try{if(localStorage.getItem('pl_noclick')==='1')return}catch(x){}
  try{var k=id+'|'+ch,s=JSON.parse(sessionStorage.getItem('pl_ck')||'[]');if(s.indexOf(k)>=0)return;s.push(k);sessionStorage.setItem('pl_ck',JSON.stringify(s))}catch(x){}
  var h={'Content-Type':'application/json',apikey:CK_KEY};if(/^eyJ/.test(CK_KEY))h.Authorization='Bearer '+CK_KEY;
  try{fetch(CK_URL+'/rest/v1/rpc/op_click',{method:'POST',keepalive:true,headers:h,body:JSON.stringify({p_pid:id,p_ch:ch})}).catch(function(){})}catch(x){}
}
var pvId=plId(document.querySelector('article[data-pl]')||(/\/events\/[^/]+$/.test(location.pathname)?document.querySelector('.evc-go[data-pl]'):null));
if(pvId){var pvGo=function(){if(document.visibilityState==='visible'){document.removeEventListener('visibilitychange',pvGo);plView(pvId)}};document.addEventListener('visibilitychange',pvGo);pvGo()}
document.addEventListener('click',countOut,true);document.addEventListener('auxclick',countOut,true);

/* long copies carry the page address, so the source travels with the text */
document.addEventListener('copy',function(e){
  var a=document.activeElement;if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))return;
  var s=String(getSelection());if(s.length<80||!e.clipboardData)return;
  e.clipboardData.setData('text/plain',s+'\n\n'+(ko?'출처: pickle_lab ':'Source: pickle_lab ')+location.href);
  e.preventDefault();
});

/* open play board box on court pages and the open play guide: next 3 sessions, counts only (no nicknames, no account) */
function ctBtns(c,en){var x=function(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')},o='';
  if(c.phone)o+='<a class="btn sm ghost" href="tel:'+x(c.phone.replace(/\D/g,''))+'">'+(en?'Call ':'전화 ')+x(c.phone)+'</a>';
  if(c.kakao&&/^https:\/\/(open|pf)\.kakao\.com\//.test(c.kakao))o+='<a class="btn sm ghost" href="'+x(c.kakao)+'" target="_blank" rel="noopener">'+(/open\.kakao/.test(c.kakao)?(en?'KakaoTalk open chat':'카카오톡 오픈채팅'):(en?'KakaoTalk channel':'카카오톡 채널'))+'</a>';
  if(c.instagram)o+='<a class="btn sm ghost" href="https://www.instagram.com/'+x(c.instagram)+'/" target="_blank" rel="noopener">'+(en?'Instagram':'인스타그램')+' @'+x(c.instagram)+'</a>';
  return o}
// 코트 연락처: 운영자가 관리 화면에서 고친 값(null이 아니면)으로 바꿔 그림, ''이면 숨김
function ctApply(b,row){var en=b.dataset.lang==='en',c={},m={phone:'contact_phone',kakao:'contact_kakao',instagram:'contact_insta'};
  Object.keys(m).forEach(function(k){var v=row&&row[m[k]];c[k]=(v===null||v===undefined)?(b.dataset['ct'+k.charAt(0).toUpperCase()+k.slice(1)]||''):v});
  var h=ctBtns(c,en);b.querySelector('.ct-b').innerHTML=h;b.hidden=!h}
document.querySelectorAll('.ct[data-op-url]').forEach(function(b){
  var k=b.dataset.opKey,h={apikey:k};if(/^eyJ/.test(k))h.Authorization='Bearer '+k;
  fetch(b.dataset.opUrl+'/rest/v1/op_courts?court_id=eq.'+encodeURIComponent(b.dataset.ct)+'&select=contact_phone,contact_kakao,contact_insta',{headers:h})
  .then(function(r){return r.ok?r.json():[]}).then(function(a){if(a&&a[0])ctApply(b,a[0])}).catch(function(){});
});
window.plCt=ctApply;
// 모임 레벨을 영어로: 관리 화면에서 직접 적는 글자라 '올레벨2'처럼 뒤에 숫자가 붙을 수 있음. op.js LV_EN, build.py lv(첫 화면)와 같이 고칠 것
var LV={'초급':'Beginner','초중급':'Adv. beginner','중급':'Intermediate','중상급':'Upper int.','상급':'Advanced','올레벨':'All levels','전체':'All levels','드릴':'Drills','남자':"Men's",'여자':"Women's",'혼복':'Mixed doubles','복식':'doubles','이상':' or higher'};
function lvKo(v){return String(v==null?'':v).replace(/올레벨\s*\d+/g,'올레벨')} // '올레벨2'는 '올레벨'로 (2026-12-29 소유자 요청)
function lvEn(v){return lvKo(v).replace(/(초중급|중상급|올레벨|초급|중급|상급|전체|드릴|남자|여자|혼복|복식|이상)(?=(\d)?)/g,function(m,a,d){return LV[a]+(d?' ':'')})}
// 오픈플레이 달력 (guide/solo.html, en/guide/visitors.html): 모집판 코트의 지난 7일과 오늘부터 15일치 칸, 주 단위, 화살표로 넘김
// 코트 이벤트도 같이 나온다 (2027-01-01 소유자 요청): 날짜 칸에 '이벤트' 표, 고른 날의 모임 아래에 한 줄. 모임 개수(N개)에는 넣지 않는다
document.querySelectorAll('[data-opcal]').forEach(function(box){
  var en=box.dataset.lang==='en',courts=[];try{courts=JSON.parse(box.dataset.opcal)}catch(e){}
  var k=box.dataset.opKey,h={apikey:k};if(/^eyJ/.test(k))h.Authorization='Bearer '+k;
  var by={};courts.forEach(function(c){by[c.id]=c});
  var DAY=864e5,today=new Date(Date.now()+9*36e5).toISOString().slice(0,10),t0=new Date(today+'T00:00:00Z'),last=new Date(t0.getTime()+14*DAY),from=new Date(t0.getTime()-7*DAY).toISOString().slice(0,10),
      mon0=new Date(t0.getTime()-((t0.getUTCDay()+6)%7)*DAY),nW=Math.floor((last-mon0)/DAY/7)+1,wk=0,sel=today,S={},E={},bad=false,evK=JSON.parse(box.dataset.evk||'{}'),
      wd=en?['Mon','Tue','Wed','Thu','Fri','Sat','Sun']:['월','화','수','목','금','토','일'],
      P=box.querySelector('.opcal-p'),N=box.querySelector('.opcal-n'),D=box.querySelector('.opcal-d'),L=box.querySelector('.opcal-l');
  var x=function(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')};
  var ds=function(d){return d.toISOString().slice(0,10)},end=ds(last),md=function(d){return (d.getUTCMonth()+1)+'/'+d.getUTCDate()};
  var lv=function(v){return en?lvEn(v):v};
  function week(){var m=new Date(mon0.getTime()+wk*7*DAY),a=[];for(var i=0;i<7;i++)a.push(new Date(m.getTime()+i*DAY));return a}
  // 오늘부터의 모임 있는 날 먼저, 지난주는 모임이 있던 가장 최근 날
  function pick(){var a=week().map(ds).filter(function(s){return s>=from&&s<=end}),f=a.filter(function(s){return s>=today}),has=function(s){return S[s]||E[s]};
    var up=f.filter(function(s){return (S[s]||[]).some(can)})[0]||f.filter(function(s){return (E[s]||[]).some(evCan)})[0];
    sel=up||(f.length?f.filter(has)[0]||f[0]:a.filter(has).pop()||a[a.length-1]||today)}
  // 지금 신청할 수 있는 모임인지 (시작 전, 열림, 대기까지 차지 않음)
  function can(s){return s.status==='open'&&s.confirmed+s.waiting<s.capacity+s.wait_max&&new Date(s.play_date+'T'+s.start_time+'+09:00').getTime()>Date.now()}
  // 처음 열 때: 이번 주에 신청할 모임이 없으면 있는 주로 넘김. 모임이 하나도 없으면 신청할 이벤트가 있는 주
  function first(){[[S,can],[E,evCan]].some(function(a){for(wk=0;wk<nW;wk++){if(week().map(ds).some(function(s){return s>=today&&(a[0][s]||[]).some(a[1])}))return true}wk=0;return false})}
  // 이벤트 하루치 v: {e 이벤트, c 코트, d 날짜, s, t 시간(따로 안내면 null), n 그날 신청 수}. 다른 곳(인스타 등)에서 신청받는 이벤트는 인원을 모른다
  function evAt(v,t,z){return new Date(v.d+'T'+(t||z)+':00+09:00').getTime()}
  function evTag(v){var e=v.e,left=e.capacity-v.n,h=(/^https:\/\/([^\/?#]+)/i.exec(e.url||'')||[])[1]||'',go=en?'Apply':'신청';
    return v.d<today||evAt(v,v.t,'23:59')<=Date.now()?[en?'Ended':'종료']:v.s&&evAt(v,v.s)<=Date.now()?[en?'Started':'시작함']:e.closed?[en?'Closed':'신청 마감']:
      e.how==='site'?(left>0?[en?left+' spot'+(left>1?'s':'')+' left':left+'자리 남음',v.n+'/'+e.capacity+(en?'':'명'),1]:[en?'Full':'마감',v.n+'/'+e.capacity+(en?'':'명')]):
      /(^|\.)instagram\.com$/i.test(h)?[en?'Instagram':'인스타',go,1]:/(^|\.)kakao\.com$/i.test(h)?[en?'KakaoTalk':'카톡',go,1]:/(^|\.)naver\.(com|me)$/i.test(h)?[en?'Naver':'네이버',go,1]:[en?'Open':'신청 받는 중','',1]}
  function evCan(v){return !!evTag(v)[2]}
  function evRow(v){var e=v.e,g=evTag(v),over=g[0]===(en?'Ended':'종료'),free=en?'Free':'무료',kind=en?evK[e.kind]||'Event':e.kind,
      h='<b>'+(v.s?x(v.s)+'<small>~'+x(v.t)+'</small>':'<small>'+(en?'Time TBA':'시간은 따로 안내')+'</small>')+'</b><span><strong><mark>'+(en?'Event':'이벤트')+'</mark> '+x(v.c.name)+'</strong><small>'+x(kind)+
        (e.fee_won?' | '+(en?e.fee_won.toLocaleString('en-US')+' won':e.fee_won.toLocaleString('ko-KR')+'원'):kind.indexOf(free)<0?' | '+free:'')+'</small></span><em'+(g[2]?' class="go"':'')+'>'+g[0]+(g[1]?'<small>'+g[1]+'</small>':'')+'</em>';
    return '<li class="ev'+(g[2]?'':' dim')+'">'+(over?'<div class="r">'+h+'</div>':'<a class="r" href="'+x(e.how==='site'?v.c.url:'../courts/'+v.c.id+'.html')+'#e'+(+e.id)+'">'+h+'</a>')+'</li>'}
  function draw(){
    var a=week();box.querySelector('.opcal-w').textContent=md(a[0])+' ~ '+md(a[6]);P.disabled=wk<=-1;N.disabled=wk>=nW-1;
    D.innerHTML=a.map(function(d,i){var s=ds(d),n=(S[s]||[]).length,out=s<from||s>end;
      return '<button type="button" data-d="'+s+'" class="'+[s===sel?'on':'',s===today?'td':'',s<today?'past':'',n?'has':''].join(' ')+'" aria-pressed="'+(s===sel)+'"'+(out?' disabled':'')+
        '>'+(s===today?'<em>'+(en?'Today':'오늘')+'</em>':'')+'<span>'+wd[i]+'</span><b>'+d.getUTCDate()+'</b><i>'+(n?n+(en?'':'개'):'')+'</i>'+(E[s]&&!out?'<mark>'+(en?'Event':'이벤트')+'</mark>':'')+'</button>'}).join('');
    var d=new Date(sel+'T00:00:00Z'),l=S[sel]||[],evs=E[sel]||[],hd='<h3>'+md(d)+(en?' '+wd[(d.getUTCDay()+6)%7]:' ('+wd[(d.getUTCDay()+6)%7]+')')+'</h3>';
    if(bad){L.innerHTML='<p>'+(en?'Could not load the open play schedule.':'일정을 불러오지 못했어요.')+'</p><button type="button" class="btn sm opcal-re">'+(en?'Try again':'다시 시도')+'</button>';return}
    if(!l.length&&!evs.length){L.innerHTML=hd+'<p class="small">'+(sel<today?(en?'No open play on this day.':'이 날은 오픈플레이가 없었어요.'):en?'No open play posted for this day yet.':'이 날은 아직 올라온 오픈플레이가 없어요.')+'</p>';return}
    L.innerHTML=hd+'<ul>'+l.map(function(s){var c=by[s.court_id]||{},at=function(t){return new Date(s.play_date+'T'+t+'+09:00').getTime()},go=at(s.start_time)<=Date.now(),over=s.play_date<today||at(s.end_time)<=Date.now(),
      left=s.capacity-s.confirmed,wf=s.confirmed+s.waiting>=s.capacity+s.wait_max,
      tag=over?(en?'Ended':'종료'):go?(en?'Started':'시작함'):s.status!=='open'?(en?'Closed':'신청 마감'):wf?(en?'Full':'마감'):left<=0?(en?'Waitlist open':'대기 신청 가능'):(en?left+' spot'+(left>1?'s':'')+' left':left+'자리 남음');
      var live=can(s),h='<b>'+x(s.start_time.slice(0,5))+'<small>~'+x(s.end_time.slice(0,5))+'</small></b><span><strong>'+x(c.name||s.court_id)+'</strong><small>'+x(lv(s.level))+(s.fee_won!=null?' | '+(en?s.fee_won.toLocaleString('en-US')+' won':s.fee_won.toLocaleString('ko-KR')+'원'):'')+'</small></span>'+
        '<em'+(live?' class="go"':'')+'>'+tag+'<small>'+s.confirmed+'/'+s.capacity+(en?'':'명')+'</small></em>';
      return '<li'+(live?'':' class="dim"')+'>'+(over?'<div class="r">'+h+'</div>':'<a class="r" href="'+x(c.url)+(live?'#s'+(+s.session_id):'')+'">'+h+'</a>')+'</li>'}).join('')+evs.map(evRow).join('')+'</ul>';
  }
  P.onclick=function(){if(wk>-1){wk--;pick();draw()}};N.onclick=function(){if(wk<nW-1){wk++;pick();draw()}};
  D.onclick=function(ev){var b=ev.target.closest('button[data-d]');if(b&&!b.disabled){sel=b.dataset.d;draw()}};
  // 못 불러오면 '일정 없음'이 아니라 '불러오지 못했어요'와 다시 시도 버튼을 보여 줌
  // 이벤트를 못 불러오면 모임만 보여 준다. 모임이 온 뒤 1.2초 안에 안 오면 먼저 그리고, 오면 고른 날은 그대로 두고 표만 더한다
  function evLoad(){return Promise.all(courts.map(function(c){return fetch(box.dataset.opUrl+'/rest/v1/rpc/op_events',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},h),body:JSON.stringify({p_court:c.id})})
    .then(function(r){return r.ok?r.json():[]}).then(function(a){return (Array.isArray(a)?a:[]).map(function(e){return {e:e,c:c}})}).catch(function(){return []})})).then(function(a){var M={};
      [].concat.apply([],a).forEach(function(o){o.e.days.forEach(function(y){(y.dates||[]).forEach(function(d){var k=(o.e.slots||[]).filter(function(s){return s.day===y.id&&s.date===d})[0];
        (M[d]=M[d]||[]).push({e:o.e,c:o.c,d:d,s:y.s,t:y.e,n:k?k.n:0})})})});
      Object.keys(M).forEach(function(d){M[d].sort(function(a,b){return (a.s||'99').localeCompare(b.s||'99')})});E=M}).catch(function(){})}
  function load(){var ev=evLoad(),got=false,drawn=false;ev.then(function(){got=true;if(drawn)draw()});fetch(box.dataset.opUrl+'/rest/v1/op_session_counts?court_id=in.('+courts.map(function(c){return encodeURIComponent(c.id)}).join(',')+')&play_date=gte.'+from+'&play_date=lte.'+end+'&status=neq.cancelled&order=play_date,start_time',{headers:h})
  .then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(a){bad=false;S={};a.forEach(function(s){(S[s.play_date]=S[s.play_date]||[]).push(s)})})
  .catch(function(){bad=true}).then(function(){return got||Promise.race([ev,new Promise(function(k){setTimeout(k,1200)})])}).then(function(){drawn=true;first();pick();draw();L.classList.remove('ld')})}
  L.addEventListener('click',function(ev){var b=ev.target.closest('.opcal-re');if(b){b.disabled=true;load()}});
  load();
});
document.querySelectorAll('[data-op-box]').forEach(function(b){
  var en=b.dataset.lang==='en',k=b.dataset.opKey,h={apikey:k};if(/^eyJ/.test(k))h.Authorization='Bearer '+k;
  // 오늘부터 15일치 (달력, 신청 화면과 같은 기간이라 '외 N개' 수가 맞음)
  var kd=function(n){return new Date(Date.now()+9*3600000+n*864e5).toISOString().slice(0,10)},t=kd(0);
  fetch(b.dataset.opUrl+'/rest/v1/op_session_counts?court_id=eq.'+encodeURIComponent(b.dataset.opBox)+'&play_date=gte.'+t+'&play_date=lte.'+kd(14)+'&status=neq.cancelled&order=play_date,start_time',{headers:h})
  .then(function(r){return r.ok?r.json():[]}).then(function(a){
    var wd=en?['Mon','Tue','Wed','Thu','Fri','Sat','Sun']:['월','화','수','목','금','토','일'],now=Date.now();
    a=a.filter(function(s){return new Date(s.play_date+'T'+s.start_time+'+09:00').getTime()>now});
    // 지금 신청할 수 있는 모임이 있으면 코트 페이지의 큰 버튼을 신청 화면으로 바꿈 (없으면 원래 문의/예약 버튼 그대로)
    var pri=document.querySelector('.cta .pri'),su=b.querySelector('a.btn');
    if(pri&&su&&a.some(function(s){return s.status==='open'&&s.confirmed+s.waiting<s.capacity+s.wait_max})){
      pri.href=su.href;pri.textContent=en?'Sign up for open play':'오픈플레이 신청';['target','rel','data-ch'].forEach(function(n){pri.removeAttribute(n)})}
    var more=a.length-3;a=a.slice(0,3);if(!a.length)return;
    b.querySelector('ul').innerHTML=a.map(function(s){var d=new Date(s.play_date+'T00:00:00'),full=s.confirmed>=s.capacity;
      return '<li><b>'+(en?(d.getMonth()+1)+'/'+d.getDate()+' '+wd[(d.getDay()+6)%7]:wd[(d.getDay()+6)%7]+' '+(d.getMonth()+1)+'/'+d.getDate())+' '+s.start_time.slice(0,5)+'</b> '+String(en?lvEn(s.level):lvKo(s.level)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+' <span>'+s.confirmed+'/'+s.capacity+(en?'':'명')+' ('+(en?'M ':'남 ')+s.male+(en?', F ':', 여 ')+s.female+')'+(full?(en?', waitlist':', 대기만'):'')+'</span></li>'}).join('')+
      (more>0&&su?'<li><a class="opbox-m" href="'+su.getAttribute('href')+'">'+(en?more+' more':'외 '+more+'개 더 보기')+'</a></li>':'');
    b.hidden=false}).catch(function(){});
});

if('serviceWorker' in navigator&&location.protocol==='https:'){
  var me=document.currentScript&&document.currentScript.src;
  if(me)addEventListener('load',function(){navigator.serviceWorker.register(new URL('../sw.js',me).href).catch(function(){})});
}
})();
