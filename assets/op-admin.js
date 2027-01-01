// 전화번호 칸(input type=tel)에 숫자를 넣으면 -를 저절로 넣는다. build.py가 op.js, op-admin.js, meet.js 앞에 붙인다.
// 010-1234-5678, 02-123-4567, 031-123-4567, 0507-1234-5678 모양. +82로 시작하는 자동 완성 번호는 0으로 바꾼다. 다른 나라 번호(+)는 그대로 둔다.
(function () {
  'use strict';
  var last = new WeakMap();
  function plan(d) {   // [가장 긴 자릿수, 앞자리 길이, 가운데 길이]
    var n = d.length;
    if (/^02/.test(d)) return [10, 2, n > 9 ? 4 : 3];
    if (/^050/.test(d)) return [12, 4, n > 11 ? 4 : 3];
    if (/^010/.test(d)) return [11, 3, 4];
    return [11, 3, n > 10 ? 4 : 3];
  }
  function local(v) {   // 숫자만. +82 10..., +82 (0)10... -> 010...
    var d = v.replace(/\D/g, '');
    return /^\s*\+/.test(v) && /^82./.test(d) ? '0' + d.slice(2).replace(/^0+/, '') : d;
  }
  function dash(d) {
    var p = plan(d), a = p[1], b = a + p[2];
    return d.slice(0, a) + (d.length > a ? '-' + d.slice(a, b) : '') + (d.length > b ? '-' + d.slice(b) : '');
  }
  function run(e) {
    var el = e.target;
    if (!el || el.tagName !== 'INPUT' || el.type !== 'tel' || e.isComposing) return;
    var v = el.value, d = local(v), how = e.inputType || '', focus = document.activeElement === el;
    if (/^\s*\+/.test(v) && (d === v.replace(/\D/g, '') || d === '0')) { last.delete(el); return; }   // +82를 쓰는 중이거나 다른 나라 번호
    var at = focus && el.selectionStart != null ? el.selectionStart : v.length, left = Math.min(local(v.slice(0, at)).length, d.length), max = plan(d)[0];
    if (d.length > max) {   // 다 찬 칸에 더 치면 앞 번호를 그대로 둔다 (가운데에 쳐도 끝자리가 밀려나지 않게)
      if (how === 'insertText' && last.has(el)) { d = last.get(el); left = Math.max(0, left - 1); }
      else d = d.slice(0, max);
    }
    var s = dash(d), i = 0, k = 0;
    while (i < s.length && k < left) { if (s.charAt(i) !== '-') k++; i++; }
    if (how === 'deleteContentForward' && s.charAt(i) === '-') i++;
    last.set(el, d);
    if (s !== v) { el.value = s; if (focus) try { el.setSelectionRange(i, i); } catch (x) { } }
  }
  ['input', 'change', 'compositionend'].forEach(function (n) { document.addEventListener(n, run, true); });
})();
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
// 첫 화면 모집판의 이벤트 칸 (2026-12-31). build.py가 template.html(첫 화면)과 op-admin.js(관리 화면 미리보기) 앞에 붙인다: 둘이 늘 같은 내용.
// 모양(CSS)은 첫 화면은 template.html .sbox.evt, 미리보기는 site.css .ev-home
window.EVH = (function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function put(t, k, v) { return t.replace('{' + k + '}', v); }
  function sub(s) { return esc(s).replace(/\|(.*)/, '<u>$1</u>'); }   // '|' 뒤는 좁은 칸에서 빼는 글
  // 아직 신청할 수 있는 날, 빠른 날부터. how site는 slots(자리가 남은 날), link는 days
  function days(e) {
    var L = []; if (e.how === 'site') L = e.slots.filter(function (s) { return s.n < e.capacity; });
    else e.days.forEach(function (x) { x.dates.forEach(function (d) { L.push({ date: d, s: x.s }); }); });
    return L.filter(function (s) { return Date.parse(s.date + 'T' + (s.s || '23:59') + ':00+09:00') > Date.now(); }).sort(function (a, b) { return (a.date + (a.s || '99')).localeCompare(b.date + (b.s || '99')); });
  }
  // o: {T 문구(build.py TX), ko, name 코트 이름, day 날짜 글 함수, href 없으면 미리보기}. 미리보기에서 아직 안 쓴 칸은 흐린 글자(.oe-ph)
  function box(e, d, o) {
    var T = o.T, s = d[0], n = d.length - 1, site = e.how === 'site', tag = '<mark>' + esc(T.hevTag) + '</mark> ', kind = o.ko ? e.kind : T.hevKind[e.kind] || T.hevTag, title = o.ko ? e.title : kind;
    var h = (/^https:\/\/([^/?#]+)/i.exec(e.url || '') || [])[1] || '', at = /(^|\.)instagram\.com$/i.test(h) ? 0 : /(^|\.)kakao\.com$/i.test(h) ? 1 : /(^|\.)naver\.(com|me)$/i.test(h) ? 2 : 3;
    var or = function (v, t) { return v ? esc(v) : '<span class="oe-ph">' + t + '</span>'; }, el = o.href ? 'a' : 'div', c = s ? s.n || 0 : 0;
    return '<' + el + ' class="sbox evt"' + (o.href ? ' href="' + esc(o.href) + '"' : '') + '><i>' + tag + or(s && o.day(s.date), '날짜') + (s && s.s ? '<u class="tm' + (n > 0 ? ' mo' : '') + '"> ' + esc(s.s) + '</u>' : '') +
      (n > 0 ? '<u class="mr">' + esc(put(T.hevMore, 'n', n)) + '</u><u class="tl">' + esc(T.hevFrom) + '</u>' : '') + '</i><b class="t">' + tag + or(title, '이벤트 제목') + '</b><b class="k">' + tag + or(kind, '종류') + '</b><span>' + esc(o.name) + '</span>' +
      '<small>' + esc(e.fee_won ? put(T.won, 'n', e.fee_won.toLocaleString('en-US')) : T.hevFree) + '</small>' +
      (site ? '<em' + (c ? '' : ' class="z"') + '>' + sub(put(put(T.tdJ, 'c', c), 'n', e.capacity || '?')) + '</em><s style="width:' + (e.capacity ? Math.min(100, c / e.capacity * 100) : 0) + '%"></s>' : e.how === 'link' ? '<em>' + sub(T.hevAt[at]) + '</em>' : '') + '</' + el + '>';
  }
  return { days: days, box: box };
})();
window.EV_T={"tdJ":"{c}/{n}명| 모임","hevTag":"이벤트","hevFree":"무료","hevMore":" 외 {n}일","hevFrom":"부터","hevAt":["인스타| 신청","카톡| 신청","네이버| 신청","신청 받는 중"],"hevKind":{},"won":"{n}원","names":{"p316":"316 피클볼 광명","peakrally":"피크랠리 라운지 오산"}};
// 오픈플레이 모집판 관리 화면 (openplay/admin.html, openplay/site-admin.html). 한국어만.
// 키는 주소의 # 뒤에서 읽는다 (# 뒤는 서버로 가지 않음). 이 화면에는 GA4와 외부 스크립트를 넣지 않는다.
(function () {
  'use strict';
  var C = window.OPCFG || {}, KEY = '';
  try { KEY = decodeURIComponent(location.hash.slice(1)).trim(); } catch (e) { KEY = ''; }
  var M = document.getElementById('opa');
  var WD = ['월', '화', '수', '목', '금', '토', '일'];
  var ERR = { bad_key: '링크가 맞지 않거나 회수된 링크예요. 대표 관리자(또는 SY)에게 새 링크를 받아 주세요.', forbidden: '대표 관리자만 할 수 있어요.',
    invalid: '입력값을 확인해 주세요.', date_range: '오늘부터 6개월 안의 날짜만 넣을 수 있어요.', not_found: '찾을 수 없어요. 새로고침해 주세요.', full: '정원과 대기가 모두 찼어요.', closed: '취소된 모임이에요.',
    nickname: '이름은 1~12자로 써 주세요.', phone: '전화번호를 확인해 주세요 (예: 010-1234-5678). 모르면 비워 두세요.', gender: '성별을 골라 주세요.', level: '레벨을 골라 주세요.', dupr: 'DUPR은 비우거나 1~8 사이 숫자로 써 주세요.',
    contact_phone: '전화번호를 확인해 주세요 (예: 0507-1234-5678).', contact_kakao: '카카오톡 주소는 open.kakao.com/o/... 이나 pf.kakao.com/... 으로 써 주세요.', contact_insta: '인스타그램 아이디는 영문, 숫자, 밑줄(_), 점(.)만 써 주세요.',
    ev_many: '올라간 이벤트가 너무 많아요. 끝난 것이나 안 쓰는 것을 지워 주세요.', exists: '이미 등록된 코트예요.', net: '연결이 안 돼요. 잠시 뒤 다시 해 주세요.' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rpc(fn, body) {
    if (C.kind === 'sample' && window.OPMOCK) return window.OPMOCK(fn, body);   // 예시 관리 화면: 서버 대신 브라우저 안의 예시 데이터
    var h = { 'Content-Type': 'application/json', apikey: C.key };
    if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    return fetch(C.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) { var e = new Error((j && j.message) || 'net'); e.code = (j && j.message) || 'net'; throw e; } return j; }); });
  }
  function fail(e) { alert(ERR[e && e.code] || ('오류: ' + (e && e.code || e))); }
  // 전화번호 표시 (01012345678 -> 010-1234-5678). 명단 복사 글에는 넣지 않음 (오픈채팅에 올라갈 수 있어서)
  function ph(d) { if (!d) return ''; var m = String(d).match(/^(\d{3})(\d{3,4})(\d{4})$/); var t = m ? m[1] + '-' + m[2] + '-' + m[3] : d; return '<a href="tel:' + esc(d) + '">' + esc(t) + '</a>'; }
  function won(n) { return n == null ? '' : Number(n).toLocaleString('ko-KR') + '원'; }
  function kst(ts) { return ts ? new Date(ts).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : ''; }
  function addDays(d, n) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function plus6m(d) {   // 오늘 + 6개월 (DB와 같이 달 끝은 그 달 마지막 날로)
    var y = +d.slice(0, 4), m = +d.slice(5, 7) + 6, day = +d.slice(8, 10); if (m > 12) { m -= 12; y++; }
    day = Math.min(day, new Date(Date.UTC(y, m, 0)).getUTCDate());
    return y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function monday(d) { var x = new Date(d + 'T00:00:00Z'); return addDays(d, -((x.getUTCDay() + 6) % 7)); }
  function wd(d) { return WD[(new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7]; }
  function md(d) { return +d.slice(5, 7) + '/' + +d.slice(8, 10); }
  function hm(t) { return String(t || '').slice(0, 5); }
  function slot(s) { return wd(s.play_date) + ' ' + md(s.play_date) + ' ' + s.level + ' ' + hm(s.start_time) + '-' + hm(s.end_time); }
  function g(x) { return x === 'F' ? '여' : '남'; }
  function copyText(text, btn) {
    var ok = function () { var o = btn.textContent; btn.textContent = '복사됨'; setTimeout(function () { btn.textContent = o; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () { prompt('복사해 주세요', text); });
    else prompt('복사해 주세요', text);
  }
  function val(form, n) { var el = form.elements[n]; return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : null; }
  // 끝나는 시간 0시는 그날 24:00으로 저장 (시간 칸에는 24:00을 넣을 수 없어서 00:00으로 보임)
  function endV(f) { var v = val(f, 'end'); return /^00:00/.test(v) ? '24:00' : v; }
  // 시간 칸: 30분 간격 목록에서 24시간 표기로 고른다(2026-12-31 소유자 요청). 끝 목록에는 시작보다 늦은 시간만. 끝의 00:00은 24:00(자정)
  function tName(v, end) { return end && v === '00:00' ? '24:00' : v; }
  function tOpts(v, end, from) {
    var L = [], k; for (k = 0; k < 48; k++) L.push((k < 20 ? '0' : '') + Math.floor(k / 2) + (k % 2 ? ':30' : ':00'));
    if (v && L.indexOf(v) < 0) L.push(v);   // 30분 간격이 아닌 저장된 시간도 그대로 고를 수 있게
    L = L.filter(function (x) { return end ? x !== '00:00' && (!from || x > from) : true; }).sort(function (a, b) { return !end && (a < '05:00') !== (b < '05:00') ? (a < '05:00' ? 1 : -1) : a < b ? -1 : 1; });   // 시작 목록은 오전 5시부터, 새벽은 맨 뒤
    if (end) L.push('00:00');
    return '<option value="">골라 주세요</option>' + L.map(function (x) { return '<option value="' + x + '"' + (x === v ? ' selected' : '') + '>' + tName(x, end) + '</option>'; }).join('');
  }
  function tSel(at, v, end, from) { return '<select ' + at + ' data-tm="' + (end ? 'e' : 's') + '">' + tOpts(v, end, from) + '</select>'; }
  document.addEventListener('change', function (ev) {   // 시작을 고르면 바로 옆 끝 목록을 다시 만든다. 끝이 더 이르면 비운다
    var s = ev.target; if (!s.dataset || s.dataset.tm !== 's') return;
    var L = [].slice.call(s.closest('form').querySelectorAll('[data-tm]')), e = L[L.indexOf(s) + 1], v = e.value;
    e.innerHTML = tOpts(v && v !== '00:00' && v <= s.value ? '' : v, true, s.value);
    if (e.value !== v) e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  function endI(t) { var v = hm(t); return v === '24:00' ? '00:00' : v; }
  function num(v) { return v === '' || v == null ? null : Number(v); }
  function linkFor(key, page) { if (C.kind === 'sample') page = 'admin-sample.html'; return location.origin + location.pathname.replace(/[^/]*$/, '') + page + '#' + key; }
  function oneTimeLink(title, key, page) {
    var u = linkFor(key, page);
    return '<div class="opa-once"><b>' + esc(title) + '</b><p class="small">이 링크는 지금 한 번만 보여요. 복사해서 그 사람에게만 전해 주세요.</p>' +
      '<p><code>' + esc(u) + '</code></p><button type="button" class="btn sm" data-copytext="' + esc(u) + '">링크 복사</button></div>';
  }
  document.addEventListener('click', function (ev) { var t = ev.target; if (t.dataset && t.dataset.copytext != null) copyText(t.dataset.copytext, t); });

  if (C.kind === 'sample') KEY = KEY || 'sample';
  else if (!C.url || !/^https?:\/\//.test(C.url) || !C.key) { M.innerHTML = '<p class="warn">Supabase 설정(주소와 publishable 키)이 아직 없어요. _build/openplay.json을 채우고 다시 빌드해 주세요.</p>'; return; }
  if (!KEY) { M.innerHTML = '<p class="warn">관리 링크가 아니에요. 받은 링크 전체(# 뒤까지)로 들어와 주세요.</p>'; return; }

  // ================= 코트 관리 화면 =================
  var ME, week, tab = 'week', SESS = [], cancelNote = {};
  var ST = { hold: '결제 대기', confirmed: '확정', attended: '참석', noshow: '노쇼', late_cancel: '늦은 취소', cancelled: '취소' };
  var CB = { self: '본인', admin: '관리자', court: '코트 사정', expired: '결제 시간 지남' };
  // 결제 대기를 쓰는 코트: link(결제 링크), account_hold(계좌 + 결제 대기), link_account(결제 링크와 계좌 둘 다). PW는 화면에 쓰는 말(결제/입금)
  function isLink() { return ME && ME.court && /^(link|account_hold|link_account)$/.test(ME.court.pay_mode); }
  // 계좌 입금만 받는 코트(openplay.json acct_only): 관리 화면에서 네이버 예약, 결제 링크 항목을 뺀다
  function acctOnly() { return !!(ME && ME.court && (C.acct_only || []).indexOf(ME.court.court_id) >= 0); }
  function PW() { return ME && ME.court && ME.court.pay_mode === 'account_hold' ? '입금' : '결제'; }
  var SS = { ended: '끝남', open: '열림', closed: '닫힘(신청 막음)', cancelled: '취소(코트 사정)' };

  // 1인 참가비 요금 구간은 2026-12-30에 뺐다(소유자 결정). 아래는 예전 수정 기록을 읽을 때만 쓴다
  var DT = { wd: '평일', we: '주말', hol: '공휴일' };
  function unitTxt(u) { return String(u == null || isNaN(Number(u)) ? 2 : Number(u)); }
  function hh(t) { return /:00$/.test(t) ? t.slice(0, 2) : t; }
  function bandRange(b) { return b.start === '00:00' && b.end === '24:00' ? '전 시간' : hh(b.start) + '~' + hh(b.end); }
  function bandsTxt(L) { return L.map(function (b) { return b.name + ' (' + (b.days || []).map(function (k) { return DT[k]; }).join('/') + ' ' + bandRange(b) + ') ' + (b.fee_won == null ? '금액 없음' : won(b.fee_won)); }).join(' / '); }
  // 새로고침해도 보던 탭으로 (주소에는 넣지 않고 이 창의 기록에만 적어 둔다)
  try { tab = (history.state && history.state.opaTab) || 'week'; } catch (e) { tab = 'week'; }
  // 불러오는 동안 다른 탭으로 옮기면 늦게 온 내용은 버린다: turn()이 준 함수는 마지막에 부른 것만 동작한다
  var DR = 0;
  function turn() { var q = ++DR; return function (fn) { return function (x) { if (q === DR) return fn(x); }; }; }
  function loading() { body().innerHTML = '<p class="small">불러오는 중...</p>'; }
  function loadFail(e) { body().innerHTML = '<p class="warn">' + esc(ERR[e && e.code] || ERR.net) + '</p><p><button type="button" class="btn sm" id="opa-re">다시 불러오기</button></p>'; document.getElementById('opa-re').onclick = draw; }
  // 다시 그린 뒤에도 키보드로 이어서 갈 수 있게, 누르던 것을 다시 찾는 선택자
  function focusSel(b, x) {
    if (!x || x === b || !b.contains(x)) return '';
    var q = function (v) { return '"' + String(v).replace(/["\\]/g, '\\$&') + '"'; }, c = x.closest('[data-sid]'), p = x.parentElement;
    if (x.tagName === 'SUMMARY') return p.id ? '#' + p.id + '>summary' : p.dataset.keep ? 'details[data-keep=' + q(p.dataset.keep) + ']>summary' : '';
    var k = [].filter.call(x.attributes, function (t) { return /^data-/.test(t.name) && t.name !== 'data-copytext'; }).map(function (t) { return '[' + t.name + '=' + q(t.value) + ']'; }).join('');
    return x.id ? '#' + x.id : k || x.hasAttribute('data-copytext') ? (c && c !== x ? '[data-sid=' + q(c.dataset.sid) + '] ' : '') + x.tagName + (k || '[data-copytext]') : '';
  }
  // 다시 그려도 보던 자리, 펼친 칸, 적던 글을 그대로 둔다. at: 자리를 맞출 기준(그 모임 카드), done: 저장이 끝나 비울 양식
  function keep(at, done) {
    var b = body(), D = [], F = [], q = at && b.querySelector(at), top = q ? q.getBoundingClientRect().top : null, y = window.scrollY;
    b.querySelectorAll('details[data-keep]').forEach(function (d) { D.push([d.dataset.keep, d.open]); });
    b.querySelectorAll('form[data-keep]').forEach(function (f) { if (f.dataset.keep === done) return;
      var V = [].filter.call(f.elements, function (x) { return x.name && (x.type === 'checkbox' || x.type === 'radio' ? x.checked !== x.defaultChecked : x.tagName === 'SELECT' ? x.selectedIndex !== Math.max(0, [].findIndex.call(x.options, function (o) { return o.defaultSelected; })) : x.value !== x.defaultValue); })
        .map(function (x) { return [x.name, x.type === 'checkbox' ? x.checked : x.value]; });
      F.push([f.dataset.keep, f.hidden, V]); });
    var a = document.activeElement, af = a && a.name && a.closest('form[data-keep]'), fk = af && af.dataset.keep !== done && b.contains(af) ? [af.dataset.keep, a.name] : null;
    var fs = fk ? '' : focusSel(b, a), card = fs && a.closest('[data-sid]'), pos = null; try { pos = a.selectionStart; } catch (e) { /* 글 칸이 아님 */ }
    return function () {
      var g = function (t, k) { return b.querySelector(t + '[data-keep="' + k + '"]'); };
      D.forEach(function (x) { var d = g('details', x[0]); if (d) d.open = x[1]; });
      F.forEach(function (x) { var f = g('form', x[0]); if (!f) return; f.hidden = x[1];
        x[2].forEach(function (v) { var el = f.elements[v[0]]; if (!el) return; if (el.type === 'checkbox') el.checked = v[1]; else el.value = v[1]; if (el.dataset && el.dataset.tm === 's') el.dispatchEvent(new Event('change', { bubbles: true })); }); });
      var f = fk && g('form', fk[0]), n = at && b.querySelector(at); var el = f ? f.elements[fk[1]] : fs && (b.querySelector(fs) || card && b.querySelector('[data-sid="' + card.dataset.sid + '"] [data-edit]'));
      if (el && el.focus) { el.focus({ preventScroll: true }); if (pos != null) try { el.setSelectionRange(pos, pos); } catch (e) { /* 자리를 못 옮기는 칸 */ } }
      window.scrollTo(0, n && top !== null ? window.scrollY + n.getBoundingClientRect().top - top : y);
    };
  }
  function adminInit() {
    rpc('op_admin_me', { p_key: KEY }).then(function (j) { ME = j; week = monday(j.today); if (!owner() && !/^(week|ev|stats)$/.test(tab)) tab = 'week'; draw(); }).catch(function (e) {
      M.innerHTML = (C.kind === 'sample' && window.OPMOCK ? window.OPMOCK.bar() : '') + '<p class="warn">' + esc(ERR[e.code] || ERR.net) + '</p>'; });
  }
  function owner() { return ME.admin.role === 'owner'; }
  function leaveOk() {   // 다른 탭으로 가기 전: 저장하지 않은 이벤트나 설정이 있으면 물어본다
    if (!evLeave()) return false;
    var L = tab === 'set' ? setDirty() : [];
    return !L.length || confirm('아직 저장하지 않은 설정이 있어요: ' + L.join(', ') + '. 저장하지 않고 나갈까요?');
  }
  function draw() {
    DR++; try { history.replaceState({ opaTab: tab }, ''); } catch (e) { /* 기록을 못 쓰는 브라우저에서는 첫 탭으로 */ }
    var tabs = [['week', '오픈플레이'], ['ev', '이벤트'], ['stats', '통계']];
    if (owner()) tabs.push(['set', '설정'], ['admins', '관리자'], ['audit', '수정 기록']);
    M.innerHTML = (C.kind === 'sample' && window.OPMOCK ? window.OPMOCK.bar() : '') + ((C.demo || []).indexOf(ME.court.court_id) >= 0 ? '<p class="op-demo"><b>예시 화면</b> 코트 주인 허락 전 시험용이에요. 실제 신청을 받지 않아요.</p>' : '') + '<div class="opa-who"><b>' + esc(ME.court.name) + '</b> 관리 | 접속: <b>' + esc(ME.admin.name) + '</b> (' + (owner() ? '대표 관리자' : '관리자') + ')' +
      ' <a href="' + esc((ME.court.court_id ? './' + ME.court.court_id + '.html' : '#')) + '" target="_blank" rel="noopener">신청 화면 보기</a></div>' +
      '<nav class="opa-tabs">' + tabs.map(function (t) { return '<button type="button" data-tab="' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('') + '</nav><div id="opa-body"></div>';
    M.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { if (!leaveOk()) return; tab = b.dataset.tab; draw(); }; });
    ({ week: drawWeek, ev: drawEvents, stats: drawStats, set: drawSet, admins: drawAdmins, audit: drawAudit })[tab]();
  }
  function body() { return document.getElementById('opa-body'); }

  // ----- 오픈플레이: 모임 열기(고른 날만, 매주), 매주 여는 것, 명단 (2026-12-30: 장연 클럽 모임장 화면처럼 한 탭으로) -----
  var shown = '', say = null, startT;   // shown: 지금 그려진 주, say: 모임 카드 안에 한 번 보여 줄 말 [모임 번호, 말]
  function drawWeek() { shown = ''; loadWeek(); }
  // 보고 있는 주를 다시 불러온다. 이미 그려져 있으면 화면을 비우지 않고 보던 자리에 그대로 둔다
  function loadWeek(at, then) {
    if (tab !== 'week') return;
    var T = turn(), w = week, same = shown === w; if (!same) loading();
    rpc('op_admin_sessions', { p_key: KEY, p_from: w, p_days: 7 }).then(T(function (a) { var back = same && keep(at); SESS = a; shown = w; fresh = Date.now(); renderWeek(); if (back) back(); if (then) then(); }))
      .catch(T(same ? fail : loadFail));
  }
  // 켜 둔 화면을 새로 (2026-12-31): 다른 앱이나 창을 보다 돌아왔을 때와, 보고 있는 동안 1분마다. 바뀐 것이 있을 때만 다시 그리고, 안내창은 띄우지 않는다.
  // 불러오는 사이 누르거나 쓰고 있으면 그리지 않고 3초 뒤에 다시 한다 (한글을 쓰는 중에 칸이 바뀌지 않게)
  var fresh = 0, acted = 0, freshT;
  ['pointerdown', 'keydown', 'input'].forEach(function (n) { document.addEventListener(n, function () { acted = Date.now(); }, true); });
  function refresh(gap) {
    var wk = tab === 'week' && shown && shown === week, b = body();
    if (!ME || !b || document.visibilityState === 'hidden' || !(wk || (tab === 'ev' && !ED && b.querySelector('.oea-new'))) || Date.now() - fresh < gap) return;
    var again = function () { clearTimeout(freshT); freshT = setTimeout(function () { refresh(0); }, 3000); };
    if (marks || Date.now() - acted < 1500 || b.querySelector('form .btn:disabled')) return again();
    var T = turn(), t0 = Date.now(), day = new Date(t0 + 324e5).toISOString().slice(0, 10); fresh = t0;
    Promise.all([wk ? rpc('op_admin_sessions', { p_key: KEY, p_from: week, p_days: 7 }) : rpc('op_admin_events', { p_key: KEY }), day !== ME.today ? rpc('op_admin_me', { p_key: KEY }) : null]).then(T(function (r) {
      if (acted > t0 || marks) return again();
      if (!r[1] && JSON.stringify(r[0]) === JSON.stringify(wk ? SESS : EVS)) return;
      if (r[1]) ME = r[1];
      var c = [].filter.call(b.querySelectorAll(wk ? '[data-sid]' : '.opa-s'), function (x) { return x.getBoundingClientRect().bottom > 0; })[0];   // 화면 맨 위에 보이는 카드를 그 자리에 둔다
      var back = keep(c && (wk ? '[data-sid="' + c.dataset.sid + '"]' : c.dataset.ev ? '[data-ev="' + c.dataset.ev + '"]' : null));
      if (wk) { SESS = r[0]; renderWeek(); } else { EVS = r[0]; renderEvents(); } back();
    })).catch(function () { /* 다음에 다시 */ });
  }
  document.addEventListener('visibilitychange', function () { refresh(3000); });
  window.addEventListener('focus', function () { refresh(3000); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) refresh(0); });
  setInterval(function () { refresh(50000); }, 60000);
  function startOf(s) { return Date.parse(s.play_date + 'T' + s.start_time + '+09:00'); }
  function endOf(s) { var m = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }; return startOf(s) + (m(s.end_time) - m(s.start_time)) * 6e4; }
  function redrawWeek() { var back = keep(); renderWeek(); back(); }
  function rosterText(s, cancelled) {
    var L = s.signups.filter(function (x) { return cancelled ? (x.status === 'cancelled' && x.cancel_by === 'court') : /^(hold|confirmed|attended|noshow|waiting)$/.test(x.status); });
    if (cancelled) return slot(s) + ' 코트 사정으로 취소 (' + L.length + '명): ' + L.map(function (x, k) { return (k + 1) + '. ' + x.nickname + '(' + g(x.gender) + ')'; }).join(', ');
    var c = L.filter(function (x) { return x.status !== 'waiting'; }), w = L.filter(function (x) { return x.status === 'waiting'; });
    var m = c.filter(function (x) { return x.gender === 'M'; }).length;
    return slot(s) + ' 확정 ' + c.length + '명(남 ' + m + ', 여 ' + (c.length - m) + '): ' + c.map(function (x) { return x.order + '. ' + x.nickname + '(' + g(x.gender) + ')' + (x.status === 'hold' ? '[결제 대기]' : ''); }).join(', ') +
      (w.length ? ' / 대기 ' + w.length + '명: ' + w.map(function (x) { return x.order + '. ' + x.nickname + '(' + g(x.gender) + ')'; }).join(', ') : '');
  }
  function stLabel(x, s) {
    if (x.status === 'waiting') return '대기 ' + (x.order - s.confirmed) + '번';
    if (x.status === 'cancelled') return '취소(' + (CB[x.cancel_by] || '') + ')';
    if (x.status === 'hold') return '결제 대기 (' + kst(x.hold_until) + '까지)';
    if (x.status === 'confirmed' && isLink() && x.reported_at) return '확정 (' + PW() + '했어요 ' + kst(x.reported_at) + ')';
    return ST[x.status] || x.status;
  }
  function sessionCard(s) {
    var rows = s.signups.map(function (x) {
      var liveC = /^(confirmed|attended|noshow)$/.test(x.status), live = liveC || x.status === 'waiting' || x.status === 'hold';
      var badges = (x.reapply ? '<span class="tg">다시 신청</span>' : '') + (x.direct ? '<span class="tg">직접 추가</span>' : '') + (x.noshows ? '<span class="tg warn">노쇼 ' + x.noshows + '회</span>' : '') + (x.status === 'late_cancel' ? '<span class="tg late">늦은 취소</span>' : '') +
        (isLink() && liveC && !x.paid ? '<span class="tg warn">' + PW() + ' 확인 필요</span>' : '');
      var early = Date.now() < startOf(s);
      var chk = function (f, label, on, dis) { return '<label class="ck' + (dis ? ' dis' : '') + '"><input type="checkbox" data-mark="' + f + '" data-id="' + x.id + '"' + (on ? ' checked' : '') + (dis ? ' disabled' : '') + '> ' + label + '</label>'; };
      var checks = (liveC ? chk('attended', '참석', x.status === 'attended') + chk('noshow', '노쇼', x.status === 'noshow', early && x.status !== 'noshow') : '') +
        (isLink() ? (liveC ? chk('paid', PW() + ' 확인', x.paid) : '') : (live || x.status === 'late_cancel' ? chk('paid', '입금', x.paid) : '')) + (x.status === 'late_cancel' && (ME.court.late_fee_won > 0 || x.late_fee_paid) ? chk('late_fee_paid', '취소비 받음', x.late_fee_paid) : '') +
        (live ? ' <button type="button" class="lnk" data-remove="' + x.id + '">지우기</button>' : '');
      return '<tr class="' + (live ? '' : 'off') + '"><td class="o">' + (x.order || '') + '</td><td class="nm">' + esc(x.nickname) + ' ' + badges + '</td><td class="sub">' + g(x.gender) + '</td><td class="sub">' + esc(x.level) + '</td><td class="sub" data-l="DUPR">' + (x.dupr == null ? '' : esc(x.dupr)) +
        '</td><td class="sub ph">' + ph(x.phone) + '</td><td class="sub" data-l="신청">' + kst(x.created_at) + '</td><td class="stc"><span class="sc sc-' + x.status + '">' + esc(stLabel(x, s)) + '</span>' + (x.cancelled_at ? '<br><small>' + kst(x.cancelled_at) + '</small>' : '') + '</td><td class="cks">' + checks + '</td></tr>';
    }).join('');
    var cx = s.status === 'cancelled', end = Date.now() >= endOf(s), st = end && !cx ? 'ended' : s.status;   // 끝난 모임은 신청 막기, 다시 열기, 취소 버튼을 빼서 참석과 노쇼 표시가 지워지지 않게 한다
    var note = cx ? '<div class="warn"><b>신청자에게 직접 알려 주세요.</b> 사이트는 알림을 보내지 못해요. 명단의 전화번호로 연락하거나, 아래 명단을 복사해 오픈채팅에 올려 주세요 (복사한 명단에는 전화번호가 들어가지 않아요).<br>' +
      '<button type="button" class="btn sm" data-copytext="' + esc(rosterText(s, true)) + '">취소된 모임 명단 복사</button></div>' : '';
    return '<section class="opa-s ' + s.status + '" data-sid="' + s.session_id + '"><h3>' + esc(slot(s)) + ' <span class="sst sst-' + st + '">' + SS[st] + '</span>' + (tplOf(s) ? ' <span class="tg">매주</span>' : '') + (s.edited && s.template_id ? ' <span class="tg">이 날만 다름</span>' : '') + '</h3>' +
      (isLink() && !cx ? '<p class="small">결제 대기 ' + s.holding + '명, ' + PW() + ' 확인 필요 ' + s.signups.filter(function (x) { return /^(confirmed|attended|noshow)$/.test(x.status) && !x.paid; }).length + '명' +
        (s.signups.some(function (x) { return /^(confirmed|attended|noshow)$/.test(x.status) && !x.paid; }) ? ' (' + PW() + ' 내역과 이름을 맞춰 보고 "' + PW() + ' 확인"을 체크해 주세요)' : '') + '</p>' : '') +
      '<p>' + (isLink() ? '자리' : '확정') + ' <b>' + s.confirmed + '/' + s.capacity + '</b> (남 ' + s.male + ' 여 ' + s.female + '), 대기 ' + s.waiting + '/' + s.wait_max + (s.fee_won != null ? ', 참가비 ' + won(s.fee_won) : '') +
        (ME.court.min_players && s.status !== 'cancelled' && s.confirmed < ME.court.min_players ? ' <span class="tg warn">최소 ' + ME.court.min_players + '명 미달 (' + (ME.court.min_players - s.confirmed) + '명 부족)</span>' : '') + '</p>' + note +
      '<p class="opa-btns"><button type="button" data-edit="' + s.session_id + '">시간, 레벨, 정원 바꾸기</button>' +
      (end ? '' : s.status === 'open' ? '<button type="button" data-status="closed">신청 막기</button>' : '<button type="button" data-status="open">다시 열기</button>') +
      '<button type="button" data-copytext="' + esc(rosterText(s)) + '">명단 복사</button>' +
      (cx || end ? '' : '<button type="button" data-status="cancelled" class="danger">코트 사정으로 취소</button>') + '</p>' +
      '<form class="opa-f opa-sf" data-editform data-keep="edit' + s.session_id + '" hidden>' + (tplOf(s) ? '<p class="small opa-w">이 날만 바뀌어요. <button type="button" class="lnk" data-tedit="' + s.template_id + '">매주 모두 고치기</button></p>' : '') + sessionFields(s) + '<button class="btn sm">저장</button></form>' +
      (rows ? '<div class="opa-tw"><table class="opa-t opa-r"><thead><tr><th>순서</th><th>이름</th><th>성별</th><th>레벨</th><th>DUPR</th><th>전화</th><th>신청 시각</th><th>상태</th><th>체크</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + (!cx && Date.now() < startOf(s) ? '<p class="small opa-n">노쇼는 모임이 시작된 뒤에 체크할 수 있어요.</p>' : '') : '<p class="small">신청 없음</p>') +
      (say && say[0] === s.session_id ? '<p class="oea-ok" role="status">' + esc(say[1]) + '</p>' : '') +
      (cx ? '' : '<details class="opa-dt" data-keep="add' + s.session_id + '"><summary>직접 추가 <small>(' + (acctOnly() ? '' : '네이버, ') + '인스타, 카톡, 전화 등으로 받은 사람)</small></summary><form class="opa-f opa-af" data-addform data-keep="addf' + s.session_id + '"><label>이름 <input name="nick" maxlength="12" required></label>' +
      '<label>성별 <select name="g"><option value="M">남</option><option value="F">여</option></select></label><label>레벨 <select name="lv">' + ME.court.levels.concat('레벨 미정').map(function (l) { return '<option>' + esc(l) + '</option>'; }).join('') + '</select></label>' +
      '<label>DUPR <input name="dupr" inputmode="decimal" maxlength="5"></label><label>전화 (선택) <input name="phone" type="tel" inputmode="numeric" maxlength="20" placeholder="010-1234-5678"></label><button class="btn sm">추가</button>' +
      '<p class="small">전화번호를 넣으면 노쇼 기록이 이어져요. 14세 미만은 보호자 동의 후 추가.</p></form></details>') + '</section>';
  }
  function cancelAsk(s) {
    var L = s.signups.filter(function (x) { return /^(hold|confirmed|waiting|attended|noshow)$/.test(x.status); }), ck = L.some(function (x) { return /^(attended|noshow)$/.test(x.status); });
    return '이 모임을 취소할까요?' + (L.length ? ' 신청한 ' + L.length + '명이 모두 취소돼요.' + (ck ? ' 참석과 노쇼 체크도 없어져요.' : '') + ' 나중에 모임을 다시 열어도 신청은 되돌아오지 않아요. 신청자에게는 직접 알려 주세요.' : ' 아직 신청한 사람은 없어요.');
  }
  function tplOf(s) { return s.template_id && ME.templates.filter(function (t) { return t.active && t.id === s.template_id; })[0]; }
  function sessionFields(s) {
    return '<label>날짜 <input type="date" name="date" value="' + esc(s.play_date || ME.today) + '"' + (s.session_id && s.play_date < ME.today ? '' : ' min="' + ME.today + '"') + ' max="' + plus6m(ME.today) + '" required></label>' +
      '<label>시작 ' + tSel('name="start" required', hm(s.start_time)) + '</label><label>끝 ' + tSel('name="end" required', endI(s.end_time), true, hm(s.start_time)) + '</label>' +
      '<label>모임 레벨 <input name="level" maxlength="20" value="' + esc(s.level || '올레벨') + '" required></label>' +
      '<label>정원 <input type="number" name="cap" min="1" max="100" value="' + esc(s.capacity || ME.court.default_capacity) + '" required></label>' +
      '<label>참가비(원) <input type="number" name="fee" min="0" step="1000" value="' + esc(s.fee_won == null ? '' : s.fee_won) + '"></label>';
  }
  // 코트 연락처: 운영자가 고친 값(null이 아니면), 아니면 사이트 기본값(data.json)
  function ctVal(k, col) { var v = ME.court[col]; return v === null || v === undefined ? (((C.contacts || {})[ME.court.court_id] || {})[k] || '') : v; }
  function contactBox() {
    var dflt = ME.court.contact_phone == null && ME.court.contact_kakao == null && ME.court.contact_insta == null;
    return '<details class="opa-dt" data-keep="ct"><summary>코트 연락처 <small>(신청 화면과 코트 페이지의 문의 버튼)</small></summary><form class="opa-f col" id="f-ct" data-keep="ctf">' +
      '<label>전화번호 <input name="phone" type="tel" maxlength="20" inputmode="numeric" placeholder="예: 0507-1234-5678" value="' + esc(ctVal('phone', 'contact_phone')) + '"></label>' +
      '<label>카카오톡 오픈채팅이나 채널 주소 <input name="kakao" maxlength="80" placeholder="예: https://open.kakao.com/o/abcd123" value="' + esc(ctVal('kakao', 'contact_kakao')) + '"></label>' +
      '<label>인스타그램 아이디 <input name="insta" maxlength="60" placeholder="예: pickle.lab.korea" value="' + esc(ctVal('instagram', 'contact_insta')) + '"></label>' +
      '<p class="small">비워 둔 항목은 버튼을 숨겨요. 누구나 볼 수 있는 곳이니 공개해도 되는 연락처만 넣어 주세요.' + (dflt ? ' 지금은 사이트에 처음 적힌 연락처를 보여 주고 있어요.' : '') + '</p>' +
      '<p><button class="btn sm">저장</button> <button type="button" class="btn sm ghost" id="ct-reset"' + (dflt ? ' hidden' : '') + '>처음 값으로 되돌리기</button></p></form></details>';
  }
  function renderWeek() {
    var b = body();
    var c = ME.court;
    b.innerHTML = (wkMsg ? '<p class="oea-ok" role="status">' + esc(wkMsg) + '</p>' : '') + (c.paused ? '<p class="warn">지금은 모든 모임의 새 신청을 막아 뒀어요. 아래 "공지와 신청 잠시 막기"에서 풀 수 있어요.</p>' : '') + opForm() + tplBox() +
      '<div class="opa-wk"><button type="button" data-wk="-7">지난 주</button><b>' + md(week) + '(월) ~ ' + md(addDays(week, 6)) + '(일)</b><button type="button" data-wk="7">다음 주</button>' + (week === monday(ME.today) ? '' : '<button type="button" class="now" data-wk="0">이번 주로</button>') + '</div>' +
      (SESS.length ? SESS.map(sessionCard).join('') : '<p class="small">이 주에는 모임이 없어요.</p>') +
      '<details class="opa-dt" data-keep="note"' + (c.paused ? ' open' : '') + '><summary>공지와 신청 잠시 막기' + (c.paused ? ' <span class="tg warn">신청 막힘</span>' : '') + (c.notice ? '' : ' <small>(공지 없음)</small>') + '</summary>' +
      '<form class="opa-f col" id="f-note" data-keep="notef"><label>공지 한 줄 (신청 화면 모임 목록 아래, 200자까지) <input name="notice" maxlength="200" value="' + esc(c.notice) + '"></label>' +
      '<label class="ck"><input type="checkbox" name="paused"' + (c.paused ? ' checked' : '') + '> 신청 잠시 막기 (모든 모임에 새 신청을 받지 않음. 이미 한 신청과 취소는 그대로)</label>' +
      '<button class="btn sm">저장</button></form></details>' + contactBox() +
      '<details class="opa-help" data-keep="help"><summary>노쇼 기록은 어떻게 세나요?</summary>' +
      '<p class="small">명단의 "노쇼 n회"는 이 코트에서 최근 1년 동안 노쇼로 체크된 횟수예요. 이름이 아니라 <b>전화번호</b>나 <b>신청한 기기</b>(휴대폰 브라우저)가 같으면 같은 사람으로 셉니다.</p><ul class="small">' +
      '<li>이름이나 DUPR을 바꿔 신청: 전화번호나 기기가 같으면 기록이 이어져요.</li>' +
      '<li>다른 폰이나 다른 브라우저, 카톡 안에서 열기와 사파리/크롬을 번갈아 씀: 전화번호가 같으면 이어져요.</li>' +
      '<li>전화번호를 다르게(가족 번호 등) 넣고 다른 기기로 신청: 끊겨요.</li>' +
      '<li>직접 추가한 사람: 전화번호를 넣었을 때만 이어져요.</li>' +
      '<li>전화번호를 받기 전(2026-12-16 전)의 신청: 기기로만 셉니다.</li></ul>' +
      '<p class="small">노쇼 기록은 노쇼로 체크된 신청만 남고, 모임 날짜로부터 1년이 지나면 지워져요. 노쇼 체크를 풀면 기록에서도 빠져요. 전화번호는 문자 인증을 하지 않아서 틀린 번호일 수도 있어요.</p></details>';
    wkMsg = ''; say = null; opWire(b);
    // 모임이 시작하면 노쇼를 체크할 수 있게, 끝나면 '끝남'으로 보이게 다시 그린다
    clearTimeout(startT); var nx = SESS.map(startOf).concat(SESS.map(endOf)).filter(function (t) { return t > Date.now(); }).sort(function (a, b) { return a - b; })[0];
    if (nx && nx - Date.now() < 864e5) startT = setTimeout(function () { if (tab === 'week' && shown === week) redrawWeek(); }, nx - Date.now() + 500);
    var saved = function (done, t) { if (tab === 'week' && shown) { var back = keep(null, done); renderWeek(); back(); } alert(t); };
    b.querySelector('#f-note').onsubmit = function (ev) { ev.preventDefault(); var f = ev.target;
      rpc('op_admin_notice', { p_key: KEY, p_notice: val(f, 'notice'), p_paused: val(f, 'paused') })
        .then(function (r) { ME.court.notice = r.notice; ME.court.paused = r.paused; saved('notef', '공지와 신청 막기를 저장했어요.'); }).catch(fail); };
    var fct = b.querySelector('#f-ct'), ctSave = function (reset) {
      var f = fct, kk = val(f, 'kakao').replace(/\/+$/, ''), ig = val(f, 'insta').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@/, '');
      if (kk && /^(open|pf)\.kakao\.com\//i.test(kk)) kk = 'https://' + kk;
      rpc('op_admin_contact', { p_key: KEY, p_phone: val(f, 'phone'), p_kakao: kk, p_insta: ig, p_reset: !!reset })
        .then(function (r) { ME.court.contact_phone = r.contact_phone; ME.court.contact_kakao = r.contact_kakao; ME.court.contact_insta = r.contact_insta; saved('ctf', '코트 연락처를 저장했어요.'); }).catch(fail); };
    fct.onsubmit = function (ev) { ev.preventDefault(); ctSave(false); };
    b.querySelector('#ct-reset').onclick = function () { if (confirm('사이트에 처음 적힌 연락처로 되돌릴까요?')) ctSave(true); };
    b.querySelectorAll('[data-wk]').forEach(function (x) { x.onclick = function () { week = +x.dataset.wk ? addDays(week, +x.dataset.wk) : monday(ME.today); drawWeek(); }; });
    b.querySelectorAll('.opa-s').forEach(function (card) {
      var sid = +card.dataset.sid, s = SESS.filter(function (x) { return x.session_id === sid; })[0], me = '[data-sid="' + sid + '"]';
      var bad = null, again = function () { var e = bad; bad = null; loadWeek(me, e && function () { gone(e); }); };
      // 누르는 사이 본인이 취소했거나 시간이 지나 취소된 신청: 명단을 새로 불러온 뒤 무슨 일인지 알려 준다
      var late = function (e) { if (e && /^(invalid|not_found)$/.test(e.code)) bad = e; else fail(e); };
      var gone = function () {
        var N = SESS.filter(function (x) { return x.session_id === sid; })[0], live = function (x) { return /^(hold|confirmed|waiting|attended|noshow)$/.test(x.status); };
        var L = s.signups.filter(function (o) { return live(o) && !(N && N.signups.some(function (x) { return x.id === o.id && live(x); })); }).map(function (o) { return o.nickname; });
        alert(L.length ? L.join(', ') + ' 님은 이미 취소된 신청이에요. 명단을 새로 불러왔어요.' : '그사이 바뀐 신청이 있어요. 명단을 새로 불러왔어요. 다시 확인해 주세요.');
      };
      card.querySelector('[data-edit]').onclick = function () { var f = card.querySelector('[data-editform]'); f.hidden = !f.hidden; };
      card.querySelector('[data-editform]').onsubmit = function (ev) { ev.preventDefault(); var f = ev.target, cap = num(val(f, 'cap'));
        if (cap < s.confirmed && !confirm('정원을 ' + cap + '명으로 줄이면 뒤 순서 확정자 ' + (s.confirmed - cap) + '명이 대기로 내려가요. 계속할까요?')) return;
        rpc('op_admin_session_save', { p_key: KEY, p_id: sid, p_date: val(f, 'date'), p_start: val(f, 'start'), p_end: endV(f), p_level: val(f, 'level'), p_capacity: cap, p_fee: num(val(f, 'fee')) }).then(function (r) { var w = monday(r.play_date); say = [sid, '바꾼 내용을 저장했어요.']; f.hidden = true; if (w === week) return again(); week = w; drawWeek(); }).catch(fail); };
      card.querySelectorAll('[data-status]').forEach(function (x) { x.onclick = function () {
        var to = x.dataset.status;
        if (to === 'cancelled' && !confirm(cancelAsk(s))) return;
        if (to === 'closed' && !confirm('이 모임의 새 신청을 막을까요? (기존 신청은 그대로)')) return;
        rpc('op_admin_session_status', { p_key: KEY, p_id: sid, p_status: to }).then(again).catch(fail); }; });
      card.querySelectorAll('[data-mark]').forEach(function (x) { x.onchange = function () {
        var on = x.checked, id = x.dataset.id, f = x.dataset.mark, o = on && /^(attended|noshow)$/.test(f) && card.querySelector('[data-id="' + id + '"][data-mark="' + (f === 'noshow' ? 'attended' : 'noshow') + '"]'); if (o) o.checked = false;   // 참석과 노쇼는 하나만
        // 여러 명을 연달아 체크해도 순서대로 저장하고, 다 끝난 뒤 한 번만 새로 그린다
        DR++; marks++; markQ = markQ.then(function () { return rpc('op_admin_signup_mark', { p_key: KEY, p_signup: +id, p_field: f, p_value: on }); }).catch(late).then(function () { if (!--marks) again(); }); }; });
      card.querySelectorAll('[data-remove]').forEach(function (x) { x.onclick = function () {
        if (!confirm('이 신청을 지울까요? (늦은 취소비 없이 취소로 바뀌고, 대기 1번이 확정돼요)')) return;
        rpc('op_admin_signup_mark', { p_key: KEY, p_signup: +x.dataset.remove, p_field: 'remove', p_value: true }).catch(late).then(again); }; });
      var af = card.querySelector('[data-addform]');
      if (af) af.onsubmit = function (ev) { ev.preventDefault(); var f = ev.target, nm = val(f, 'nick'), bt = f.querySelector('.btn'); if (bt.disabled) return; bt.disabled = true;
        rpc('op_admin_signup_add', { p_key: KEY, p_session: sid, p_nickname: val(f, 'nick'), p_gender: val(f, 'g'), p_level: val(f, 'lv'), p_dupr: num(val(f, 'dupr')), p_phone: val(f, 'phone') || null })
          .then(function (r) { say = [sid, nm + ' 님을 ' + (r && r.status === 'waiting' ? '대기로 ' : '') + '추가했어요. 이어서 더 넣을 수 있어요.']; f.reset(); again(); }).catch(function (e) { bt.disabled = false; fail(e); }); };
    });
  }

  // ----- 새 오픈플레이 열기: 달력에서 하는 날을 누르고, 고른 날만 열지 매주 열지 고른다 -----
  var markQ = Promise.resolve(), marks = 0;   // 체크 저장 줄, 아직 저장 중인 수
  var OP = null, wkMsg = '', TED = null, tplOpen = false;   // OP: 적던 값(다시 그려도 남는다), TED: 고치는 중인 매주 모임
  function opNew() { return { id: 'op', open: false, dates: [], rep: '', start: '', end: '', level: '올레벨', cap: String(ME.court.default_capacity), fee: ME.pay && ME.pay.fee_won != null ? String(ME.pay.fee_won) : '' }; }
  function firsts(L) { var W = {}; return L.slice().sort().filter(function (d) { var w = EV.dow(d); return W[w] ? false : (W[w] = 1); }); }   // 요일마다 첫 날짜
  function opSay() {
    if (OP.rep !== 'week') return OP.rep === 'once' ? '고른 날에만 열려요.' : '';
    var F = firsts(OP.dates); if (!F.length) return '달력에서 고른 날의 요일마다 매주 열려요.';
    return '매주 ' + F.map(EV.dow).sort().map(function (w) { return WD[w - 1]; }).join(', ') + '요일에 저절로 열려요. 첫 모임은 ' + EV.list(F) + '이고, 그만 열 때까지 계속돼요.';
  }
  function opFields(x) {
    var f = function (n, lab, at) { return '<label>' + lab + ' <input name="' + n + '" data-ek="' + n + '" value="' + esc(x[n]) + '" ' + at + '></label>'; };
    return '<div class="oea-2">' + '<label>시작 시간 ' + tSel('name="start" data-ek="start"', x.start) + '</label><label>끝나는 시간 ' + tSel('name="end" data-ek="end"', x.end, true, x.start) + '</label></div>' + f('level', '모임 레벨', 'maxlength="20"') +
      '<div class="oea-2">' + f('cap', '정원', 'inputmode="numeric" maxlength="3"') + f('fee', '참가비(원)', 'inputmode="numeric" maxlength="7" placeholder="예: 10000"') + '</div>';
  }
  function opForm() {
    if (!OP) OP = opNew();
    var c = function (v, s) { return '<button type="button" data-rep="' + v + '" aria-pressed="' + (OP.rep === v) + '">' + s + '</button>'; };
    return '<details class="opa-add" id="opa-new"' + (OP.open ? ' open' : '') + '><summary><span class="pl" aria-hidden="true">+</span>새 오픈플레이 열기</summary><form class="oea" id="f-op" data-step="op" novalidate>' +
      '<div><p class="oea-l">하는 날을 눌러 주세요</p><div id="op-cal">' + evCal(OP, 0) + '</div></div>' +
      '<div><p class="oea-l">매주 열까요?</p><div class="oea-c" data-f="rep">' + c('once', '고른 날만 열기') + c('week', '매주 열기') + '</div><p class="small" id="op-say" aria-live="polite">' + opSay() + '</p>' + opFields(OP) +
      '<p class="oea-end"><button class="btn">이대로 열기</button></p></div></form></details>';
  }
  function opBad(x) {   // [안내, 단계, 칸 이름]
    if (x.dates && !x.dates.length) return ['달력에서 하는 날을 눌러 주세요.', 'op', 'cal0'];
    if (x.dates && !x.rep) return ['고른 날만 열지, 매주 열지 골라 주세요.', 'op', 'rep'];
    if (!x.start) return ['시작 시간을 골라 주세요.', 'op', 'start'];
    if (!x.end) return ['끝나는 시간을 골라 주세요.', 'op', 'end'];
    if (x.end !== '00:00' && x.end <= x.start) return ['끝나는 시간이 시작 시간보다 늦어야 해요.', 'op', 'end'];
    if (!x.level.trim()) return ['모임 레벨을 써 주세요. 누구나 오면 "올레벨"이라고 써 주세요.', 'op', 'level'];
    if (!/^([1-9]\d?|100)$/.test(x.cap)) return ['정원은 1부터 100까지 숫자로 써 주세요.', 'op', 'cap'];
    if (x.fee !== '' && !(/^\d+$/.test(x.fee) && +x.fee <= 1000000)) return ['참가비는 숫자만 써 주세요. 예: 10000', 'op', 'fee'];
    return null;
  }
  function opEnd(x) { return x.end === '00:00' ? '24:00' : x.end; }
  function tplSave(id, x, wday, on, first) {
    var b = { p_key: KEY, p_id: id, p_weekday: wday, p_start: hm(x.start), p_end: opEnd(x), p_level: x.level.trim(), p_capacity: +x.cap, p_fee: num(x.fee), p_active: on };
    if (first) b.p_first = first;
    return rpc('op_admin_template_save', b);
  }
  function reload(msg) { return rpc('op_admin_me', { p_key: KEY }).then(function (j) { ME = j; wkMsg = msg; if (tab !== 'week') return; drawWeek(); body().scrollIntoView({ block: 'start' }); }); }
  function opSubmit(btn) {
    var x = OP, m = opBad(x); if (m) return evShowBad(m);
    var wk = x.rep === 'week', L = wk ? firsts(x.dates) : x.dates.slice().sort();
    var dup = L.filter(function (d) { return ME.templates.some(function (t) { return t.active && t.weekday === EV.dow(d) && hm(t.start_time) === x.start && (wk || !t.start_date || t.start_date <= d); }); });
    if (dup.length && !confirm('매주 ' + dup.map(function (d) { return WD[EV.dow(d) - 1]; }).filter(function (w, i, a) { return a.indexOf(w) === i; }).join(', ') + '요일 ' + x.start + '에 이미 여는 모임이 있어요. 하나 더 열까요?')) return;
    btn.disabled = true; var n = 0;
    L.reduce(function (p, d) { return p.then(function () {
      return wk ? tplSave(null, x, EV.dow(d), true, d) : rpc('op_admin_session_save', { p_key: KEY, p_id: null, p_date: d, p_start: x.start, p_end: opEnd(x), p_level: x.level.trim(), p_capacity: +x.cap, p_fee: num(x.fee) }); }).then(function () { n++; x.dates.splice(x.dates.indexOf(d), 1); }); }, Promise.resolve())
      .then(function () {
        var far = L[0] > addDays(ME.today, 14); if (!wk || !far) week = monday(L[0]); OP = opNew(); if (wk) tplOpen = true;
        return reload(wk ? '매주 여는 오픈플레이를 만들었어요. 첫 모임은 ' + EV.list(L) + '이에요. 신청 화면에는 2주 앞의 모임까지 보여요.' : '오픈플레이 ' + L.length + '개를 열었어요: ' + EV.list(L)); })
      .catch(function (e) { btn.disabled = false; if (n) { wkMsg = L.length + '개 가운데 ' + n + '개만 열었어요. 남은 날은 달력에 그대로 있으니 다시 눌러 주세요.'; drawWeek(); } fail(e); });
  }

  // ----- 매주 여는 오픈플레이 -----
  function tplName(t) { return WD[t.weekday - 1] + '요일 ' + hm(t.start_time) + '~' + hm(t.end_time); }
  function tplX(t) { return { start: hm(t.start_time), end: endI(t.end_time), level: t.level, cap: String(t.capacity), fee: t.fee_won == null ? '' : String(t.fee_won) }; }
  function tplBox() {
    var on = ME.templates.filter(function (t) { return t.active; }), off = ME.templates.filter(function (t) { return !t.active; }); if (!on.length && !off.length) return '';
    var li = function (t, btn) { return '<li><div><b>' + tplName(t) + '</b><span>' + esc(t.level) + ', 정원 ' + t.capacity + '명' + (t.fee_won == null ? '' : ', ' + won(t.fee_won)) + (t.active && t.start_date > ME.today ? ', ' + EV.day(t.start_date) + '부터' : '') + '</span></div>' + btn + '</li>'; };
    var b = function (a, t, s, c) { return '<button type="button" data-t="' + a + '" data-id="' + t.id + '"' + (c ? ' class="danger"' : '') + '>' + s + '</button>'; };
    return '<details class="opa-dt" id="opa-tpl"' + (tplOpen ? ' open' : '') + '><summary>매주 여는 오픈플레이 ' + on.length + '개</summary><ul class="opa-tl">' + on.map(function (t) {
      return li(t, '<p class="opa-btns">' + b('edit', t, '고치기') + b('stop', t, '그만 열기', 1) + '</p>') + (TED === t.id ? '<li class="ed"><form class="oea" id="f-tpl" data-keep="tpl' + t.id + '" data-step="op" novalidate><p class="small">앞으로 매주 모두 바뀌어요. 따로 고친 날은 그대로예요. 요일을 바꾸려면 그만 열고 새로 열어 주세요.</p>' + opFields(tplX(t)) + '<p class="oea-end"><button class="btn">고친 내용 저장</button><button type="button" class="btn ghost" data-t="no">그만두기</button></p></form></li>' : ''); }).join('') + '</ul>' +
      (off.length ? '<p class="small opa-tl0">그만 연 모임</p><ul class="opa-tl off">' + off.map(function (t) { return li(t, '<p class="opa-btns">' + b('again', t, '다시 열기') + '</p>'); }).join('') + '</ul>' : '') + '</details>';
  }
  function tplEdit(id) { TED = id; tplOpen = true; redrawWeek(); var f = document.getElementById('f-tpl'); if (f) f.scrollIntoView({ block: 'center' }); }
  function opWire(b) {
    var N = b.querySelector('#opa-new'), f = b.querySelector('#f-op'), T = b.querySelector('#opa-tpl');
    N.ontoggle = function () { OP.open = N.open; };
    f.oninput = function (ev) { var k = ev.target.name; if (k) OP[k] = ev.target.value; };
    f.onclick = function (ev) { var x = ev.target, q = x.closest('button'); if (!q) return; var v = q.dataset.v;
      if (q.dataset.rep) { OP.rep = q.dataset.rep; f.querySelectorAll('[data-rep]').forEach(function (z) { z.setAttribute('aria-pressed', String(z === q)); }); }
      else if (q.dataset.ea) {
        if (q.dataset.ea === 'mon') MO.op = evMon(MO.op, +v); else { var k = OP.dates.indexOf(v); if (k >= 0) OP.dates.splice(k, 1); else OP.dates.push(v); }
        f.querySelector('#op-cal').innerHTML = evCal(OP, 0); var z = f.querySelector('#op-cal [data-v="' + v + '"]'); if (z) z.focus({ preventScroll: true });
      } else return;
      f.querySelector('#op-say').textContent = opSay(); var er = f.querySelector('.oea-bad'); if (er) er.remove(); };
    f.onsubmit = function (ev) { ev.preventDefault(); opSubmit(f.querySelector('.oea-end .btn')); };
    b.querySelectorAll('[data-tedit]').forEach(function (x) { x.onclick = function () { tplEdit(+x.dataset.tedit); }; });
    if (!T) return;
    T.ontoggle = function () { tplOpen = T.open; };
    T.onclick = function (ev) { var q = ev.target.closest('[data-t]'); if (!q) return; var a = q.dataset.t, t = ME.templates.filter(function (y) { return y.id === +q.dataset.id; })[0];
      if (a === 'edit') return tplEdit(t.id);
      if (a === 'no') { TED = null; return redrawWeek(); }
      if (a === 'stop' && !confirm('매주 ' + tplName(t) + ' 오픈플레이를 그만 열까요? 이미 신청이 들어온 날은 그대로 남아요.')) return;
      TED = null; tplSave(t.id, tplX(t), t.weekday, a === 'again').then(function () { return reload(a === 'stop' ? '이제 매주 열리지 않아요.' : '다시 매주 열려요.'); }).catch(fail); };
    var g = b.querySelector('#f-tpl'); if (g) g.onsubmit = function (ev) { ev.preventDefault();
      var t = ME.templates.filter(function (y) { return y.id === TED; })[0], x = {}; ['start', 'end', 'level', 'cap', 'fee'].forEach(function (k) { x[k] = val(g, k); });
      var m = opBad(x); if (m) return evShowBad(m, g);
      if (+x.cap < t.capacity && !confirm('정원을 ' + t.capacity + '명에서 ' + x.cap + '명으로 줄이면, 넘치는 날은 뒤 순서 신청자가 대기로 바뀌어요. 저장할까요?')) return;
      tplSave(t.id, x, t.weekday, true).then(function () { TED = null; return reload('앞으로 매주 모두 바꿨어요.'); }).catch(fail); };
  }

  // ----- 통계 (최근 4주) -----
  function drawStats() {
    var from = addDays(monday(ME.today), -28), T = turn(); loading();
    rpc('op_admin_sessions', { p_key: KEY, p_from: from, p_days: 28 }).then(T(function (a) {
      var G = {}, tot = { n: 0, full: 0, empty: 0, ppl: 0 };
      a.filter(function (s) { return s.status !== 'cancelled'; }).forEach(function (s) {
        var k = wd(s.play_date) + ' ' + hm(s.start_time) + '-' + hm(s.end_time) + ' ' + s.level;
        var o = G[k] = G[k] || { n: 0, ppl: 0, full: 0, empty: 0, cap: 0 };
        o.n++; o.ppl += s.confirmed; o.cap += s.capacity; if (s.confirmed >= s.capacity) o.full++; if (!s.confirmed) o.empty++;
        tot.n++; tot.ppl += s.confirmed; if (s.confirmed >= s.capacity) tot.full++; if (!s.confirmed) tot.empty++;
      });
      body().innerHTML = '<p>' + md(from) + ' ~ ' + md(addDays(from, 27)) + ': 모임 ' + tot.n + '개, 평균 ' + (tot.n ? (tot.ppl / tot.n).toFixed(1) : 0) + '명, 마감 ' + tot.full + '개, 신청 없던 모임 ' + tot.empty + '개 (코트 사정으로 취소한 모임 제외)</p>' +
        '<div class="opa-tw"><table class="opa-t"><thead><tr><th>모임</th><th>횟수</th><th>평균 인원</th><th>평균 정원</th><th>마감</th><th>신청 없음</th></tr></thead><tbody>' +
        Object.keys(G).sort().map(function (k) { var o = G[k]; return '<tr><td class="k">' + esc(k) + '</td><td data-l="횟수">' + o.n + '</td><td data-l="평균 인원">' + (o.ppl / o.n).toFixed(1) + '</td><td data-l="평균 정원">' + (o.cap / o.n).toFixed(0) + '</td><td data-l="마감">' + o.full + '</td><td data-l="신청 없음">' + o.empty + '</td></tr>'; }).join('') + '</tbody></table></div>';
    })).catch(T(loadFail));
  }

  // ----- 설정 (대표만) -----
  function setDirty() {   // 고치고 저장하지 않은 양식
    return [['f-pay', '참가비 계좌'], ['f-set', '모집 설정']].filter(function (q) { var f = document.getElementById(q[0]);
      return f && [].some.call(f.querySelectorAll('input'), function (x) { return x.type === 'checkbox' || x.type === 'radio' ? x.checked !== x.defaultChecked : x.value !== x.defaultValue; }); }).map(function (q) { return q[1]; });
  }
  function drawSet() {
    var c = ME.court, p = ME.pay || {}, hold = /^(link|account_hold|link_account)$/.test(c.pay_mode), ao = acctOnly();
    body().innerHTML = '<div class="opa-set"><section><h3>참가비 계좌</h3><p class="small">' + (ao ? '확정된 사람과 입금 대기 중인 사람에게만 보여요.' : '확정된 사람(결제 대기에서 계좌 입금을 받으면 결제 대기 중인 사람도)에게만 보여요. 결제 대기 방법이 결제 링크뿐이면 보이지 않아요.') + ' 비워 두면 신청한 분에게 "참가비 내는 방법은 코트에 문의해 주세요"라고 나와요. 이벤트 계좌는 이벤트마다 따로 저장돼요. 여기서 계좌를 바꾸면 이미 올린 이벤트의 계좌도 "이벤트"에서 고쳐 주세요.</p>' +
      '<form class="opa-f col" id="f-pay"><label>은행 <input name="bank" maxlength="30" value="' + esc(p.bank) + '"></label>' +
      '<label>계좌번호 (숫자와 -) <input name="acct" maxlength="40" inputmode="numeric" value="' + esc(p.account) + '"></label>' +
      '<label>예금주 <input name="holder" maxlength="30" value="' + esc(p.holder) + '"></label>' +
      '<label>기본 참가비(원), 참가비를 비워 둔 모임에만 보여요 <input type="number" name="fee" min="0" step="1000" value="' + esc(p.fee_won == null ? '' : p.fee_won) + '"></label>' +
      '<label>안내 한 줄 <input name="note" maxlength="100" value="' + esc(p.note || '입금자명은 신청한 이름으로 해 주세요') + '"></label>' +
      '<button class="btn sm">계좌 저장</button></form></section>' +
      '<section><h3>모집 설정</h3><form class="opa-f col" id="f-set">' +
      '<label>새 모임 기본 정원 <input type="number" name="cap" min="1" max="100" value="' + c.default_capacity + '"></label>' +
      '<label>최소 인원 (0이면 표시 안 함) <input type="number" name="min" min="0" max="100" value="' + c.min_players + '"></label>' +
      '<fieldset class="opa-fs"><legend>결제 방식</legend>' +
      '<label class="ck"><input type="radio" name="pconf" value="hold"' + (hold ? ' checked' : '') + '> ' + (ao ? '입금 대기: 신청하면 자리를 잡아 두고, 계좌 입금 후 "입금했어요" 누른 순으로 확정' : '결제 대기: 신청하면 자리를 잡아 두고, 결제 후 "결제했어요" 누른 순으로 확정') + '</label>' +
      (ao ? '' : '<p class="small">결제 대기로 받을 방법 (여러 개 골라도 돼요. 둘 다 고르면 신청자 화면에 결제 링크 버튼이 먼저, 계좌가 그 아래 보여요)</p>' +
      '<label class="ck"><input type="checkbox" name="pm_link"' + (/^link/.test(c.pay_mode) ? ' checked' : '') + '> 결제 링크 (네이버 예약 등)</label>' +
      '<label>결제 링크 (https://로 시작) <input name="plink" maxlength="300" inputmode="url" value="' + esc(c.pay_link) + '"></label>' +
      '<label class="ck"><input type="checkbox" name="pm_acct"' + (/account_hold|link_account/.test(c.pay_mode) ? ' checked' : '') + '> 계좌 입금 (위 참가비 계좌)</label>') +
      '<label>' + (ao ? '입금' : '결제') + ' 대기 시간(분), 신청 직후 <input type="number" name="hold" min="5" max="1440" value="' + c.hold_minutes + '"></label>' +
      '<label>' + (ao ? '입금' : '결제') + ' 대기 시간(분), 대기에서 올라온 사람 <input type="number" name="promote" min="5" max="1440" value="' + c.promote_minutes + '"></label>' +
      '<label class="ck"><input type="radio" name="pconf" value="now"' + (!hold ? ' checked' : '') + '> 계좌 안내만: 신청하면 바로 확정</label></fieldset>' +
      '<fieldset class="opa-fs"><legend>취소 규칙</legend>' +
      '<label class="ck"><input type="radio" name="cmode" value="day_before"' + (c.cancel_mode === 'day_before' ? ' checked' : '') + '> 이용 전날 23:59까지 무료, 이용 당일 취소 불가</label>' +
      '<label class="ck"><input type="radio" name="cmode" value="hours"' + (c.cancel_mode !== 'day_before' ? ' checked' : '') + '> 시작 몇 시간 전까지 무료, 그 뒤는 늦은 취소비</label>' +
      '<label>무료 취소 마감 (시작 몇 시간 전) <input type="number" name="hours" min="0" max="72" value="' + c.cancel_hours + '"></label>' +
      '<label>늦은 취소비(원) <input type="number" name="late" min="0" max="100000" step="1000" value="' + c.late_fee_won + '"></label></fieldset>' +
      '<label class="ck"><input type="checkbox" name="names"' + (c.show_names ? ' checked' : '') + '> 이름 공개 (홍*동처럼 가려서)</label>' +
      '<button class="btn sm">모집 설정 저장</button></form></section></div>';
    // 저장해도 다시 그리지 않음: 다른 칸에 고쳐 둔 값이 남고, 아직 저장 안 한 칸은 알려 줌
    var saved = function (f, j) { ME = j; if (!document.body.contains(f)) return;
      f.querySelectorAll('input').forEach(function (x) { if (x.type === 'checkbox' || x.type === 'radio') x.defaultChecked = x.checked; else x.defaultValue = x.value; });
      var L = setDirty();
      alert('저장했어요.' + (L.length ? ' 아직 저장하지 않은 변경이 있어요: ' + L.join(', ') : '')); };
    document.getElementById('f-set').onsubmit = function (ev) { ev.preventDefault(); var f = ev.target;
      var ph = (f.querySelector('[name=pconf]:checked') || {}).value === 'hold', pl = !ao && val(f, 'pm_link'), pa = ao || val(f, 'pm_acct');
      if (ph && !pl && !pa) { alert('결제 대기로 받을 방법을 하나 이상 골라 주세요.'); return; }
      if (ph && pl && !/^https:\/\/\S+$/.test(val(f, 'plink'))) { alert('결제 링크 주소를 https://로 시작하게 넣어 주세요.'); return; }
      var pmode = !ph ? 'account' : pl && pa ? 'link_account' : pl ? 'link' : 'account_hold';
      rpc('op_admin_settings', { p_key: KEY, p_cancel_hours: num(val(f, 'hours')), p_late_fee: num(val(f, 'late')), p_default_capacity: num(val(f, 'cap')), p_min_players: num(val(f, 'min')), p_show_names: val(f, 'names'),
        p_cancel_mode: (f.querySelector('[name=cmode]:checked') || {}).value, p_pay_mode: pmode, p_pay_link: ao ? '' : val(f, 'plink'),
        p_hold_minutes: num(val(f, 'hold')), p_promote_minutes: num(val(f, 'promote')) })
        .then(function () { return rpc('op_admin_me', { p_key: KEY }); }).then(function (j) { saved(f, j); }).catch(fail); };
    document.getElementById('f-pay').onsubmit = function (ev) { ev.preventDefault(); var f = ev.target;
      rpc('op_admin_pay_save', { p_key: KEY, p_bank: val(f, 'bank'), p_account: val(f, 'acct'), p_holder: val(f, 'holder'), p_fee: num(val(f, 'fee')), p_note: val(f, 'note') })
        .then(function () { return rpc('op_admin_me', { p_key: KEY }); }).then(function (j) { saved(f, j); }).catch(fail); };
  }

  // ----- 관리자 (대표만) -----
  var ONCE = '';   // 방금 만든 관리 링크: 한 번만 보여 주므로, 만드는 사이 다른 탭에 있어도 이 탭으로 와서 보여 준다
  function drawAdmins() {
    var T = turn(); if (!body().querySelector('#f-add')) loading();
    rpc('op_admin_admins', { p_key: KEY }).then(T(function (a) {
      var once = ONCE; ONCE = '';
      body().innerHTML = once + '<p class="small">관리자는 오픈플레이와 이벤트만, 설정은 대표만 바꿀 수 있어요. 회수한 링크는 바로 막혀요.</p>' +
        '<div class="opa-tw"><table class="opa-t"><thead><tr><th>이름</th><th>역할</th><th>만든 사람</th><th>만든 날</th><th>상태</th><th></th></tr></thead><tbody>' +
        a.map(function (x) { return '<tr class="' + (x.revoked_at ? 'off' : '') + '"><td class="k">' + esc(x.name) + (x.me ? ' (나)' : '') + '</td><td>' + (x.role === 'owner' ? '대표' : '관리자') + '</td><td data-l="만든 사람">' + esc(x.created_by) + '</td><td data-l="만든 날">' + kst(x.created_at) + '</td><td>' + (x.revoked_at ? '회수 ' + kst(x.revoked_at) : '사용 중') + '</td><td class="act">' +
          (!x.revoked_at && x.role === 'staff' ? '<button type="button" data-rv="' + x.id + '">회수</button> <button type="button" data-tf="' + x.id + '">대표 넘기기</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<h3>관리자 추가</h3><form class="opa-f" id="f-add"><label>이름 (예: 방장 민수) <input name="name" maxlength="30" required></label><button class="btn sm">추가하고 링크 만들기</button></form>';
      document.getElementById('f-add').onsubmit = function (ev) { ev.preventDefault(); var bt = ev.target.querySelector('.btn'); if (bt.disabled) return; bt.disabled = true;
        rpc('op_admin_admin_add', { p_key: KEY, p_name: val(ev.target, 'name') }).then(function (r) { ONCE = oneTimeLink(r.name + '님 관리 링크', r.key, 'admin.html'); if (tab === 'admins') return drawAdmins(); tab = 'admins'; draw(); }).catch(function (e) { bt.disabled = false; fail(e); }); };
      body().querySelectorAll('[data-rv]').forEach(function (b) { b.onclick = function () { if (!confirm('이 관리자의 링크를 회수할까요? 바로 막혀요.')) return;
        rpc('op_admin_admin_revoke', { p_key: KEY, p_admin: +b.dataset.rv }).then(function () { if (tab === 'admins') drawAdmins(); }).catch(fail); }; });
      body().querySelectorAll('[data-tf]').forEach(function (b) { b.onclick = function () { if (!confirm('대표 관리자를 이 사람에게 넘길까요? 나는 관리자 역할이 되고, 설정, 관리자, 수정 기록 탭을 못 봐요.')) return;
        rpc('op_admin_owner_transfer', { p_key: KEY, p_admin: +b.dataset.tf }).then(function () { tab = 'week'; adminInit(); }).catch(fail); }; });
    })).catch(T(loadFail));
  }

  // ----- 이벤트 (2026-12-30): 제목, 설명, 날짜, 신청 방법을 자유롭게 정해 올린다. 데이터베이스는 supabase/events.sql, 카드 모양은 event.js -----
  var EV = window.EV, EVS = [], ED = null, ED0 = '', evMsg = '', evAt = 0;   // evAt: 안내를 넣을 이벤트 (0이면 맨 위)
  var KINDS = ['무료 강습', '원데이 클래스', '번개 모임', '교류전'];   // 이 밖의 종류는 '직접 입력'으로 2~12자
  function evDirty() { return !!ED && JSON.stringify(ED) !== ED0; }
  function evLeave() { if (evDirty() && !confirm('아직 저장하지 않은 이벤트가 있어요. 저장하지 않고 나갈까요?')) return false; ED = null; return true; }
  window.addEventListener('beforeunload', function (ev) { if (evDirty() || (tab === 'set' && setDirty().length)) { ev.preventDefault(); ev.returnValue = ''; } });
  function evTop() { body().scrollIntoView({ block: 'start' }); }
  function drawEvents(at) {   // at: 그 이벤트 카드 자리에서 다시 그린다
    if (tab !== 'ev') return;
    var T = turn(), same = typeof at === 'string' && body().querySelector(at); if (!same) loading();
    rpc('op_admin_events', { p_key: KEY }).then(T(function (a) { var back = same && keep(at); EVS = a; fresh = Date.now(); renderEvents(); if (back) back(); })).catch(T(same ? fail : loadFail));
  }
  function evNew() { var P = ME.pay || {}; return {   // 설정에 저장한 계좌가 있으면 미리 넣는다 (대표에게만 온다)
      id: null, title: '', kind: '', own: false, body: '', days: [evDay(1)], how: '', url: '', steps: '', capacity: '', free: true, fee: '', bank: P.bank || '', account: P.account || '', holder: P.holder || '' }; }
  function evDay(id) { return { id: id, dates: [], tba: false, s: '', e: '' }; }
  function evEdit(v) {
    return { id: v.id, title: v.title, kind: v.kind, own: KINDS.indexOf(v.kind) < 0, body: v.body, how: v.how, url: v.url, steps: v.steps, capacity: v.capacity == null ? '' : String(v.capacity), free: !v.fee_won, fee: v.fee_won ? String(v.fee_won) : '', bank: v.bank || '', account: v.account || '', holder: v.holder || '',
      days: v.days.map(function (x) { return { id: x.id, dates: x.dates.slice(), tba: !x.s, s: x.s || '', e: x.e ? endI(x.e) : '' }; }) };
  }
  function evUrl(u) {   // @아이디, www.로 시작하거나 뒤에 /가 있는 주소도 받는다. 점이 든 인스타 아이디(@ 없음)를 홈페이지 주소로 바꾸지 않는다
    u = String(u || '').trim(); if (!u) return '';
    if (/^@[A-Za-z0-9_.]{1,30}$/.test(u)) return 'https://www.instagram.com/' + u.slice(1) + '/';
    if (/^http:\/\//i.test(u)) return u.replace(/^http/i, 'https');
    return /^https:\/\//i.test(u) ? u : /^(www\.[^\s\/:@]+|[^\s\/:@]+\.[a-z]{2,}\/)/i.test(u) ? 'https://' + u : u;
  }
  function evAcct(d) { return !d.free && d.how === 'site'; }   // 계좌는 사이트에서 신청받고 참가비가 있을 때만: 누가 신청했는지 알아야 그 사람에게만 보여 줄 수 있다
  function evOut(d) {   // 화면 값 -> 저장할 값
    var ac = evAcct(d); return { bank: ac ? d.bank.trim() : '', account: ac ? d.account.trim() : '', holder: ac ? d.holder.trim() : '',
      title: d.title.trim(), kind: d.kind.trim().replace(/\s+/g, ' '), body: d.body.trim(), how: d.how, url: d.how === 'link' ? evUrl(d.url) : '', steps: d.how === 'link' ? d.steps.trim() : '', who: '', cap_per: d.how === 'site' ? 'each' : 'all',
      capacity: num(d.capacity), fee_won: d.free ? 0 : num(d.fee) || 0,
      days: d.days.map(function (x) { return { id: x.id, dates: x.dates.slice().sort(), s: x.tba || !x.s ? null : x.s, e: x.tba || !x.e ? null : x.e === '00:00' ? '24:00' : x.e }; }) };
  }
  function evBad(d) {   // [안내, 단계, 칸 이름]
    if (!d.title.trim()) return ['제목을 써 주세요.', 1, 'title'];
    if (d.own && d.kind.trim().length < 2) return ['종류를 2~12자로 써 주세요.', 1, 'kind'];
    if (!d.kind) return ['종류를 골라 주세요. 맞는 것이 없으면 "직접 입력"을 눌러 주세요.', 1, 'kinds'];
    if (d.capacity.trim() && !/^([1-9]\d?|[1-4]\d\d|500)$/.test(d.capacity.trim())) return ['정원은 1부터 500까지 숫자로 써 주세요.', 1, 'capacity'];
    for (var i = 0; i < d.days.length; i++) {
      var x = d.days[i], nm = d.days.length > 1 ? '일정 ' + (i + 1) + ': ' : '';
      if (!x.dates.length) return [nm + '달력에서 하는 날을 눌러 주세요.', 2, 'cal' + i];
      if (!x.tba && !x.s) return [nm + '시작 시간을 골라 주세요. 아직 모르면 "나중에 알려 줄게요"를 눌러 주세요.', 2, 's' + i];
      if (!x.tba && !x.e) return [nm + '끝나는 시간을 골라 주세요.', 2, 'e' + i];
      if (!x.tba && x.e !== '00:00' && x.e <= x.s) return [nm + '끝나는 시간이 시작 시간보다 늦어야 해요.', 2, 'e' + i];
    }
    if (!d.how) return ['신청을 어디서 받을지 골라 주세요.', 3, 'how'];
    if (d.how === 'link' && /^(?!www\.)[A-Za-z0-9_.]{1,30}$/i.test(d.url.trim())) return ['인스타 아이디는 앞에 @를 붙여 주세요 (예: @pickle.lab.korea). 홈페이지 주소면 https://부터 써 주세요.', 3, 'url'];
    if (d.how === 'link' && !/^https:\/\/[^\s\/@"'<>\\]+\.[^\s"'<>\\]+$/i.test(evUrl(d.url))) return [d.url.trim() ? '주소를 다시 확인해 주세요. 인스타나 카톡에서 "링크 복사"를 눌러 그대로 붙여 넣으면 돼요.' : '신청받을 곳의 주소를 붙여 넣어 주세요.', 3, 'url'];
    if (d.how === 'site' && !d.capacity.trim()) return ['정원을 숫자로 써 주세요. pickle_lab에서 신청을 받으려면 필요해요.', 1, 'capacity'];
    if (!d.free && !(/^\d+$/.test(d.fee) && +d.fee > 0 && +d.fee <= 1000000)) return ['참가비를 숫자로 써 주세요. 무료면 "무료"를 눌러 주세요.', 4, 'fee'];
    if (evAcct(d) && (d.bank.trim() || d.account.trim() || d.holder.trim())) {
      if (!d.bank.trim()) return ['은행 이름을 써 주세요. 현장에서 받으면 은행, 계좌번호, 예금주를 모두 비워 주세요.', 4, 'bank'];
      if (!d.account.trim()) return ['계좌번호를 써 주세요. 현장에서 받으면 은행, 계좌번호, 예금주를 모두 비워 주세요.', 4, 'account'];
      if (!/^[0-9 -]+$/.test(d.account.trim()) || d.account.replace(/\D/g, '').length < 6) return ['계좌번호를 다시 확인해 주세요. 숫자와 줄표(-)만 쓸 수 있어요.', 4, 'account'];
      if (!d.holder.trim()) return ['예금주를 써 주세요. 보내는 분이 이름을 확인할 수 있어야 해요.', 4, 'holder'];
    }
    if (!d.free && /무료/.test(d.kind)) return ['종류가 "' + d.kind.trim() + '"인데 참가비가 있어요. 둘 중 하나를 바꿔 주세요.', 4, 'fee'];
    return null;
  }
  var evBtn = function (a, i, v, on, txt) { return '<button type="button" data-ea="' + a + '" data-i="' + i + '" data-v="' + v + '" aria-pressed="' + !!on + '">' + txt + '</button>'; };
  var MO = {};   // 일정마다 달력에 펼친 달 (일정 id -> '2027-01')
  function evMon(m, n) { var y = +m.slice(0, 4), k = +m.slice(5, 7) - 1 + n; y += Math.floor(k / 12); k = (k % 12 + 12) % 12; return y + '-' + (k < 9 ? '0' : '') + (k + 1); }
  function evCal(x, i) {   // 하는 날을 눌러서 고르고, 다시 누르면 빠진다
    var late = plus6m(ME.today), first = x.dates.slice().sort()[0], m = MO[x.id] || (first && first > ME.today ? first : ME.today).slice(0, 7); MO[x.id] = m;
    var y = +m.slice(0, 4), k = +m.slice(5, 7), n = new Date(Date.UTC(y, k, 0)).getUTCDate(), pad = EV.dow(m + '-01') % 7, h = '';
    for (var d = 1; d <= n; d++) { var t = m + '-' + (d < 10 ? '0' : '') + d, on = x.dates.indexOf(t) >= 0, off = t < ME.today || t > late;
      h += '<button type="button" data-ea="day" data-i="' + i + '" data-v="' + t + '" aria-pressed="' + on + '" aria-label="' + EV.day(t) + '"' + (d === 1 ? ' style="grid-column-start:' + (pad + 1) + '"' : '') + (off ? ' disabled' : '') + '>' + d + '</button>'; }
    var go = function (v, t, ok) { return '<button type="button" data-ea="mon" data-i="' + i + '" data-v="' + v + '" aria-label="' + t + '"' + (ok ? '' : ' disabled') + '>' + (v < 0 ? '&lt;' : '&gt;') + '</button>'; };
    return '<div class="oea-cal" data-f="cal' + i + '"><p class="oea-m">' + go(-1, '이전 달', m > ME.today.slice(0, 7)) + '<b aria-live="polite">' + y + '년 ' + k + '월</b>' + go(1, '다음 달', m < late.slice(0, 7)) + '</p>' +
      '<div class="oea-g7"><span>' + ['일', '월', '화', '수', '목', '금', '토'].join('</span><span>') + '</span></div><div class="oea-g7">' + h + '</div>' +
      '<p class="oea-sum">' + (x.dates.length ? '<b>고른 날 ' + x.dates.length + '번</b> ' + esc(EV.list(EV.dates(x))) : '아직 고른 날이 없어요.') + '</p></div>';
  }
  function evDayForm(x, i, n) {
    return '<div class="oea-d">' + (n > 1 ? '<p class="oea-h"><b>일정 ' + (i + 1) + '</b><button type="button" class="lnk" data-ea="dayx" data-i="' + i + '">이 일정 빼기</button></p>' : '') +
      '<p class="oea-l">하는 날을 모두 눌러 주세요</p>' + evCal(x, i) +
      '<p class="oea-l">몇 시에 해요?</p><div class="oea-c">' + evBtn('tba', i, '', !x.tba, '시간을 정했어요') + evBtn('tba', i, '1', x.tba, '나중에 알려 줄게요') + '</div>' +
      (x.tba ? '<p class="small">사이트에는 "시간은 따로 안내"라고 나와요.</p>' : '<div class="oea-2"><label>시작 ' + tSel('data-ek="s" data-i="' + i + '"', x.s) + '</label><label>끝 ' + tSel('data-ek="e" data-i="' + i + '"', x.e, true, x.s) + '</label></div>') + '</div>';
  }
  function evMany() { return ED.days.reduce(function (a, x) { return a + x.dates.length; }, 0) > 1; }
  // 방문자가 보게 될 모습: 첫 화면의 칸(event-home.js)과 코트 페이지의 카드(event.js). 고치는 중이면 이미 받은 신청 수로 남은 자리를 센다
  function evPreview() {
    var o = evOut(ED), old = ED.id && EVS.filter(function (v) { return v.id === ED.id; })[0], T = window.EV_T, S = [], name = T.names[ME.court.court_id];
    o.days.forEach(function (x, i) { x.need = !ED.days[i].tba && !(x.s && x.e);
      x.dates.forEach(function (d) { if (Date.parse(d + 'T' + (x.s || '23:59') + ':00+09:00') > Date.now()) S.push({ date: d, s: x.s, e: x.e, need: x.need, n: old ? old.signups.filter(function (g) { return g.day === x.id && g.date === d; }).length : 0 }); }); });
    S.sort(function (a, b) { return (a.date + (a.s || '99')).localeCompare(b.date + (b.s || '99')); }); o.slots = S;
    var any = o.days.some(function (x) { return x.dates.length; }), site = o.how === 'site', d = site && !o.capacity ? S : EVH.days(o), h = '';
    if (!o.title || !o.kind || !any) h = '<p class="ev-hint">내용을 쓰면 여기에 바로 나와요. 흐린 글자는 아직 안 쓴 칸이에요.</p>';
    if (name) h += '<p class="oea-l">첫 화면에서는</p>' + (old && old.status !== 'open' ? '<p class="small">신청을 마감했거나 숨긴 이벤트는 첫 화면에 안 나와요.</p>' : any && !d.length ? '<p class="small">고른 날이 모두 지났거나 자리가 다 차서 첫 화면에는 안 나와요.</p>' :
      '<div class="ev-home">' + EVH.box(o, d, { T: T, ko: true, name: name, day: function (x) { return +x.slice(5, 7) + '/' + +x.slice(8) + '(' + EV.WK[EV.dow(x) - 1] + ')'; } }) + '</div><p class="small">코트마다 가장 가까운 이벤트가 날마다 돌아가며 하나씩 나와요. 작은 휴대폰에서는 제목 대신 종류가 나와요.</p>');
    return h + '<p class="oea-l">코트 페이지에서는</p>' + EV.card(o, { pre: 1, act: site ? (o.capacity && S.length ? EV.seats(S, o.capacity) : '') + '<span class="btn oe-go" aria-hidden="true">신청하기</span>' : '' }) +
      (o.account ? '<p class="oea-l">신청한 분에게만 이렇게 보여요</p>' + EV.pay(o, o.fee_won, 1).replace(/<button.*?<\/button>/, '') : '');
  }
  function evForm() {
    var d = ED, old = d.id && EVS.filter(function (v) { return v.id === d.id; })[0], n = old ? old.signups.filter(function (g) { return g.date >= ME.today; }).length : 0;
    var how = function (v, t, s) { return '<label class="oea-r' + (d.how === v ? ' on' : '') + '"><input type="radio" name="how" data-ek="how" value="' + v + '"' + (d.how === v ? ' checked' : '') + '><span><b>' + t + '</b><small>' + s + '</small></span></label>'; };
    var step = function (k, t, h) { return '<fieldset data-step="' + k + '"><legend>' + k + '. ' + t + '</legend>' + h + '</fieldset>'; };
    return '<form class="oea" id="f-ev" novalidate><h2>' + (d.id ? '이벤트 고치기' : '새 이벤트 만들기') + '</h2><div class="ev-l">' +
      (n ? '<p class="warn">이미 ' + n + '명이 신청했어요. 날짜, 시간, 참가비, 계좌를 바꾸면 신청한 분에게 직접 알려 주세요. 사이트가 알림을 보내지 않아요.</p>' : '') +
      step(1, '어떤 이벤트예요?', '<label>제목 <input data-ek="title" maxlength="40" value="' + esc(d.title) + '" placeholder="예: 신년 맞이 무료 강습"></label><p class="oea-l">종류</p><div class="oea-c" data-f="kinds">' + KINDS.map(function (k) { return evBtn('kind', 0, k, !d.own && d.kind === k, k); }).join('') + evBtn('own', 0, 1, d.own, '직접 입력') + '</div>' +
        (d.own ? '<label>종류 이름 <small>(12자까지)</small><input data-ek="kind" maxlength="12" value="' + esc(d.kind) + '" placeholder="예: 패들 시타회"></label>' : '') +
        '<label>정원 <small>(명' + (d.how === 'site' ? '' : ', 안 써도 돼요') + ')</small><input data-ek="capacity" inputmode="numeric" maxlength="3" value="' + esc(d.capacity) + '" placeholder="예: 4"></label>' +
        '<label>설명 <small>(안 써도 돼요, 500자까지)</small><textarea data-ek="body" maxlength="500" rows="5" placeholder="예: 처음이어도 괜찮아요. 운동화만 신고 오세요.">' + esc(d.body) + '</textarea>' + evCount('body', d.body, 500) + '</label>') +
      step(2, '언제 해요?', d.days.map(function (x, i) { return evDayForm(x, i, d.days.length); }).join('') + (d.days.length < 10 ? '<button type="button" class="oea-add" data-ea="dayadd">+ 시간이 다른 날 더 넣기<small>예: 금요일은 16시, 일요일은 다른 시간에 할 때</small></button>' : '')) +
      step(3, '신청은 어디서 받아요?', '<div data-f="how">' + how('link', '인스타, 카톡 등 다른 곳에서', '사이트의 신청 버튼을 누르면 그곳으로 가요. 댓글이나 추첨으로 뽑을 때 골라 주세요.') + how('site', 'pickle_lab에서 신청받기', '이름과 전화번호를 받아요. 먼저 신청한 분부터 자리가 차고, 명단은 이 화면에 나와요.' + (evMany() ? ' 날짜가 여러 개라서 날짜마다 정원까지 받아요.' : '')) + '</div>' +
        (d.how === 'link' ? '<label>신청받을 곳 주소 <input type="url" data-ek="url" inputmode="url" autocapitalize="off" maxlength="300" value="' + esc(d.url) + '" placeholder="게시글 주소 또는 @아이디"></label><p class="small">인스타는 이벤트 게시글에서 "링크 복사"를 눌러 붙여 넣거나, @를 붙여 아이디를 써 주세요. @아이디를 쓰면 게시글이 아니라 계정 첫 화면으로 가요.<br>카톡은 채팅방에서 "링크 복사"를 눌러 붙여 넣어 주세요.</p>' +
          '<label>신청 방법 안내 <small>(안 써도 돼요, 300자까지)</small><textarea data-ek="steps" maxlength="300" rows="3" placeholder="예: 계정을 팔로우하고 이벤트 글에 댓글을 남겨 주세요.">' + esc(d.steps) + '</textarea>' + evCount('steps', d.steps, 300) + '</label>' : '')) +
      step(4, '참가비',
        '<div class="oea-c">' + evBtn('free', 0, '1', d.free, '무료') + evBtn('free', 0, '', !d.free, '참가비 있음') + '</div>' +
        (d.free ? '' : '<label>한 사람 참가비(원) <input data-ek="fee" inputmode="numeric" maxlength="7" value="' + esc(d.fee) + '" placeholder="예: 10000"></label>' + (d.how === 'link' ? '<p class="small">신청을 다른 곳에서 받으면 계좌는 그곳에서 신청한 분에게 직접 알려 주세요. 이 사이트에 쓰면 아무나 볼 수 있어요.</p>' :
          '<p class="oea-l">참가비 받을 계좌 <small>(현장에서 받으면 비워 두세요)</small></p><div class="oea-2"><label>은행 <input data-ek="bank" maxlength="30" autocomplete="off" value="' + esc(d.bank) + '" placeholder="예: 국민은행"></label><label>예금주 <input data-ek="holder" maxlength="30" autocomplete="off" value="' + esc(d.holder) + '"></label></div>' +
          '<label>계좌번호 <input data-ek="account" inputmode="numeric" maxlength="40" autocomplete="off" value="' + esc(d.account) + '"></label>' +
          '<p class="small">' + (!d.id && ME.pay && ME.pay.account ? '설정에 저장한 계좌를 미리 넣었어요. 여기서 바꾸면 이 이벤트에만 적용돼요. ' : '') + '계좌는 신청한 분에게만 보여요.</p>'))) +
      '</div><div class="ev-r">' + step(5, '이렇게 보여요', '<div id="ev-pre">' + evPreview() + '</div>') + '</div>' +
      '<p class="oea-end"><button class="btn">' + (d.id ? '고친 내용 저장' : '사이트에 올리기') + '</button><button type="button" class="btn ghost" data-ea="cancel">그만두기</button></p></form>';
  }
  function evRoster(v) {   // 사이트에서 받은 신청: 날짜마다 나눠서
    if (v.how !== 'site') return '';
    var G = []; v.days.forEach(function (x) { EV.dates(x).forEach(function (d) { G.push({ day: x.id, date: d, s: x.s, e: x.e, L: v.signups.filter(function (q) { return q.day === x.id && q.date === d; }) }); }); });
    G.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.s) < String(b.s) ? -1 : 1; });
    G = G.filter(function (q) { return q.L.length || q.date >= ME.today; });
    return G.map(function (q) { var t = EV.day(q.date) + ' ' + EV.time(q);
      return '<details class="opa-dt oea-g" data-keep="ev' + v.id + '-' + q.day + '-' + q.date + '"' + (q.L.length ? ' open' : '') + '><summary>' + esc(t) + ' <small>' + q.L.length + '/' + v.capacity + '명</small></summary>' + (q.L.length ? '<ol>' + q.L.map(function (p) { return '<li><b>' + esc(p.name) + '</b> ' + ph(p.phone) + '<button type="button" class="lnk" data-ea="rm" data-v="' + p.id + '" data-n="' + esc(p.name) + '">지우기</button></li>'; }).join('') + '</ol>' +
        '<button type="button" class="btn sm ghost" data-copytext="' + esc(v.title + ' ' + t + ' (' + q.L.length + '명): ' + q.L.map(function (p, k) { return (k + 1) + '. ' + p.name; }).join(', ')) + '">이름만 복사</button>' : '<p class="small">아직 신청이 없어요.</p>') + '</details>'; }).join('');
  }
  function evCard(v) {
    var st = v.blocked ? ['cancelled', '사이트 운영자가 내림'] : v.ended ? ['closed', '끝남'] : { open: ['open', '사이트에 보임'], closed: ['closed', '신청 마감, 사이트에 보임'], hidden: ['cancelled', '숨김'] }[v.status];
    var b = function (a, t, c) { return '<button type="button" data-ea="' + a + '" data-v="' + v.id + '"' + (c ? ' class="danger"' : '') + '>' + t + '</button>'; };
    return '<section class="opa-s" data-ev="' + v.id + '"><h3>' + esc(v.title) + ' <span class="sst sst-' + st[0] + '">' + st[1] + '</span></h3>' + (evMsg && evAt === v.id ? '<p class="oea-ok" role="status">' + evMsg + '</p>' : '') + v.days.map(function (x) { return '<p>' + esc(EV.lines(x).join(', ')) + '</p>'; }).join('') +
      '<p class="small">' + esc([v.kind, v.capacity ? '정원 ' + v.capacity + '명' : '', EV.fee(v.fee_won), v.how === 'site' ? 'pickle_lab에서 선착순' : '다른 곳에서 신청'].filter(Boolean).join(' | ')) + '</p>' +
      '<p class="opa-btns">' + (v.ended ? '' : b('edit', '고치기') + (v.status === 'open' ? b('closed', '신청 마감하기') + b('hidden', '사이트에서 숨기기') : b('open', v.status === 'closed' ? '신청 다시 받기' : '사이트에 다시 보이기'))) + b('del', '지우기', 1) + '</p>' + evRoster(v) + '</section>';
  }
  // 긴 글 칸: 쓴 글자 수를 보여 주고, 쓰는 만큼 칸이 길어진다 (칸 안에서 밀지 않아도 되게)
  function evCountTxt(n, max) { return n >= max ? n + '/' + max + ', 더 쓸 수 없어요' : n + '/' + max; }
  function evCount(k, s, max) { var n = String(s || '').length; return '<span class="oea-n' + (n >= max ? ' bad' : '') + '" data-n="' + k + '" aria-live="polite">' + evCountTxt(n, max) + '</span>'; }
  function evGrow(t) {
    var y = window.scrollY; t.style.height = 'auto'; t.style.height = t.scrollHeight + t.offsetHeight - t.clientHeight + 'px'; if (window.scrollY !== y) window.scrollTo(0, y);
    var c = body().querySelector('[data-n="' + t.dataset.ek + '"]'), n = t.value.length; if (c) { c.textContent = evCountTxt(n, t.maxLength); c.classList.toggle('bad', n >= t.maxLength); }
  }
  function evGrowAll() { var b = body(); if (b && tab === 'ev') b.querySelectorAll('textarea[data-ek]').forEach(evGrow); }
  window.addEventListener('resize', evGrowAll);
  function renderEvents() {
    var b = body(); if (tab !== 'ev' || !b) return;
    if (ED) b.innerHTML = evForm();
    else {
      var on = EVS.filter(function (v) { return !v.ended; }), off = EVS.filter(function (v) { return v.ended; });
      b.innerHTML = (evMsg && !evAt ? '<p class="oea-ok" role="status">' + evMsg + '</p>' : '') + '<button type="button" class="oea-new" data-ea="new"><span class="pl" aria-hidden="true">+</span>새 이벤트 만들기</button>' +
        (on.length ? on.map(evCard).join('') : '<p>지금 올라간 이벤트가 없어요. 무료 강습, 원데이 클래스, 번개 모임 같은 소식을 올려 보세요.</p>') +
        (off.length ? '<details class="opa-help" data-keep="evoff"><summary>끝난 이벤트 ' + off.length + '개</summary>' + off.map(evCard).join('') + '</details>' : '') +
        '<p class="small">매주 여는 오픈플레이는 "오픈플레이"에서 열어 주세요. 신청 명단은 그 날짜에서 30일이 지나면 지워져요.</p>';
      evMsg = ''; evAt = 0;
    }
    b.onclick = evClick; b.oninput = evInput; b.onsubmit = evSubmit; evGrowAll();
  }
  // 버튼을 누르면 폼을 다시 그린다 (누른 버튼에 초점을 그대로 둔다)
  function evRedraw(sel) { var y = window.scrollY; renderEvents(); window.scrollTo(0, y); var x = sel && body().querySelector(sel); if (x) x.focus({ preventScroll: true }); }
  function evInput(ev) {
    var t = ev.target, k = t.dataset.ek, i = t.dataset.i; if (!k || !ED) return; if (t.tagName === 'TEXTAREA') evGrow(t);
    if (i === undefined) ED[k] = t.value;
    else ED.days[i][k] = t.value;
    if (k === 'how') return evRedraw('[data-ek=how][value=' + ED.how + ']');
    document.getElementById('ev-pre').innerHTML = evPreview();
  }
  function evClick(ev) {
    var t = ev.target.closest('[data-ea]'); if (!t) return;
    var a = t.dataset.ea, i = +t.dataset.i, v = t.dataset.v, x = ED && ED.days[i], me = '[data-ea="' + a + '"][data-i="' + i + '"][data-v="' + v + '"]';
    var done = function (m, id) { return function () { evMsg = m; evAt = id || 0; drawEvents(id && '[data-ev="' + id + '"]'); }; };   // id: 그 카드 안에 안내하고 자리를 지킨다
    if (a === 'new' || a === 'edit') { ED = a === 'new' ? evNew() : evEdit(EVS.filter(function (q) { return q.id === +v; })[0]); ED0 = JSON.stringify(ED); MO = {}; renderEvents(); evTop(); return; }
    if (a === 'cancel') { if (evLeave()) { renderEvents(); evTop(); } return; }
    if (a === 'kind') { ED.kind = v; ED.own = false; return evRedraw(me); }
    if (a === 'own') { if (!ED.own) { ED.own = true; ED.kind = ''; } return evRedraw('[data-ek=kind]'); }
    if (a === 'free') { ED.free = !!v; return evRedraw(me); }
    if (a === 'day') { var k = x.dates.indexOf(v); if (k >= 0) x.dates.splice(k, 1); else x.dates.push(v); return evRedraw(me); }
    if (a === 'mon') { MO[x.id] = evMon(MO[x.id], +v); return evRedraw(me); }
    if (a === 'tba') { x.tba = !!v; return evRedraw(me); }
    if (a === 'dayadd') { var id = 0; ED.days.forEach(function (q) { id = Math.max(id, q.id); }); ED.days.push(evDay(id + 1)); return evRedraw('[data-ea=mon][data-v="1"][data-i="' + (ED.days.length - 1) + '"]'); }
    if (a === 'dayx') { ED.days.splice(i, 1); return evRedraw('[data-ea=dayadd]'); }
    var card = +(t.closest('[data-ev]') || { dataset: {} }).dataset.ev;
    if (a === 'rm') { if (confirm(t.dataset.n + ' 님을 명단에서 지울까요? 사이트가 알림을 보내지 않으니 직접 알려 주세요.')) rpc('op_admin_event_remove', { p_key: KEY, p_signup: +v }).then(done(esc(t.dataset.n) + ' 님을 명단에서 지웠어요.', card)).catch(function (q) { if (q.code === 'not_found') done('그분은 이미 취소해서 명단에 없어요. 명단을 새로 불러왔어요.', card)(); else fail(q); }); return; }
    var e = EVS.filter(function (q) { return q.id === +v; })[0], n = e.signups.filter(function (g) { return g.date >= ME.today; }).length;
    if (a === 'del') { if (confirm('"' + e.title + '" 이벤트를 지울까요? 되돌릴 수 없어요.' + (n ? ' 신청한 ' + n + '명의 명단도 같이 지워져요. 먼저 직접 알려 주세요.' : e.ended ? '' : ' 잠깐 내리는 거라면 "사이트에서 숨기기"를 써 주세요.'))) rpc('op_admin_event_delete', { p_key: KEY, p_id: e.id }).then(function () { done('이벤트를 지웠어요.')(); evTop(); }).catch(fail); return; }
    if (a === 'hidden' && n && !confirm('이미 ' + n + '명이 신청했어요. 숨기면 신청한 분도 사이트에서 볼 수 없어요. 숨길까요?')) return;
    rpc('op_admin_event_status', { p_key: KEY, p_id: e.id, p_status: a }).then(done({ open: '사이트에 보이고 신청도 받아요.', closed: '신청을 마감했어요. 이벤트는 "신청 마감"으로 계속 보여요.', hidden: '사이트에서 숨겼어요.' }[a], e.id)).catch(fail);
  }
  function evShowBad(m, box) {   // 틀린 칸이 있는 단계에 안내를 붙이고 그 칸으로 옮긴다
    body().querySelectorAll('.oea-bad').forEach(function (x) { x.remove(); });
    var f = box || body().querySelector('[data-step="' + m[1] + '"]'), p = document.createElement('p'), k = m[2].match(/^([a-z]+)(\d+)?$/);
    var x = f.querySelector('[data-f="' + m[2] + '"]') || f.querySelector('[data-ek="' + k[1] + '"]' + (k[2] ? '[data-i="' + k[2] + '"]' : ''));
    p.className = 'oea-bad'; p.setAttribute('role', 'alert'); p.textContent = m[0];
    var at = x ? x.closest('.oea-2') || x.closest('label:not(.oea-r)') || x : f.querySelector('legend').nextSibling; at.parentNode.insertBefore(p, at); f.addEventListener('input', function () { p.remove(); }, { once: true });
    p.scrollIntoView({ block: 'center' }); if (x) (x.matches('input,textarea,select') ? x : x.querySelector('input,select,button')).focus({ preventScroll: true });
  }
  function evSubmit(ev) {
    if (ev.target.id !== 'f-ev') return; ev.preventDefault();
    var m = evBad(ED), btn = ev.target.querySelector('.oea-end .btn'); if (m) return evShowBad(m);
    btn.disabled = true;
    rpc('op_admin_event_save', { p_key: KEY, p_id: ED.id, p_event: evOut(ED) }).then(function () {
      var cid = ME.court.court_id; evMsg = (ED.id ? '저장했어요.' : '사이트에 올렸어요.') + (C.kind === 'sample' ? '' : ' <a href="../courts/' + esc(cid) + '.html#events" target="_blank" rel="noopener">사이트에서 보기</a>');
      ED = null; drawEvents(); evTop();
    }).catch(function (e) { btn.disabled = false;
      var w = { ev_url: ['주소를 다시 확인해 주세요. "링크 복사"를 눌러 그대로 붙여 넣으면 돼요.', 3, 'url'], ev_past: ['이미 지난 날짜예요. 앞으로 할 날짜를 넣어 주세요.', 2, 'x'], ev_cap: ['이미 신청한 사람이 이 정원보다 많아요. 신청한 인원보다 크게 써 주세요.', 1, 'capacity'],
        ev_signed: ['신청한 사람이 있는 날짜는 빼거나 바꿀 수 없어요. 신청한 분에게 먼저 알리고, 명단에서 지운 뒤 다시 해 주세요.', 2, 'x'] }[e.code]; if (w) evShowBad(w); else fail(e); });
  }

  // ----- 수정 기록 -----
  // 수정 기록의 이전 값/새 값을 한국어로 (내부 이름 대신)
  var AK = { contact_phone: '연락처 전화', contact_kakao: '연락처 카카오톡', contact_insta: '연락처 인스타그램', date: '날짜', play_date: '날짜', weekday: '요일', start: '시작', start_time: '시작', end: '끝', end_time: '끝', level: '레벨', capacity: '정원', fee_won: '참가비',
    active: '사용', status: '상태', paid: '입금/결제 확인', late_fee_paid: '취소비 받음', bank: '은행', account: '계좌', holder: '예금주', note: '안내', notice: '공지', paused: '신청 막기',
    name: '이름', role: '역할', owner: '대표', court_id: '코트', cancel_hours: '무료 취소 (시간 전)', late_fee_won: '늦은 취소비', default_capacity: '기본 정원', min_players: '최소 인원',
    show_names: '이름 공개', cancel_mode: '취소 규칙', pay_mode: '결제 방식', pay_link: '결제 링크', hold_minutes: '결제 대기(분)', promote_minutes: '대기자 결제 시간(분)', cleared_signups: '정리된 신청',
    price_unit_hours: '기준 시간', price_bands: '1인 참가비 구간', changed: '바꾼 것' };
  var AV = { status: { open: '열림', closed: '신청 막힘', cancelled: '취소', hold: '결제 대기', confirmed: '확정', waiting: '대기', attended: '참석', noshow: '노쇼', late_cancel: '늦은 취소' },
    role: { owner: '대표', staff: '관리자' }, cancel_mode: { hours: '시간 기준', day_before: '전날 23:59까지' }, pay_mode: { account: '계좌 안내', link: '결제 링크', account_hold: '계좌 + 결제 대기', link_account: '결제 링크 + 계좌' } };
  var AHIDE = { id: 1, created_at: 1, updated_at: 1, template_id: 1, purged: 1, edited: 1 };
  function fmtOne(k, x) {
    if (x == null || x === '') return '없음';
    if (k === 'price_bands') return Array.isArray(x) && x.length ? bandsTxt(x) : '없음';
    if (k === 'price_unit_hours') return unitTxt(x) + '시간';
    if (typeof x === 'boolean') return /^(active|show_names|paused)$/.test(k) ? (x ? '켬' : '끔') : (x ? '예' : '아니오');
    if (AV[k] && AV[k][x]) return AV[k][x];
    if (k === 'weekday') return WD[x - 1] || x;
    if (/^(start|end)(_time)?$/.test(k)) return String(x).slice(0, 5);
    if (/fee_won$/.test(k)) return won(x);
    return typeof x === 'object' ? JSON.stringify(x) : x;
  }
  function fmtVal(v) {
    if (v == null) return '';
    if (typeof v !== 'object') return esc(v);
    return Object.keys(v).filter(function (k) { return !AHIDE[k] && !/^final_/.test(k); }).map(function (k) { return esc(AK[k] || k) + ': ' + esc(fmtOne(k, v[k])); }).join(', ');
  }
  function mo(t) { return String(t == null ? '' : t).replace(/반복 일정/g, '매주 여는 모임').replace(/칸/g, '모임'); }   // DB 기록 이름의 옛 말(칸)을 화면에서만 모임으로
  function auditTable(a, withCourt) {
    return '<div class="opa-tw"><table class="opa-t opa-au"><thead><tr><th>시각</th>' + (withCourt ? '<th>코트</th>' : '') + '<th>누가</th><th>무엇을</th><th>대상</th><th>이전 값</th><th>새 값</th></tr></thead><tbody>' +
      a.map(function (x) { return '<tr><td class="k">' + kst(x.at) + '</td>' + (withCourt ? '<td>' + esc(x.court_id) + '</td>' : '') + '<td>' + esc(x.actor) + '</td><td>' + esc(mo(x.action)) + '</td><td>' + esc(mo(x.target)) + '</td><td data-l="이전">' + fmtVal(x.old_value) + '</td><td data-l="새 값">' + fmtVal(x.new_value) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }
  function drawAudit(filter) {
    var T = turn(); if (!document.getElementById('f-aud')) loading();
    Promise.all([rpc('op_admin_admins', { p_key: KEY }), rpc('op_admin_audit', { p_key: KEY, p_admin: filter || null, p_limit: 300 })]).then(T(function (r) {
      body().innerHTML = '<p class="small">최근 것부터. 1년 지나면 지워져요. 명단 기록에는 신청자 이름 없이 모임과 순서 번호만 남아요.</p><label class="opa-pick">관리자별 <select id="f-aud"><option value="">모두</option>' +
        r[0].map(function (x) { return '<option value="' + x.id + '"' + (x.id === filter ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' + auditTable(r[1], false);
      document.getElementById('f-aud').onchange = function (ev) { drawAudit(ev.target.value ? +ev.target.value : null); };
    })).catch(T(loadFail));
  }

  // ================= SY 전용 화면 =================
  function siteInit(once) {
    rpc('op_site_courts', { p_site: KEY }).then(function (cs) {
      var have = {}; cs.forEach(function (c) { have[c.court_id] = 1; });
      var opts = (C.choices || []).filter(function (x) { return !have[x.id]; }).map(function (x) { return '<option value="' + esc(x.id) + '" data-name="' + esc(x.name) + '">' + esc(x.name) + ' (' + esc(x.region) + ', ' + esc(x.id) + ')</option>'; }).join('');
      M.innerHTML = '<div class="opa-who">SY 전용 화면 | 이 주소를 다른 사람에게 보내지 마세요.</div>' + (once || '') +
        '<h2>코트 추가</h2><form class="opa-f" id="f-court"><label>코트 <select name="court" required>' + opts + '</select></label><label>대표 관리자 이름 <input name="owner" maxlength="30" required></label><button class="btn sm">추가하고 대표 링크 만들기</button></form>' +
        '<p class="small">신청 화면(openplay/코트id.html)은 _build/openplay.json의 courts에 넣고 빌드해야 생겨요. 새 코트는 이름 공개(가운데 가림)가 켜진 상태로 시작해요.</p>' +
        '<h2>코트별 관리자</h2>' + (cs.length ? cs.map(function (c) {
          return '<section class="opa-s"><h3>' + esc(c.name) + ' <small>(' + esc(c.court_id) + ')</small> <span class="st">' + (c.active ? '사용 중' : '꺼짐') + '</span></h3>' +
            '<div class="opa-tw"><table class="opa-t"><tbody>' + c.admins.map(function (x) { return '<tr class="' + (x.revoked_at ? 'off' : '') + '"><td>' + esc(x.name) + '</td><td>' + (x.role === 'owner' ? '대표' : '관리자') + '</td><td>' + kst(x.created_at) + '</td><td>' + (x.revoked_at ? '회수 ' + kst(x.revoked_at) : '<button type="button" data-srv="' + x.id + '">회수</button>') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
            '<form class="opa-f" data-owner="' + esc(c.court_id) + '"><label>대표 새로 지정 (지금 대표는 관리자로 바뀜) <input name="owner" maxlength="30" required></label><button class="btn sm">새 대표 링크 만들기</button></form>' +
            '<p><button type="button" data-act="' + esc(c.court_id) + '" data-on="' + (c.active ? '0' : '1') + '">' + (c.active ? '모집판 끄기 (계좌 정보 삭제)' : '모집판 다시 켜기') + '</button></p></section>';
        }).join('') : '<p class="small">등록된 코트가 없어요.</p>') +
        '<h2>코트 이벤트</h2><p class="small">코트가 올리면 바로 사이트에 보여요. 문제가 있으면 내려 주세요. 내린 이벤트는 코트에서 다시 올릴 수 없어요.</p><div id="sa-ev"></div>' +
        '<h2>전체 수정 기록</h2><label class="opa-pick">코트 <select id="f-sa"><option value="">모두</option>' + cs.map(function (c) { return '<option value="' + esc(c.court_id) + '">' + esc(c.name) + '</option>'; }).join('') + '</select></label><div id="sa"></div>';
      document.getElementById('f-court').onsubmit = function (ev) { ev.preventDefault(); var f = ev.target, o = f.elements.court.selectedOptions[0];
        if (!o) return;
        rpc('op_site_court_add', { p_site: KEY, p_court: o.value, p_name: o.dataset.name, p_owner: val(f, 'owner') }).then(function (r) { siteInit(oneTimeLink(o.dataset.name + ' 대표 관리 링크', r.key, 'admin.html')); }).catch(fail); };
      M.querySelectorAll('[data-owner]').forEach(function (f) { f.onsubmit = function (ev) { ev.preventDefault();
        rpc('op_site_owner_new', { p_site: KEY, p_court: f.dataset.owner, p_owner: val(f, 'owner') }).then(function (r) { siteInit(oneTimeLink(f.dataset.owner + ' 새 대표 관리 링크', r.key, 'admin.html')); }).catch(fail); }; });
      M.querySelectorAll('[data-srv]').forEach(function (b) { b.onclick = function () { if (!confirm('이 링크를 회수할까요? 바로 막혀요.')) return;
        rpc('op_site_admin_revoke', { p_site: KEY, p_admin: +b.dataset.srv }).then(function () { siteInit(); }).catch(fail); }; });
      M.querySelectorAll('[data-act]').forEach(function (b) { b.onclick = function () { var on = b.dataset.on === '1';
        if (!on && !confirm('이 코트의 모집판을 끌까요? 신청 화면이 "지금 신청을 받을 수 없어요"로 바뀌고 계좌 정보가 지워져요.')) return;
        rpc('op_site_court_active', { p_site: KEY, p_court: b.dataset.act, p_active: on }).then(function () { siteInit(); }).catch(fail); }; });
      var sev = function () { rpc('op_site_events', { p_site: KEY }).then(function (a) { var x = document.getElementById('sa-ev');
        x.innerHTML = a.length ? a.map(function (v) { return '<section class="opa-s"><h3>' + esc(v.title) + ' <span class="st">' + esc(v.court) + ', ' + esc(v.kind) + ', ' + (v.blocked ? '내림' : v.status === 'hidden' ? '코트가 숨김' : '보임') + '</span></h3><p class="oe-t">' + esc(v.body) + '</p>' + (v.url ? '<p class="small">' + esc(v.url) + '</p>' : '') +
          '<p class="opa-btns"><button type="button" data-evb="' + v.id + '" data-on="' + (v.blocked ? '' : 1) + '">' + (v.blocked ? '내리기 취소' : '사이트에서 내리기') + '</button></p></section>'; }).join('') : '<p class="small">올라간 이벤트가 없어요.</p>';
        x.querySelectorAll('[data-evb]').forEach(function (b) { b.onclick = function () { rpc('op_site_event_block', { p_site: KEY, p_id: +b.dataset.evb, p_block: !!b.dataset.on }).then(sev).catch(fail); }; });
      }).catch(function () { document.getElementById('sa-ev').innerHTML = '<p class="small">이벤트를 불러오지 못했어요 (supabase/events.sql을 실행했는지 확인).</p>'; }); }; sev();
      var sa = function (cid) { rpc('op_site_audit', { p_site: KEY, p_court: cid || null, p_limit: 300 }).then(function (a) { document.getElementById('sa').innerHTML = auditTable(a, true); }).catch(fail); };
      document.getElementById('f-sa').onchange = function (ev) { sa(ev.target.value); }; sa('');
    }).catch(function (e) { M.innerHTML = '<p class="warn">' + esc(ERR[e.code] || ERR.net) + '</p>'; });
  }
  if (C.kind === 'site') siteInit(); else adminInit();
})();
