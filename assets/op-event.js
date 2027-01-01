// 코트 이벤트 카드 (2026-12-30). build.py가 op-event.js(방문자 화면)와 op-admin.js(관리 화면 미리보기) 앞에 붙인다: 둘이 늘 같은 모양.
// 일정(days): {id, dates ['2027-01-08', ...], s, e}. 달력에서 고른 날짜들이 같은 시간에 열린다. s와 e가 null이면 시간은 따로 안내.
window.EV = (function () {
  'use strict';
  var WK = ['월', '화', '수', '목', '금', '토', '일'], WE = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var KE = { '무료 강습': 'Free lesson', '원데이 클래스': 'One-day class', '번개 모임': 'Casual meetup', '교류전': 'Friendly match' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function add(d, n) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function dow(d) { return (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7 + 1; }
  function dates(x) { return (x.dates || []).slice().sort(); }
  function day(d, en) { var m = +d.slice(5, 7), n = +d.slice(8, 10); return en ? m + '/' + n + ' ' + WE[dow(d) - 1] : m + '월 ' + n + '일(' + WK[dow(d) - 1] + ')'; }
  function time(x, en) { return x.s && x.e ? x.s + '~' + x.e : x.need ? '(시간을 골라 주세요)' : en ? 'time to be announced' : '시간은 따로 안내'; }
  // 고른 날짜가 빠짐없이 매주면(세 번 이상) "1월 8일(금) ~ 1월 29일(금)" + "매주 금 16:00~17:00", 아니면 날짜를 모두 적는다: "1월 8일(금), 15일(금), 2월 3일(수)"
  function weekly(L) {
    var W = [], n = 0; L.forEach(function (d) { if (W.indexOf(dow(d)) < 0) W.push(dow(d)); });
    if (L.length < 3 || L.length < 2 * W.length) return null;
    for (var d = L[0]; d <= L[L.length - 1]; d = add(d, 1)) if (W.indexOf(dow(d)) >= 0) n++;
    return n === L.length ? W.sort() : null;
  }
  function list(L, en) { var m = ''; return L.map(function (d) { var s = en ? day(d, 1) : m === d.slice(0, 7) ? +d.slice(8, 10) + '일(' + WK[dow(d) - 1] + ')' : day(d); m = d.slice(0, 7); return s; }).join(', '); }
  function lines(x, en) {
    var L = dates(x), W = weekly(L); if (!L.length) return [];
    if (L.length === 1) return [day(L[0], en) + ' ' + time(x, en)];
    return W ? [day(L[0], en) + ' ~ ' + day(L[L.length - 1], en), (en ? 'Every ' : '매주 ') + W.map(function (i) { return (en ? WE : WK)[i - 1]; }).join(', ') + ' ' + time(x, en)] : [list(L, en), time(x, en)];
  }
  function fee(n, en) { return !n ? (en ? 'Free' : '무료') : en ? '₩' + Number(n).toLocaleString('en-US') : Number(n).toLocaleString('ko-KR') + '원'; }
  function cap(e, en) { return e.capacity ? e.capacity + (en ? '' : '명') : ''; }   // 정원: 사이트에서 신청받으면 날짜마다 이만큼 받는다
  function goText(u, en) {   // 버튼 글자는 주소를 보고 정한다
    var h = (/^https:\/\/([^/?#]+)/i.exec(u || '') || [])[1] || '';
    return /(^|\.)instagram\.com$/i.test(h) ? (en ? 'Apply on Instagram' : '인스타에서 신청하기') : /(^|\.)kakao\.com$/i.test(h) ? (en ? 'Apply on KakaoTalk' : '카톡에서 신청하기') :
      /(^|\.)naver\.(com|me)$/i.test(h) ? (en ? 'Apply on Naver' : '네이버에서 신청하기') : (en ? 'Apply' : '신청하러 가기');
  }
  // 카톡이나 AI 글에서 옮겨 오며 붙은 굵은 글씨 표시(**글**)는 별표만 뺀다 (2027-01-02)
  // 운영자가 쓴 긴 글: 줄은 쓴 대로 나누되, 빈 줄은 이어서 여러 번 넣어도 한 줄만 보인다 (2026-12-31)
  function txt(s) { return esc(String(s).replace(/\r\n?/g, '\n').replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/\n[^\S\n]*(?:\n[^\S\n]*)+/g, '\n\n').trim()); }
  // 긴 글은 다섯 줄만 보이고 '더 보기'로 편다 (2027-01-02). 한 줄 45자로 어림해 일곱 줄이 넘을 때만. 편 것은 다시 그려도 펴 둔다
  var OPEN = {};
  function body(e, en) {
    var t = txt(e.body), k = String(+e.id || 0), n = t.split('\n').reduce(function (a, l) { return a + Math.max(1, Math.ceil(l.length / 45)); }, 0);
    return n <= 7 ? '<p class="oe-t">' + t + '</p>' : '<p class="oe-t' + (OPEN[k] ? '' : ' cut') + '">' + t + '</p><button type="button" class="oe-m" data-om="' + k + '" data-en="' + (en ? 1 : '') + '" aria-expanded="' + !!OPEN[k] + '">' + more(OPEN[k], en) + '</button>';
  }
  function more(on, en) { return on ? (en ? 'Show less' : '접기') : en ? 'Read more' : '더 보기'; }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-om]'); if (!b) return;
    var k = b.dataset.om, on = OPEN[k] = !OPEN[k], p = b.previousElementSibling;
    p.classList.toggle('cut', !on); b.setAttribute('aria-expanded', on); b.textContent = more(on, b.dataset.en);
    if (!on && p.getBoundingClientRect().top < 0) p.scrollIntoView({ block: 'center' });
  });
  // o: {en, pre 미리보기, place 코트 이름, act 신청 칸 HTML}
  function card(e, o) {
    var en = o.en, D = [], or = function (v, t) { return v ? esc(v) : '<span class="oe-ph">' + t + '</span>'; };   // 미리보기에서 아직 안 쓴 칸은 흐린 글자
    e.days.forEach(function (x) { var l = lines(x, en); if (l.length) D.push(l.map(esc).join('<br>')); });
    var R = [[en ? 'When' : '날짜', D.map(function (x) { return '<span class="oe-d">' + x + '</span>'; }).join('') || (o.pre ? or('', '달력에서 고른 날') : '')], [en ? 'Where' : '장소', esc(o.place)], [en ? 'Spots' : '정원', esc(cap(e, en))], [en ? 'Fee' : '참가비', esc(fee(e.fee_won, en))]];
    var safe = /^https:\/\//i.test(e.url || '');
    return '<article class="oe" ' + (o.pre ? '' : 'id="e' + (+e.id) + '"') + '><p class="oe-k">' + (en ? esc(KE[e.kind] || 'Event') : or(e.kind, '종류')) + (e.closed ? ' <b>' + (en ? 'Sign-up closed' : '신청 마감') + '</b>' : '') + '</p><h3>' + or(e.title, '이벤트 제목') + '</h3><dl>' +
      R.filter(function (r) { return r[1]; }).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' +
      (e.body ? body(e, en) : '') +
      (e.how === 'link' ? (e.steps ? '<div class="oe-s"><b>' + (en ? 'How to apply' : '신청 방법') + '</b><p>' + txt(e.steps) + '</p></div>' : '') +
        (e.closed ? '' : o.pre || !safe ? '<span class="btn oe-go" aria-hidden="true">' + goText(e.url, en) + '</span>' : '<a class="btn oe-go" href="' + esc(e.url) + '" target="_blank" rel="noopener nofollow">' + goText(e.url, en) + '</a>') : '') +
      (o.act || '') + '</article>';
  }
  // 사이트에서 신청받는 이벤트의 날짜별 남은 자리. s: {date, s, e, n}
  function left(cap, s, en) { var n = Math.max(0, cap - s.n); return n ? (en ? n + ' left' : n + '자리 남음') : en ? 'Full' : '다 찼어요'; }
  function seats(L, cap, en) { return '<ul class="oe-l">' + L.map(function (s) { return '<li>' + esc(day(s.date, en) + ' ' + time(s, en)) + ' <b>' + left(cap, s, en) + '</b></li>'; }).join('') + '</ul>'; }
  // 신청한 사람에게만 보이는 입금 안내. p: {bank, account, holder}, n: 그 기기의 신청 수
  function pay(p, won, n, en) {
    return '<div class="oe-pay"><b>' + (en ? 'Paying the fee' : '참가비 입금 안내') + '</b><dl><dt>' + (en ? 'Bank' : '은행') + '</dt><dd>' + esc(p.bank) + '</dd><dt>' + (en ? 'Account' : '계좌번호') + '</dt><dd><span class="oe-ac">' + esc(p.account) + '</span> <button type="button" class="btn sm ghost" data-ocopy="' + esc(p.account) + '">' + (en ? 'Copy' : '복사') + '</button></dd>' +
      '<dt>' + (en ? 'Holder' : '예금주') + '</dt><dd>' + esc(p.holder) + '</dd><dt>' + (en ? 'Fee' : '참가비') + '</dt><dd>' + esc(fee(won, en)) + (n > 1 ? (en ? ' for each sign-up' : ' (신청 한 건마다)') : '') + '</dd></dl><p>' + (en ? 'Please send it under the name you signed up with.' : '입금자명은 신청한 이름으로 해 주세요.') + '</p></div>';
  }
  return { pay: pay, left: left, seats: seats, WK: WK, esc: esc, add: add, dow: dow, dates: dates, list: list, day: day, time: time, lines: lines, fee: fee, cap: cap, card: card };
})();
// 코트 이벤트 방문자 화면 (2026-12-30): 코트 페이지(full), 오픈플레이 안내 목록(list), 신청 화면(form)의 [data-oe] 칸을 채운다.
// 보일 이벤트가 없거나 서버에 이벤트 기능이 없으면 칸을 숨긴 채 둔다. 이름과 전화번호는 신청할 때만 서버로 보내고 이 브라우저에 새로 저장하지 않는다.
(function () {
  'use strict';
  var EV = window.EV, esc = EV.esc;
  function token(make) {   // 오픈플레이 신청과 같은 기기 값. 신청할 때만 새로 만든다
    try {
      var t = localStorage.getItem('op_device');
      if (/^[A-Za-z0-9_-]{20,100}$/.test(t || '')) return t;
      if (!make) return null;
      var a = new Uint8Array(24); crypto.getRandomValues(a);
      t = btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem('op_device', t); return localStorage.getItem('op_device') === t ? t : null;
    } catch (e) { return null; }
  }
  document.querySelectorAll('[data-oe]').forEach(function (B) {
    var en = B.dataset.lang === 'en', mode = B.dataset.mode, court = B.dataset.oe, L = [], open = 0, busy = false, note = {}, V = null, at = 0;   // V: 신청하는 사이 자리가 차서 다시 그릴 때 그대로 둘 이름과 전화번호 (이 화면에서만, 저장하지 않음)
    var say = function (k, e) { return en ? e : k; };
    var ERR = { nickname: say('이름은 2~12자로 써 주세요. 전화번호나 링크는 쓸 수 없어요.', 'Please enter a name of 2 to 12 characters.'), phone: say('휴대폰 번호를 확인해 주세요 (예: 010-1234-5678).', 'Please check the Korean mobile number (e.g. 010-1234-5678).'),
      consent: say('개인정보 수집, 이용에 동의해 주세요.', 'Please agree to the privacy notice.'), pick: say('날짜를 골라 주세요.', 'Please pick a date.'), device: say('이 화면에서는 신청할 수 없어요. 사파리나 크롬에서 열어 주세요.', 'Sign-up does not work in this browser. Please open it in Safari or Chrome.'),
      full: say('방금 자리가 다 찼어요.', 'This date just filled up.'), closed: say('신청이 마감됐어요.', 'Sign-up is closed.'), started: say('이미 시작했어요.', 'It has already started.'), dup: say('이미 신청한 이름이에요.', 'This name is already signed up.'),
      taken: say('방금 그 날짜의 자리가 다 찼어요. 다른 날을 골라 주세요. 적은 이름과 전화번호는 그대로 있어요.', 'That date just filled up. Please pick another date. Your name and number are still filled in.'), limit: say('하루에 할 수 있는 신청 수를 넘었어요. 코트에 문의해 주세요.', 'Too many sign-ups today. Please contact the court.'), not_found: say('이벤트 내용이 바뀌었어요. 다시 골라 주세요.', 'This event has changed. Please pick again.'), net: say('연결이 안 돼요. 잠시 뒤 다시 해 주세요.', 'Connection failed. Please try again.') };
    function rpc(fn, body) {
      if (window.OEAPI) return window.OEAPI(fn, body);   // 예시 화면
      var k = B.dataset.opKey, h = { 'Content-Type': 'application/json', apikey: k }; if (/^eyJ/.test(k)) h.Authorization = 'Bearer ' + k;
      return fetch(B.dataset.opUrl + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) { var e = new Error('x'); e.code = (j && j.message) || 'net'; throw e; } return j; }); });
    }
    function slotTxt(s) { return EV.day(s.date, en) + ' ' + EV.time(s, en); }
    function left(e, s) { return EV.left(e.capacity, s, en); }
    function act(e) {
      if (e.how !== 'site') return '';
      var seats = (e.pay_set && !e.mine.length && !e.closed ? '<p class="small">' + say('참가비를 보낼 계좌는 신청하면 보여요.', 'The account for the fee appears once you sign up.') + '</p>' : '') + EV.seats(e.slots, e.capacity, en);
      if (mode !== 'form') return seats + (e.closed || !e.slots.some(function (s) { return s.n < e.capacity; }) ? '' : '<a class="btn oe-go" href="' + esc(B.dataset.form) + '#e' + e.id + '">' + say('신청하기', 'Sign up') + '</a>');
      var h = e.mine.map(function (m) { var s = { date: m.date }; e.days.forEach(function (x) { if (x.id === m.day) { s.s = x.s; s.e = x.e; } });
        return '<div class="oe-me"><p><b>' + say('신청했어요', 'You are signed up') + '</b><br>' + esc(m.name) + ', ' + esc(slotTxt(s)) + '</p><button type="button" class="btn sm ghost" data-oc="' + m.id + '">' + say('신청 취소', 'Cancel') + '</button></div>'; }).join('');
      if (e.pay && e.mine.length) h += EV.pay(e.pay, e.fee_won, e.mine.length, en);
      if (note[e.id]) h += '<p class="op-msg" role="status">' + esc(note[e.id]) + '</p>';
      var free = e.slots.filter(function (s) { return s.n < e.capacity; });
      if (e.closed || !free.length) return h + seats;
      if (open !== e.id) return h + seats + '<button type="button" class="btn oe-go" data-oo="' + e.id + '">' + (e.mine.length ? say(e.slots.length > 1 ? '다른 날이나 다른 사람 신청하기' : '다른 사람도 신청하기', 'Sign up again') : say('신청하기', 'Sign up')) + '</button>';
      return h + '<form class="oe-f" data-of="' + e.id + '" novalidate><fieldset><legend>' + (e.slots.length > 1 ? say('언제 올까요?', 'Which date?') : say('날짜', 'Date')) + '</legend>' + e.slots.map(function (s, k) { var no = s.n >= e.capacity;
        return '<label class="oe-r"><input type="radio" name="slot" value="' + k + '"' + (no ? ' disabled' : '') + (e.slots.length === 1 ? ' checked' : '') + '><span>' + esc(slotTxt(s)) + ' <b>' + left(e, s) + '</b></span></label>'; }).join('') + '</fieldset>' +
        '<label class="op-f"><b>' + say('이름 (실명)', 'Name') + '</b><input name="n" maxlength="12" autocomplete="name"' + (V ? ' value="' + esc(V.n) + '"' : '') + '></label><label class="op-f"><b>' + say('연락받을 전화번호', 'Mobile number') + '</b><input name="p" type="tel" inputmode="numeric" maxlength="20" autocomplete="tel" placeholder="010-1234-5678"' + (V ? ' value="' + esc(V.p) + '"' : '') + '></label>' +
        '<label class="op-agree"><input type="checkbox" name="c"' + (V ? ' checked' : '') + '> <span>' + say('개인정보 수집, 이용에 동의해요. 만 14세 미만은 보호자가 코트에 직접 신청해 주세요.', 'I agree to the collection and use of my personal information. If you are under 14, a parent should contact the court.') + '</span></label>' +
        '<details class="op-more"><summary>' + say('자세히', 'Details') + '</summary><p>' + say('이름과 전화번호를 명단 확인과 연락, 중복 신청을 막는 데 써요. 이 코트의 운영자만 보고, 이벤트 날짜 30일 뒤에 지워요. 동의하지 않으면 코트에 직접 문의해 주세요.', 'Your name and number are used for the list, for contact and to stop duplicate sign-ups. Only this court\'s organizers see them, and they are deleted 30 days after the event. If you do not agree, please contact the court directly.') + ' <a href="../privacy.html#events">' + say('개인정보처리방침', 'Privacy policy') + '</a></p></details>' +
        '<p class="op-msg bad" role="alert" hidden></p><button class="btn oe-go">' + say('신청 보내기', 'Send') + '</button></form>';
    }
    function draw() {
      if (!L.length) { B.hidden = true; return; }
      B.innerHTML = '<h2>' + (mode === 'list' ? say('이벤트', 'Events') : say('이 코트의 이벤트', 'Events at this court')) + '</h2>' + (mode === 'list' ?
        '<ul class="opbox-l">' + L.map(function (e) { return '<li><b>' + esc(e.title) + '</b> <span>' + esc(e.days.map(function (x) { return EV.lines(x, en).join(' '); }).join(' / ') + ', ' + EV.fee(e.fee_won, en) + (e.closed ? say(', 신청 마감', ', closed') : '')) + '</span></li>'; }).join('') + '</ul><a class="btn sm" href="' + esc(B.dataset.page) + '#events">' + say('이벤트 보기', 'See events') + '</a>' :
        (en ? '<p class="small">Titles and details are written by the court, in Korean.</p>' : '') + L.map(function (e) { return EV.card(e, { en: en, act: act(e) }); }).join(''));
      B.hidden = false;
    }
    function load() { return rpc('op_events', { p_court: court, p_device: token() }).then(function (a) { L = Array.isArray(a) ? a : []; at = Date.now(); draw(); }); }
    function copy(s, t) {
      var ok = function () { t.textContent = say('복사됨', 'Copied'); setTimeout(function () { t.textContent = say('복사', 'Copy'); }, 1600); };
      var old = function () { var a = document.createElement('textarea'); a.value = s; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(a); a.select(); try { if (document.execCommand('copy')) ok(); } catch (e) {} a.remove(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(ok, old); else old();
    }
    function bad(f, m, el) { var x = f.querySelector('.op-msg'); x.textContent = m; x.hidden = false; if (el) el.focus(); }
    B.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-oo],[data-oc],[data-ocopy]'); if (!t) return;
      if (t.dataset.ocopy) { copy(t.dataset.ocopy, t); return; }
      if (t.dataset.oo) { open = +t.dataset.oo; note = {}; V = null; draw(); var f = B.querySelector('form'); (f.querySelector('input:not(:disabled):not(:checked)') || f).focus(); return; }
      if (busy || !(window.OEAPI || confirm(say('신청을 취소할까요?', 'Cancel this sign-up?')))) return; busy = true;
      rpc('op_event_cancel', { p_signup: +t.dataset.oc, p_device: token() }).then(function () { var id = +t.closest('.oe').id.slice(1); note = {}; note[id] = say('취소했어요.', 'Cancelled.'); return load(); })
        .catch(function (e) { alert(e.code === 'started' ? say('이미 시작해서 여기서는 취소할 수 없어요. 코트에 문의해 주세요.', 'It has started. Please contact the court.') : ERR.net); }).then(function () { busy = false; });
    });
    B.addEventListener('submit', function (ev) {
      ev.preventDefault(); if (busy) return;
      var f = ev.target, id = +f.dataset.of, e = L.filter(function (x) { return x.id === id; })[0], r = f.querySelector('[name=slot]:checked'), n = f.elements.n.value.trim(), p = f.elements.p.value.replace(/\D/g, '');
      if (!r) return bad(f, ERR.pick, f.querySelector('[name=slot]:not(:disabled)'));
      if (n.length < 2) return bad(f, ERR.nickname, f.elements.n);
      if (!/^01[016789]\d{7,8}$/.test(p)) return bad(f, ERR.phone, f.elements.p);
      if (!f.elements.c.checked) return bad(f, ERR.consent, f.elements.c);
      var dev = token(1); if (!dev) return bad(f, ERR.device);
      var s = e.slots[+r.value]; busy = true;
      rpc('op_event_signup', { p_event: id, p_day: s.day, p_date: s.date, p_name: n, p_phone: p, p_device: dev, p_consent: true }).then(function (j) {
        if (j.result !== 'confirmed') { bad(f, ERR[j.result] || ERR.net); if (/^(full|closed|started)$/.test(j.result)) {
          V = { n: n, p: f.elements.p.value };   // 남은 날이 있으면 적던 신청서를 그대로 두고 다른 날을 고르게 한다
          return load().then(function () { V = null; var g = B.querySelector('.oe-f'); if (g) { bad(g, j.result === 'full' ? ERR.taken : ERR[j.result]); g.querySelector('.op-msg').scrollIntoView({ block: 'center' }); } else { open = 0; note = {}; note[id] = ERR[j.result]; draw(); } },
            function (x) { V = null; throw x; }); } return; }
        open = 0; note = {}; note[id] = say('취소는 이 화면에서 할 수 있어요. 취소 버튼이 안 보이면 코트에 연락해 주세요.', 'You can cancel on this page. If you do not see the cancel button, please contact the court.');
        return load().then(function () { var c = document.getElementById('e' + id); if (c) c.querySelector('.oe-me').scrollIntoView({ block: 'center' }); });
      }).catch(function (x) { bad(f, ERR[x.code] || ERR.net); }).then(function () { busy = false; });
    });
    var show = function () { var h = B.closest('.evh'); if (h) h.classList.remove('evh'); };   // 코트 페이지: 이벤트가 올 때까지 감춘 아래 내용을 보인다 (build.py court_body)
    load().then(show, function (x) { show(); throw x; }).then(function () {
      if (!L.length) return;
      var j = document.getElementById('oe-jump'); if (j) { j.hidden = false; j.textContent = say('이벤트 ' + L.length + '개 보기', 'See ' + L.length + (L.length > 1 ? ' events' : ' event')); }
      if (mode !== 'list' && /^#(events|e\d+)$/.test(location.hash)) { var x = document.getElementById(location.hash.slice(1)); if (x) x.scrollIntoView(); }
    }).catch(function () {});
    // 다른 앱을 보다 돌아오면 남은 자리를 새로 불러온다. 신청서를 쓰는 중이면 그대로 둔다
    var back = function () { if (document.visibilityState === 'visible' && !open && !busy && Date.now() - at > 10000) { at = Date.now(); load().catch(function () {}); } };
    document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', function (e) { if (e.persisted) back(); });
    B.oeLoad = load;
  });
})();
