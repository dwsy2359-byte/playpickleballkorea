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
// 동호회 모임장 화면 (meet/admin.html#모임장키). 한국어만, 방문 통계와 광고 없음. 데이터베이스 함수는 supabase/club_meets.sql
(function () {
  'use strict';
  var C = window.OPCFG || {}, key = decodeURIComponent(location.hash.slice(1)), D, tm, busy = false, edit = null, sedit = null, all = false, dirty = false, opened = {}, fresh = 0;
  var $ = function (i) { return document.getElementById(i); }, root = $('opa'), WD = ['일', '월', '화', '수', '목', '금', '토'];
  var ERR = { bad_key: '모임장 링크가 맞지 않아요. 받은 링크를 끝까지 복사했는지 확인해 주세요.', time: '끝나는 시간이 시작보다 늦어야 해요.', guest_end: '게스트 마감은 모임 시작보다 늦을 수 없어요.', capacity: '자리는 모두 합쳐 2~100명이어야 해요.', text: '글이 너무 길어요.', date: '날짜는 오늘부터 6개월 안으로 골라 주세요.',
    past: '이미 끝난 시간이에요. 날짜를 확인해 주세요.',
    exists: '같은 요일이나 날짜, 같은 시작 시간의 모임이 이미 있어요.', name: '이름을 2~12자로 적어 주세요. / 같은 기호는 못 써요.', dup: '이미 명단에 있는 이름이에요. 다른 분이면 김민수B처럼 글자를 붙여 주세요.', not_found: '이미 지났거나 없는 모임이에요. 명단 새로고침을 눌러 주세요.', changed: '그 사이 신청 명단이 바뀌었어요. 명단을 확인하고 다시 눌러 주세요.', limit: '더 넣을 수 없어요. 지난 모임이나 필요 없는 모임을 정리해 주세요.', net: '연결이 안 돼요. 인터넷을 확인하고 다시 눌러 주세요.' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function rpc(fn, body) {
    var h = { 'Content-Type': 'application/json', apikey: C.key }; if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    body.p_key = key;
    var ac = window.AbortController ? new AbortController() : null, w = setTimeout(function () { if (ac) ac.abort(); }, 15000);   // 15초 안에 답이 없으면 멈추고 알린다
    return fetch(C.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body), signal: ac ? ac.signal : undefined }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw { code: (j && j.message) || 'net' }; return j; }); })
      .then(function (j) { clearTimeout(w); return j; }, function (e) { clearTimeout(w); throw { code: e && typeof e.code === 'string' ? e.code : 'net' }; });
  }
  function day(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ds(m) { var d = day(m.date); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + WD[d.getDay()] + ')'; }
  function ts(a, b) {   // 16:30, 19:30 -> 오후 4:30~7:30
    a = a.split(':'); b = b.split(':'); var ap = function (h) { return h < 12 ? '오전' : h === 12 ? '낮' : '오후'; }, x = ap(+a[0]), y = ap(+b[0]), f = function (t) { return (t[0] % 12 || 12) + ':' + t[1]; };
    return x + ' ' + f(a) + '~' + (x === y || (x === '낮' && y === '오후') ? '' : y + ' ') + f(b);
  }
  function when(m) { return ds(m) + ' ' + ts(m.start, m.end); }
  var GD = ['모임 날', '하루 전', '2일 전', '3일 전', '4일 전', '5일 전', '6일 전', '7일 전'];
  function tm1(t) { t = t.split(':'); var h = +t[0]; return (h < 12 ? '오전 ' : h === 12 ? '낮 ' : '오후 ') + (h ? h % 12 || 12 : 0) + ':' + t[1]; }
  function dueAt(m) { var d = day(m.date); d.setDate(d.getDate() - m.gday); return iso(d); }   // 게스트 신청 마감 날짜
  function due(m) { return ds({ date: dueAt(m) }) + ' ' + tm1(m.gtime); }
  // 게스트 마감 고르기 (2026-12-30 소유자 결정): 시작 몇 시간 전. 저장은 그대로 며칠 전(gday) 몇 시(gtime)라 SQL은 같다
  var GH = [1, 2, 3, 4, 5, 6, 12, 24];
  function mins(t) { t = t.split(':'); return t[0] * 60 + +t[1]; }
  function before(start, h) { var x = mins(start) - h * 60, d = x < 0 ? 1 : 0; x += d * 1440; return { gday: d, gtime: ('0' + Math.floor(x / 60)).slice(-2) + ':' + ('0' + x % 60).slice(-2) }; }
  function gpick(m) {   // 저장된 마감이 고르는 칸의 무엇인지. 'x'는 전에 정한 다른 값(하루 전 오후 9시 등): 그대로 둔다
    if (!m || m.gday == null) return ''; var h = (m.gday * 1440 + mins(m.start) - mins(m.gtime)) / 60; return !h ? '' : GH.indexOf(h) > -1 ? 'h' + h : 'x';
  }
  function gsay(m) { var v = gpick(m); return v[0] === 'h' ? '시작 ' + v.slice(1) + '시간 전' : v ? GD[m.gday] + ' ' + tm1(m.gtime) : '모임 시작할 때까지'; }
  function gval(f) {   // 양식에서 고른 마감. 시작할 때까지이거나 아직 모르면 null
    var v = f.gday.value; if (!v || !+f.gcap.value) return null;
    return v[0] === 'h' ? f.start.value ? before(f.start.value, +v.slice(1)) : null : { gday: +f.gday.dataset.d, gtime: f.gday.dataset.t };
  }
  function toast(t) { $('mt-toast').textContent = t; clearTimeout(tm); tm = setTimeout(function () { $('mt-toast').textContent = ''; }, 7000); }
  document.body.insertAdjacentHTML('beforeend', '<dialog class="mt-dg" id="mt-rs" aria-labelledby="mt-rt"><h2 id="mt-rt" tabindex="-1" autofocus></h2><div class="mt-sum" id="mt-rb"></div><div id="mt-rf"></div></dialog>');
  function pop(title, html, btns) {   // btns: [글자, 할 일, 모양]
    $('mt-rt').textContent = title; $('mt-rb').innerHTML = html; var f = $('mt-rf'); f.innerHTML = '';
    btns.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (x[2] || ''); b.textContent = x[0]; b.onclick = function () { $('mt-rs').close(); if (x[1]) x[1](); }; f.appendChild(b); });
    $('mt-rs').showModal();
  }
  function ask(title, t, yes, go) { pop(title, t.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join(''), [[yes, go, 'red'], ['아니요, 그대로 둘게요', null, 'ghost']]); }
  function link() {   // 링크 하나. 뒤의 키가 있어야 회원으로도 신청할 수 있다
     return location.origin + location.pathname.replace(/admin(-sample)?\.html$/, D.club.id + '.html') + '#m=' + encodeURIComponent(D.club.member_key); }
  function sum(f) {   // 자리 합계와, 새 모임이면 언제 열리는지 한 줄
    var bad = seatBad(f), q = f.querySelector('.sum'), n = +f.mcap.value + +f.gcap.value;
    q.textContent = bad ? bad[1] : '모두 ' + n + '명' + (+f.gcap.value ? '' : ' (게스트는 안 받아요)'); q.classList.toggle('bad', !!bad);
    [f.mcap, f.gcap].forEach(function (x) { x.setAttribute('aria-invalid', !!bad && bad[0] === x); x.previousElementSibling.disabled = +x.value <= +x.dataset.lo; x.nextElementSibling.disabled = n >= 100; });
    if (f.gday) {   // 마감을 고르면 실제로 언제까지인지 한 줄
      var no = f.gcap.value !== '' && !+f.gcap.value, v = gval(f), u = f.querySelector('.due'), s = f.dataset.sr && ser(+f.dataset.f), e = f.dataset.f && !s && D.meets.filter(function (m) { return m.id === +f.dataset.f; })[0], g = { date: f.date ? f.date.value : e ? e.date : '', gday: v && v.gday, gtime: v && v.gtime };
      f.gday.parentNode.hidden = no;
      u.textContent = !v ? '' : s ? '게스트는 매주 ' + '월화수목금토일'[(s.weekday + 13 - g.gday) % 7] + '요일 ' + tm1(g.gtime) + '까지 신청해요.' : !g.date ? '' : '게스트는 ' + due(g) + '까지 신청해요.' + (new Date(dueAt(g) + 'T' + g.gtime + ':00+09:00') <= new Date() ? ' 이미 지나서 바로 마감돼요.' : '');
    }
    var p = f.querySelector('.pre'); if (!p || !f.date) return;
    var ok = f.date.value && f.start.value && f.end.value, m = { date: f.date.value }, w = f.weekly.value; p.hidden = !ok; if (!ok) return;
    p.innerHTML = '<b>' + esc(w ? '매주 ' + WD[day(m.date).getDay()] + '요일 ' + ts(f.start.value, f.end.value) : ds(m) + ' ' + ts(f.start.value, f.end.value)) + '</b><br>' + (w ? '첫 모임 ' + ds(m) : '한 번만');
  }
  function text(m) {
    var y = m.people.filter(function (p) { return !p.w; }), g = y.filter(function (p) { return p.g; }).length, n = y.length - g, c = m.mcap == null ? m.cap - m.gcap : m.mcap;
    return '[' + D.club.name + '] 모임 신청\n' + when(m) + '\n' + D.club.place + (c ? '\n회원 ' + c + '명 중 ' + n + '명 참석' : '') + (m.gcap ? '\n게스트 ' + m.gcap + '명 중 ' + g + '명 참석' : '') +
      (m.gcap && m.fee ? '\n게스트 비용: ' + m.fee : '') + (m.gcap && m.gday != null ? '\n게스트 신청 마감: ' + due(m) : '') + (m.note ? '\n' + m.note : '') + '\n신청: ' + link();
  }
  function put(t) {   // 카카오톡 안 화면처럼 clipboard가 막힌 곳에서는 예전 방식으로 복사
    function old() { var x = document.createElement('textarea'), ok = false; x.value = t; x.readOnly = true; x.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(x); x.select(); x.setSelectionRange(0, t.length); try { ok = document.execCommand('copy'); } catch (e) {} x.remove(); return ok; }
    return (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { return true; }, old);
  }
  // 휴대폰은 공유 창을 바로 띄우고(2026-12-30 소유자 요청) 복사는 그 아래 둔다. PC는 복사만. 공유 창이 안 뜨면 복사로 넘어간다
  var SH = PLSH.sheet || PLSH.kakao;   // share.js
  function send(t, b) { if (PLSH.kakao) return PLSH.out('do.' + b.dataset.do + (b.dataset.id ? '.' + b.dataset.id : ''), t, function () { copy(t, '카톡방'); }); try { navigator.share({ text: t }).catch(function (e) { if (!e || (e.name !== 'AbortError' && e.name !== 'InvalidStateError')) copy(t, '카톡방'); }); } catch (e) { copy(t, '카톡방'); } }   // 창을 그냥 닫거나 두 번 누른 것은 그대로 둔다
  function sendBtn(a, id, big, small, pc) { var d = ' data-do="' + a + '" data-id="' + id + '">'; return SH ? '<button type="button" class="btn" data-sh="1"' + d + big + '</button><button type="button" class="btn ghost"' + d + small + '</button>' : '<button type="button" class="btn"' + d + pc + '</button>'; }
  function copy(t, to) {   // 복사하고, 다음에 할 일을 보여 준다
    put(t).then(function (ok) {
      pop(ok ? '글을 복사했어요' : '글을 직접 복사해 주세요', '<p>' + (ok ? '<b>' + to + '</b>에 붙여 넣으세요.' : '아래 글을 길게 눌러 복사하세요.') + '</p><pre>' + esc(t) + '</pre>',
        [['확인', null]]);
    });
  }
  // 자리 칸: − / + 버튼과 직접 적는 숫자 칸 (2026-12-29 소유자 요청: 드롭다운은 홀수와 32명 넘는 수를 못 골랐음). 회원은 1명부터, 게스트는 0(안 받음)부터, 합쳐서 2~100명
  function seat(n, t, v, id) {
    var lo = n === 'mcap' ? Math.min(1, v) : 0, b = function (d, x, w) { return '<button type="button" data-do="st" data-id="' + d + '" aria-label="' + t + ' 한 명 ' + w + '">' + x + '</button>'; };
    return '<div class="mt-st w"><label for="mt-' + n + id + '">' + t + '</label><div>' + b(-1, '−', '줄이기') + '<input id="mt-' + n + id + '" name="' + n + '" data-lo="' + lo + '" value="' + v + '" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="3">' + b(1, '+', '늘리기') + '</div></div>';
  }
  function seatBad(f) {   // 자리 수가 틀리면 [틀린 칸, 알리는 글]
    var m = f.mcap, g = f.gcap, n = +m.value + +g.value;
    return m.value === '' ? [m, '회원 자리를 적어 주세요.'] : g.value === '' ? [g, '게스트 자리를 적어 주세요. 안 받으면 0이에요.'] : +m.value < +m.dataset.lo ? [m, '회원 자리는 1명부터예요.'] : n < 2 ? [m, '모두 합쳐 2명부터 열 수 있어요.'] : n > 100 ? [+g.value > +m.value ? g : m, '모두 ' + n + '명이에요. 합쳐서 100명까지만 돼요.'] : null;
  }
  function ser(id) { return D.series.filter(function (s) { return s.id === id; })[0]; }
  function same(m, s) { return ['start', 'end', 'cap', 'mcap', 'gcap', 'fee', 'note', 'gday', 'gtime'].every(function (k) { return m[k] === s[k]; }); }
  function bumped(m, mc, gc) {   // 자리를 줄이면 참석에서 대기로 바뀌는 사람 (자리 세는 법은 SQL cm__seats와 같게)
    var a = 0, b = 0; return m.people.filter(function (p) { return !(p.g ? b++ < gc : a++ < mc) && !p.w; });
  }
  function form(m, sr) {   // m이 있으면 고치기. sr이면 m은 매주 모임: 앞으로 매주 모두 바꾼다
    var id = m ? 'e' : 'n', gp = gpick(m);
    return '<form class="mt-f" data-f="' + (m ? m.id : '') + '"' + (sr ? ' data-sr="1"' : '') + '>' +
      (sr ? '<p class="small w">앞으로 매주 모두 바뀌어요. 요일은 못 바꿔요.</p>' : m ? '<p class="small w">' + (m.weekly ? '이 날만 바뀌어요.' : '날짜는 못 바꿔요.') + '</p>' + ((ser(m.sid) || {}).fee == null ? '' : '<button type="button" class="btn sm ghost w" data-do="sedit" data-id="' + m.sid + '">매주 모두 고치기</button>') : '<label class="w">날짜 (매주 열면 첫 모임 날짜)<input type="date" name="date" required min="' + D.today + '" value="' + D.today + '"></label><label class="w">반복<select name="weekly"><option value="1">매주 열기</option><option value="">한 번만 열기</option></select></label>') +
      '<label>시작 시간<input type="time" name="start" required value="' + (m ? m.start : '') + '"></label><label>끝나는 시간<input type="time" name="end" required value="' + (m ? m.end : '') + '"></label>' +
      seat('mcap', '회원 자리', m ? (m.mcap == null ? m.cap - m.gcap : m.mcap) : 8, id) + seat('gcap', '게스트 자리', m ? m.gcap : 4, id) + '<p class="small sum" aria-live="polite"></p>' +
      (D.guest_end ? '<label class="w">게스트 신청 마감<select name="gday"' + (gp === 'x' ? ' data-d="' + m.gday + '" data-t="' + m.gtime + '"' : '') + '>' + [['', '모임 시작할 때까지']].concat(GH.map(function (h) { return ['h' + h, '시작 ' + h + '시간 전']; }), gp === 'x' ? [['x', gsay(m)]] : []).map(function (x) { return '<option value="' + x[0] + '"' + (gp === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label><p class="small w due"></p>' : '') +
      '<label class="w">게스트 비용<input name="fee" maxlength="30" placeholder="예: 5,000원, 무료" value="' + esc(m ? m.fee : '') + '"></label><label class="w">안내 한마디 (안 적어도 돼요)<input name="note" maxlength="60" placeholder="예: 실내 운동화를 챙겨 주세요" value="' + esc(m ? m.note : '') + '"></label>' +
      (m ? '' : '<p class="pre w" hidden></p>') + '<p class="mt-er w" role="alert"></p><button class="btn w" id="mt-s' + id + '">' + (m ? '고친 내용 저장하기' : '이대로 모임 열기') + '</button>' + (m ? '<button type="button" class="btn ghost w" data-do="' + (sr ? 'nosedit' : 'noedit') + '">고치지 않고 돌아가기</button>' + (sr ? '<div class="del w"><button type="button" class="btn ghost red" data-do="stop" data-id="' + m.id + '">매주 모임 그만 열기</button></div>'
        : D.can_delete ? '<div class="del w"><button type="button" class="btn ghost red" data-do="del" data-id="' + m.id + '">' + (m.weekly ? '이 날 모임만 삭제하기' : '이 모임 삭제하기') + '</button></div>' : '') : '') + '</form>';
  }
  function dt(k, title, body, def) { return '<details class="mt-dt" id="mt-' + k + '" data-k="' + k + '"' + ((k in opened ? opened[k] : def) ? ' open' : '') + '><summary>' + title + '</summary>' + body + '</details>'; }
  function newForm() {
    var q = (C.times || {})[D.club.id] || [];
    return (q.length ? '<div class="mt-b">' + q.map(function (t, i) { return '<button type="button" class="btn sm ghost" data-do="q" data-id="' + i + '" aria-pressed="false">' + '월화수목금토일'[t[0] - 1] + '요일 ' + ts(t[1], t[2]) + '</button>'; }).join('') + '</div>' : '') + form();
  }
  function person(p, i) {   // 번호는 신청한 순서: 회원, 게스트 따로 1번부터, 대기는 대기 번호
    return '<li><div><b>' + (p.w || i + 1) + '. ' + esc(p.n) + '</b><span><i class="' + (p.g ? 'g' : 'm') + '"></i>' + (p.g ? '게스트' : '회원') + (p.l ? ', ' + esc(p.l) : '') + (p.e ? ', <span class="nb">번호 뒤 ' + esc(p.e) + '</span>' : '') + (p.a ? ', 모임장이 넣음' : '') + '</span>' + (p.t ? '<a href="tel:' + esc(p.t) + '">' + esc(p.t.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3')) + '</a>' : '') + '</div><button type="button" data-do="rm" data-id="' + p.id + '" data-n="' + esc(p.n) + '" aria-label="' + esc(p.n) + ' 님 빼기">빼기</button></li>';
  }
  function meet(m, i) {
    var off = m.status !== 'open', y = m.people.filter(function (p) { return !p.w; }), wt = m.people.filter(function (p) { return p.w; }), g = y.filter(function (p) { return p.g; }).length, k = 'm' + m.id, on = k in opened ? opened[k] : !i && !m.past, step = !off && !m.past && !m.people.length && (!i || fresh === m.id);
    var o = '<details class="mt-card in' + (off ? ' off' : '') + '" id="' + k + '" data-k="' + k + '"' + (on || edit === m.id ? ' open' : '') + '><summary><h3><span class="nb">' + esc(ds(m)) + '</span> <span class="nb">' + esc(ts(m.start, m.end)) + '</span></h3><p>' + (off ? '<span class="mt-d f">이 날은 쉬어요</span>' : m.cap + '명 중 <b>' + y.length + '명</b> 참석' + (wt.length ? ', 대기 ' + wt.length + '명' : '')) + '</p></summary>';
    if (edit === m.id) return o + form(m) + '</details>';
    if (!off && !m.past) o += (step ? '<h4>2. ' + (SH ? '일정 공유하기' : '카톡방에 글 붙이기') + '</h4>' : '') +
      '<div class="mt-b col">' + sendBtn('cm', m.id, '일정 공유하기', '글 복사하기', '카톡방에 붙일 글 복사') + '</div>';
    if (off && !m.past) o += '<div class="mt-b col">' + sendBtn('co', m.id, '쉰다고 알리기', '글 복사하기', '쉰다고 알리는 글 복사') + '<button type="button" class="btn ghost" data-do="open" data-id="' + m.id + '">다시 열기</button></div>';
    o += '<h4>' + (step ? '3. ' : '') + '신청 명단 <span>회원 ' + (y.length - g) + (m.mcap == null ? '' : '/' + m.mcap) + '명, 게스트 ' + g + '/' + m.gcap + '명</span></h4>' + (m.gday == null || !m.gcap || off ? '' : '<p class="small">게스트 신청 마감: ' + due(m) + (m.gover ? ' (마감됐어요)' : '') + '</p>') + (y.length ? '<ol class="mt-ol">' + [false, true].map(function (x) { return y.filter(function (p) { return p.g === x; }).map(person).join(''); }).join('') + '</ol>' : '<p class="small">아직 신청한 사람이 없어요.</p>') +
      (wt.length ? '<h4>대기 명단</h4><ol class="mt-ol">' + wt.map(person).join('') + '</ol>' : '');
    if (!off) o += '<details class="mt-sub" data-k="a' + m.id + '"' + (opened['a' + m.id] ? ' open' : '') + '><summary>이름 직접 넣기</summary><form class="mt-add" data-add="' + m.id + '"><label>이름<input name="n" maxlength="12" required placeholder="예: 김민수"></label><label>구분<select name="g"><option value="">회원</option><option value="1">게스트</option></select></label><p class="mt-er" role="alert"></p><button class="btn">명단에 넣기</button></form></details>';
    if (!off && !m.past) o += '<div class="mt-b two"><button type="button" class="btn ghost" data-do="edit" data-id="' + m.id + '">시간, 자리 고치기</button><button type="button" class="btn ghost red" data-do="off" data-id="' + m.id + '">이 날은 쉬기</button></div>';
    return o + '</details>';
  }
  function draw() {
    if (sedit && !ser(sedit)) sedit = null;
    var next = D.meets.filter(function (m) { return !m.past; }), past = D.meets.filter(function (m) { return m.past; }).reverse(), cut = all ? 999 : 4, first = !next.length;
    var show = next.filter(function (m, i) { return i < cut || opened['m' + m.id] || edit === m.id; });
    root.innerHTML = '<h1>' + esc(D.club.name) + ' 모임장 화면</h1><p class="mt-safe"><b>모임장 전용.</b> 이 주소를 남에게 보내지 마세요.</p>' +
      (first ? '<section class="mt-new" id="mt-new"><h2>1. 모임 열기</h2>' + newForm() + '</section><section class="mt-new wait"><h2>2. ' + (SH ? '일정 공유하기' : '카톡방에 글 붙이기') + '</h2><p>모임을 열면 ' + (SH ? '공유' : '복사') + ' 버튼이 나와요.</p></section><section class="mt-new wait"><h2>3. 명단 보기</h2><p>신청한 사람이 나와요.</p></section>'
        : '<div class="mt-h"><h2>앞으로의 모임</h2><button type="button" data-do="re">명단 새로고침</button></div>' + show.map(function (m) { return meet(m, next.indexOf(m)); }).join('') +
          (next.length > show.length ? '<button type="button" class="btn ghost mt-more" data-do="all">그 뒤 모임 ' + (next.length - show.length) + '개 더 보기</button>' : '')) +
      (first ? '' : '<h2>모임 관리</h2>' + dt('new', '새 모임 열기', newForm())) +
      (D.series.length ? dt('series', '매주 여는 모임 ' + D.series.length + '개', '<ul class="mt-ol">' + D.series.filter(function (s) { return !sedit || s.id === sedit; }).map(function (s) { return '<li><div><b>' + '월화수목금토일'[s.weekday - 1] + '요일 ' + ts(s.start, s.end) + '</b><span>' + (s.mcap == null ? '모두 ' + s.cap + '명, 게스트는 ' + s.gcap + '명까지' : '회원 ' + s.mcap + '명, 게스트 ' + s.gcap + '명') + (s.gday == null || !s.gcap ? '' : '<br>게스트 마감 ' + gsay(s)) + '</span></div>' + (sedit ? '' : (s.fee == null ? '' : '<button type="button" class="k" data-do="sedit" data-id="' + s.id + '">고치기</button>') + '<button type="button" data-do="stop" data-id="' + s.id + '">그만 열기</button>') + '</li>'; }).join('') + '</ul>' + (sedit ? form(ser(sedit), true) : '')) : '') +
      (first ? '' : dt('links', '신청 링크', '<div class="mt-b col">' + sendBtn('lm', '', '신청 링크 공유하기', '신청 링크 복사', '신청 링크 복사') + '<button type="button" class="btn ghost red" data-do="new">링크 새로 만들기</button></div>')) +
      (past.length ? dt('past', '지난 7일 모임 ' + past.length + '개', past.map(meet).join('')) : '');
    dirty = false; root.querySelectorAll('.mt-f').forEach(sum);
  }
  function load() { return rpc('cm_admin', {}).then(function (j) { D = j; draw(); }); }
  function run(p, ok, f, after) {   // f가 있으면 오류를 그 칸 바로 위에 적는다
    if (busy) return; busy = true; var er = f && f.querySelector('.mt-er'), sb = f && f.querySelector('button.btn:not([type=button])'); if (er) er.textContent = ''; if (sb) sb.disabled = true;
    p().then(function (j) { edit = sedit = null; return load().then(function () { toast(typeof ok === 'function' ? ok(j) : ok); if (after) after(); }, function () { toast('저장은 됐어요. 인터넷을 확인하고 명단 새로고침을 눌러 주세요.'); }); }).catch(function (e) { var t = ERR[e && e.code] || ERR.net; if (er && er.isConnected) er.textContent = t; else toast(t); }).then(function () { busy = false; if (sb) sb.disabled = false; }); }
  function go(id) { var x = $(id); if (x) x.scrollIntoView({ block: 'start' }); }
  root.addEventListener('toggle', function (e) { if (e.target.dataset.k && e.target.isConnected) opened[e.target.dataset.k] = e.target.open; }, true);
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-do]'); if (!b) return; var a = b.dataset.do, out = b.dataset.sh ? function (t) { send(t, b); } : copy, id = +b.dataset.id, m = D.meets.filter(function (x) { return x.id === id; })[0];
    if (a === 'cm') out(text(m), '카톡방');
    else if (a === 'co') out('[' + D.club.name + '] 모임 쉬는 날\n' + when(m) + ' 모임은 쉬어요.\n신청하신 분들은 착오 없으시길 바랍니다.', '카톡방');
    else if (a === 'lm') out(link(), '카톡방');
    else if (a === 're') run(function () { return Promise.resolve(); }, '명단을 새로 불러왔어요.');
    else if (a === 'all') { all = true; draw(); }
    else if (a === 'edit' || a === 'noedit') { edit = a === 'edit' ? id : null; sedit = null; var k = b.closest('.mt-card').id; draw(); go(k); }
    else if (a === 'sedit') { edit = null; sedit = id; opened.series = true; draw(); go('mt-series'); }
    else if (a === 'nosedit') { sedit = null; draw(); go('mt-series'); }
    else if (a === 'q') { var t = C.times[D.club.id][id], f = b.closest('.mt-dt,.mt-new').querySelector('form'), d = day(D.today); while ((d.getDay() + 6) % 7 !== t[0] - 1) d.setDate(d.getDate() + 1); if (iso(d) === D.today && new Date(D.today + 'T' + t[2] + ':00+09:00') <= new Date()) d.setDate(d.getDate() + 7); f.date.value = iso(d); f.start.value = t[1]; f.end.value = t[2];
      b.parentNode.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); dirty = true; sum(f); }
    else if (a === 'st') { var x = b.parentNode.querySelector('input'); x.value = Math.max(+x.dataset.lo, +x.value + id); dirty = true; sum(b.closest('form')); }
    else if (a === 'rm') ask(b.dataset.n + ' 님을 명단에서 뺄까요?', ['알림은 가지 않아요.'], '네, 뺄게요', function () { run(function () { return rpc('cm_admin_remove', { p_signup: id }); }, b.dataset.n + ' 님을 뺐어요.'); });
    else if (a === 'off') ask(ds(m) + ' 모임을 쉴까요?', m.people.length ? ['신청한 ' + m.people.length + '명에게 직접 알려 주세요.'] : [], '네, 쉴게요', function () { opened['m' + id] = true; run(function () { return rpc('cm_admin_status', { p_id: id, p_status: 'cancelled' }); }, '쉬는 날로 바꿨어요.', null, function () { go('m' + id); }); });
    else if (a === 'del') ask(ds(m) + ' 모임을 삭제할까요?', (m.people.length ? ['신청한 ' + m.people.length + '명에게 먼저 직접 알려 주세요. 삭제하면 명단도 사라져요.'] : []).concat('회원 화면에서도 사라져요.' + (m.weekly ? ' 다른 주 모임은 그대로예요.' : ''), '쉰다고 보여 주려면 삭제하지 말고 "이 날은 쉬기"를 누르세요.'), '네, 삭제할게요', function () {
      run(function () { return rpc('cm_admin_delete', { p_id: id, p_people: m.people.length }).catch(function (e) { if (e.code !== 'changed') throw e; edit = null; opened['m' + id] = true; return load().then(function () { go('m' + id); throw e; }); }); }, '모임을 삭제했어요.', null, function () { root.scrollIntoView({ block: 'start' }); }); });
    else if (a === 'open') { opened['m' + id] = true; run(function () { return rpc('cm_admin_status', { p_id: id, p_status: 'open' }); }, '다시 열었어요.'); }
    else if (a === 'stop') ask('이 모임을 그만 열까요?', ['신청자가 있는 날은 남아요.'], '네, 그만 열게요', function () { run(function () { return rpc('cm_admin_stop', { p_series: id }); }, function (j) { return j.kept ? '이제 매주 열리지 않아요. 신청자가 있는 모임 ' + j.kept + '개는 남겨 뒀어요.' : '이제 매주 열리지 않아요.'; }); });
    else if (a === 'new') ask('링크를 새로 만들까요?', ['예전 링크로는 회원 신청이 안 돼요.'], '네, 새로 만들게요', function () { run(function () { return rpc('cm_admin_newlink', {}); }, '새 링크를 만들었어요. 카톡방에 다시 올려 주세요.'); });
  });
  root.addEventListener('input', function (e) { dirty = true; var x = e.target; if (x.dataset.lo) { var v = x.value.replace(/\D/g, ''); if (v !== x.value) x.value = v; sum(x.form); } });
  root.addEventListener('change', function (e) { var x = e.target, f = x.closest('.mt-f'); if (x.dataset.lo && x.value) x.value = +x.value; if (f) sum(f); });
  root.addEventListener('focusin', function (e) { var x = e.target; if (x.dataset.lo) setTimeout(function () { if (document.activeElement === x) x.setSelectionRange(0, 3); }, 0); });   // 누르면 적힌 수가 선택돼서 바로 새 수를 친다
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset.lo) { e.preventDefault(); e.target.blur(); } });   // 숫자 키보드의 완료가 모임을 열어 버리지 않게
  root.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.dataset.add) return run(function () { return rpc('cm_admin_add', { p_meet: +f.dataset.add, p_name: f.n.value, p_guest: !!f.g.value }); }, function (j) { return f.n.value + ' 님을 ' + (j.wait_no ? '대기 ' + j.wait_no + '번으로 넣었어요.' : '명단에 넣었어요.'); }, f);
    var no = seatBad(f); if (no) { sum(f); no[0].scrollIntoView({ block: 'center' }); no[0].focus({ preventScroll: true }); return; }
    var mc = +f.mcap.value, gc = +f.gcap.value, sr = f.dataset.sr && ser(+f.dataset.f), hit = [];
    if (f.dataset.f) D.meets.forEach(function (m) { if (m.past || m.status !== 'open' || !(sr ? m.sid === sr.id && same(m, sr) : m.id === +f.dataset.f)) return;
      var b = bumped(m, mc, gc); if (b.length) hit.push([b.length, ds(m) + ': ' + b.map(function (p) { return p.n; }).join(', ')]); });
    function go2() { if (sr) saveSeries(f, sr.id); else save(f); }
    if (!hit.length) return go2();
    ask('참석하는 ' + hit.reduce(function (n, x) { return n + x[0]; }, 0) + '명이 대기로 바뀌어요', hit.map(function (x) { return x[1]; }).concat('알림은 가지 않아요. 직접 알려 주세요.'), '네, 자리를 줄일게요', go2);
  });
  function end(f, b) {   // 게스트 마감 칸. 예전 SQL이면 칸이 없고 값도 안 보낸다
    if (f.gday) { var v = gval(f); b.p_gday = v ? v.gday : null; b.p_gtime = v ? v.gtime : null; } return b;
  }
  function saveSeries(f, id) {
    run(function () { return rpc('cm_admin_series_save', end(f, { p_series: id, p_start: f.start.value, p_end: f.end.value, p_mcap: +f.mcap.value, p_gcap: +f.gcap.value, p_fee: f.fee.value, p_note: f.note.value })); },
      function (j) { return '앞으로 매주 모두 바꿨어요.' + (j.kept ? ' 따로 고쳤던 ' + j.kept + '개 모임은 그대로예요.' : ''); }, f, function () { go('mt-series'); });
  }
  function save(f) {
    var id = f.dataset.f ? +f.dataset.f : null, w = !id && !!f.weekly.value, dv = !id && f.date.value, sv = f.start.value;
    run(function () { return rpc('cm_admin_save', end(f, { p_id: id, p_date: id ? null : dv, p_start: sv, p_end: f.end.value, p_cap: +f.mcap.value + +f.gcap.value, p_gcap: +f.gcap.value, p_fee: f.fee.value, p_note: f.note.value, p_weekly: w, p_mcap: +f.mcap.value })); }, function (j) { return id ? '고쳤어요.' : w ? '매주 모임을 열었어요.' + (j.kept ? ' 이미 있던 모임 ' + j.kept + '개는 자리와 명단이 그대로예요.' : '') : '모임을 열었어요.'; }, f, function () {
      var m = id ? { id: id } : D.meets.filter(function (x) { return x.date === dv && x.start === sv && x.status === 'open'; })[0]; if (!m) return;
      if (!id) { opened = {}; opened['m' + m.id] = true; fresh = m.id; draw(); } go('m' + m.id); });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && D && !busy && !dirty && edit === null && sedit === null && !$('mt-rs').open) load().catch(function () {}); });   // 카톡에 다녀오면 새 명단. 적던 글이 있으면 그대로 둔다
  if (!key) root.innerHTML = '<p>카톡으로 받은 모임장 링크를 눌러 들어와 주세요.</p>';
  else load().catch(function (e) { root.innerHTML = '<p>' + (ERR[e && e.code] || '연결이 안 돼요. 인터넷을 확인하고 링크를 다시 눌러 주세요.') + '</p>'; });
})();
