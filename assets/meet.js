// 동호회 모집: 신청 화면(meet/<클럽>.html), 모집 목록(meet/), 클럽 페이지의 '모임 신청' 상자. 데이터베이스 함수는 supabase/club_meets.sql
// 회원 링크의 키(#m=)는 페이지 맨 앞 스크립트가 주소에서 지우고 localStorage(cm_m_<클럽>)로 옮긴다: 방문 통계나 공유 주소에 섞이지 않게
// localStorage에는 기기 값(op_device, 모집판과 같이 씀), 이름, 레벨, 회원 키만 둔다. 전화번호는 저장하지 않는다
(function () {
  'use strict';
  var C = window.MTCFG || {}, en = C.lang === 'en', $ = function (i) { return document.getElementById(i); };
  var WD = en ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['일', '월', '화', '수', '목', '금', '토'];
  var MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var LV = { '처음': 'First time', '초급': 'Beginner', '중급': 'Intermediate', '상급': 'Advanced' };
  var ERR = en ? { phone: 'Please check the phone number (starts with 010).', name: 'Please enter a name of 2 to 12 letters.', level: 'Please choose your level.', consent: 'Please tick the privacy box.', member: 'The member link has changed. Open the new link from your group chat.',
      already: 'You already signed up for this meet.', dup: 'That name is already on the list. Add a letter to tell yourself apart, for example Kim B.', closed: 'This meet is not taking sign-ups.', started: 'This meet has already started.',
      members_only: 'This meet is for members only.', guests_only: 'Members sign up in the group chat for this meet.', limit: 'Too many sign-ups today. Please try again tomorrow.', full: 'The waitlist is full too.', not_yours: 'Cancel in the browser you signed up with, or ask the club.', net: 'Could not connect. Please try again.' }
    : { phone: '전화번호를 확인해 주세요 (010으로 시작).', name: '이름을 2~12자로 적어 주세요.', level: '레벨을 골라 주세요.', consent: '개인정보 동의에 체크해 주세요.', member: '회원 링크가 바뀌었어요. 카톡방의 새 링크로 들어와 주세요.',
      already: '이미 신청한 모임이에요.', dup: '같은 이름이 이미 있어요. 다른 분이면 이름 뒤에 글자를 붙여 주세요 (예: 김민수B).', closed: '지금은 신청을 받지 않는 모임이에요.', started: '이미 시작한 모임이에요.',
      members_only: '회원만 신청하는 모임이에요.', guests_only: '이 모임은 게스트만 여기서 신청받아요. 회원은 카톡방에서 신청해 주세요.', limit: '오늘은 신청이 너무 많아요. 내일 다시 해 주세요.', full: '대기 자리도 다 찼어요.', not_yours: '신청한 브라우저에서만 취소할 수 있어요. 안 되면 총무에게 말해 주세요.', net: '연결이 안 돼요. 잠시 뒤 다시 해 주세요.' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function rpc(fn, body) {
    var h = { 'Content-Type': 'application/json', apikey: C.key };
    if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    return fetch(C.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body || {}) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw { code: (j && j.message) || 'net' }; return j; }); });
  }
  function day(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function when(m) { var d = day(m.date); return (en ? WD[d.getDay()] + ', ' + MO[d.getMonth()] + ' ' + d.getDate() : (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + WD[d.getDay()] + ')') + ' ' + m.start + '~' + m.end; }
  function whenH(m) { return '<span class="nb">' + esc(when(m)).replace(/ (?=\d\d:)/, '</span> <span class="nb">') + '</span>'; }
  function dday(m, today) { var n = Math.round((day(m.date) - day(today)) / 864e5); return n ? 'D-' + n : en ? 'Today' : '오늘'; }
  function court(cap, seat) {   // 자리 그림: 찬 자리는 채운 동그라미. seat = 자리마다 'g' 게스트, 'm' 회원, 'me' 나
    var c = Math.ceil(cap / 2), o = '', i, x;
    for (i = 0; i < cap; i++) { x = (Math.floor(i / 2) + 0.5) * (112 / c) + 4;
      o += '<circle class="' + (seat[i] || 'no') + '" cx="' + x.toFixed(1) + '" cy="' + (i % 2 ? 56 : 20) + '" r="' + Math.min(8, 44 / c).toFixed(1) + '"/>'; }
    return '<svg class="mt-c" viewBox="0 0 120 76" aria-hidden="true"><path class="bg" d="M0 0h120v76H0z"/><path class="ln" d="M4 4h112v68H4zM4 38h112"/>' + o + '</svg>';
  }
  function seats(m, mem, gst) {   // 회원, 게스트 정원이 따로면 앞은 회원 자리, 뒤는 게스트 자리 (빈 게스트 자리는 하늘색 테두리)
    if (m.mcap == null) return mem.concat(gst);
    var a = mem.slice(), b = gst.slice(); while (a.length < m.mcap) a.push('no'); while (b.length < m.gcap) b.push('no ng'); return a.concat(b);
  }
  function cnt(n, cap) { return en ? n + '/' + cap + ' in' : n + '/' + cap + '명 참석'; }
  function gfee(m) { return m.fee ? '<dt>' + (en ? 'Guest fee' : '게스트 비용') + '</dt><dd>' + esc(m.fee) + '</dd>' : ''; }

  // ---------- 모집 목록 (meet/) ----------
  function hub() {
    var today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), box = $('mt-live');
    rpc('cm_open').then(function (a) {
      a = (a || []).filter(function (m) { return C.names[m.club]; });
      var per = {}; a = a.filter(function (m) { return (per[m.club] = (per[m.club] || 0) + 1) <= 2; });   // 동호회마다 가까운 2개만: 나머지는 신청 화면에서
      if (!a.length) return;
      box.innerHTML = a.slice(0, 30).map(function (m) {
        var c = C.names[m.club], gl = Math.min(m.cap - m.n, m.gcap - m.g), mem = [], gst = [], i;
        for (i = 0; i < m.n; i++) (i < m.n - m.g ? mem : gst).push(i < m.n - m.g ? 'm' : 'g');
        return '<a class="mt-card" href="' + m.club + '.html"><div class="mt-t"><div><span class="mt-d' + (gl > 0 ? '' : ' f') + '">' + dday(m, today) + '</span><h3>' + esc(c[0]) + '</h3><p>' + whenH(m) + '</p><p class="small">' + esc(c[1]) + '</p></div><figure>' + court(m.cap, seats(m, mem, gst)) +
          '<figcaption>' + cnt(m.n, m.cap) + '</figcaption></figure></div><div class="mt-go' + (gl > 0 ? '' : ' f') + '">' + (gl > 0 ? (en ? 'Guest spots left: ' + gl : '게스트 ' + gl + '자리 남음, 신청하기') : (en ? 'Join the waitlist' : '대기 신청하기')) + '</div></a>'; }).join('');
      $('mt-open').hidden = false;
    }).catch(function () {});
    list();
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
  function list() {
    var ul = $('mt-list'), q = $('mt-q'), r = $('mt-r'), t = $('mt-tm'), nb = $('mt-near'), d = '', me = null, msg = '',
      bs = [].slice.call(document.querySelectorAll('#mt-days button')), today = new Date(Date.now() + 324e5).toISOString().slice(0, 10),
      li = [].slice.call(ul.children).map(function (x) {
        var p = x.dataset.ll.split(','), o = { el: x, o: +x.dataset.o, r: x.dataset.r, ll: [+p[0], +p[1]], ar: x.querySelector('.mt-ar'), sp: x.dataset.sp >= today ? x.dataset.id : '',
          w: x.dataset.s.split(' ').map(low), tm: [].slice.call(x.querySelectorAll('em')) };
        o.s = o.w.join(''); o.at = o.ar.textContent;
        if (x.dataset.sp && !o.sp) { x.classList.remove('spc'); x.querySelector('.tagad').remove(); }   // 홍보 기간이 끝남
        return o; }),
      sp = li.filter(function (o) { return o.sp; }).sort(function (a, b) { return a.sp < b.sp ? -1 : 1; }), k = sp.length ? Date.parse(today) / 864e5 % sp.length : 0;
    sp = sp.slice(k).concat(sp.slice(0, k));   // 둘 이상이면 날마다 맨 앞이 바뀐다 (지도 화면 spFirst와 같게)
    function km(a, b) { var R = Math.PI / 180, x = Math.sin((b[0] - a[0]) * R / 2), y = Math.sin((b[1] - a[1]) * R / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a[0] * R) * Math.cos(b[0] * R) * y * y)); }
    function order() {   // 가까운 순을 켜면 거리순 그대로 (홍보는 테두리와 표시만)
      li.forEach(function (o) { if (me) o.km = km(me, o.ll); o.ar.textContent = o.at + (me ? ', ' + (en ? 'about ' : '약 ') + (o.km < 10 ? o.km.toFixed(1) : Math.round(o.km)) + ' km' : ''); });
      li.sort(function (a, b) { return me ? a.km - b.km : (sp.indexOf(b) >= 0) - (sp.indexOf(a) >= 0) || (a.sp ? sp.indexOf(a) - sp.indexOf(b) : a.o - b.o); });
      li.forEach(function (o) { ul.appendChild(o.el); });
      nb.setAttribute('aria-pressed', !!me);
    }
    function f() {
      var ws = q.value.trim().split(/\s+/).map(low).filter(Boolean), n = 0, per = {}, all = 0, hit;
      function find(loose) { return li.filter(function (o) { return ws.every(function (w) { return has(o.s, w, loose); }); }); }
      hit = ws.length ? find(false) : li; if (!hit.length) hit = find(true);   // 딱 맞는 곳이 있으면 그것만
      li.forEach(function (o) {
        var on = false;
        o.tm.forEach(function (x) { var ok = (!d || x.dataset.d.indexOf(d) >= 0) && (!t.value || x.dataset.b.split(' ').indexOf(t.value) >= 0); if (ok) on = true; x.className = ok && (d || t.value) ? 'on' : ''; });
        on = on && hit.indexOf(o) >= 0; if (on) { per[o.r] = (per[o.r] || 0) + 1; all++; }
        on = on && (!r.value || o.r === r.value); o.el.hidden = !on; if (on) n++;
      });
      [].slice.call(r.options).forEach(function (x) { x.dataset.t = x.dataset.t || x.textContent; x.textContent = x.dataset.t + ' (' + (x.value ? per[x.value] || 0 : all) + ')'; });
      bs.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.d === d); });
      $('mt-n').textContent = msg || (en ? n + (n === 1 ? ' club' : ' clubs') : n + '곳');
      $('mt-none').hidden = n > 0; $('mt-clr').hidden = !(ws.length || d || r.value || t.value);
    }
    function near() {
      if (me) { me = null; order(); return f(); }
      function no() { nb.disabled = false; msg = en ? 'Could not get your location. Allow location access in your browser, or pick a region.' : '위치를 알 수 없어요. 브라우저의 위치 권한을 켜거나 지역을 골라 주세요.'; f(); msg = ''; }
      if (!navigator.geolocation) return no();
      nb.disabled = true; $('mt-n').textContent = en ? 'Finding your location...' : '위치를 찾는 중이에요...';
      navigator.geolocation.getCurrentPosition(function (p) { nb.disabled = false; me = [p.coords.latitude, p.coords.longitude]; order(); f(); }, no, { timeout: 12000, maximumAge: 60000 });
    }
    bs.forEach(function (b) { b.addEventListener('click', function () { d = b.dataset.d; f(); }); });
    [r, t].forEach(function (x) { x.addEventListener('change', f); });
    q.addEventListener('input', f); q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) q.blur(); });   // 휴대폰 자판 닫기
    nb.addEventListener('click', near);
    $('mt-clr').addEventListener('click', function () { q.value = r.value = t.value = d = ''; f(); q.focus({ preventScroll: true }); });
    // 클럽 페이지를 보고 뒤로 오면 고른 조건 그대로: 이 방문 기록에만 두고 주소에는 넣지 않는다
    ul.addEventListener('click', function (e) { if (e.target.closest('a')) try { history.replaceState({ mt: [q.value, d, r.value, t.value] }, ''); } catch (x) {} });
    var s = history.state && history.state.mt; if (s) { q.value = s[0]; d = s[1]; r.value = s[2]; t.value = s[3]; }
    $('mt-f').hidden = false; order(); f();
  }

  // ---------- 클럽 페이지 상자: 신청받는 모임이 있을 때만 보인다 ----------
  function box() {
    rpc('cm_week', { p_club: C.club }).then(function (j) {
      var a = j.meets.filter(function (m) { return m.status === 'open' && !m.started; }).slice(0, 3);
      if (!a.length) return;
      $('mt-ul').innerHTML = a.map(function (m) { return '<li><b>' + esc(when(m)) + '</b> <span>' + cnt(m.people.filter(function (p) { return !p.w; }).length, m.cap) + '</span></li>'; }).join('');
      $('mt-box').hidden = false;
    }).catch(function () {});
  }

  // ---------- 신청 화면 ----------
  var D, cur, dev, mk = null, busy = false, tm;
  function device() {
    var t = ls('op_device');
    if (!t || !/^[A-Za-z0-9_-]{20,100}$/.test(t)) { var a = new Uint8Array(24); crypto.getRandomValues(a);
      t = btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_'); ls('op_device', t); }
    return t;
  }
  function toast(t) { $('mt-toast').textContent = t; clearTimeout(tm); tm = setTimeout(function () { $('mt-toast').textContent = ''; }, 4000); }
  function fail(e) { return ERR[e && e.code] || ERR.net; }
  function st(m) {   // 앉은 사람, 게스트 수, 내 신청, 내가 앉을 자리가 있는지
    var y = m.people.filter(function (p) { return !p.w; }), g = y.filter(function (p) { return p.g; }).length, left = m.cap - y.length;
    return { y: y, g: g, w: m.people.length - y.length, me: m.people.filter(function (p) { return p.me; })[0], room: D.member ? Math.min(left, m.mcap == null ? left : m.mcap - (y.length - g)) > 0 : Math.min(left, m.gcap - g) > 0 };
  }
  function dot(p) { return p.me ? 'me' : p.g ? 'g' : 'm'; }
  function draw() {
    $('mt-who').innerHTML = D.member ? '<b>' + (en ? 'Member sign-up.' : '회원 신청 화면이에요.') + '</b>' : '<b>' + (en ? 'Guest sign-up.' : '게스트 신청 화면이에요.') + '</b> ' + (en ? 'Members: use the member link in your group chat.' : '회원은 카톡방에 올라온 회원 링크로 들어와 주세요.');
    $('mt-cards').innerHTML = D.meets.map(function (m) {
      var q = st(m), off = m.status !== 'open', none = D.member ? m.mcap === 0 : !m.gcap, btn;
      if (off || m.started) btn = '';
      else if (q.me) btn = '<button type="button" class="x" data-out="' + q.me.me + '">' + (en ? 'Cancel my spot' : '신청 취소') + '</button>';
      else if (none) btn = '<span>' + (D.member ? (en ? 'Guests only here' : '회원은 카톡방에서 신청해요') : (en ? 'Members only' : '회원만 신청해요')) + '</span>';
      else btn = '<button type="button" class="' + (q.room ? 'go' : 'w') + '" data-in="' + m.id + '">' + (q.room ? (en ? 'Join' : '참석') : (en ? 'Join the waitlist' : '대기 신청')) + '</button>';
      return '<article class="mt-card' + (off ? ' off' : '') + '" id="m' + m.id + '"><div class="mt-t"><div><span class="mt-d' + (q.room && !off ? '' : ' f') + '">' + (off ? (en ? 'Cancelled' : '쉬어요') : m.started ? (en ? 'Started' : '시작함') : dday(m, D.today)) + '</span>' + (m.weekly ? ' <span class="mt-d f">' + (en ? 'Weekly' : '매주') + '</span>' : '') +
        '<h3>' + whenH(m) + '</h3><dl><dt>' + (en ? 'Where' : '장소') + '</dt><dd>' + esc(en ? C.place || D.club.place : D.club.place) + '</dd>' + gfee(m) + (m.note ? '<dt>' + (en ? 'Note' : '안내') + '</dt><dd>' + esc(m.note) + '</dd>' : '') + '</dl></div>' +
        (off ? '' : '<figure>' + court(m.cap, m.mcap == null ? q.y.map(dot) : seats(m, q.y.filter(function (p) { return !p.g; }).map(dot), q.y.filter(function (p) { return p.g; }).map(dot))) + '<figcaption>' + cnt(q.y.length, m.cap) + (q.w ? '<br>' + (en ? q.w + ' waiting' : '대기 ' + q.w + '명') : '') + '</figcaption></figure>') + '</div>' +
        (off ? '' : '<p class="mt-names">' + (en ? 'Members ' + (q.y.length - q.g) + (m.mcap == null ? '' : '/' + m.mcap) + ', guests ' + q.g + '/' + m.gcap : '회원 ' + (q.y.length - q.g) + (m.mcap == null ? '' : '/' + m.mcap) + '명, 게스트 ' + q.g + '/' + m.gcap + '명') + (q.y.length ? '<br>' + q.y.map(function (p) { return esc(p.n) + (p.me ? (en ? ' (me)' : ' (나)') : ''); }).join(', ') : '') + '</p>') +
        (q.me && !off ? '<p class="mt-mine">' + (q.me.w ? (en ? 'You are no. ' + q.me.w + ' on the waitlist. You move up by yourself when a spot opens, so check back here.' : '대기 ' + q.me.w + '번이에요. 자리가 나면 저절로 참석이 돼요. 알림은 가지 않으니 모임 전에 다시 확인해 주세요.') : (en ? 'You are in.' : '참석으로 신청했어요.')) + '</p>' : '') +
        (btn ? '<div class="mt-a"><button type="button" data-share="' + m.id + '">' + (en ? 'Share' : '공유') + '</button>' + btn + '</div>' : '') + '</article>';
    }).join('');
    $('mt-cards').hidden = !D.meets.length; $('mt-key').hidden = !D.meets.length; $('mt-empty').hidden = !!D.meets.length; $('mt-tip').hidden = !D.meets.length;
  }
  function load() {
    return rpc('cm_week', { p_club: C.club, p_device: dev, p_member: mk }).then(function (j) {
      D = j; if (mk && !j.member) { mk = null; ls('cm_m_' + C.club, null); toast(ERR.member); }
      $('mt-load').hidden = true; $('mt-down').hidden = true; draw(); });
  }
  function down() { $('mt-load').hidden = true; if (!D) $('mt-down').hidden = false; }
  function ga(n) { try { if (window.gtag) window.gtag('event', n, { club_id: C.club }); } catch (e) {} }
  function find(id) { return D.meets.filter(function (m) { return m.id === +id; })[0]; }
  function sheet(id) {
    cur = find(id); var q = st(cur), p = {}; try { p = JSON.parse(ls('cm_profile')) || {}; } catch (e) {}
    $('mt-dt').textContent = q.room ? (en ? 'Join as a ' + (D.member ? 'member' : 'guest') : (D.member ? '회원' : '게스트') + ' 참석 신청') : (en ? 'Join the waitlist' : '대기 신청');
    $('mt-ds').textContent = when(cur); $('mt-pw').hidden = D.member; $('mt-n').value = $('mt-n').value || p.n || '';
    if (p.l) { var r = document.querySelector('[name=mtl][value="' + p.l + '"]'); if (r) r.checked = true; }
    $('mt-e').textContent = ''; $('mt-dg').showModal();
  }
  function page() {
    dev = device(); mk = ls('cm_m_' + C.club) || null;
    load().catch(down);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && D && !$('mt-dg').open) load().catch(function () {}); });
    $('mt-cards').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || busy) return;
      if (b.dataset.in) return sheet(b.dataset.in);
      if (b.dataset.out) { if (!confirm(en ? 'Cancel your spot?' : '신청을 취소할까요?')) return; busy = true;
        rpc('cm_cancel', { p_signup: +b.dataset.out, p_device: dev }).then(function () { ga('club_meet_cancel'); toast(en ? 'Cancelled.' : '취소했어요.'); return load(); }).catch(function (x) { toast(fail(x)); }).then(function () { busy = false; }); return; }
      if (b.dataset.share) { var m = find(b.dataset.share), t = (en ? C.name : D.club.name) + '\n' + when(m) + '\n' + (en ? C.place || D.club.place : D.club.place), u = location.origin + location.pathname;   // 회원 키는 넣지 않는다
        if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ text: t, url: u }).catch(function () {});
        else navigator.clipboard.writeText(t + '\n' + u).then(function () { toast(en ? 'Copied.' : '복사했어요.'); }).catch(function () { toast(u); }); }
    });
    $('mt-x').addEventListener('click', function () { $('mt-dg').close(); });
    $('mt-form').addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return;
      var n = $('mt-n').value.trim(), l = (document.querySelector('[name=mtl]:checked') || {}).value;
      if (!l) { $('mt-e').textContent = ERR.level; return; }
      if (!$('mt-ok').checked) { $('mt-e').textContent = ERR.consent; return; }
      busy = true; $('mt-go').disabled = true; $('mt-e').textContent = '';
      rpc('cm_signup', { p_meet: cur.id, p_name: n, p_level: l, p_phone: D.member ? null : $('mt-p').value, p_device: dev, p_consent: true, p_member: D.member ? mk : null }).then(function (j) {
        ls('cm_profile', JSON.stringify({ n: n, l: l })); ga('club_meet_signup'); $('mt-dg').close();
        toast(j.wait_no ? (en ? 'You are no. ' + j.wait_no + ' on the waitlist.' : '대기 ' + j.wait_no + '번이에요.') : (en ? 'You are in.' : '참석으로 신청했어요.')); return load().catch(function () {});
      }).catch(function (x) { $('mt-e').textContent = fail(x); if (x && /closed|started|member|already/.test(x.code)) load().catch(function () {}); }).then(function () { busy = false; $('mt-go').disabled = false; });
    });
  }
  function init() { if (C.kind === 'hub') hub(); else if (C.kind === 'box') box(); else page(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
