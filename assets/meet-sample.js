// 클럽 모임 예시 (meet/sample.html, meet/admin-sample.html, 2026-12-28 소유자 요청: 예시로 만들어 실제 사이트에)
// meet.js와 meet-admin.js를 그대로 쓰고, 서버 대신 이 파일이 답한다. 서버로는 아무것도 보내지 않는다
// 값은 이 브라우저(localStorage cm_sample)에만 있고 하루가 지나면 처음으로 돌아간다. 적은 전화번호는 저장하지 않고 010-0000-0000으로, 뒤 4자리는 0000으로 바꾼다 (처음부터 있는 회원은 1234)
// 규칙은 supabase/club_meets.sql과 같게: 자리(cm__seats), 이름 가리기, 오류 이름
(function () {
  'use strict';
  var KEY = 'cm_sample', MK = 'sample-member-link-0000', real = window.fetch, mem = null;
  function day(n) { return new Date(Date.now() + 9 * 36e5 + n * 864e5).toISOString().slice(0, 10); }
  function add(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function past(m, t) { return Date.parse(m.date + 'T' + m[t] + ':00+09:00') <= Date.now(); }
  function over(m) { return past(m, 'start') || m.gday != null && Date.parse(add(m.date, -m.gday) + 'T' + m.gtime + ':00+09:00') <= Date.now(); }   // 게스트 신청 마감 (cm__gend)
  function save(s) { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function err(c) { throw { code: c }; }
  function meet(s, r, date) { var m = { id: ++s.n, sid: r.id || null, date: date, start: r.start, end: r.end, cap: r.cap, gcap: r.gcap, mcap: r.mcap, fee: r.fee, note: r.note, gday: r.gday, gtime: r.gtime, status: 'open', people: [] }; s.meets.push(m); return m; }
  function gen(s) { s.series.forEach(function (r) { for (var d = r.first; d <= day(27) || d === r.first; d = add(d, 7)) if (!s.meets.some(function (m) { return m.sid === r.id && m.date === d; })) meet(s, r, d); }); }
  function seed() {
    var s = { day: day(0), n: 100, series: [], meets: [] }, put = function (m, a) { a.forEach(function (x) { var g = x[0] === '*'; m.people.push({ id: ++s.n, n: x.replace('*', ''), g: g, l: ['처음', '초급', '중급'][s.n % 3], t: g ? '01000000000' : null, e: g ? null : '1234', d: 'x', a: false }); }); };
    s.series.push({ id: ++s.n, first: day(2), start: '19:00', end: '21:00', cap: 12, gcap: 4, mcap: 8, fee: '5,000원', note: '실내 운동화를 챙겨 주세요', gday: 1, gtime: '19:00' });
    gen(s);
    put(s.meets[0], ['김영수', '이순자', '박정호', '*최미경', '정동훈', '한경희', '*윤재석', '장명숙']);
    put(s.meets[1], ['김영수', '정동훈', '*송은주']);
    put(meet(s, { start: '10:00', end: '13:00', cap: 12, gcap: 4, mcap: 8, fee: '무료', note: '' }, day(5)), ['이순자', '*강태호', '*오현정', '박정호', '*서민기', '*문지영', '한경희', '*배성우', '김영수']);
    save(s); return s;
  }
  function get() { var s = mem; try { s = JSON.parse(localStorage.getItem(KEY)) || mem; } catch (e) {} if (!s || s.day !== day(0)) s = seed(); gen(s); return s; }
  function seats(m) { var n = 0, g = 0, w = 0, wg = 0; return m.people.map(function (p) {
    if (n < m.cap && (p.g ? g < m.gcap : m.mcap == null || n - g < m.mcap)) { n++; if (p.g) g++; return null; }
    return p.g && m.mcap != null ? ++wg : ++w; }); }
  function mask(n) { return n.length < 3 ? n[0] + '*' : n[0] + new Array(n.length - 1).join('*') + n[n.length - 1]; }
  function name(v) { v = String(v || '').trim().replace(/\s+/g, ' '); if (!/^[가-힣A-Za-z0-9 ._-]{2,12}$/.test(v)) err('name'); return v; }
  function find(s, id) { return s.meets.filter(function (m) { return m.id === +id && !m.del; })[0] || err('not_found'); }
  function sort(a) { return a.sort(function (x, y) { return (x.date + x.start) < (y.date + y.start) ? -1 : 1; }); }
  function out(m, f) { var q = seats(m); return { id: m.id, date: m.date, start: m.start, end: m.end, cap: m.cap, mcap: m.mcap, gcap: m.gcap, fee: m.fee, note: m.note, gday: m.gday, gtime: m.gtime, gover: over(m), status: m.status, weekly: !!m.sid, sid: m.sid, started: past(m, 'start'), past: past(m, 'end'), people: m.people.map(function (p, i) { return f(p, q[i]); }) }; }
  function caps(b) { var c = b.p_mcap == null ? +b.p_cap : +b.p_mcap + +b.p_gcap; if (!b.p_start || !b.p_end || b.p_end <= b.p_start) err('time'); if (!(c >= 2 && c <= 100) || b.p_gcap < 0 || b.p_gcap > c) err('capacity');
    if (b.p_gday === 0 && b.p_gtime > b.p_start) err('guest_end');
    return { start: b.p_start, end: b.p_end, cap: c, gcap: +b.p_gcap, mcap: b.p_mcap == null ? null : +b.p_mcap, fee: (b.p_fee || '').trim(), note: (b.p_note || '').trim(), gday: b.p_gday == null ? null : b.p_gday, gtime: b.p_gtime || null }; }
  var CLUB = { id: 'sample', name: '예시 클럽', place: '예시 체육관', member_key: MK }, F = {
    cm_week: function (s, b) { return { club: { name: CLUB.name, place: CLUB.place }, member: b.p_member === MK, today: s.day, meets: sort(s.meets.filter(function (m) { return !m.del && !past(m, 'end'); })).map(function (m) {
      return out(m, function (p, w) { var me = p.d === b.p_device, o = { n: me ? p.n : mask(p.n), g: p.g, w: w }; if (me) o.me = p.id; return o; }); }) }; },
    cm_signup: function (s, b) {
      var n = name(b.p_name), g = b.p_member == null, m = find(s, b.p_meet), id = ++s.n;
      if (!b.p_level) err('level'); if (!g && !/^\d{4}$/.test(b.p_tail)) err('tail'); if (g && !/^010\d{8}$/.test(String(b.p_phone).replace(/\D/g, ''))) err('phone');
      if (m.status !== 'open') err('closed'); if (past(m, 'start')) err('started'); if (g && !m.gcap) err('members_only'); if (!g && m.mcap === 0) err('guests_only'); if (g && over(m)) err('guest_closed');
      if (m.people.some(function (p) { return p.d === b.p_device; })) err('already'); if (m.people.some(function (p) { return p.g === g && !g && p.n === n; })) err('dup');
      m.people.push({ id: id, n: n, g: g, l: b.p_level, t: g ? '01000000000' : null, e: g ? null : '0000', d: b.p_device, a: false });
      return { id: id, wait_no: seats(m)[m.people.length - 1] }; },
    cm_link: function (s, b) { var k = 0; s.meets.forEach(function (m) { if (!m.del && !past(m, 'end') && !m.people.some(function (p) { return p.d === b.p_device; })) m.people.forEach(function (p) { if (p.n === String(b.p_name).trim() && (p.e || (p.t || '').slice(-4)) === b.p_tail) { p.d = b.p_device; k++; } }); }); return k ? { linked: k } : { linked: 0, error: 'link_wrong' }; },
    cm_cancel: function (s, b) { s.meets.forEach(function (m) { m.people = m.people.filter(function (p) { return !(p.id === b.p_signup && p.d === b.p_device); }); }); return { ok: true }; },
    cm_admin: function (s) { return { club: CLUB, today: s.day, guest_end: true, can_delete: true, series: s.series.map(function (r) { return { id: r.id, weekday: new Date(r.first + 'T00:00:00Z').getUTCDay() || 7, start: r.start, end: r.end, cap: r.cap, mcap: r.mcap, gcap: r.gcap, fee: r.fee, note: r.note, gday: r.gday, gtime: r.gtime }; }),
      meets: sort(s.meets.filter(function (m) { return !m.del; })).map(function (m) { return out(m, function (p, w) { return { id: p.id, n: p.n, g: p.g, l: p.l, t: p.t, e: p.e, w: w, a: p.a }; }); }) }; },
    cm_admin_save: function (s, b) {
      var c = caps(b), k, m;
      if (b.p_id) { m = find(s, b.p_id); for (k in c) m[k] = c[k]; return { ok: true }; }
      if (!b.p_date || b.p_date < s.day || b.p_date > day(183)) err('date'); if (past({ date: b.p_date, end: c.end }, 'end')) err('past');
      var wd = function (x) { return new Date(x + 'T00:00:00Z').getUTCDay(); }, n = 0;
      if (b.p_weekly ? s.series.some(function (r) { return wd(r.first) === wd(b.p_date) && r.start === c.start; }) : s.meets.some(function (x) { return x.date === b.p_date && x.start === c.start && x.status === 'open'; })) err('exists');
      if (!b.p_weekly) meet(s, c, b.p_date);
      else { c.id = ++s.n; c.first = b.p_date; s.series.push(c);   // 같은 요일, 시간에 이미 있는 모임은 새 반복에 넣는다
        s.meets.forEach(function (x) { if (!x.del && x.date >= b.p_date && wd(x.date) === wd(b.p_date) && x.start === c.start && !s.series.some(function (r) { return r.id === x.sid; }) && (x.status === 'open' || x.date > b.p_date)) { x.sid = c.id; if (x.status === 'open') n++; } });
        gen(s); }
      return { ok: true, kept: n }; },
    cm_admin_series_save: function (s, b) {
      var c = caps(b), r = s.series.filter(function (x) { return x.id === b.p_series; })[0] || err('not_found'), wd = function (x) { return new Date(x + 'T00:00:00Z').getUTCDay(); }, K = ['start', 'end', 'cap', 'mcap', 'gcap', 'fee', 'note', 'gday', 'gtime'], n = 0, k = 0,
        eq = function (m) { return K.every(function (x) { return m[x] === r[x]; }); }, mine = s.meets.filter(function (m) { return m.sid === r.id && !m.del && !past(m, 'start'); });
      if (c.start !== r.start && (s.series.some(function (x) { return x !== r && wd(x.first) === wd(r.first) && x.start === c.start; }) || s.meets.some(function (o) { return o.status === 'open' && o.start === c.start && mine.some(function (m) { return m !== o && m.date === o.date; }); }))) err('exists');
      mine.forEach(function (m) { if (eq(m)) { K.forEach(function (x) { m[x] = c[x]; }); n++; } else if (m.status === 'open') k++; }); K.forEach(function (x) { r[x] = c[x]; });
      return { changed: n, kept: k }; },
    cm_admin_status: function (s, b) { find(s, b.p_id).status = b.p_status; return { ok: true }; },
    cm_admin_delete: function (s, b) { var m = find(s, b.p_id); if (m.people.length !== b.p_people) err('changed'); m.del = true; m.status = 'cancelled'; return { ok: true }; },
    cm_admin_stop: function (s, b) { s.series = s.series.filter(function (r) { return r.id !== b.p_series; }); s.meets = s.meets.filter(function (m) { return m.sid !== b.p_series || m.people.length; }); return { kept: s.meets.filter(function (m) { return m.sid === b.p_series && !m.del; }).length }; },
    cm_admin_add: function (s, b) { var m = find(s, b.p_meet), nm = name(b.p_name); if (m.people.some(function (p) { return p.g === !!b.p_guest && p.n === nm; })) err('dup'); m.people.push({ id: ++s.n, n: nm, g: !!b.p_guest, l: '', t: null, d: 'x', a: true }); return { wait_no: seats(m)[m.people.length - 1] }; },
    cm_admin_remove: function (s, b) { s.meets.forEach(function (m) { m.people = m.people.filter(function (p) { return p.id !== b.p_signup; }); }); return { ok: true }; },
    cm_admin_newlink: function () { return { member_key: MK }; }
  };
  window.fetch = function (u, o) {
    var f = /\/rest\/v1\/rpc\/(\w+)$/.exec(u); if (!f) return real.apply(this, arguments);
    var s = get(), r, ok = true;
    try { if (!F[f[1]]) err('net'); r = F[f[1]](s, JSON.parse(o.body)); save(s); } catch (e) { ok = false; r = { message: e.code || 'net' }; }
    return Promise.resolve({ ok: ok, json: function () { return Promise.resolve(JSON.parse(JSON.stringify(r))); } });
  };
  if (/\/sample\.html$/.test(location.pathname)) try { localStorage.setItem('cm_m_sample', MK); } catch (e) {}   // 예시는 카톡방 링크로 들어온 것처럼 회원, 게스트를 고르게 한다
  if (/admin-sample\.html$/.test(location.pathname) && !location.hash) history.replaceState(null, '', '#sample');   // meet-admin.js는 주소 뒤의 키를 본다
  document.addEventListener('click', function (e) { if (e.target.closest('[data-sreset]')) { try { localStorage.removeItem(KEY); localStorage.removeItem('cm_m_sample'); } catch (x) {} mem = null; location.reload(); } });
})();
