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
// 오픈플레이 모집판 신청 화면 (openplay/<id>.html, en/openplay/<id>.html)
// Supabase 함수(op_week, op_signup, op_cancel, op_pay_report, op_link)만 부른다. 신청자 목록(가운데 가린 이름)과 계좌는 함수 응답으로 받아 화면에서만 그린다.
// localStorage에는 기기 토큰과 내가 쓴 이름/성별/레벨/DUPR만 둔다 (다음 신청 때 자동으로 채움) (계좌, 전화번호, 비밀번호는 저장하지 않음).
(function () {
  'use strict';
  var C = window.OPCFG || {}, ko = C.lang !== 'en';
  var T = ko ? {
    wd: ['월', '화', '수', '목', '금', '토', '일'], ppl: '명', male: '남', female: '여', f: '여', m: '남',
    full: '마감', wait: '대기', closed: '신청 받지 않음', cancelled: '취소(코트 사정)', started: '시작함', paused: '지금은 신청을 잠시 받지 않아요.',
    waitOpen: function (n, m) { return '정원 마감, 대기 ' + n + '/' + m; },
    minNeed: function (m, k) { return '최소 ' + m + '명'; }, minOk: function (m) { return '최소 ' + m + '명'; },
    confirmed: '확정', order: function (n) { return n + '번째'; }, waitNo: function (n) { return '대기 ' + n + '번'; },
    late: function (w) { return '늦은 취소 (늦은 취소비 ' + w + ')'; }, late0: '늦은 취소로 기록됐어요 (취소비 없음)', courtCancel: '코트 사정으로 취소된 모임이에요',
    cancel: '취소', mine: '내 신청', names: function (n) { return '신청자 ' + n + '명 보기'; },
    rule: function (h, w) { return h + '시간 전까지 무료 취소, 이후 취소비 ' + w + '. 대기는 언제든 무료.'; },
    ruleFree: function (h) { return '시작 ' + h + '시간 전까지 무료 취소예요.'; },
    won: function (n) { return n.toLocaleString('ko-KR') + '원'; },
    pick: '시간을 골라 주세요', apply: function (n) { return n > 1 ? n + '개 한 번에 신청하기' : '신청하기'; }, next: function (n) { return n + '개 선택, 신청하기'; }, update: '내 정보 고치기',
    askCancel: '이 모임 신청을 취소할까요?',
    askLate: function (h, w) { return '시작 ' + h + '시간 안이라 늦은 취소로 기록돼요. 늦은 취소비 ' + w + '은 코트에 직접 내 주세요. 취소할까요?'; },
    askLate0: function (h) { return '시작 ' + h + '시간 안이라 늦은 취소로 기록돼요 (취소비 없음). 취소할까요?'; },
    askUpdate: function (o, n) { return '이 기기에서 한 신청의 이름이 모두 "' + n + '"(으)로 바뀌어요 (지금: ' + o + '). 바꿀까요?'; },
    r: { confirmed: '확정', waiting: '대기', hold: '결제 대기', updated: '정보 고침', full: '마감되어 신청 못 함', closed: '신청 받지 않는 모임', started: '이미 시작한 모임', limit: '하루 모임 10개까지만 신청할 수 있어요', dup: '이미 같은 이름과 전화번호로 신청되어 있어요. 내 신청이 안 보이면 "내 신청 불러오기"를 눌러 주세요' },
    err: { nickname: '이름은 2~12자로, 링크나 전화번호 없이 써 주세요.', phone: '전화번호를 확인해 주세요 (예: 010-1234-5678).', gender: '성별을 골라 주세요.', level: '레벨을 골라 주세요.', dupr: 'DUPR은 비우거나 숫자(예: 3.25)로 써 주세요.',
      pin: '비밀번호는 숫자 4자리로 써 주세요.', consent: '안내에 동의해 주세요.', device: '이 브라우저에서는 신청할 수 없어요.', sessions: '모임을 다시 골라 주세요.', not_yours: '이 기기에서 한 신청만 취소할 수 있어요.',
      not_active: '이미 취소된 신청이에요.', same_day: '이용 당일에는 취소할 수 없어요.', expired: '결제 대기 시간이 지나 자리가 다음 분께 넘어갔어요.', not_hold: '결제 대기 중인 신청이 아니에요.', started: '이미 시작한 모임은 취소할 수 없어요.', no_court: '지금 신청을 받지 않는 코트예요.', net: '연결이 안 돼요. 잠시 뒤 다시 해 주세요.' },
    payTitle: '참가비 입금 안내', confFor: '확정된 모임', lateFor: '늦은 취소한 모임', payLate: '늦은 취소비 입금 안내', bank: '은행', acct: '계좌번호', holder: '예금주', fee: '참가비', lateFee: '늦은 취소비',
    copy: '복사', copied: '복사됨', payWait: '확정되면 입금 계좌가 보여요.', gone: '고른 모임 가운데 이제 신청할 수 없는 것은 뺐어요.', payAsk: '참가비 안내', payAskT: '참가비 내는 방법은 코트에 문의해 주세요.', done: '신청 결과', share: '신청 내용 복사',
    shareTxt: function (s) { return s + ' 신청했어요'; }, mineEmpty: '',
    sh: '공유', shHead: function (n) { return n + ' 오픈플레이'; }, shAll: function (n) { return n + ' 오픈플레이 일정'; }, shN: function (n, c) { return n + '/' + c + '명 모임'; }, shWait: '대기 신청', shLink: '신청: ', shAt: function (t) { return '인원은 ' + t + ' 기준'; },
    shCopied: '복사했어요. 단톡방에 붙여 넣으세요.', shManual: '아래 글을 복사해 주세요',
    hold: '결제 대기', holdN: function (n) { return '결제 대기 ' + n; }, holdUntil: function (t) { return t + '까지 결제 후 "결제했어요"를 눌러 주세요.'; }, holdUntilAcct: function (t) { return t + '까지 입금 후 "입금했어요"를 눌러 주세요.'; }, holdUntilBoth: function (t) { return t + '까지 아래 방법 중 하나로 결제하고 "결제했어요"를 눌러 주세요.'; },
    payGo: '결제하러 가기', payGoNaver: '네이버 예약에서 결제하기', orAcct: '또는 아래 계좌로 입금', report: '결제했어요', reportAcct: '입금했어요', noAcct: '계좌 안내가 아직 없어요. 코트에 문의해 주세요.', paidOk: '운영자 결제 확인됨', paidWait: '운영자 확인 전',
    askReport: '결제를 마쳤나요? 누른 순서대로 순번이 정해져요.', askReportAcct: '입금을 마쳤나요? 누른 순서대로 순번이 정해져요.',
    reported: function (o) { return '확정됐어요 (' + o + '번째). 운영자가 결제를 확인해요.'; },
    ruleDay: '전날 23:59까지 무료 취소, 당일은 취소 불가.', ruleDayLink: ' 네이버 예약도 따로 취소해 주세요.', ruleDayBoth: ' 네이버 예약으로 결제했다면 그쪽도 따로 취소해 주세요.',
    noSameDay: '당일 취소는 안 돼요', payNote: '결제는 신청한 이름으로 해 주세요.',
    linkOk: function (n) { return '신청 ' + n + '개를 불러왔어요. 이 기기에서도 보고 취소할 수 있어요.'; },
    linkWrong: function (n) { return '이 전화번호와 비밀번호로 된 신청이 없어요. 남은 횟수 ' + n + '번.'; },
    linkLocked: function (t) { return '10번 틀려서 잠시 막혔어요. ' + t + ' 이후에 다시 해 주세요.'; }
  } : {
    wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ppl: '', male: 'M', female: 'F', f: 'F', m: 'M',
    full: 'Full', wait: 'Waitlist', closed: 'Not taking sign-ups', cancelled: 'Cancelled (court)', started: 'Started', paused: 'Sign-ups are paused for now.',
    waitOpen: function (n, m) { return 'Full, waitlist ' + n + '/' + m; },
    minNeed: function (m, k) { return 'Min ' + m; }, minOk: function (m) { return 'Min ' + m; },
    confirmed: 'Confirmed', order: function (n) { return 'No. ' + n; }, waitNo: function (n) { return 'Waitlist ' + n; },
    late: function (w) { return 'Late cancellation (fee ' + w + ')'; }, late0: 'Recorded as a late cancellation (no fee)', courtCancel: 'This slot was cancelled by the court',
    cancel: 'Cancel', mine: 'My sign-ups', names: function (n) { return 'See ' + n + ' signed up'; },
    rule: function (h, w) { return 'Free cancellation until ' + h + ' hours before, then a ' + w + ' fee. Waitlist: always free.'; },
    ruleFree: function (h) { return 'Free cancellation until ' + h + ' hours before the start.'; },
    won: function (n) { return n.toLocaleString('en-US') + ' won'; },
    pick: 'Pick a time slot', apply: function (n) { return n > 1 ? 'Sign up for ' + n : 'Sign up'; }, next: function (n) { return n + ' selected, sign up'; }, update: 'Update my details',
    askCancel: 'Cancel this sign-up?',
    askLate: function (h, w) { return 'It is less than ' + h + ' hours before the start, so this counts as a late cancellation. Please pay the ' + w + ' late fee to the court directly. Cancel?'; },
    askLate0: function (h) { return 'It is less than ' + h + ' hours before the start, so this is recorded as a late cancellation (no fee). Cancel?'; },
    askUpdate: function (o, n) { return 'The name on all sign-ups made on this device will change to "' + n + '" (now: ' + o + '). Change?'; },
    r: { confirmed: 'Confirmed', waiting: 'Waitlist', hold: 'Awaiting payment', updated: 'Details updated', full: 'Full, not signed up', closed: 'Not taking sign-ups', started: 'Already started', limit: 'You can sign up for up to 10 slots a day', dup: 'Already signed up with this name and phone number. If you do not see it, use "Load my sign-ups"' },
    err: { nickname: 'Enter a name of 2 to 12 characters, without links or phone numbers.', phone: 'Check your phone number (e.g. 010-1234-5678). A Korean mobile number is needed.', gender: 'Choose your gender.', level: 'Choose your level.', dupr: 'Leave DUPR empty or enter a number such as 3.25.',
      pin: 'Please enter a 4-digit PIN.', consent: 'Please agree to the notice.', device: 'Sign-ups do not work in this browser.', sessions: 'Please pick the slots again.', not_yours: 'You can only cancel sign-ups made on this device.',
      not_active: 'This sign-up is already cancelled.', same_day: 'Cancellations are not possible on the day.', expired: 'The payment time ran out and the spot went to the next person.', not_hold: 'This sign-up is not awaiting payment.', started: 'A slot that has started cannot be cancelled.', no_court: 'This court is not taking sign-ups.', net: 'Could not connect. Please try again shortly.' },
    payTitle: 'Paying the fee', confFor: 'Confirmed', lateFor: 'Late cancellation', payLate: 'Paying the late fee', bank: 'Bank', acct: 'Account', holder: 'Account holder', fee: 'Fee', lateFee: 'Late fee',
    copy: 'Copy', copied: 'Copied', payWait: 'The account for the fee appears once you are confirmed.', gone: 'We removed a session you picked because it can no longer be signed up for.', payAsk: 'Paying the fee', payAskT: 'Please ask the court how to pay the fee.', done: 'Result', share: 'Copy my sign-up (to paste in KakaoTalk)',
    shareTxt: function (s) { return 'Signed up: ' + s; }, mineEmpty: '',
    sh: 'Share', shHead: function (n) { return n + ' open play'; }, shAll: function (n) { return n + ' open play schedule'; }, shN: function (n, c) { return n + '/' + c + ' signed up'; }, shWait: 'waitlist open', shLink: 'Sign up: ', shAt: function (t) { return 'Numbers as of ' + t; },
    shCopied: 'Copied. Paste it into your chat.', shManual: 'Please copy this text',
    hold: 'Awaiting payment', holdN: function (n) { return 'awaiting payment ' + n; }, holdUntil: function (t) { return 'Pay by ' + t + ', then tap "I paid".'; }, holdUntilAcct: function (t) { return 'Transfer by ' + t + ', then tap "I transferred".'; }, holdUntilBoth: function (t) { return 'Pay by ' + t + ' in one of the ways below, then tap "I paid".'; },
    payGo: 'Go to payment', payGoNaver: 'Pay on Naver Booking', orAcct: 'Or transfer to this account', report: 'I paid', reportAcct: 'I transferred', noAcct: 'No account details yet. Please ask the court.', paidOk: 'payment checked by the organizer', paidWait: 'organizer has not checked yet',
    askReport: 'Have you paid? Places go in the order people tap "I paid".', askReportAcct: 'Have you transferred? Places go in the order people tap "I transferred".',
    reported: function (o) { return 'Confirmed (No. ' + o + '). The organizer will check your payment.'; },
    ruleDay: 'Free cancellation until 23:59 the day before; none on the day.', ruleDayLink: ' Cancel your Naver booking separately too.', ruleDayBoth: ' If you paid on Naver Booking, cancel there too.',
    noSameDay: 'No cancellations on the day', payNote: 'Please pay under your sign-up name.',
    linkOk: function (n) { return 'Loaded ' + n + ' sign-up' + (n > 1 ? 's' : '') + '. You can see and cancel ' + (n > 1 ? 'them' : 'it') + ' on this device too.'; },
    linkWrong: function (n) { return 'No sign-ups match this phone number and PIN. ' + n + ' tr' + (n === 1 ? 'y' : 'ies') + ' left.'; },
    linkLocked: function (t) { return 'Too many wrong tries. Please try again after ' + t + '.'; }
  };
  var LV_DUPR = { '초급': '2.0~2.5', '초중급': '2.5~3.0', '중급': '3.0~3.5', '중상급': '3.5~4.0', '상급': '4.0~' };
  function lvOpt(x) { return lv(x) + (LV_DUPR[x] ? ' (' + LV_DUPR[x] + ')' : ''); }
  var LV_EN = { '초급': 'Beginner', '초중급': 'Advanced beginner', '중급': 'Intermediate', '중상급': 'Upper intermediate', '상급': 'Advanced', '올레벨': 'All levels', '전체': 'All levels', '드릴': 'Drills', '남자': "Men's", '여자': "Women's", '혼복': 'Mixed doubles', '복식': 'doubles', '이상': ' or higher', '레벨 미정': 'Level not set' };
  // 관리 화면에서 직접 적는 글자라 '올레벨2', '초급&중급'처럼 섞여 있을 수 있음: 아는 말만 영어로 바꾸고 원래 글자를 괄호에 둠
  // 코트가 구분하려고 붙인 '올레벨2'의 숫자는 이용자가 뜻을 알 수 없어 빼고 보여 준다 (2026-12-29 소유자 요청). site.js, template.html도 같음. 저장된 이름은 그대로
  function lv(x) {
    x = String(x == null ? '' : x).replace(/올레벨\s*\d+/g, '올레벨');
    if (ko) return x;
    var t = String(x).replace(/(초중급|중상급|올레벨|초급|중급|상급|전체|드릴|남자|여자|혼복|복식|이상)(?=(\d)?)/g, function (m, a, d) { return LV_EN[a] + (d ? ' ' : ''); });
    return t === String(x) ? x : t + ' (' + x + ')';
  }
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // 휴대폰 번호: 숫자만 남겨 01X로 시작하는 10~11자리. 서버(op__phone)와 같은 기준. 기기에는 저장하지 않음
  function phoneOk(v) { var d = String(v || '').replace(/\D/g, ''); return /^01[016789]\d{7,8}$/.test(d) ? d : null; }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function device() {
    var t = ls('op_device');
    if (!t || !/^[A-Za-z0-9_-]{20,100}$/.test(t)) {
      var a = new Uint8Array(24); (window.crypto || window.msCrypto).getRandomValues(a);
      t = btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      ls('op_device', t);
    }
    return t;
  }
  function rpc(fn, body) {
    var h = { 'Content-Type': 'application/json', apikey: C.key };
    if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;   // 예전 anon 키(JWT)일 때만
    var ctl = window.AbortController ? new AbortController() : null, tm = ctl && setTimeout(function () { ctl.abort(); }, 10000);
    return fetch(C.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body), signal: ctl && ctl.signal })
      .then(function (r) { if (tm) clearTimeout(tm); return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) { var e = new Error((j && j.message) || 'net'); e.code = (j && j.message) || 'net'; e.http = r.status; throw e; } return j; }); });
  }

  // ---------- 예시 화면 (sample): 서버에 아무것도 보내지 않고 이 탭 안에서만 신청/취소를 흉내 낸다 ----------
  var DM = null;
  var SAMPLE_NAMES = ko ? ['김민준', '이서연', '박지훈', '최수아', '정도윤', '강하은', '조현우', '윤지민', '장서준', '임예린', '한승민', '오유진']
    : ['Minjun Kim', 'Seoyeon Lee', 'Jihoon Park', 'Sua Choi', 'Doyun Jung', 'Haeun Kang', 'Hyunwoo Cho', 'Jimin Yoon', 'Seojun Jang', 'Yerin Lim', 'Seungmin Han', 'Yujin Oh'];
  var SAMPLE_LV = ['초급', '초중급', '중급', '중급', '중상급', '상급'];
  function mask(n) { n = String(n); var c = Array.from(n); return c.length <= 1 ? n : c.length === 2 ? c[0] + '*' : c[0] + new Array(c.length - 1).join('*') + c[c.length - 1]; }
  function demoState() {
    if (DM) return DM;
    var smp = C.sample, today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    var t0 = new Date(today + 'T00:00:00Z'), dow = (t0.getUTCDay() + 6) % 7, sess = [], base = {}, id = 1000;
    for (var k = 0; k <= 14; k++) {   // 15일치 (오늘 + 14일)
      var d = new Date(t0.getTime() + k * 86400000), wd = (d.getUTCDay() + 6) % 7 + 1, ds = d.toISOString().slice(0, 10);
      smp.slots.forEach(function (x) {
        if (x.date ? x.date !== ds : x.wd !== wd) return;   // date가 있으면 그 날짜에만
        var s = { session_id: ++id, play_date: ds, start_time: x.start + ':00', end_time: x.end + ':00', level: x.level, capacity: x.cap, fee_won: x.fee, status: 'open',
          wait_max: Math.ceil(x.cap / 2), starts_at: ds + 'T' + x.start + ':00+09:00' };
        var n = k + dow < 7 ? x.n : Math.floor(x.n / 2);
        base[s.session_id] = []; for (var j = 0; j < n; j++) base[s.session_id].push({ nickname: SAMPLE_NAMES[(j * 7 + x.wd * 3 + +x.start.slice(0, 2)) % SAMPLE_NAMES.length], gender: j < (x.f || 0) * n / Math.max(x.n, 1) ? 'F' : 'M', level: SAMPLE_LV[(j * 5 + x.wd) % SAMPLE_LV.length], seq: j });
        sess.push(s);
      });
    }
    var saved = []; try { saved = JSON.parse(sessionStorage.getItem('op_demo_' + C.court) || '[]'); } catch (e) {}
    DM = { today: today, sess: sess, base: base, mine: saved.filter(function (m) { return base[m.session_id]; }), seq: 100 };
    DM.mine.forEach(function (m) { DM.seq = Math.max(DM.seq, m.seq + 1); });
    return DM;
  }
  function dkey(ph, pin) { var t = String(phoneOk(ph)) + ':' + pin, h = 5381; for (var i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) >>> 0; return 'k' + h; }   // 예시 화면용 짧은 해시 (번호 원문은 저장 안 함)
  function demoSave() { try { sessionStorage.setItem('op_demo_' + C.court, JSON.stringify(DM.mine)); } catch (e) {} }
  // 예시 화면의 결제 방식: account 계좌(바로 확정), link 결제 링크 + 결제 대기, account_hold 계좌 + 결제 대기, link_account 둘 다 + 결제 대기
  var DMODE = C.sample ? (C.sample.pay_mode || (C.sample.pay_link ? 'link' : 'account')) : 'account';
  var LINKD = DMODE !== 'account';   // 결제 대기 흐름 (결제 대기, 결제했어요/입금했어요)
  function demoLive(st) { return /^(hold|confirmed|waiting)$/.test(st); }
  function demoCap(sid) { return DM.sess.filter(function (y) { return y.session_id === sid; })[0].capacity; }
  function demoList(sid) {   // 확정과 대기를 이어서 센 순서 (결제 링크: 확정(결제했어요 순서) > 결제 대기 > 대기)
    var cap = demoCap(sid);
    var L = DM.base[sid].map(function (x, j) { return { nickname: x.nickname, gender: x.gender, level: x.level, seq: x.seq, grp: LINKD && j >= cap ? 2 : 0 }; })
      .concat(DM.mine.filter(function (m) { return m.session_id === sid && demoLive(m.status); }).map(function (m) {
        m.grp = !LINKD ? 0 : m.status === 'hold' ? 1 : m.status === 'waiting' ? 2 : 0; return m; }));
    return L.sort(function (a, b) { return (a.grp - b.grp) || ((a.grp === 0 && a.rseq ? a.rseq : a.seq) - (b.grp === 0 && b.rseq ? b.rseq : b.seq)); });
  }
  function demoLinkFix() {   // 결제 대기 시간이 지나면 풀고, 빈자리가 있으면 내 대기를 결제 대기로
    DM.mine.forEach(function (m) { if (m.status === 'hold' && new Date(m.hold_until).getTime() <= Date.now()) { m.status = 'cancelled'; m.cancel_by = 'expired'; } });
    DM.sess.forEach(function (s) {
      var L = demoList(s.session_id), seats = L.filter(function (x) { return x.grp < 2; }).length;
      L.filter(function (x) { return x.grp === 2 && x.signup_id; }).forEach(function (x) {
        if (seats < s.capacity) { x.status = 'hold'; x.hold_until = new Date(Math.min(Date.now() + 120 * 60000, new Date(s.starts_at).getTime())).toISOString(); seats++; } });
    });
  }
  function demoWeek() {
    var st = demoState(), names = [], mine = [], conf = [], late = [], hold = [];
    if (LINKD) demoLinkFix();
    var sessions = st.sess.map(function (s) {
      var L = demoList(s.session_id), cap = s.capacity;
      if (LINKD) {
        var seat = L.filter(function (x) { return x.grp < 2; }), mm = seat.filter(function (x) { return x.gender === 'M'; }).length;
        L.forEach(function (x, k) { names.push({ session_id: s.session_id, ord: k + 1, nickname: mask(x.nickname), gender: x.gender, level: x.level, waiting: x.grp === 2, hold: x.grp === 1 }); });
        return Object.assign({}, s, { confirmed: seat.length, holding: L.filter(function (x) { return x.grp === 1; }).length, waiting: L.length - seat.length, male: mm, female: seat.length - mm });
      }
      var c = L.slice(0, cap), m = c.filter(function (x) { return x.gender === 'M'; }).length;
      L.forEach(function (x, k) { names.push({ session_id: s.session_id, ord: k + 1, nickname: mask(x.nickname), gender: x.gender, level: x.level, waiting: k >= cap });
        if (x.signup_id) { x.status = k < cap ? 'confirmed' : 'waiting'; } });
      return Object.assign({}, s, { confirmed: c.length, waiting: Math.max(0, L.length - cap), male: m, female: c.length - m });
    });
    st.mine.forEach(function (x) {
      var s = st.sess.filter(function (y) { return y.session_id === x.session_id; })[0], L = demoList(x.session_id), o = L.indexOf(x) + 1;
      mine.push({ signup_id: x.signup_id, session_id: x.session_id, status: x.status, nickname: x.nickname, gender: x.gender, session_status: 'open', cancel_by: x.cancel_by || null,
        order: o || null, wait_no: x.status === 'waiting' ? o - (LINKD ? L.filter(function (y) { return y.grp < 2; }).length : s.capacity) : null,
        hold_until: x.hold_until || null, reported_at: x.rseq ? 'demo' : null, paid: false });
      if (x.status === 'confirmed') conf.push(x.session_id); if (x.status === 'late_cancel') late.push(x.session_id); if (x.status === 'hold') hold.push(x.session_id);
    });
    demoSave();
    var p = C.sample.pay;
    return { court: { court_id: C.court, name: C.name, notice: C.sample.notice || '', paused: false, cancel_hours: 3, late_fee_won: LINKD ? 0 : 5000, min_players: C.sample.min == null ? 4 : C.sample.min, show_names: true,
        levels: ['초급', '초중급', '중급', '중상급', '상급'], pay_set: DMODE !== 'link', pay_mode: DMODE, pay_link: /^link/.test(DMODE) ? C.sample.pay_link || '' : '',
        cancel_mode: C.sample.cancel_mode || 'hours', hold_minutes: 30, promote_minutes: 120,
        price_unit_hours: C.sample.price_unit_hours || 2, price_bands: C.sample.price_bands || [] },
      today: st.today, sessions: sessions, names: names, mine: mine,
      pay: DMODE !== 'link' && p && (conf.length || late.length || (/^(account_hold|link_account)$/.test(DMODE) && hold.length)) ? { bank: p.bank, account: p.account, holder: p.holder, fee_won: p.fee_won, note: '입금자명은 신청한 이름으로 해 주세요', late_fee_won: 5000, confirmed_sessions: conf, late_sessions: late, hold_sessions: /^(account_hold|link_account)$/.test(DMODE) ? hold : [] } : null };
  }
  function demo(fn, b) {
    var st = demoState();
    if (fn === 'op_week') return demoWeek();
    if (fn === 'op_signup') {
      if (!/^\S.{0,10}\S$/.test(b.p_nickname) || /https?:|www\.|\d{7}/.test(b.p_nickname)) { var e = new Error('nickname'); e.code = 'nickname'; throw e; }
      if (!phoneOk(b.p_phone)) { var e2 = new Error('phone'); e2.code = 'phone'; throw e2; }
      if (b.p_pin != null && !/^\d{4}$/.test(b.p_pin)) { var e5 = new Error('pin'); e5.code = 'pin'; throw e5; }
      var key = b.p_pin ? dkey(b.p_phone, b.p_pin) : null;
      var res = b.p_sessions.map(function (sid) {
        var s = st.sess.filter(function (y) { return y.session_id === sid; })[0];
        var cur = st.mine.filter(function (m) { return m.session_id === sid && demoLive(m.status); })[0];
        if (cur) { cur.nickname = b.p_nickname; cur.gender = b.p_gender; cur.level = b.p_level; if (key) cur.k = key; return { session_id: sid, result: 'updated' }; }
        if (Date.now() >= new Date(s.starts_at).getTime()) return { session_id: sid, result: 'started' };
        var L = demoList(sid);
        if (L.length >= s.capacity + s.wait_max) return { session_id: sid, result: 'full' };
        var seats = LINKD ? L.filter(function (y) { return y.grp < 2; }).length : L.length;
        var x = { signup_id: st.seq + 5000, session_id: sid, seq: st.seq++, nickname: b.p_nickname, gender: b.p_gender, level: b.p_level, k: key, status: seats < s.capacity ? (LINKD ? 'hold' : 'confirmed') : 'waiting' };
        if (x.status === 'hold') x.hold_until = new Date(Math.min(Date.now() + 30 * 60000, new Date(s.starts_at).getTime())).toISOString();
        st.mine.push(x);
        var o = demoList(sid).indexOf(x) + 1;
        return { session_id: sid, result: x.status, signup_id: x.signup_id, order: o, hold_until: x.hold_until || null, wait_no: x.status === 'waiting' ? L.length + 1 - s.capacity : null };
      });
      var w = demoWeek(); return { results: res, pay: w.pay, mine: w.mine };
    }
    if (fn === 'op_link') {   // 예시 화면은 이 탭 안에만 있으니, 맞으면 이미 보이는 신청 수만 알려 줌
      if (st.lockUntil && Date.now() < st.lockUntil) return { linked: 0, error: 'locked', until: new Date(st.lockUntil).toISOString() };
      var kk = dkey(b.p_phone, b.p_pin), hit = st.mine.filter(function (m) { return m.k === kk; }).length;
      if (hit) { st.fails = 0; return { linked: hit }; }
      st.fails = (st.fails || 0) + 1;
      if (st.fails >= 10) { st.fails = 0; st.lockUntil = Date.now() + 30 * 60000; return { linked: 0, error: 'locked', until: new Date(st.lockUntil).toISOString() }; }
      return { linked: 0, error: 'pin_wrong', left: 10 - st.fails };
    }
    if (fn === 'op_pay_report') {
      demoWeek();
      var y = st.mine.filter(function (m) { return m.signup_id === b.p_signup; })[0];
      if (y.status === 'cancelled' && y.cancel_by === 'expired') { var e2 = new Error('expired'); e2.code = 'expired'; throw e2; }
      if (y.status !== 'hold') { var e3 = new Error('not_hold'); e3.code = 'not_hold'; throw e3; }
      y.status = 'confirmed'; y.rseq = 100000 + st.seq++; delete y.hold_until;
      var w3 = demoWeek(); return { status: 'confirmed', order: demoList(y.session_id).indexOf(y) + 1, mine: w3.mine };
    }
    if (fn === 'op_cancel') {
      var x = st.mine.filter(function (m) { return m.signup_id === b.p_signup; })[0];
      var s2 = st.sess.filter(function (y) { return y.session_id === x.session_id; })[0];
      if (C.sample.cancel_mode === 'day_before' && x.status === 'confirmed' && new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10) >= s2.play_date) { var e4 = new Error('same_day'); e4.code = 'same_day'; throw e4; }
      var lt = !LINKD && x.status === 'confirmed' && Date.now() > new Date(s2.starts_at).getTime() - 3 * 3600000;
      x.status = lt ? 'late_cancel' : 'cancelled';
      var w2 = demoWeek(); return { status: x.status, late_fee_won: lt ? 5000 : null, pay: w2.pay, mine: w2.mine };
    }
  }
  var pend = 0;
  function api(fn, body) {
    if (C.sample) { try { return Promise.resolve(demo(fn, body)); } catch (e) { return Promise.reject(e); } }
    if (fn === 'op_week') return rpc(fn, body);
    pend++; var end = function () { pend--; };   // 보내는 중인 신청, 취소, 결제 알림 수
    var p = rpc(fn, body); p.then(end, end); return p;
  }
  function ga(name, p) { try { if (window.gtag) window.gtag('event', name, p); } catch (e) {} }

  var D = null, sel = {}, gender = null, dev = null, holdTimer = null, endTimer = null, loaded = 0;
  function startOf(s) { return new Date(s.starts_at).getTime(); }
  function endOf(s) { var m = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }; return startOf(s) + (m(s.end_time) - m(s.start_time)) * 60000; }
  function slotName(s) {
    var d = new Date(s.play_date + 'T00:00:00'), wd = T.wd[(d.getDay() + 6) % 7];
    var md = (d.getMonth() + 1) + '/' + d.getDate();   // 영어 날짜는 어디서나 12/31 Thu (2026-12-31)
    return (ko ? wd + ' ' + md : md + ' ' + wd) + ' ' + lv(s.level) + ' ' + s.start_time.slice(0, 5) + '-' + s.end_time.slice(0, 5);
  }
  function slotTitle(s) {   // 카드 제목: 시간(09:00-11:00)은 줄바꿈 없이 한 덩어리로
    var t = slotName(s), k = t.lastIndexOf(' ');
    return esc(t.slice(0, k)) + ' <span class="nw">' + esc(t.slice(k + 1)) + '</span>';
  }
  function mineFor(sid) {
    var out = null;
    (D.mine || []).forEach(function (m) {
      if (m.session_id !== sid) return;
      var live = /^(hold|confirmed|waiting|attended|noshow)$/.test(m.status);
      if (!out || live || (m.status === 'late_cancel' && !/^(hold|confirmed|waiting|attended|noshow)$/.test(out.status))) out = m;
    });
    return out;
  }
  function live(m) { return m && /^(hold|confirmed|waiting|attended|noshow)$/.test(m.status); }
  function link() { return /^(link|link_account)$/.test(D.court.pay_mode) && D.court.pay_link; }
  function acctHold() { return /^(account_hold|link_account)$/.test(D.court.pay_mode); }   // 결제 대기에서 계좌를 받는 코트 (link_account는 결제 링크와 계좌 둘 다)
  function holdMode() { return link() || acctHold(); }   // 결제 대기를 쓰는 코트
  function hm(iso) { var d = new Date(new Date(iso).getTime() + 9 * 3600000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
  function kstToday() { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); }
  function sameDayLock(m, s) { return D.court.cancel_mode === 'day_before' && m.status === 'confirmed' && kstToday() >= s.play_date; }
  function state(s) {
    if (s.status === 'cancelled') return 'cancelled';
    if (Date.now() >= startOf(s)) return 'started';
    if (s.status === 'closed' || D.court.paused) return 'closed';
    if (s.confirmed >= s.capacity && s.waiting >= s.wait_max) return 'full';
    if (s.confirmed >= s.capacity) return 'wait';
    return 'open';
  }
  function feeOf(s) { return s.fee_won != null ? s.fee_won : D.pay ? D.pay.fee_won : null; }   // 낼 금액: 모임 참가비, 없으면 코트 기본 참가비
  function mineLabel(m, s) {
    if (!m) return '';
    if (s.status === 'cancelled' && m.cancel_by === 'court') return '<p class="op-me cx">' + T.courtCancel + '</p>';
    if (m.status === 'late_cancel') return '<p class="op-me late">' + esc(D.court.late_fee_won > 0 ? T.late(T.won(D.court.late_fee_won)) : T.late0) + '</p>';
    if (!live(m)) return '';
    var cx = ' <button type="button" class="op-cx" data-cancel="' + m.signup_id + '">' + T.cancel + '</button>';
    if (m.status === 'hold') {   // 결제 대기: 결제 링크는 결제 버튼, 계좌는 계좌와 복사 버튼 (link_account는 둘 다)
      var p = D.pay, ac = acctHold(), lk = link(), fe = feeOf(s);
      var acct = ac && p ? '<p class="op-holdacct">' + esc([p.bank, p.account, p.holder].filter(Boolean).join(' ')) +
        (fe != null ? ' (' + esc(T.won(fe)) + ')' : '') + ' <button type="button" class="cpy" data-copy="' + esc(p.account) + '" data-done="' + T.copied + '">' + T.copy + '</button></p>' +
        (p.note ? '<p class="small">' + esc(p.note) + '</p>' : '') : ac && !lk ? '<p class="small">' + T.noAcct + '</p>' : '';
      var go = lk ? '<a class="op-paylink" href="' + esc(D.court.pay_link) + '" target="_blank" rel="noopener noreferrer">' + (/^https:\/\/([a-z0-9-]+\.)*naver\.(me|com)\//i.test(D.court.pay_link || '') ? T.payGoNaver : T.payGo) + '</a>' : '';
      var rep = '<button type="button" class="op-report" data-report="' + m.signup_id + '">' + (ac && !lk ? T.reportAcct : T.report) + '</button>';
      // 둘 다 받으면 결제 링크(네이버) 버튼을 먼저, 그 아래 계좌, 맨 아래 결제했어요
      return '<div class="op-me hold"><p>' + T.mine + ': <b>' + T.hold + '</b> (' + esc(T.order(m.order)) + ')' + cx + '</p><p class="small">' + esc((ac && lk ? T.holdUntilBoth : ac ? T.holdUntilAcct : T.holdUntil)(hm(m.hold_until))) + '</p>' +
        (ac && lk ? '<p class="op-paybtns">' + go + '</p>' + (acct ? '<p class="small">' + T.orAcct + '</p>' + acct : '') + '<p class="op-paybtns">' + rep + '</p>' : acct + '<p class="op-paybtns">' + go + rep + '</p>') + '</div>';
    }
    var lab = m.status === 'waiting' ? T.waitNo(m.wait_no) + ' (' + T.order(m.order) + ')' : T.confirmed + ' ' + T.order(m.order);
    if (holdMode() && m.status !== 'waiting') lab += ', ' + (m.paid ? T.paidOk : T.paidWait);
    var btn = '';
    if (/^(confirmed|waiting)$/.test(m.status) && Date.now() < startOf(s)) btn = sameDayLock(m, s) ? ' <small>' + T.noSameDay + '</small>' : cx;
    return '<p class="op-me ' + (m.status === 'waiting' ? 'w' : 'ok') + '">' + T.mine + ': ' + esc(lab) + btn + '</p>';
  }
  function minLine(s, st) {   // 최소 인원 안내 (확정 인원 기준, 자동 취소 없음)
    var mn = D.court.min_players || 0;
    if (!mn || mn > s.capacity || st === 'cancelled' || st === 'started') return '';
    return s.confirmed < mn ? '<span class="op-min need">' + esc(T.minNeed(mn, mn - s.confirmed)) + '</span>' : '<span class="op-min ok">' + esc(T.minOk(mn)) + '</span>';
  }
  // ---------- 공유 (2026-12-23 소유자 요청): 모임 하나 또는 이 코트의 신청 받는 모임 전부를 글로 보낸다. 신청자 이름과 계좌는 절대 넣지 않는다 ----------
  function canShare(s) { return /^(open|wait|full)$/.test(state(s)) && !document.querySelector('.op-demo'); }   // 예시 화면은 진짜 일정처럼 퍼지지 않게 공유를 끔
  function shDay(ds) { var d = new Date(ds + 'T00:00:00'), w = T.wd[(d.getDay() + 6) % 7], md = (d.getMonth() + 1) + '/' + d.getDate(); return ko ? md + '(' + w + ')' : md + ' ' + w; }
  function shInfo(s) {
    var st = state(s);
    return [lv(s.level), s.fee_won != null ? T.won(s.fee_won) : '', st === 'full' ? T.full : st === 'wait' ? T.shWait : T.shN(s.confirmed, s.capacity)].filter(Boolean).join(', ');
  }
  function shTime(s) { return s.start_time.slice(0, 5) + '~' + s.end_time.slice(0, 5); }
  function shUrl() { return location.origin + location.pathname; }
  function shOne(s) { return T.shHead(C.name) + '\n' + shDay(s.play_date) + ' ' + shTime(s) + '\n' + shInfo(s) + '\n\n' + T.shLink + shUrl() + '#s' + s.session_id; }
  function shAllTxt() {
    var day = '', out = [T.shAll(C.name)];
    D.sessions.filter(canShare).sort(function (a, b) { return startOf(a) - startOf(b); }).forEach(function (s) {
      if (s.play_date !== day) { day = s.play_date; out.push('', shDay(day)); }
      out.push(shTime(s) + ' ' + shInfo(s));
    });
    var n = new Date(Date.now() + 9 * 3600000);
    out.push('', T.shAt((n.getUTCMonth() + 1) + '/' + n.getUTCDate() + ' ' + hm(new Date().toISOString())), T.shLink + shUrl());
    return out.join('\n');
  }
  function shToast(t) {
    var b = $('op-toast'); if (!b) { b = document.createElement('p'); b.id = 'op-toast'; b.className = 'op-toast'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.textContent = t; b.hidden = false; clearTimeout(b.tm); b.tm = setTimeout(function () { b.hidden = true; }, 2600);
  }
  function shCopy(text) {   // 카카오톡 안 브라우저처럼 공유 창이 없는 곳: 복사하고, 그것도 막히면 글을 띄워 줌
    var old = function () {
      var a = document.createElement('textarea'), ok = false; a.value = text; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(a); a.select();
      try { ok = document.execCommand('copy'); } catch (e) {} a.remove();
      if (ok) shToast(T.shCopied); else window.prompt(T.shManual, text);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { shToast(T.shCopied); }, old); else old();
  }
  function share(text, kind, name) {
    ga('openplay_share', { court_id: C.court, kind: kind });
    if (PLSH.sheet) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== 'AbortError') shCopy(text); });   // 주소를 글 안에 넣어야 앱마다 글이 빠지지 않음
    else if (PLSH.kakao) PLSH.out(name, text, function () { shCopy(text); }); else shCopy(text);
  }
  var hashDone = false;
  function openHash() {   // 공유받은 모임 주소(#s번호): 그 모임으로 내려가고, 신청할 수 있으면 골라 둠
    if (hashDone) return; hashDone = true;
    var m = /^#s(\d+)$/.exec(location.hash), s = m && D.sessions.filter(function (x) { return x.session_id === +m[1]; })[0], b = s && document.querySelector('[data-sid="' + s.session_id + '"]');
    if (!b) return;
    if (!b.disabled) { b.checked = true; sel[s.session_id] = 1; b.closest('.op-slot').classList.add('on'); button(); }
    var go = function () { var x = document.querySelector('[data-sid="' + s.session_id + '"]'); if (x) x.closest('.op-slot').scrollIntoView({ block: 'center' }); };
    go(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
  }
  function slotHtml(s) {
    var st = state(s), m = mineFor(s.session_id), mine = live(m);
    var pct = Math.min(100, Math.round(100 * s.confirmed / s.capacity));
    var badge = { full: T.full + (s.waiting ? ', ' + T.wait + ' ' + s.waiting + T.ppl : ''), wait: T.waitOpen(s.waiting, s.wait_max), closed: T.closed, cancelled: T.cancelled, started: T.started }[st] || '';
    var can = !mine && (st === 'open' || st === 'wait');
    var names = (D.names || []).filter(function (n) { return n.session_id === s.session_id; });
    var list = D.court.show_names && names.length && st !== 'cancelled' ? '<details class="op-nl"><summary>' + esc(T.names(names.length)) + '</summary><div data-nosnippet>' +
      names.map(function (n) { return '<p' + (n.waiting ? ' class="w"' : '') + '>' + n.ord + '. ' + esc(m && live(m) && m.order === n.ord ? m.nickname + (ko ? ' (나)' : ' (me)') : n.nickname) + ' (' + (n.gender === 'F' ? T.f : T.m) + (n.level ? ', ' + (ko ? n.level : LV_EN[n.level] || n.level) : '') + ')' + (n.waiting ? ' <small>' + T.wait + '</small>' : n.hold ? ' <small>' + T.hold + '</small>' : '') + '</p>'; }).join('') + '</div></details>' : '';
    return '<div class="op-slot ' + st + (sel[s.session_id] ? ' on' : '') + (mine ? ' mine' : '') + '">' +
      '<label' + (can ? '' : ' class="dis"') + '><input type="checkbox" data-sid="' + s.session_id + '"' + (sel[s.session_id] ? ' checked' : '') + (can ? '' : ' disabled') + '>' +
      '<span class="op-t"><b>' + slotTitle(s) + '</b>' + (s.fee_won != null ? ' <small>' + esc(T.won(s.fee_won)) + '</small>' : '') + '</span>' +
      '<span class="op-c"><b>' + s.confirmed + '/' + s.capacity + T.ppl + '</b> <small>' + T.male + ' ' + s.male + ' ' + T.female + ' ' + s.female + (s.holding ? ' (' + T.holdN(s.holding) + ')' : '') + '</small>' + (badge ? ' <em>' + esc(badge) + '</em>' : '') + '</span>' +
      '<span class="op-bar-g"><i style="width:' + pct + '%"></i></span>' + minLine(s, st) + '</label>' + (canShare(s) ? '<button type="button" class="op-sh" data-shs="' + s.session_id + '" aria-label="' + esc(slotName(s) + ' ' + T.sh) + '">' + T.sh + '</button>' : '') + mineLabel(m, s) + list + '</div>';
  }
  function weekIdx(s) {   // 0 이번 주, 1 다음 주, 2 다다음 주 (월요일 시작, 한국 날짜 기준. 15일치라 최대 2)
    var t = new Date(D.today + 'T00:00:00'), mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    return Math.min(2, Math.floor(Math.round((new Date(s.play_date + 'T00:00:00') - mon) / 86400000) / 7));
  }
  function render() {
    var c = D.court;
    var nt = (c.notice || '').trim();
    $('op-notice').textContent = nt; $('op-notice').hidden = !nt;
    var pz = $('op-paused'); if (pz) { pz.textContent = c.paused ? T.paused : ''; pz.hidden = !c.paused; }   // 신청 중지는 모임 목록 위에 (저장된 예전 화면에는 이 칸이 없음)
    $('op-rule').textContent = c.cancel_mode === 'day_before' ? T.ruleDay + (link() ? (acctHold() ? T.ruleDayBoth : T.ruleDayLink) : '') : c.late_fee_won > 0 ? T.rule(c.cancel_hours, T.won(c.late_fee_won)) : T.ruleFree(c.cancel_hours);
    if ($('op-paynote')) { $('op-paynote').textContent = T.payNote; $('op-paynote').hidden = !link(); }
    clearTimeout(holdTimer);   // 결제 대기 시간이 끝나면 다시 불러옴
    var due = (D.mine || []).filter(function (m) { return m.status === 'hold' && m.hold_until; }).map(function (m) { return new Date(m.hold_until).getTime(); });
    if (due.length) holdTimer = setTimeout(function () { load().catch(function () {}); }, Math.max(1000, Math.min.apply(null, due) - Date.now() + 1500));
    $('op-names-note').hidden = !c.show_names;
    var w = [[], [], []];
    // 끝난 모임은 목록에서 뺌. 화면을 켜 둔 채 모임이 끝나도 그때 다시 그림
    var now = Date.now(), ends = [];
    D.sessions.forEach(function (s) { var en = endOf(s); if (now < en) { w[weekIdx(s)].push(s); ends.push(en); } else delete sel[s.session_id]; });
    // 이미 시작해 신청할 수 없는 모임은 그 주의 맨 아래로 (2026-12-29 소유자 요청). 모임이 시작할 때도 다시 그림
    w = w.map(function (a) { var on = function (s) { return now >= startOf(s); }; return a.filter(function (s) { return !on(s); }).concat(a.filter(on)); });
    var nxt = ends.concat(D.sessions.map(startOf).filter(function (t) { return t > now; }));
    clearTimeout(endTimer); if (ends.length) endTimer = setTimeout(render, Math.min(2147483647, Math.min.apply(null, nxt) - now + 500));
    $('op-slots0').innerHTML = w[0].map(slotHtml).join('');
    $('op-slots1').innerHTML = w[1].map(slotHtml).join('');
    $('op-slots2').innerHTML = w[2].map(slotHtml).join('');
    var sa = $('op-shall'); if (sa) sa.hidden = !D.sessions.some(canShare);
    $('op-week').hidden = !w[0].length; $('op-next').hidden = !w[1].length; $('op-next2').hidden = !w[2].length;
    var lvSel = $('op-level'), cur = lvSel.value || (prof().level || '');
    lvSel.innerHTML = '<option value="">' + (ko ? '골라 주세요' : 'Choose') + '</option>' + c.levels.map(function (x) { return '<option value="' + esc(x) + '">' + esc(lvOpt(x)) + '</option>'; }).join('');
    lvSel.value = c.levels.indexOf(cur) >= 0 ? cur : '';
    renderPay(); $('op-form').hidden = $('op-link').hidden = !ends.length; button();
    var ct = document.querySelector('.ct[data-ct]'); if (ct && window.plCt && !C.sample) window.plCt(ct, D.court);   // 운영자가 고친 연락처 (site.js)
  }
  function renderPay() {
    var p = D.pay, box = $('op-pay');
    var waiting = (D.mine || []).some(function (m) { return m.status === 'waiting'; });
    if (!p) {
      // 계좌를 넣지 않은 코트: 참가비가 있는 모임이 확정됐으면 어떻게 내는지 코트에 물어보게 한다 (전에는 아무 안내가 없었음, 2026-12-31)
      var ask = D.court.pay_mode === 'account' && !D.court.pay_set ? D.sessions.filter(function (s) { return s.fee_won > 0 && s.status !== 'cancelled' && (D.mine || []).some(function (m) { return m.session_id === s.session_id && m.status === 'confirmed' && !m.paid; }); }) : [];
      if (ask.length) { box.innerHTML = '<h2>' + T.payAsk + '</h2><dl><dt>' + T.fee + '</dt><dd>' + ask.map(function (s) { return esc(slotName(s)) + ' <b class="nw">' + esc(T.won(s.fee_won)) + '</b>'; }).join('<br>') + '</dd></dl><p class="small">' + T.payAskT + '</p>'; box.hidden = false; return; }
      if (waiting && D.court.pay_set) { box.innerHTML = '<p class="small">' + T.payWait + '</p>'; box.hidden = false; } else { box.hidden = true; box.innerHTML = ''; }
      return;
    }
    var conf = p.confirmed_sessions.length > 0, late = p.late_sessions.length > 0 && p.late_fee_won > 0;   // 취소비가 0원이면 늦은 취소 안내 없음
    if (!conf && !late) { box.hidden = true; box.innerHTML = ''; return; }   // 결제 대기 칸만 있으면 계좌는 결제 대기 상자 안에 보임
    var nm = function (ids) { return D.sessions.filter(function (s) { return ids.indexOf(s.session_id) >= 0; }).map(slotName).join(', '); };
    var h = '<h2>' + (conf ? T.payTitle : T.payLate) + '</h2>' + (conf ? '<p class="small">' + T.confFor + ': ' + esc(nm(p.confirmed_sessions)) + '</p>' : '') +
      (late ? '<p class="small">' + T.lateFor + ': ' + esc(nm(p.late_sessions)) + '</p>' : '') + '<dl>';
    if (p.bank) h += '<dt>' + T.bank + '</dt><dd>' + esc(p.bank) + '</dd>';
    h += '<dt>' + T.acct + '</dt><dd><span class="op-acct">' + esc(p.account) + '</span> <button type="button" class="cpy" data-copy="' + esc(p.account) + '" data-done="' + T.copied + '">' + T.copy + '</button></dd>';
    if (p.holder) h += '<dt>' + T.holder + '</dt><dd>' + esc(p.holder) + '</dd>';
    // 모임마다 참가비가 다를 수 있어서 모임 참가비로 보여 줌 (금액이 다 같으면 한 줄, 다르면 모임별로)
    var cs = conf ? D.sessions.filter(function (s) { return p.confirmed_sessions.indexOf(s.session_id) >= 0; }) : [], fees = cs.map(feeOf);
    if (fees.length && fees.every(function (f) { return f != null && f === fees[0]; })) h += '<dt>' + T.fee + '</dt><dd>' + esc(T.won(fees[0])) + (fees.length > 1 ? ' x ' + fees.length : '') + '</dd>';
    else if (fees.some(function (f) { return f != null; })) h += '<dt>' + T.fee + '</dt><dd>' + cs.map(function (s, k) { return fees[k] == null ? '' : esc(slotName(s)) + ' <b class="nw">' + esc(T.won(fees[k])) + '</b>'; }).filter(Boolean).join('<br>') + '</dd>';
    if (late) h += '<dt>' + T.lateFee + '</dt><dd>' + esc(T.won(p.late_fee_won)) + ' x ' + p.late_sessions.length + '</dd>';
    h += '</dl>' + (p.note ? '<p class="small">' + esc(p.note) + '</p>' : '');
    box.innerHTML = h; box.hidden = false;
  }
  function prof() { try { return JSON.parse(ls('op_profile') || '{}') || {}; } catch (e) { return {}; } }
  function myLive() { return (D.mine || []).filter(function (m) { return /^(hold|confirmed|waiting)$/.test(m.status) && m.session_status !== 'cancelled'; }).map(function (m) { return m.session_id; }); }
  function button() {
    var n = Object.keys(sel).length, b = $('op-submit');
    b.textContent = n ? T.apply(n) : (myLive().length ? T.update : T.pick);
    b.disabled = !n && !myLive().length;
    nextBar();
  }
  // 모임을 골랐는데 신청서가 아직 화면 아래에 있으면, 화면 맨 아래에 신청서로 내려가는 버튼을 띄움 (신청서가 보이면 신청서의 버튼이 대신함)
  var nx = null, below = false;
  // 신청서가 화면 가운데까지 올라왔을 때만 신청 버튼을 화면 아래에 붙인다(.in). 전에는 처음 열 때부터 붙어 이름 칸을 덮었다 (2027-01-02)
  // 위로 지나간 것은 보이는 것으로 침: 맨 위로 한 번에 올라와도 다시 뜸
  var seen = false;
  function watch() {
    if (seen || !window.IntersectionObserver) return; seen = true; var f = $('op-form');
    new IntersectionObserver(function (a) { below = !a[a.length - 1].isIntersecting; f.classList.toggle('in', !below); nextBar(); }, { rootMargin: '99999px 0px -50% 0px' }).observe(f);
  }
  function nextBar() {
    var n = Object.keys(sel).length, f = $('op-form');
    watch();
    if (!nx) {
      if (!n || !seen) return;
      nx = document.createElement('div'); nx.className = 'op-next'; nx.hidden = true;
      nx.innerHTML = '<button type="button" class="btn"></button>'; document.body.appendChild(nx);
      nx.firstChild.addEventListener('click', function () {
        f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true });
        f.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
    }
    nx.firstChild.textContent = T.next(n); nx.hidden = !n || !below || f.hidden;
  }
  function msg(t, bad) { var m = $('op-msg'); m.textContent = t; m.className = 'op-msg' + (bad ? ' bad' : ''); }
  // 입력 칸 오류: 문구를 그 칸 바로 아래에 보여 주고 화면 가운데로 옮긴다 (2026-12-29: 전에는 신청 버튼 위에만 나와 화면 밖이었음). 인자가 없으면 지움
  var FLD = { nickname: 'op-nick', gender: 'op-g-l', level: 'op-level', dupr: 'op-dupr', phone: 'op-phone', pin: 'op-pin', consent: 'op-agree' };
  function ferr(k) {
    var p = $('op-fe'), old = document.querySelector('#op-form [aria-invalid]');
    if (p) p.remove();
    if (old) { old.removeAttribute('aria-invalid'); old.removeAttribute('aria-describedby'); }
    if (!k) return;
    var el = $(FLD[k]), box = el.closest('.op-f, .op-agree'), go = k === 'gender' ? box.querySelector('button') : el;
    p = document.createElement('p'); p.id = 'op-fe'; p.className = 'op-msg bad op-fe'; p.setAttribute('role', 'alert'); p.textContent = T.err[k];
    box.after(p); go.setAttribute('aria-invalid', 'true'); go.setAttribute('aria-describedby', 'op-fe');
    go.focus({ preventScroll: true }); box.scrollIntoView({ block: 'center' });
    box.addEventListener(k === 'gender' ? 'click' : 'input', function () { if ($('op-fe') === p) ferr(); }, { once: true });
  }
  function load() {
    return api('op_week', { p_court: C.court, p_device: dev }).then(function (j) { D = j; loaded = Date.now(); $('op-loading').hidden = true; render(); openHash(); });
  }
  // 다른 앱을 보다 돌아오면 인원과 내 신청을 새로 불러온다 (2026-12-31). 신청을 보내는 중이면 하지 않는다. 적던 신청서와 고른 모임은 그대로, 그사이 신청할 수 없게 된 모임만 뺀다
  function fresh() {
    if (document.visibilityState !== 'visible' || !D || pend || Date.now() - loaded < 10000) return; loaded = Date.now();
    api('op_week', { p_court: C.court, p_device: dev }).then(function (j) {
      if (pend) return; D = j; var cut = 0, open = [].map.call(document.querySelectorAll('.op-slot details[open]'), function (d) { return d.closest('.op-slot').querySelector('[data-sid]').dataset.sid; });
      Object.keys(sel).forEach(function (id) { var s = D.sessions.filter(function (x) { return x.session_id === +id; })[0]; if (!s || live(mineFor(s.session_id)) || !/^(open|wait)$/.test(state(s))) { delete sel[id]; cut++; } });
      var y = window.scrollY; render(); open.forEach(function (id) { var x = document.querySelector('.op-slot [data-sid="' + id + '"]'), d = x && x.closest('.op-slot').querySelector('details'); if (d) d.open = true; });
      window.scrollTo(0, y); if (cut) msg(T.gone, 1);
    }).catch(function () {});
  }
  function down() { $('op-loading').hidden = true; $('op-down').hidden = false; }

  function init() {
    if (!C.sample && (!C.url || !/^https?:\/\//.test(C.url) || !C.key)) { down(); return; }
    try { dev = device(); } catch (e) { dev = null; }
    var p = prof();
    if (p.nickname) $('op-nick').value = p.nickname;
    if (p.dupr) $('op-dupr').value = p.dupr;
    if (p.gender) setG(p.gender);
    load().catch(function (e) { if (e && e.code === 'no_court') { down(); } else down(); });
    document.addEventListener('visibilitychange', fresh); window.addEventListener('pageshow', function (e) { if (e.persisted) fresh(); });
    document.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t.dataset && t.dataset.sid) { if (t.checked) sel[t.dataset.sid] = 1; else delete sel[t.dataset.sid]; t.closest('.op-slot').classList.toggle('on', t.checked); button(); }
    });
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t.dataset && t.dataset.shs) { var ss = D.sessions.filter(function (x) { return x.session_id === +t.dataset.shs; })[0]; if (ss) share(shOne(ss), 'session', 'shs.' + ss.session_id); }
      if (t.closest && t.closest('#op-shall')) share(shAllTxt(), 'court', 'all');
      if (t.dataset && t.dataset.g) { setG(t.dataset.g); }
      if (t.dataset && t.dataset.cancel) cancel(+t.dataset.cancel);
      if (t.dataset && t.dataset.report) report(+t.dataset.report);
      if (t.dataset && t.dataset.share) { copy(t.dataset.share, t); }
      if (t.dataset && t.dataset.copy && t.closest('#op-pay, .op-me.hold')) { copy(t.dataset.copy, t); }
    });
    $('op-form').addEventListener('submit', submit);
    $('op-l-go').addEventListener('click', linkDev);
  }
  function lmsg(t, bad) { var m = $('op-l-msg'); m.textContent = t; m.className = 'op-msg' + (bad ? ' bad' : ''); }
  function linkDev() {   // 다른 기기에서 한 신청 불러오기 (전화번호 + 4자리 비밀번호, 10번 틀리면 30분 막힘)
    var ph = phoneOk($('op-l-phone').value), pin = $('op-l-pin').value.trim();
    if (!ph) { lmsg(T.err.phone, 1); $('op-l-phone').focus(); return; }
    if (!/^\d{4}$/.test(pin)) { lmsg(T.err.pin, 1); $('op-l-pin').focus(); return; }
    if (!dev) { lmsg(T.err.device, 1); return; }
    $('op-l-go').disabled = true; lmsg('...');
    api('op_link', { p_court: C.court, p_phone: ph, p_pin: pin, p_device: dev }).then(function (j) {
      $('op-l-go').disabled = false;
      if (j.error === 'locked') { lmsg(T.linkLocked(hm(j.until)), 1); return; }
      if (j.error === 'pin_wrong' || !j.linked) { lmsg(T.linkWrong(j.left == null ? 0 : j.left), 1); return; }
      $('op-l-pin').value = ''; lmsg(T.linkOk(j.linked));
      if (!C.sample) ga('openplay_link', { court_id: C.court, n: j.linked });
      return load();
    }).catch(function (e) { $('op-l-go').disabled = false; lmsg(T.err[e.code] || T.err.net, 1); });
  }
  function setG(g) { gender = g; document.querySelectorAll('.op-g button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.g === g ? 'true' : 'false'); }); }
  function copy(text, btn) {
    var ok = function () { var o = btn.textContent; btn.textContent = T.copied; setTimeout(function () { btn.textContent = o; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () {}); else { var a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok(); } catch (e) {} a.remove(); }
  }
  function submit(ev) {
    ev.preventDefault();
    var nick = $('op-nick').value.trim(), level = $('op-level').value, du = $('op-dupr').value.trim();
    ferr();
    if (nick.length < 2 || nick.length > 12) { ferr('nickname'); return; }
    if (!gender) { ferr('gender'); return; }
    if (!level) { ferr('level'); return; }
    if (du && !/^\d(\.\d{1,3})?$/.test(du)) { ferr('dupr'); return; }
    var ph = phoneOk($('op-phone').value);
    if (!ph) { ferr('phone'); return; }
    var pin = $('op-pin').value.trim();
    if (!/^\d{4}$/.test(pin)) { ferr('pin'); return; }
    if (!$('op-agree').checked) { ferr('consent'); return; }
    if (!dev) { msg(T.err.device, 1); return; }
    var ids = Object.keys(sel).map(Number), n = ids.length;
    // 새로 고른 모임이 있으면 그 모임만 신청 (친구 이름으로 신청해도 먼저 한 내 신청은 그대로, 2026-12-22).
    // 고른 모임이 없으면 '내 정보 고치기': 이 기기의 신청 모두를 고침 (순서 유지). 이름이 바뀌면 먼저 물어봄
    if (!n) {
      ids = myLive();
      var olds = []; (D.mine || []).forEach(function (m) { if (ids.indexOf(m.session_id) >= 0 && m.nickname !== nick && olds.indexOf(m.nickname) < 0) olds.push(m.nickname); });
      if (olds.length && !window.confirm(T.askUpdate(olds.join(', '), nick))) return;
    }
    if (!ids.length) return;
    $('op-submit').disabled = true; msg('...');
    api('op_signup', { p_sessions: ids, p_nickname: nick, p_gender: gender, p_level: level, p_dupr: du ? Number(du) : null, p_device: dev, p_consent: true, p_phone: ph, p_pin: pin }).then(function (j) {
      $('op-pin').value = '';
      ls('op_profile', JSON.stringify({ nickname: nick, gender: gender, level: level, dupr: du }));
      var byId = {}; D.sessions.forEach(function (s) { byId[s.session_id] = s; });
      var lines = [], okNames = [];
      j.results.forEach(function (r) {
        var s = byId[r.session_id], nm = s ? slotName(s) : '#' + r.session_id;
        if (r.result === 'updated' && !sel[r.session_id]) return;
        var t = T.r[r.result] || r.result;
        if (r.result === 'confirmed') { t += ' (' + T.order(r.order) + ')'; okNames.push(nm); }
        if (r.result === 'waiting') { t = T.waitNo(r.wait_no) + ' (' + T.order(r.order) + ')'; okNames.push(nm); }
        if (r.result === 'hold') okNames.push(nm);
        if (r.result === 'dup') $('op-link').open = true;
        lines.push(nm + ': ' + t);
      });
      if (n && !C.sample) ga('openplay_signup', { court_id: C.court, slots: n, confirmed: j.results.filter(function (r) { return r.result === 'confirmed' || r.result === 'hold'; }).length, waiting: j.results.filter(function (r) { return r.result === 'waiting'; }).length });
      sel = {};
      var m = $('op-msg'); m.className = 'op-msg';
      m.innerHTML = '<b>' + T.done + '</b><br>' + (lines.length ? lines.map(esc).join('<br>') : esc(T.r.updated)) +
        (okNames.length ? '<br><button type="button" class="op-share" data-share="' + esc(T.shareTxt(okNames.join(', '))) + '">' + T.share + '</button>' : '');
      return load();
    }).catch(function (e) { if (FLD[e.code]) { msg(''); ferr(e.code); } else { msg(T.err[e.code] || T.err.net, 1); $('op-msg').scrollIntoView({ block: 'center' }); } button(); });
  }
  function cancel(id) {
    var m = (D.mine || []).filter(function (x) { return x.signup_id === id; })[0]; if (!m) return;
    var s = D.sessions.filter(function (x) { return x.session_id === m.session_id; })[0];
    var late = s && D.court.cancel_mode !== 'day_before' && m.status === 'confirmed' && Date.now() > startOf(s) - D.court.cancel_hours * 3600000;   // 대기자와 결제 대기는 무료
    if (!window.confirm(!late ? T.askCancel : D.court.late_fee_won > 0 ? T.askLate(D.court.cancel_hours, T.won(D.court.late_fee_won)) : T.askLate0(D.court.cancel_hours))) return;
    api('op_cancel', { p_signup: id, p_device: dev }).then(function (j) {
      if (!C.sample) ga('openplay_cancel', { court_id: C.court, late: j.status === 'late_cancel' });
      msg(j.status === 'late_cancel' ? (j.late_fee_won > 0 ? T.late(T.won(j.late_fee_won)) : T.late0) : (ko ? '취소했어요.' : 'Cancelled.'));
      return load();
    }).catch(function (e) { msg(T.err[e.code] || T.err.net, 1); });
  }
  function report(id) {   // 결제했어요: 결제 대기 -> 확정 (순번은 누른 순서)
    if (!window.confirm(acctHold() ? T.askReportAcct : T.askReport)) return;
    api('op_pay_report', { p_signup: id, p_device: dev }).then(function (j) {
      if (!C.sample) ga('openplay_pay_report', { court_id: C.court });
      msg(T.reported(j.order)); return load();
    }).catch(function (e) { msg(T.err[e.code] || T.err.net, 1); load().catch(function () {}); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
