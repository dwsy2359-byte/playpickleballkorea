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
// 클럽 모임: 신청 화면(meet/<클럽>.html), 모집 목록(meet/), 클럽 페이지의 '모임 신청' 상자. 데이터베이스 함수는 supabase/club_meets.sql
// 회원 링크의 키(#m=)는 페이지 맨 앞 스크립트가 주소에서 지우고 localStorage(cm_m_<클럽>)로 옮긴다: 방문 통계나 공유 주소에 섞이지 않게
// localStorage에는 기기 값(op_device, 모집판과 같이 씀), 이름, 레벨, 회원 키, 저장한 클럽(pl_fav, 지도와 코트 페이지의 하트와 같이 씀)만 둔다. 전화번호는 저장하지 않는다
(function () {
  'use strict';
  var C = window.MTCFG || {}, en = C.lang === 'en', $ = function (i) { return document.getElementById(i); };
  var WD = en ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['일', '월', '화', '수', '목', '금', '토'];
  var MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var LV = { '처음': 'First time', '초급': 'Beginner', '중급': 'Intermediate', '상급': 'Advanced' };
  var ERR = en ? { phone: 'Please check the phone number (starts with 010).', name: 'Please enter a name of 2 to 12 letters.', chars: 'Please leave out symbols like / and phone numbers.', level: 'Please choose your level. Not sure? Tap First time.', consent: 'Please tick the privacy box.', member: 'The link has changed. Open the new link from the group chat.',
      already: 'You already signed up for this meet.', tail: 'Enter the last 4 digits of your phone number.', link_wrong: 'No sign-up found. Check the name and the 4 digits. If it still fails, ask the club.', locked: 'Too many wrong tries. Try again in 30 minutes, or ask the club.', dup: 'This name is already on the list, with a different number. If it is not you, add a letter, for example Kim B.', dupg: 'This name and phone number are already on the list.', closed: 'This meet is not taking sign-ups.', started: 'This meet has already started.',
      members_only: 'This meet is for members only.', guests_only: 'This meet is for guests only.', guest_closed: 'Guest sign-up has closed.', limit: 'Too many sign-ups today. Please try again tomorrow.', full: 'The waitlist is full too.', not_yours: 'Tap "I can\'t see the cancel button" at the bottom, or ask the club.', net: 'Could not connect. Please try again.', slow: 'No answer yet. Please try again in a moment. Tapping twice will not sign you up twice.' }
    : { phone: '전화번호를 확인해 주세요. 010부터 숫자 11자리예요.', name: '이름을 두 글자 이상 적어 주세요.', chars: '이름에 / 같은 기호나 전화번호는 넣을 수 없어요.', level: '레벨을 하나 골라 주세요. 잘 모르면 처음을 누르세요.', consent: '개인정보 동의 칸을 눌러 체크해 주세요.', member: '링크가 바뀌었어요. 카톡방의 새 링크로 들어와 주세요.',
      already: '이미 신청한 모임이에요.', tail: '휴대폰 번호 뒤 4자리를 숫자로 적어 주세요.', link_wrong: '맞는 신청이 없어요. 이름과 번호 4자리를 확인해 주세요. 안 되면 모임장에게 말해 주세요.', locked: '여러 번 틀려서 30분 동안 찾을 수 없어요. 급하면 모임장에게 말해 주세요.', dup: '번호가 다른 같은 이름이 명단에 있어요. 다른 분이면 김민수B처럼 글자를 붙여 주세요.', dupg: '이 이름과 전화번호로 이미 신청했어요.', closed: '지금은 신청을 받지 않는 모임이에요.', started: '이미 시작한 모임이에요.',
      members_only: '회원만 신청하는 모임이에요.', guests_only: '게스트만 신청하는 모임이에요.', guest_closed: '게스트 신청이 마감됐어요.', limit: '오늘은 신청이 너무 많아요. 내일 다시 해 주세요.', full: '대기 자리도 다 찼어요.', not_yours: '맨 아래 "취소 버튼이 안 보여요"를 눌러 주세요. 안 되면 모임장에게 말해 주세요.', net: '연결이 안 돼요. 인터넷을 확인하고 다시 눌러 주세요.', slow: '답이 늦어요. 잠시 뒤 다시 눌러 주세요. 두 번 눌러도 한 번만 신청돼요.' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function favs() { try { var a = JSON.parse(ls('pl_fav')); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function fav(id, on) { var a = favs(), i = a.indexOf(id); if ((i >= 0) === on) return false; if (on) a.push(id); else a.splice(i, 1); ls('pl_fav', JSON.stringify(a)); return true; }   // 바뀌었으면 true
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5.5 15.6 3 12.4 3 8.8 3 6 5.1 4 7.6 4c1.8 0 3.4 1 4.4 2.7C13 5 14.6 4 16.4 4 18.9 4 21 6 21 8.8c0 3.6-2.5 6.8-9 11.7z"/></svg>';
  function rpc(fn, body) {
    var h = { 'Content-Type': 'application/json', apikey: C.key };
    if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    var ac = window.AbortController ? new AbortController() : null, w = setTimeout(function () { if (ac) ac.abort(); }, 15000);   // 15초 안에 답이 없으면 멈추고 알린다
    return fetch(C.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body || {}), signal: ac ? ac.signal : undefined }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw { code: (j && j.message) || 'net' }; return j; }); })
      .then(function (j) { clearTimeout(w); return j; }, function (e) { clearTimeout(w); throw { code: e && typeof e.code === 'string' ? e.code : 'net' }; });
  }
  function day(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function dstr(m) { var d = day(m.date); return en ? WD[d.getDay()] + ', ' + MO[d.getMonth()] + ' ' + d.getDate() : (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + WD[d.getDay()] + ')'; }
  function ap(h) { return en ? (h < 12 ? 'am' : 'pm') : h < 12 ? '오전' : h === 12 ? '낮' : '오후'; }
  function tstr(m) {   // 16:30~19:30 -> 오후 4:30~7:30 (24시간 표기는 안 씀)
    var a = m.start.split(':'), b = m.end.split(':'), x = ap(+a[0]), y = ap(+b[0]), f = function (t) { return (t[0] % 12 || 12) + ':' + t[1]; };
    if (!en && x === '낮' && y === '오후') y = '';
    return en ? f(a) + (x === y ? '' : ' ' + x) + '~' + f(b) + ' ' + y : x + ' ' + f(a) + '~' + (x === y || !y ? '' : y + ' ') + f(b);
  }
  function when(m) { return dstr(m) + ' ' + tstr(m); }
  function big() { var c = $('mt-cards'); c.classList.remove('big'); c.classList.toggle('big', c.scrollWidth > c.clientWidth + 1); }   // 글자를 크게 쓰는 휴대폰: 날짜가 카드 밖으로 나갈 때만 줄을 바꾼다 (보통 때는 카드 높이가 어긋나지 않게 그대로)
  function whenH(m) { return '<span class="nb">' + esc(dstr(m)) + '</span> <span class="nb">' + esc(tstr(m)).replace('~', '~</span><span class="nb">') + '</span>'; }
  function dday(m, today) { var n = Math.round((day(m.date) - day(today)) / 864e5); return en ? (n > 1 ? 'In ' + n + ' days' : n ? 'Tomorrow' : 'Today') : n > 1 ? n + '일 뒤' : n ? '내일' : '오늘'; }
  function court(cap, seat) {   // 자리 그림(16명까지 두 줄, 넘으면 네 줄): 찬 자리는 채운 동그라미. seat = 자리마다 'g' 게스트, 'm' 회원, 'me' 나
    var n = cap > 16 ? 4 : 2, c = Math.ceil(cap / n), o = '', i, x;
    for (i = 0; i < cap; i++) { x = (Math.floor(i / n) + 0.5) * (112 / c) + 4;
      o += '<circle class="' + (seat[i] || 'no') + '" cx="' + x.toFixed(1) + '" cy="' + (n > 2 ? [13, 29, 47, 63] : [20, 56])[i % n] + '" r="' + Math.min(n > 2 ? 6 : 8, 44 / c).toFixed(1) + '"/>'; }
    return '<svg class="mt-c" viewBox="0 0 120 76" aria-hidden="true"><path class="bg" d="M0 0h120v76H0z"/><path class="ln" d="M4 4h112v68H4zM4 38h112"/>' + o + '</svg>';
  }
  function seats(m, mem, gst) {   // 회원, 게스트 정원이 따로면 앞은 회원 자리, 뒤는 게스트 자리 (빈 게스트 자리는 하늘색 테두리)
    if (m.mcap == null) return mem.concat(gst);
    var a = mem.slice(), b = gst.slice(); while (a.length < m.mcap) a.push('no'); while (b.length < m.gcap) b.push('no ng'); return a.concat(b);
  }
  function cnt(n, cap) { return en ? n + ' of ' + cap + ' in' : cap + '명 중 ' + n + '명'; }
  function gfee(m) { return m.fee ? '<dt>' + (en ? 'Guest fee' : '게스트 비용') + '</dt><dd>' + esc(m.fee) + '</dd>' : ''; }

  function gdue(m) {   // 게스트 신청 마감: 모임 gday일 전 gtime까지. 비어 있으면 시작할 때까지라 안 적는다
    if (m.gday == null || !m.gcap) return '';
    var d = day(m.date), c = clock(mins(m.gtime)); d.setDate(d.getDate() - m.gday);
    return '<dt>' + (en ? 'Guests until' : '게스트 마감') + '</dt><dd class="mt-due"><span class="nb">' + dstr({ date: d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() }) + '</span> <span class="nb">' + (en ? c.t + ' ' + c.p : c.p + ' ' + c.t) + '</span></dd>';
  }

  function gtxt(n, over) { return over ? (en ? 'Guest sign-up closed' : '게스트 신청 마감') : n ? (en ? 'Guest spots left: ' + n : '게스트 ' + n + '자리 남음') : (en ? 'Guest spots full, waitlist only' : '게스트 자리 다 참, 대기만'); }   // 목록과 클럽 페이지가 같은 말을 쓴다

  // 취소한(쉬는) 모임: 시작 전이고, 같은 날 같은 시간에 새로 연 모임이 없는 것
  function offs(a) { return a.filter(function (m) { return m.status !== 'open' && !m.started && !a.some(function (x) { return x.status === 'open' && x.date === m.date && x.start === m.start; }); }).map(function (m) { m.off = true; return m; }); }
  function soon(a, b) { return a.date + a.start < b.date + b.start ? -1 : 1; }
  function offT() { return en ? 'Cancelled' : '이 날은 쉬어요'; }
  function offLi(m) { return '<li class="cx"><b>' + whenH(m) + '</b> <span>' + offT() + '</span></li>'; }

  // ---------- 모집 목록 (meet/) ----------
  // 열린 모임은 그 동호회 카드 안 '다가오는 모임' 상자에 (오픈플레이 카드처럼, 2026-12-29 소유자 요청): 가까운 3개, 나머지 수, 신청 버튼
  function hub() {
    list();
    // 취소한(쉬는) 날은 cm_open에 없어서, 신청 화면이 있는 클럽마다 cm_week에서 받아 취소선으로 보인다 (2026-12-30 소유자 요청). 이런 클럽이 많아지면 cm_open이 함께 돌려주게 바꿀 것
    var ids = [].slice.call(document.querySelectorAll('#mt-list li[data-m]')).map(function (li) { return li.dataset.m; }).filter(Boolean), end = new Date(kst().getTime() + 13 * 864e5).toISOString().slice(0, 10);
    Promise.all([rpc('cm_open')].concat(ids.map(function (i) { return rpc('cm_week', { p_club: i }).catch(function () { return null; }); }))).then(function (r) {
      var by = {}; (r[0] || []).forEach(function (m) { (by[m.club] = by[m.club] || []).push(m); });
      ids.forEach(function (i, k) { var off = r[k + 1] ? offs(r[k + 1].meets).filter(function (m) { return m.gcap && m.date <= end; }) : []; if (off.length) by[i] = (by[i] || []).concat(off).sort(soon); }); OPEN = by;
      [].slice.call(document.querySelectorAll('#mt-list li[data-m]')).forEach(function (li) {
        var ms = by[li.dataset.m], u = li.dataset.m + '.html', more, room, on; if (!ms) return;
        more = ms.length - 3; on = ms.filter(function (m) { return !m.off && !m.gover; }); room = on.some(left);   // on: 게스트 마감 전
        li.classList.add('mtl'); li.dataset.wd = ms.filter(function (m) { return !m.off; }).map(function (m) { return '일월화수목금토'[day(m.date).getDay()]; }).join('');
        li.insertAdjacentHTML('beforeend', '<div class="mt-box"><h3>' + (en ? 'Upcoming meets' : '다가오는 모임') + '</h3><ul>' + ms.slice(0, 3).map(function (m) {
          return m.off ? offLi(m) : '<li><b>' + whenH(m) + '</b> <span>' + gtxt(left(m), m.gover) + '</span></li>'; }).join('') +
          '</ul>' + (more > 0 ? '<a class="mt-mo" href="' + u + '">' + (en ? more + ' more' : '외 ' + more + '개 더 보기') + '</a>' : '') + '<a class="btn" href="' + u + '">' + (room ? (en ? 'Sign up' : '신청하기') : on.length ? (en ? 'Join the waitlist' : '대기 신청하기') : en ? 'See meets' : '모임 보기') + '</a></div>');
      });
      relist();
    }).catch(function () {});
  }

  // 검색: 띄어쓰기와 기호는 무시, 여러 낱말은 모두 맞아야 함. 초성(ㄱㄷㄱ)과 아직 다 안 친 글자(장여 -> 장연)도 찾는다
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JONG = ' ㄱㄲ ㄴ  ㄷㄹ       ㅁㅂ ㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  function low(s) { return s.normalize('NFC').toLowerCase().replace(/[\s().,\/~'"&-]+/g, ''); }
  function syl(c) { var n = c ? c.charCodeAt(0) - 44032 : -1; return n >= 0 && n < 11172 ? n : -1; }
  function cho(c) { var n = syl(c); return n < 0 ? '' : CHO[Math.floor(n / 588)]; }
  function same(h, c, last, next) {   // h: 목록 글자, c: 친 글자. last면 받침이나 모음을 덜 친 것도 맞게
    if (h === c) return true;
    if (CHO.indexOf(c) >= 0) return cho(h) === c;
    var a = syl(h), b = syl(c); if (!last || a < 0 || b < 0) return false;
    if (b % 28 === 0) return a - a % 28 === b;                                      // 여 -> 연
    return a === b - b % 28 && JONG[b % 28] !== ' ' && cho(next) === JONG[b % 28];   // 달 -> 다리
  }
  function has(h, w, loose) {
    if (h.indexOf(w) >= 0) return true;
    for (var i = 0, j; i + w.length <= h.length; i++) {
      for (j = 0; j < w.length && same(h[i + j], w[j], loose && j === w.length - 1, h[i + j + 1]); j++);
      if (j === w.length) return true;
    }
    return false;
  }
  var relist;
  // 날짜 버튼 (2026-12-29 소유자 선택 '나안'): 처음에는 오늘(남은 모임이 없으면 다음 날)의 모임을 시작 시간순으로. '전체'나 가까운 순이면 동호회 카드 목록
  // 날짜를 직접 고르지 않았으면(auto) 이름 검색은 전체에서 찾는다: 오늘 안 모이는 동호회도 나오게
  // 신청을 받는 동호회는 모임장이 연 날만 날짜에 나온다: 쉬기로 한 날에 정기 시간이 보이지 않게
  var OPEN = {}, HOL = ['01-01', '03-01', '05-05', '06-06', '08-15', '10-03', '10-09', '12-25'];   // 날짜가 고정된 공휴일만 (template.html HOL과 같게)
  function left(m) { return Math.max(0, Math.min(m.cap - m.n, m.gcap - m.g)); }
  function kst() { return new Date(Date.now() + 324e5); }
  function mins(t) { t = t.split(':'); return t[0] * 60 + +t[1]; }
  function clock(n) { var h = Math.floor(n / 60); return { p: ap(h), t: (h % 12 || (h || en ? 12 : 0)) + ':' + ('0' + n % 60).slice(-2) }; }
  function inSeason(t, mo) { return !t[3] || (t[3][0] <= t[3][1] ? mo >= t[3][0] && mo <= t[3][1] : mo >= t[3][0] || mo <= t[3][1]); }

  // 하트로 저장한 클럽은 광고 다음 맨 앞 (2026-12-29 소유자 요청, 소모임처럼). 이 브라우저에만 저장하고, 모임을 신청하면 그 클럽도 저장된다(saved). 가까운 순은 거리순 그대로
  function list() {
    var FV = [], only = false, sv = $('mt-sv'), ul = $('mt-list'), box = $('mt-day'), q = $('mt-q'), r = $('mt-r'), nb = $('mt-near'), db = $('mt-days'), d = '', auto = true, me = null, msg = '', today = '', dates = [], bs = [],
      li = [].slice.call(ul.children).map(function (x) {
        var p = x.dataset.ll.split(','), a = x.querySelector('a'), o = { el: x, o: +x.dataset.o, r: x.dataset.r, ll: [+p[0], +p[1]], ar: x.querySelector('.mt-ar'), sp: x.dataset.sp >= kst().toISOString().slice(0, 10) ? x.dataset.id : '',
          w: x.dataset.s.split(' ').map(low), tm: [].slice.call(x.querySelectorAll('em')), ts: JSON.parse(x.dataset.t), m: x.dataset.m, u: a.getAttribute('href') };
        o.s = o.w.join(''); o.at = o.ar.textContent;
        if (x.dataset.sp && !o.sp) { x.classList.remove('spc'); x.querySelector('.tagad').remove(); }   // 홍보 기간이 끝남
        o.nm = (a.querySelector('u') || a.querySelector('b')).textContent.trim(); o.id = o.u.replace(/^.*\/|\.html$/g, '');
        a.insertAdjacentHTML('afterend', heart(o)); o.h = a.nextSibling;
        return o; }),
      sp = li.filter(function (o) { return o.sp; }).sort(function (a, b) { return a.sp < b.sp ? -1 : 1; }), k = sp.length ? Date.parse(kst().toISOString().slice(0, 10)) / 864e5 % sp.length : 0;
    sp = sp.slice(k).concat(sp.slice(0, k));   // 둘 이상이면 날마다 맨 앞이 바뀐다 (지도 화면 spFirst와 같게)
    function heart(o) { return '<button type="button" class="mt-heart" data-h="' + o.id + '" aria-pressed="' + (FV.indexOf(o.id) >= 0) + '" aria-label="' + esc(en ? 'Save ' + o.nm : o.nm + ' 저장') + '">' + HEART + '</button>'; }
    function mine(o) { return FV.indexOf(o.id) >= 0; }
    function km(a, b) { var R = Math.PI / 180, x = Math.sin((b[0] - a[0]) * R / 2), y = Math.sin((b[1] - a[1]) * R / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a[0] * R) * Math.cos(b[0] * R) * y * y)); }
    function order() {   // 홍보, 저장한 곳, 신청받는 모임이 있는 곳, 나머지 순. 가까운 순을 켜면 거리순 그대로 (홍보는 테두리와 표시만)
      FV = favs(); li.forEach(function (o) { o.h.setAttribute('aria-pressed', mine(o)); if (me) o.km = km(me, o.ll); o.ar.textContent = o.at + (me ? ', ' + (en ? 'about ' : '약 ') + (o.km < 10 ? o.km.toFixed(1) : Math.round(o.km)) + ' km' : ''); });
      li.sort(function (a, b) { return me ? a.km - b.km : (sp.indexOf(b) >= 0) - (sp.indexOf(a) >= 0) || (a.sp ? sp.indexOf(a) - sp.indexOf(b) : mine(b) - mine(a) || !!b.el.dataset.wd - !!a.el.dataset.wd || a.o - b.o); });
      li.forEach(function (o) { ul.appendChild(o.el); });
      nb.setAttribute('aria-pressed', !!me);
    }
    function ses(o, date) {   // 그 동호회의 그날 모임: a 시작, z 끝(0이면 모름), open이면 신청을 받는 모임. 오늘 이미 끝난 것은 뺀다
      var x = day(date), w = '일월화수목금토'[x.getDay()], n = kst(), now = date === today ? n.getUTCHours() * 60 + n.getUTCMinutes() : -1;
      if (OPEN[o.m]) return OPEN[o.m].filter(function (m) { return m.date === date; }).map(function (m) { return { o: o, a: mins(m.start), z: mins(m.end), open: true, off: m.off, n: m.off ? 0 : left(m), over: m.gover }; });
      return o.ts.filter(function (t) { return t[0].indexOf(w) >= 0 && inSeason(t, x.getMonth() + 1) && (t[1] < 0 || (t[2] || t[1]) > now); }).map(function (t) { return { o: o, a: t[1], z: t[2] }; });
    }
    function week() {   // 날짜 버튼 7개. 자정이 지나면 다시 만든다
      var t = kst(), s = t.toISOString().slice(0, 10); if (s === today) return;
      today = s; dates = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return new Date(Date.parse(s) + i * 864e5).toISOString().slice(0, 10); });
      db.innerHTML = '<button type="button" data-d="">' + (en ? 'All' : '전체') + '</button>' + dates.map(function (x, i) {
        return '<button type="button" data-d="' + x + '" aria-label="' + (i || en ? '' : '오늘, ') + dstr({ date: x }) + '"><small>' + (i || en ? WD[day(x).getDay()] : '오늘') + '</small>' + day(x).getDate() + '</button>'; }).join('');
      bs = [].slice.call(db.children); if (d && dates.indexOf(d) < 0) auto = true;
    }
    function first() { return dates.filter(function (x) { return li.some(function (o) { return ses(o, x).some(function (s) { return !s.off; }); }); })[0] || ''; }
    function row(s, ad) {   // ad: 맨 위 줄(홍보, 저장한 곳)이라 시작 시간까지 적는다
      var o = s.o, a = clock(s.a), z = clock(s.z), end = en ? 'until ' + z.t + ' ' + z.p : (z.p === a.p ? '' : z.p + ' ') + z.t + '까지';
      return '<li class="' + (ad && o.sp ? 'spc' : '') + (s.off ? ' cx' : '') + '"><a href="' + esc(s.open ? o.m + '.html' : o.u) + '"><b>' + esc(o.nm) + (o.sp ? ' <i class="tagad">' + (en ? 'Ad' : '광고') + '</i>' : '') + '</b><span>' + esc(o.at) +
        (ad || s.off ? '</span><span class="mt-tm">' + (s.a < 0 ? (en ? 'Evening' : '저녁') : en ? a.t + ' ' + a.p + (s.z ? ' to ' + z.t + ' ' + z.p : '') : a.p + ' ' + a.t + '~' + (s.z ? (z.p === a.p ? '' : z.p + ' ') + z.t : ''))
          : ', ' + (s.a < 0 ? (en ? 'ask for the exact time' : '정확한 시간은 문의') : s.z ? end : en ? 'end time not listed' : '끝나는 시간은 문의')) + '</span>' +
        (s.off ? '<span class="mt-go f">' + offT() + '</span>' : s.open ? '<span class="mt-go' + (s.n && !s.over ? '' : ' f') + '">' + (s.over ? gtxt(0, true) : s.n ? (en ? 'Guest spots left: ' + s.n + ', sign up' : '게스트 ' + s.n + '자리 남음, 신청하기') : en ? 'Guest spots full, join the waitlist' : '게스트 자리 다 참, 대기 신청하기') + '</span>' : '') + '</a>' + heart(o) + '</li>';
    }
    function sched(date, a) {   // 홍보하는 곳, 저장한 곳(그날 모일 때만) 다음에 시작 시간별로. 같은 시간이면 신청받는 모임 먼저
      var g = {}, top = '', fv = [];
      a.forEach(function (o) { ses(o, date).forEach(function (s) { if (o.sp) top += row(s, true); else if (mine(o)) fv.push(s); else (g[s.a < 0 ? 1080.5 : s.a] = g[s.a < 0 ? 1080.5 : s.a] || []).push(s); }); });   // 시각 없이 '저녁'이면 6시 다음
      top += fv.sort(function (x, y) { return (x.a < 0 ? 1080.5 : x.a) - (y.a < 0 ? 1080.5 : y.a) || x.o.o - y.o.o; }).map(function (s) { return row(s, true); }).join('');
      return (a.length && HOL.indexOf(date.slice(5)) >= 0 ? '<p class="mt-hol">' + (en ? 'Public holiday. Some clubs may not meet.' : '공휴일이라 쉬는 곳이 있을 수 있어요.') + '</p>' : '') + (top ? '<ul class="list mt-top">' + top + '</ul>' : '') +
        Object.keys(g).map(Number).sort(function (x, y) { return x - y; }).map(function (n) {
          var c = clock(n), h = n % 1 ? (en ? 'Evening' : '저녁') : en ? c.t + ' <small>' + c.p + '</small>' : '<small>' + c.p + '</small> ' + c.t;
          return '<div class="mt-g"><h3>' + h + '</h3><ul class="list">' + g[n].sort(function (x, y) { return !!(y.open && !y.off) - !!(x.open && !x.off) || x.o.o - y.o.o; }).map(function (s) { return row(s); }).join('') + '</ul></div>'; }).join('');
    }
    function f() {
      var sn = li.filter(mine).length; if (!sn) only = false;
      week(); if (auto) d = q.value.trim() || only ? '' : first();
      function live(o) { return !d || ses(o, d).some(function (s) { return !s.off; }); }   // 쉬는 곳은 줄은 보이되 수에는 안 센다
      var ws = q.value.trim().split(/\s+/).map(low).filter(Boolean), n = [], per = {}, all = 0, oth = 0, hit, mo = d && day(d).getMonth() + 1, w = d && '일월화수목금토'[day(d).getDay()], sc = d && !me;
      function find(loose) { return li.filter(function (o) { return ws.every(function (w) { return has(o.s, w, loose); }); }); }
      hit = ws.length ? find(false) : li; if (!hit.length) hit = find(true);   // 딱 맞는 곳이 있으면 그것만
      li.forEach(function (o) {
        var on = hit.indexOf(o) >= 0 && (!only || mine(o)), rg = !r.value || o.r === r.value; if (on && rg) oth++;
        on = on && (!d || ses(o, d).length > 0); if (on && live(o)) { per[o.r] = (per[o.r] || 0) + 1; all++; }
        o.tm.forEach(function (x, i) { x.className = d && o.ts[i][0].indexOf(w) >= 0 && inSeason(o.ts[i], mo) ? 'on' : ''; });
        on = on && rg; o.el.hidden = !on; if (on) n.push(o);
      });
      [].slice.call(r.options).forEach(function (x) { x.dataset.t = x.dataset.t || x.textContent; x.textContent = x.dataset.t + ' (' + (x.value ? per[x.value] || 0 : all) + ')'; });
      bs.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.d === d); });
      sv.hidden = !sn; sv.setAttribute('aria-pressed', only); sv.innerHTML = HEART + (en ? 'Saved ' : '저장 ') + sn;
      ul.hidden = !!sc; box.hidden = !sc; box.innerHTML = sc ? sched(d, n) : '';
      var c = n.filter(live).length; $('mt-n').textContent = msg || (d ? dstr({ date: d }) + (en ? ': ' : ' ') : '') + (en ? c + (c === 1 ? ' club' : ' clubs') : c + '곳');
      $('mt-none').hidden = n.length > 0; $('mt-clr').hidden = !(ws.length || r.value || !auto || only);
      $('mt-oth').hidden = !d || !oth; $('mt-oth').firstChild.textContent = en ? 'See all dates (' + oth + ')' : '전체 날짜에서 ' + oth + '곳 보기';
    }
    function near() {
      if (me) { me = null; order(); return f(); }
      function no() { nb.disabled = false; msg = en ? 'Could not get your location. Allow location access in your browser, or pick a region.' : '위치를 알 수 없어요. 브라우저의 위치 권한을 켜거나 지역을 골라 주세요.'; f(); msg = ''; }
      if (!navigator.geolocation) return no();
      nb.disabled = true; $('mt-n').textContent = en ? 'Finding your location...' : '위치를 찾는 중이에요...';
      navigator.geolocation.getCurrentPosition(function (p) { nb.disabled = false; me = [p.coords.latitude, p.coords.longitude]; order(); f(); }, no, { timeout: 12000, maximumAge: 60000 });
    }
    function pick(x) { auto = false; d = x; f(); }
    function keep(e) { if (e.target.closest('a')) try { history.replaceState({ mt: [q.value, d, r.value, auto, only] }, ''); } catch (x) {} }
    function tap(e) {   // 하트: 저장하거나 뺀다. 줄이 자리를 옮기므로 누른 하트에 초점을 되돌린다
      var b = e.target.closest('.mt-heart'), i, on; if (!b) return;
      i = b.dataset.h; on = b.getAttribute('aria-pressed') !== 'true'; fav(i, on); order(); f();
      toast(on ? (me ? (en ? 'Saved.' : '저장했어요.') : en ? 'Saved. It now shows at the top.' : '저장했어요. 이제 맨 위에 보여요.') : en ? 'Removed from saved.' : '저장을 뺐어요.');
      b = (ul.hidden ? box : ul).querySelector('[data-h="' + i + '"]'); if (b) b.focus({ preventScroll: true });
    }
    ul.addEventListener('click', tap); box.addEventListener('click', tap);
    sv.addEventListener('click', function () { only = !only; auto = true; f(); });   // 저장한 곳만: 날짜와 상관없이 모두
    db.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pick(b.dataset.d); });
    $('mt-oth').addEventListener('click', function (e) { if (e.target.closest('button')) { pick(''); bs[0].focus({ preventScroll: true }); } });
    r.addEventListener('change', f);
    q.addEventListener('input', f); q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) q.blur(); });   // 휴대폰 자판 닫기
    nb.addEventListener('click', near);
    $('mt-clr').addEventListener('click', function () { q.value = r.value = ''; auto = true; only = false; f(); q.focus({ preventScroll: true }); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) relist(); });   // 열어 둔 채 시간이 지나면 끝난 모임을 뺀다
    // 클럽 페이지를 보고 뒤로 오면 고른 조건 그대로: 이 방문 기록에만 두고 주소에는 넣지 않는다
    ul.addEventListener('click', keep); box.addEventListener('click', keep);
    var s = history.state && history.state.mt; if (s) { q.value = s[0]; d = s[1]; r.value = s[2]; auto = s[3] !== false; only = !!s[4]; }
    $('mt-f').hidden = false; order(); f(); relist = function () { order(); f(); };
    window.addEventListener('pageshow', function (e) { if (e.persisted) relist(); });   // 다른 페이지에서 저장하거나 신청하고 뒤로 왔을 때
  }

  // ---------- 클럽 페이지 상자: 신청받는 모임이 있을 때만 보인다 ----------
  function box() {
    rpc('cm_week', { p_club: C.club }).then(function (j) {
      var on = j.meets.filter(function (m) { return m.status === 'open' && !m.started; }), a = on.concat(offs(j.meets)).sort(soon).slice(0, 3);
      if (!a.length) return;
      $('mt-ul').innerHTML = a.map(function (m) { return m.off ? offLi(m) : '<li><b>' + whenH(m) + '</b> <span>' + (m.gcap ? gtxt(st(m).gl, m.gover) : en ? 'Members only' : '회원만') + '</span></li>'; }).join('');
      if (!on.length) $('mt-box').querySelector('.btn').style.display = 'none';
      $('mt-box').hidden = false;
    }).catch(function () {});
  }

  // ---------- 신청 화면 ----------
  var D, cur, kd = 'g', dev, mk = null, busy = false, all = false, tm, kept = false;
  function device() {
    var t = ls('op_device');
    if (!t || !/^[A-Za-z0-9_-]{20,100}$/.test(t)) { var a = new Uint8Array(24); crypto.getRandomValues(a);
      t = btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_'); ls('op_device', t); }
    return t;
  }
  function toast(t) { $('mt-toast').textContent = t; clearTimeout(tm); tm = setTimeout(function () { $('mt-toast').textContent = ''; }, 7000); }
  function fail(e) { return ERR[e && e.code] || ERR.net; }
  function st(m) {   // 앉은 사람, 게스트 수, 내 신청, 내가 앉을 자리가 있는지
    var y = m.people.filter(function (p) { return !p.w; }), g = y.filter(function (p) { return p.g; }).length, left = m.cap - y.length;
    return { y: y, g: g, w: m.people.length - y.length, me: m.people.filter(function (p) { return p.me; })[0], ml: Math.max(0, Math.min(left, m.mcap == null ? left : m.mcap - (y.length - g))), gl: Math.max(0, Math.min(left, m.gcap - g)) };
  }
  // 회원 신청, 게스트 신청 버튼이 따로 (2026-12-29 소유자 결정). 회원 신청은 카톡방 링크(#m=키)로 들어온 사람만 되고, 키가 없으면 누를 때 알려 준다
  function kinds(m) { return (m.mcap === 0 ? '' : 'm') + (m.gcap ? 'g' : ''); }
  function kname(k) { return en ? (k === 'm' ? 'Member' : 'Guest') : k === 'm' ? '회원' : '게스트'; }
  function dot(p) { return p.me ? 'me' : p.g ? 'g' : 'm'; }
  function place() { return en ? C.place || D.club.place : D.club.place; }
  function rows(m, g) { return '<dl><dt>' + (en ? 'When' : '언제') + '</dt><dd>' + whenH(m) + '</dd><dt>' + (en ? 'Where' : '어디서') + '</dt><dd>' + esc(place()) + '</dd>' + (g ? gfee(m) : '') + (m.note ? '<dt>' + (en ? 'Note' : '안내') + '</dt><dd>' + esc(m.note) + '</dd>' : '') + '</dl>'; }
  // 신청한 순서: 회원, 게스트 따로 1번부터(people은 신청한 차례로 온다). 취소하고 다시 신청하면 새 신청이라 맨 뒤가 된다
  function nth(m, p) { return st(m).y.filter(function (x) { return x.g === p.g; }).indexOf(p) + 1; }
  // 카드에는 회원 두 줄, 게스트 한 줄까지만(인원이 많아도 카드 크기가 같게), 전체와 대기 명단은 '명단 모두 보기' 창에서 (소유자 2026-12-29)
  function names(m, q, full) {
    function row(t, c, a) { return '<p class="mt-names' + (c ? '' : ' w') + '"><span class="nb">' + (c ? '<i class="' + c + '"></i>' : '') + t + '</span>' + '<br>' + (a.length ? '' : '<span class="no">' + (en ? 'None yet' : '아직 없어요') + '</span>') + a.map(function (p, i) {
      return '<span class="nb' + (p.me ? ' me' : '') + '">' + (p.w || i + 1) + '. ' + esc(p.n) + (p.w ? ' ' + (en ? (p.g ? 'guest' : 'member') : p.g ? '게스트' : '회원') : '') + (p.me ? (en ? ' (me)' : ' (나)') : '') + '</span>'; }).join(' ') + '</p>'; }
    var w = m.people.filter(function (p) { return p.w; }), g = q.y.filter(function (p) { return p.g; }), b = q.y.filter(function (p) { return !p.g; });
    return row(en ? 'Members ' + b.length : '회원 ' + b.length + '명', 'm', b) + row(en ? 'Guests ' + g.length : '게스트 ' + g.length + '명', 'g', g) + (!full ? '' : w.length ? row(en ? 'Waitlist ' + w.length : '대기 ' + w.length + '명', '', w) : '');
  }
  function mynth(m, p) { var n = nth(m, p); return en ? (p.g ? 'Guest no. ' : 'Member no. ') + n : (p.g ? '게스트 ' : '회원 ') + n + '번째'; }
  function card(m) {
    var q = st(m), off = m.status !== 'open', k = kinds(m), live = !off && !m.started, btn = '', tag = '';
    if (live && q.me) btn = '<button type="button" class="x" data-out="' + q.me.me + '">' + (en ? 'Cancel my spot' : '신청 취소하기') + '</button>';
    else if (live) btn = k.split('').map(function (x) { var n = x === 'm' ? q.ml : q.gl, t = kname(x);   // 남은 자리는 버튼 안에
      if (x === 'g' && m.gover) return '<button type="button" class="w" data-in="' + m.id + '" data-kind="g" disabled><b><i class="g"></i>' + (en ? t : t + ' 신청') + '</b><small>' + (en ? 'Closed' : '마감됐어요') + '</small></button>';
      return '<button type="button" class="' + (n ? 'go' : 'w') + '" data-in="' + m.id + '" data-kind="' + x + '"><b><i class="' + x + '"></i>' + (en ? t : t + (n ? ' 신청' : ' 대기')) + '</b><small>' + (n ? (en ? n + (n === 1 ? ' spot left' : ' spots left') : n + '자리 남음') : (en ? 'Join waitlist' : '자리 다 참')) + '</small></button>'; }).join('');
    if (live && k.length < 2) tag = ' <span class="mt-d f">' + (en ? kname(k) + 's only' : kname(k) + '만 받아요') + '</span>';
    return '<article class="mt-card' + (off ? ' off' : '') + (q.me && !off ? ' my' : '') + '" id="m' + m.id + '">' +
      (q.me && !off ? '<p class="mt-mine' + (q.me.w ? ' w' : '') + '"><b>' + (q.me.w ? (en ? 'You are no. ' + q.me.w + ' on the waitlist' : '대기 ' + q.me.w + '번으로 신청했어요') : (en ? 'You are in, ' + mynth(m, q.me).replace(/^./, function (x) { return x.toLowerCase(); }) : mynth(m, q.me) + '로 참석해요')) + '</b>' + (q.me.w ? '<br>' + (en ? 'You move up when a spot opens. No alerts, so check back.' : '자리가 나면 저절로 참석돼요. 알림은 없어요.') : '') + '</p>' : '') +
      '<div class="mt-t"><div class="mt-hd"><h3><span>' + esc(dstr(m)) + '</span><span>' + esc(tstr(m)) + '</span></h3><p class="mt-tags"><span class="mt-d' + (live ? '' : ' f') + '">' + (off ? offT() : m.started ? (en ? 'Started' : '이미 시작했어요') : dday(m, D.today)) + '</span>' + tag + '</p></div>' +
      (off ? '' : '<dl><dt>' + (en ? 'Signed up' : '신청') + '</dt><dd>' + cnt(q.y.length, m.cap) + '</dd>' + gfee(m) + gdue(m) + '</dl>' +
        court(m.cap, m.mcap == null ? q.y.map(dot) : seats(m, q.y.filter(function (p) { return !p.g; }).map(dot), q.y.filter(function (p) { return p.g; }).map(dot))) +
        '</div><div class="mt-lo"><div class="mt-nm">' + (m.note ? '<p class="mt-nt">' + esc(m.note) + '</p>' : '') + names(m, q) + (m.people.length ? '<p class="mt-all"><span>' + (q.w ? (en ? q.w + ' waiting' : '대기 ' + q.w + '명') : '') + '</span><button type="button" data-all="' + m.id + '">' + (en ? 'Full list' : '명단 모두 보기') + '</button></p>' : '') + '</div>') + (off ? '</div>' : '') +
      (btn ? '<div class="mt-a' + (live && !q.me && k.length > 1 ? ' two' : '') + '">' + btn + '<button type="button" data-share="' + m.id + '">' + (en ? 'Share' : '공유') + '</button></div>' : '') + (off ? '' : '</div>') + '</article>';   // mt-lo: 명단과 버튼. 버튼은 이 안에서만 화면 아래에 붙어서 날짜를 가리지 않는다
  }
  function draw() {
    var a = D.meets, n = 0, cut = all ? 99 : 4, mine = a.filter(function (m) { return m.status === 'open' && st(m).me; });   // 처음에는 가까운 모임 4개만. 내가 신청한 모임은 항상 보인다
    $('mt-pl').textContent = place(); $('mt-info').hidden = !a.length;
    $('mt-my').innerHTML = mine.length ? '<h2>' + (en ? 'My sign-ups' : '내가 신청한 모임') + '</h2><ul>' + mine.map(function (m) { var p = st(m).me, w = p.w; return '<li><a href="#m' + m.id + '"><b>' + whenH(m) + '</b><span' + (w ? ' class="w"' : '') + '>' + (w ? (en ? 'Waitlist no. ' + w : '대기 ' + w + '번') : (en ? 'In, ' : '참석, ') + mynth(m, p)) + '</span></a></li>'; }).join('') + '</ul>' : '';
    $('mt-my').hidden = !mine.length;
    $('mt-cards').innerHTML = a.filter(function (m) { return n++ < cut || mine.indexOf(m) >= 0; }).map(card).join('');
    $('mt-more').hidden = all || a.length <= cut; $('mt-more').textContent = en ? 'Show ' + (a.length - cut) + ' later meets' : '그 뒤 모임 ' + (a.length - cut) + '개 더 보기';
    $('mt-cards').hidden = !a.length; $('mt-empty').hidden = !!a.length; $('mt-tip').hidden = !a.length; $('mt-lp').hidden = !a.length || !!mine.length; big();
  }
  function load() {
    return rpc('cm_week', { p_club: C.club, p_device: dev, p_member: mk }).then(function (j) {
      D = j; if (mk && !j.member) { mk = null; ls('cm_m_' + C.club, null); toast(ERR.member); }
      $('mt-load').hidden = true; $('mt-down').hidden = true; draw(); });
  }
  function down() { $('mt-load').hidden = true; if (!D) $('mt-down').hidden = false; }
  function ga(n) { try { if (window.gtag) window.gtag('event', n, { club_id: C.club }); } catch (e) {} }
  function find(id) { return D.meets.filter(function (m) { return m.id === +id; })[0]; }
  function sheet(id, k) {
    if (k === 'm' && !D.member) return pop(en ? 'Members use the group chat link' : '회원은 카톡방 링크로 신청해요', '<p>' + (en ? 'Open the sign-up link posted in your club group chat, then tap Member sign-up.' : '클럽 카톡방에 올라온 신청 링크를 눌러 들어오면 회원으로 신청할 수 있어요.') + '</p>', en ? 'OK' : '확인');
    cur = find(id); kd = k; var p = {}; try { p = JSON.parse(ls('cm_profile')) || {}; } catch (e) {}
    $('mt-n').value = $('mt-n').value || p.n || '';
    if (p.l) { var r = document.querySelector('[name=mtl][value="' + p.l + '"]'); if (r) r.checked = true; }
    pick(); err(); $('mt-dg').showModal(); $('mt-dg').scrollTop = 0;
  }
  function pick() {   // 누른 버튼(회원, 게스트)에 맞게 제목, 전화번호 칸, 비용, 대기 안내를 바꾼다
    var k = kd, q = st(cur), wait = !(k === 'm' ? q.ml : q.gl);
    $('mt-dt').textContent = en ? kname(k) + (wait ? ' waitlist' : ' sign-up') : kname(k) + (wait ? ' 대기 신청' : ' 신청');
    $('mt-ds').innerHTML = rows(cur, k !== 'm') + (wait ? '<p>' + (en ? 'Full. You move up when a spot opens.' : '자리가 다 찼어요. 자리가 나면 순서대로 참석돼요.') + '</p>' : '');
    $('mt-pw').hidden = $('mt-cw').hidden = k !== 'g'; $('mt-pv').hidden = $('mt-tw').hidden = k === 'g';   // 회원은 동의 칸 없이 안내 링크만, 전화번호 대신 뒤 4자리 (2026-12-29 소유자 결정)
    $('mt-go').textContent = wait ? (en ? 'Join the waitlist' : '대기 신청하기') : (en ? 'Sign up' : '신청하기');
  }
  function err(k, t) {   // 틀린 칸 바로 아래에 적고 그 칸으로 옮긴다. k가 없으면 지우기만
    var w = { name: 'n', level: 'l', phone: 'p', tail: 't', consent: 'c' }, x = w[k] || (w[k] = 'z');
    ['n', 'l', 'p', 't', 'c'].forEach(function (i) { $('mt-e' + i).textContent = ''; }); $('mt-e').textContent = '';
    ['mt-n', 'mt-p', 'mt-t', 'mt-ok'].forEach(function (i) { $(i).removeAttribute('aria-invalid'); });
    if (!k) return;
    if (x === 'z') { $('mt-e').textContent = t; $('mt-e').scrollIntoView({ block: 'nearest' }); return; }
    $('mt-e' + x).textContent = t; var f = x === 'l' ? document.querySelector('[name=mtl]') : $(x === 'c' ? 'mt-ok' : 'mt-' + x);
    if (x !== 'l') f.setAttribute('aria-invalid', 'true');
    f.focus({ preventScroll: true }); $('mt-e' + x).parentNode.scrollIntoView({ block: 'nearest' }); $('mt-e' + x).scrollIntoView({ block: 'nearest' });
  }
  function pop(title, html, yes, no, cb) {   // 알림 창: 신청 결과(확인 하나), 취소 물어보기(둘)
    $('mt-rt').textContent = title; $('mt-rb').innerHTML = html; $('mt-yes').textContent = yes; $('mt-no').hidden = !no; $('mt-no').textContent = no || '';
    $('mt-yes').className = 'btn' + (no ? ' red' : ''); $('mt-yes').onclick = function () { $('mt-rs').close(); if (cb) cb(); }; $('mt-rs').showModal();
  }
  function done(m, wait, g) {   // 명단을 새로 받은 뒤에 부른다
    var p = find(m.id), me = p && st(p).me;
    pop(wait ? (en ? 'You are no. ' + wait + ' on the waitlist' : '대기 ' + wait + '번으로 신청됐어요') : (en ? 'You are in' : '신청됐어요'), rows(m, g).replace('</dl>', me && !me.w ? '<dt>' + (en ? 'Order' : '순서') + '</dt><dd>' + mynth(p, me) + '</dd></dl>' : '</dl>') +
      (wait ? '<p>' + (en ? '<b>No spot yet.</b> You move up when one opens. No alerts, so check back.' : '<b>아직 참석이 아니에요.</b> 자리가 나면 저절로 참석돼요. 알림은 없어요.') + '</p>' : '') +
      '<p>' + (en ? 'To cancel, open this link again.' : '취소하려면 이 링크를 다시 열어 주세요.') + '</p>' + (kept ? '<p>' + (en ? 'We saved this club for you. It shows at the top of Club meets.' : '이 클럽을 저장했어요. 클럽 모임 목록 맨 위에 보여요.') + '</p>' : ''), en ? 'OK' : '확인');
  }
  function page() {
    dev = device(); mk = ls('cm_m_' + C.club) || null;
    load().catch(down);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && D && !$('mt-dg').open && !$('mt-rs').open && !$('mt-lk').open) load().catch(function () {}); });
    $('mt-again').addEventListener('click', function () { $('mt-down').hidden = true; $('mt-load').hidden = false; load().catch(down); });
    addEventListener('resize', big);
    $('mt-more').addEventListener('click', function () { var n = $('mt-cards').children.length; all = true; draw(); var c = $('mt-cards').children[n]; if (c) { c.tabIndex = -1; c.focus({ preventScroll: true }); } });
    $('mt-cards').addEventListener('click', function (e) {
      var b = e.target.closest('button'), m; if (!b || busy) return;
      if (b.dataset.all) { m = find(b.dataset.all); return pop(en ? dstr(m) + ' list' : dstr(m) + ' 명단', '<div class="mt-full">' + (m.note ? '<p>' + esc(m.note) + '</p>' : '') + names(m, st(m), true) + '</div>', en ? 'Close' : '닫기'); }
      if (b.dataset.in) return sheet(b.dataset.in, b.dataset.kind);
      if (b.dataset.out) {
        m = D.meets.filter(function (x) { var y = st(x).me; return y && y.me === +b.dataset.out; })[0];
        return pop(en ? 'Cancel your spot?' : '신청을 취소할까요?', '<p class="mt-big">' + whenH(m) + '</p><p>' + (en ? 'If you sign up again, you go to the end of the line.' : '다시 신청하면 맨 뒤 순서가 돼요.') + '</p>', en ? 'Yes, cancel' : '네, 취소할게요', en ? 'No, keep it' : '아니요, 그대로 둘게요', function () {
          busy = true; rpc('cm_cancel', { p_signup: +b.dataset.out, p_device: dev }).then(function () { ga('club_meet_cancel'); toast(en ? 'Cancelled.' : '신청을 취소했어요.'); return load(); }).catch(function (x) {   // 답을 못 받았으면 명단을 다시 받아 실제로 취소됐는지 본다
            if (ERR[x && x.code] && x.code !== 'net') return toast(fail(x));
            return load().then(function () { var n = find(m.id); toast(n && st(n).me ? ERR.net : en ? 'Cancelled.' : '신청을 취소했어요.'); }).catch(function () { toast(ERR.net); }); }).then(function () { busy = false; }); });
      }
      if (b.dataset.share) { m = find(b.dataset.share); var t = (en ? C.name : D.club.name) + '\n' + when(m) + '\n' + place(), u = location.origin + location.pathname;   // 회원 키는 넣지 않는다
        var cp = function () { navigator.clipboard.writeText(t + '\n' + u).then(function () { toast(en ? 'Copied.' : '모임 안내를 복사했어요. 카톡에 붙여 넣으세요.'); }).catch(function () { toast(u); }); };
        if (PLSH.sheet) navigator.share({ text: t, url: u }).catch(function (e) { if (!e || (e.name !== 'AbortError' && e.name !== 'InvalidStateError')) cp(); }); else if (PLSH.kakao) PLSH.out('meet.' + m.id, t + '\n' + u, cp); else cp(); }
    });
    $('mt-x').addEventListener('click', function () { $('mt-dg').close(); }); finder();
    $('mt-no').addEventListener('click', function () { $('mt-rs').close(); });
    $('mt-form').addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return;
      var n = $('mt-n').value.trim(), l = (document.querySelector('[name=mtl]:checked') || {}).value, k = kd, go = $('mt-go'), was = go.textContent;
      if (n.length < 2) return err('name', ERR.name);
      if (!l) return err('level', ERR.level);
      if (k === 'g' && !/^01[016789]\d{7,8}$/.test($('mt-p').value.replace(/\D/g, ''))) return err('phone', ERR.phone);
      if (k === 'm' && !/^\d{4}$/.test($('mt-t').value)) return err('tail', ERR.tail);
      if (k === 'g' && !$('mt-ok').checked) return err('consent', ERR.consent);
      function saved() { ls('cm_profile', JSON.stringify({ n: n, l: l })); kept = C.club !== 'sample' && fav(C.club, true); $('mt-dg').close(); }   // 신청한 클럽은 저장한 곳에 (2026-12-29 소유자 요청)
      busy = true; go.disabled = true; go.textContent = en ? 'Sending...' : '신청하는 중이에요...'; err();
      rpc('cm_signup', { p_meet: cur.id, p_name: n, p_level: l, p_phone: k === 'm' ? null : $('mt-p').value, p_device: dev, p_consent: true /* 게스트는 동의, 회원은 안내 링크를 보인 것. DB는 참만 받고 저장하지 않는다 */, p_member: k === 'm' ? mk : null, p_tail: k === 'm' ? $('mt-t').value : null }).then(function (j) {
        ga('club_meet_signup'); saved(); var m = cur; return load().catch(function () {}).then(function () { done(m, j.wait_no, k === 'g'); });
      }).catch(function (x) {
        var c = ERR[x && x.code] ? x.code : 'net';
        if (c === 'net' || c === 'already') {   // 답이 안 왔지만 신청은 들어갔을 수 있다: 명단에서 내 신청을 찾아본다
          go.textContent = en ? 'Checking...' : '신청됐는지 확인하는 중이에요...';
          return load().then(function () { var m = find(cur.id), y = m && st(m).me; if (!y) return err(c, ERR[c]); saved(); done(m, y.w, y.g); }, function () { err('net', ERR.slow); });
        }
        if (c === 'dup') return link(n, k === 'm' ? $('mt-t').value : $('mt-p').value.replace(/\D/g, '').slice(-4)).catch(function () {}).then(function () {   // 다른 앱에서 신청해 둔 본인이면 그 신청을 이 기기에 잇는다
          var y = find(cur.id) && st(find(cur.id)).me; if (y) { saved(); found(ERR.already); } else err('name', k === 'g' ? ERR.dupg : ERR.dup); });
        err(c, c === 'name' ? ERR.chars : ERR[c]); if (/closed|started|member/.test(c)) load().catch(function () {});
      }).then(function () { busy = false; go.disabled = false; go.textContent = was; });
    });
  }
  // 다른 휴대폰이나 앱에서 한 신청 찾기 (2026-12-29 소유자 결정): 이름과 휴대폰 번호 뒤 4자리
  function link(n, d) { return rpc('cm_link', { p_club: C.club, p_name: n, p_tail: d, p_device: dev }).then(function (j) { if (!j.linked) throw { code: j.error || 'link_wrong' }; return load(); }); }
  function found(t) {
    pop(t, '<ul>' + D.meets.filter(function (m) { return m.status === 'open' && st(m).me; }).map(function (m) { return '<li>' + whenH(m) + '</li>'; }).join('') + '</ul><p>' + (en ? 'To cancel, tap <b>Cancel my spot</b> on the meet.' : '취소하려면 모임에서 <b>신청 취소하기</b>를 누르세요.') + '</p>', en ? 'OK' : '확인', null, function () { if (!$('mt-my').hidden) $('mt-my').scrollIntoView({ block: 'start' }); });
  }
  function finder() {
    var bad = function (t, i) { $('mt-le').textContent = t; if (i) $(i).focus(); }, go = $('mt-lg'), was = go.textContent;
    document.querySelectorAll('[data-lk]').forEach(function (b) { b.addEventListener('click', function () { var p = {}; try { p = JSON.parse(ls('cm_profile')) || {}; } catch (e) {} $('mt-ln').value = $('mt-ln').value || p.n || ''; bad(''); $('mt-lk').showModal(); }); });
    $('mt-lx').addEventListener('click', function () { $('mt-lk').close(); });
    ['mt-t', 'mt-ld'].forEach(function (i) { $(i).addEventListener('input', function () { var v = this.value.replace(/\D/g, ''); if (v !== this.value) this.value = v; }); });
    $('mt-lf').addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return; var n = $('mt-ln').value.trim(), d = $('mt-ld').value;
      if (n.length < 2) return bad(ERR.name, 'mt-ln'); if (!/^\d{4}$/.test(d)) return bad(ERR.tail, 'mt-ld');
      busy = true; go.disabled = true; go.textContent = en ? 'Looking...' : '찾는 중이에요...'; bad('');
      link(n, d).then(function () { $('mt-lk').close(); $('mt-ld').value = ''; found(en ? 'Found your sign-up' : '신청을 찾았어요'); }).catch(function (x) { bad(ERR[x && x.code] || ERR.net); }).then(function () { busy = false; go.disabled = false; go.textContent = was; });
    });
  }
  function init() { if (C.kind === 'hub') hub(); else if (C.kind === 'box') box(); else page(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
