// 동호회 모임장 화면 (meet/admin.html#모임장키). 한국어만, 방문 통계와 광고 없음. 데이터베이스 함수는 supabase/club_meets.sql
(function () {
  'use strict';
  var C = window.OPCFG || {}, key = decodeURIComponent(location.hash.slice(1)), D, tm, busy = false, edit = null;
  var $ = function (i) { return document.getElementById(i); }, root = $('opa'), WD = ['일', '월', '화', '수', '목', '금', '토'];
  var ERR = { bad_key: '모임장 링크가 맞지 않아요. 받은 링크를 끝까지 복사했는지 확인해 주세요.', time: '끝나는 시간이 시작보다 늦어야 해요.', capacity: '전체 정원은 2~100명, 게스트 자리는 전체 정원보다 많을 수 없어요.', text: '글이 너무 길어요.', date: '날짜는 오늘부터 6개월 안으로 골라 주세요.',
    past: '이미 끝난 시간이에요. 날짜를 확인해 주세요.',
    exists: '같은 요일이나 날짜, 같은 시작 시간의 모임이 이미 있어요.', name: '이름을 2~12자로 적어 주세요.', not_found: '이미 지났거나 없는 모임이에요. 새로고침해 주세요.', limit: '너무 많아요.' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function rpc(fn, body) {
    var h = { 'Content-Type': 'application/json', apikey: C.key }; if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    body.p_key = key;
    return fetch(C.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw { code: (j && j.message) || 'net' }; return j; }); });
  }
  function day(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function when(m) { var d = day(m.date); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + WD[d.getDay()] + ') ' + m.start + '~' + m.end; }
  function toast(t) { $('mt-toast').textContent = t; clearTimeout(tm); tm = setTimeout(function () { $('mt-toast').textContent = ''; }, 4000); }
  function link(member) { return location.origin + location.pathname.replace(/admin(-sample)?\.html$/, D.club.id + '.html') + (member ? '#m=' + encodeURIComponent(D.club.member_key) : ''); }
  function sum(f) {   // 정원 칸: 고른 방법에 맞게 바꾸고, 뜻을 한 줄로 보여 준다
    var s = !!f.mode.value, g = +f.gcap.value;
    f.querySelectorAll('[data-m]').forEach(function (l) { l.hidden = (l.dataset.m === '1') !== s; });
    f.querySelector('.mt-gl').textContent = s ? '게스트 정원' : '그중 게스트는 최대';
    f.querySelector('.sum').textContent = s ? '모두 ' + (+f.mcap.value + g) + '명이에요. 회원 자리가 비어도 게스트로 채우지 않고, 대기도 따로 받아요.' : '회원은 빈자리까지, 게스트는 ' + g + '명까지 신청 순서대로 받아요.';
  }
  function text(m, member) {
    var y = m.people.filter(function (p) { return !p.w; }), g = y.filter(function (p) { return p.g; }).length, left = m.cap - y.length, ml = m.mcap == null ? left : Math.max(0, m.mcap - (y.length - g)), gl = Math.max(0, Math.min(left, m.gcap - g));
    return '[' + D.club.name + '] ' + (member ? '모임 신청' : '게스트 모집') + '\n' + when(m) + '\n' + D.club.place + '\n' + (member ? (m.mcap == null ? y.length + '/' + m.cap + '명 참석' : '회원 ' + (y.length - g) + '/' + m.mcap + '명 참석') + (ml ? '' : ' (대기 가능)') : gl ? '게스트 ' + gl + '자리 남음' : '게스트 자리가 차서 대기만 가능') +
      (!member && m.fee ? '\n게스트 비용: ' + m.fee : '') + (m.note ? '\n' + m.note : '') + '\n신청: ' + link(member);
  }
  function copy(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('복사했어요. 카톡에 붙여 넣으세요.'); }).catch(function () { window.prompt('아래 글을 길게 눌러 복사하세요', t); }); }
  function opts(a, v) { if (a.indexOf(v) < 0) a = a.concat(v).sort(function (x, y) { return x - y; }); return a.map(function (n) { return '<option value="' + n + '"' + (n === v ? ' selected' : '') + '>' + (n ? n + '명' : '여기서 안 받음') + '</option>'; }).join(''); }
  function form(m) {   // m이 있으면 고치기
    var id = m ? 'e' : 'n', sep = !!m && m.mcap != null;
    return '<form class="mt-f" data-f="' + (m ? m.id : '') + '">' + (m ? '' : '<label>날짜<input type="date" name="date" required min="' + D.today + '" value="' + D.today + '"></label><label>반복<select name="weekly"><option value="1">매주 반복</option><option value="">이번 한 번만</option></select></label>') +
      '<label>시작<input type="time" name="start" required value="' + (m ? m.start : '') + '"></label><label>끝<input type="time" name="end" required value="' + (m ? m.end : '') + '"></label>' +
      '<fieldset><legend>회원, 게스트 정원</legend><label><input type="radio" name="mode" value=""' + (sep ? '' : ' checked') + '>합쳐서</label><label><input type="radio" name="mode" value="1"' + (sep ? ' checked' : '') + '>따로</label></fieldset>' +
      '<label data-m="0"' + (sep ? ' hidden' : '') + '>전체 정원<select name="cap">' + opts([4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32], m ? m.cap : 12) + '</select></label><label data-m="1"' + (sep ? '' : ' hidden') + '>회원 정원<select name="mcap">' + opts([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32], sep ? m.mcap : 8) + '</select></label><label><span class="mt-gl">' + (sep ? '게스트 정원' : '그중 게스트는 최대') + '</span><select name="gcap">' + opts([0, 1, 2, 3, 4, 5, 6, 8, 10, 12], m ? m.gcap : 4) + '</select></label><p class="small sum"></p>' +
      '<label class="w">게스트 비용<input name="fee" maxlength="30" placeholder="예: 5,000원, 무료" value="' + esc(m ? m.fee : '') + '"></label><label class="w">한마디 (안 적어도 돼요)<input name="note" maxlength="60" placeholder="예: 실내 운동화를 챙겨 주세요" value="' + esc(m ? m.note : '') + '"></label>' +
      '<button class="btn w" id="mt-s' + id + '">' + (m ? '고친 내용 저장' : '모임 열기') + '</button>' + (m ? '<button type="button" class="btn ghost w" data-do="noedit">그만두기</button>' : '') + '</form>';
  }
  function meet(m) {
    var off = m.status !== 'open', y = m.people.filter(function (p) { return !p.w; }), g = y.filter(function (p) { return p.g; }).length;
    if (edit === m.id) return '<section class="mt-card in"><h3>' + esc(when(m)) + '</h3>' + form(m) + '</section>';
    return '<section class="mt-card in' + (off ? ' off' : '') + '"><h3>' + esc(when(m)) + (off ? ' <span class="mt-d f">쉬어요</span>' : m.weekly ? ' <span class="mt-d f">매주</span>' : '') + '</h3><p class="small">' + y.length + '/' + m.cap + '명 참석 (회원 ' + (y.length - g) + (m.mcap == null ? '' : '/' + m.mcap) + ', 게스트 ' + g + '/' + m.gcap + ')' + (m.people.length > y.length ? ', 대기 ' + (m.people.length - y.length) + '명' : '') + (m.fee ? ', 게스트 비용 ' + esc(m.fee) : '') + '</p>' +
      (off || m.past ? '' : '<div class="mt-b">' + (m.mcap === 0 ? '' : '<button type="button" class="btn sm" data-do="cm" data-id="' + m.id + '">회원방에 붙일 글 복사</button>') + (m.gcap ? '<button type="button" class="btn sm ghost" data-do="cg" data-id="' + m.id + '">게스트 모집 글 복사</button>' : '') + '</div>') +
      '<ol class="mt-ol">' + m.people.map(function (p) { return '<li><b>' + esc(p.n) + '</b><span>' + (p.g ? '게스트' : '회원') + (p.l ? ', ' + esc(p.l) : '') + (p.a ? ', 직접 추가' : '') + (p.w ? ', 대기 ' + p.w + '번' : '') + (p.t ? '<br><a href="tel:' + esc(p.t) + '">' + esc(p.t.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3')) + '</a>' : '') + '</span><button type="button" data-do="rm" data-id="' + p.id + '" data-n="' + esc(p.n) + '">빼기</button></li>'; }).join('') + '</ol>' +
      (m.people.length ? '' : '<p class="small">아직 신청한 사람이 없어요.</p>') +
      (off ? '' : '<form class="mt-add" data-add="' + m.id + '"><input name="n" maxlength="12" required placeholder="이름 직접 추가" aria-label="추가할 이름"><select name="g" aria-label="구분"><option value="">회원</option><option value="1">게스트</option></select><button class="btn sm ghost">추가</button></form>') +
      (m.past ? '' : '<div class="mt-b">' + (off ? '<button type="button" class="btn sm ghost" data-do="open" data-id="' + m.id + '">다시 열기</button>' : '<button type="button" class="btn sm ghost" data-do="edit" data-id="' + m.id + '">시간, 정원 고치기</button><button type="button" class="btn sm ghost" data-do="off" data-id="' + m.id + '">이 날은 쉬기</button>') + '</div>') + '</section>';
  }
  function draw() {
    var next = D.meets.filter(function (m) { return !m.past; }), past = D.meets.filter(function (m) { return m.past; }).reverse(), q = (C.times || {})[D.club.id] || [];
    root.innerHTML = '<h1>' + esc(D.club.name) + ' 모임장 화면</h1><p class="op-notice">이 주소를 가진 사람은 명단과 게스트 전화번호를 볼 수 있어요. 카톡방에 올리지 말고 모임장만 보관해 주세요.</p>' +
      '<details class="mt-dt"' + (next.length ? '' : ' open') + '><summary>모임 열기</summary>' + (q.length ? '<p class="small">사이트에 등록된 시간이에요. 누르면 아래 칸이 채워져요.</p><div class="mt-b">' + q.map(function (t, i) { return '<button type="button" class="btn sm ghost" data-do="q" data-id="' + i + '">' + '월화수목금토일'[t[0] - 1] + ' ' + t[1] + '~' + t[2] + '</button>'; }).join('') + '</div>' : '') + form() + '</details>' +
      (D.series.length ? '<details class="mt-dt"><summary>매주 반복 ' + D.series.length + '개</summary><p class="small">앞으로 4주치가 저절로 열려요.</p><ul class="mt-ol">' + D.series.map(function (s) { return '<li><b>' + '월화수목금토일'[s.weekday - 1] + '요일 ' + s.start + '~' + s.end + '</b><span>' + (s.mcap == null ? '전체 ' + s.cap + '명, 게스트는 ' + s.gcap + '명까지' : '회원 ' + s.mcap + '명, 게스트 ' + s.gcap + '명') + '</span><button type="button" data-do="stop" data-id="' + s.id + '">반복 끄기</button></li>'; }).join('') + '</ul></details>' : '') +
      '<details class="mt-dt"><summary>신청 링크</summary><p class="small">회원 링크는 회원 카톡방에만 올려 주세요. 이 링크로 들어온 사람은 회원으로 신청돼요.</p><div class="mt-b"><button type="button" class="btn sm" data-do="lm">회원 링크 복사</button><button type="button" class="btn sm ghost" data-do="lg">게스트 링크 복사</button><button type="button" class="btn sm ghost" data-do="new">회원 링크 새로 만들기</button></div></details>' +
      '<h2>앞으로의 모임</h2>' + (next.map(meet).join('') || '<p>아직 연 모임이 없어요. 위의 모임 열기에서 시작해 보세요.</p>') + (past.length ? '<details class="mt-dt"><summary>지난 7일 모임 ' + past.length + '개</summary>' + past.map(meet).join('') + '</details>' : '');
    root.querySelectorAll('.mt-f').forEach(sum);
  }
  function load() { return rpc('cm_admin', {}).then(function (j) { D = j; draw(); }); }
  function run(p, ok) { if (busy) return; busy = true; p().then(function (j) { edit = null; return load().then(function () { toast(typeof ok === 'function' ? ok(j) : ok); }); }).catch(function (e) { toast(ERR[e && e.code] || '연결이 안 돼요. 잠시 뒤 다시 해 주세요.'); }).then(function () { busy = false; }); }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-do]'); if (!b) return; var a = b.dataset.do, id = +b.dataset.id, m = D.meets.filter(function (x) { return x.id === id; })[0];
    if (a === 'cm' || a === 'cg') copy(text(m, a === 'cm'));
    else if (a === 'lm' || a === 'lg') copy(link(a === 'lm'));
    else if (a === 'edit' || a === 'noedit') { edit = a === 'edit' ? id : null; draw(); }
    else if (a === 'q') { var t = C.times[D.club.id][id], f = b.closest('details').querySelector('form'), d = day(D.today); while ((d.getDay() + 6) % 7 !== t[0] - 1) d.setDate(d.getDate() + 1); if (iso(d) === D.today && new Date(D.today + 'T' + t[2] + ':00+09:00') <= new Date()) d.setDate(d.getDate() + 7); f.date.value = iso(d); f.start.value = t[1]; f.end.value = t[2]; }
    else if (a === 'rm') { if (confirm(b.dataset.n + ' 님을 명단에서 뺄까요? 대기자가 있으면 저절로 올라와요.')) run(function () { return rpc('cm_admin_remove', { p_signup: id }); }, '뺐어요.'); }
    else if (a === 'off') { if (confirm(when(m) + ' 모임을 쉴까요? 신청 화면에 쉰다고 표시돼요.' + (m.people.length ? ' 신청한 ' + m.people.length + '명에게는 직접 알려 주세요.' : ''))) run(function () { return rpc('cm_admin_status', { p_id: id, p_status: 'cancelled' }); }, '쉬는 날로 바꿨어요.'); }
    else if (a === 'open') run(function () { return rpc('cm_admin_status', { p_id: id, p_status: 'open' }); }, '다시 열었어요.');
    else if (a === 'stop') { if (confirm('매주 반복을 끌까요? 신청한 사람이 없는 앞으로의 모임은 지워져요.')) run(function () { return rpc('cm_admin_stop', { p_series: id }); }, function (j) { return j.kept ? '반복을 껐어요. 신청자가 있는 모임 ' + j.kept + '개는 남겨 뒀어요.' : '반복을 껐어요.'; }); }
    else if (a === 'new') { if (confirm('회원 링크를 새로 만들까요? 예전 링크로는 회원 신청이 안 되니, 새 링크를 카톡방에 다시 올려야 해요.')) run(function () { return rpc('cm_admin_newlink', {}); }, '새 회원 링크를 만들었어요. 복사해서 다시 올려 주세요.'); }
  });
  root.addEventListener('change', function (e) { var f = e.target.closest('.mt-f'); if (f) sum(f); });
  root.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.dataset.add) return run(function () { return rpc('cm_admin_add', { p_meet: +f.dataset.add, p_name: f.n.value, p_guest: !!f.g.value }); }, function (j) { return j.wait_no ? '대기 ' + j.wait_no + '번으로 넣었어요.' : '명단에 넣었어요.'; });
    var id = f.dataset.f ? +f.dataset.f : null, w = !id && !!f.weekly.value;
    run(function () { return rpc('cm_admin_save', { p_id: id, p_date: id ? null : f.date.value, p_start: f.start.value, p_end: f.end.value, p_cap: +f.cap.value, p_gcap: +f.gcap.value, p_fee: f.fee.value, p_note: f.note.value, p_weekly: w, p_mcap: f.mode.value ? +f.mcap.value : null }); }, id ? '고쳤어요.' : w ? '매주 모임을 열었어요.' : '모임을 열었어요.');
  });
  if (!key) root.innerHTML = '<p>모임장 링크로 들어와 주세요.</p>';
  else load().catch(function (e) { root.innerHTML = '<p>' + (ERR[e && e.code] || '연결이 안 돼요. 잠시 뒤 다시 열어 주세요.') + '</p>'; });
})();
