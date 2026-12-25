// 홍보 효과 리포트 (openplay/clicks.html, SY 전용, 한국어만): 전체 숫자와, 한 곳만 담아 보내는 리포트 그림. 장소 id가 view_로 시작하면 조회수다. 키는 주소의 # 뒤에서 읽는다 (# 뒤는 서버로 가지 않음). GA4와 외부 스크립트를 넣지 않는다.
(function () {
  'use strict';
  var C = window.OPCFG || {}, M = document.getElementById('opa'), KEY = '';
  try { KEY = decodeURIComponent(location.hash.slice(1)).trim(); } catch (e) { KEY = ''; }
  addEventListener('hashchange', function () { location.reload(); });
  var G = [['openplay', '오픈플레이'], ['court', '다른 코트'], ['club', '클럽'], ['event', '대회/클래스']], MAP = ['네이버 지도', '구글 지도'];
  var ERR = { bad_key: '링크가 맞지 않아요. 관리자에게 문의해 주세요.' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function md(s) { return +s.slice(5, 7) + '월 ' + +s.slice(8) + '일'; }
  var today = iso(new Date(Date.now() + 9 * 36e5)), y = +today.slice(0, 4), m = +today.slice(5, 7), tab = 'openplay', D = null, since = null, seq = 0, off0 = null, rep = null, all = false;
  function range() { if (all) return [since || today, today]; return [iso(new Date(Date.UTC(y, m - 1, 1))), iso(new Date(Date.UTC(y, m, 0)))]; }
  function rpc(fn, body) {
    var h = { 'Content-Type': 'application/json', apikey: C.key };
    if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    return fetch(C.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw new Error((j && j.message) || 'net'); return j; }); });
  }
  // 오픈플레이 신청 인원: 공개 view op_session_counts(칸별 숫자만)에서 읽는다. 여는 날 기준, 취소된 칸은 뺀다. 못 읽으면 null
  function signups(from, to, off) {
    var h = { apikey: C.key }; if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    return fetch(C.url + '/rest/v1/op_session_counts?select=court_id,confirmed,waiting&status=neq.cancelled&or=(confirmed.gt.0,waiting.gt.0)' + (from ? '&play_date=gte.' + from + '&play_date=lte.' + to : '') + '&order=session_id&limit=1000&offset=' + (off || 0), { headers: h })
      .then(function (r) { if (!r.ok) throw new Error('net'); return r.json(); })
      .then(function (a) { return a.length < 1000 ? a : signups(from, to, (off || 0) + 1000).then(function (b) { return a.concat(b); }); }); }
  function load() {
    var r = range(), q = ++seq;
    Promise.all([rpc('op_click_stats', { p_key: KEY, p_from: r[0], p_to: r[1] }), (all ? signups() : signups(r[0], r[1])).catch(function () { return null; }),
      rpc('op_direct_stats', { p_key: KEY, p_from: all ? null : r[0], p_to: all ? null : r[1] }).catch(function () { return null; })]).then(function (res) {
      if (q !== seq) return;
      var j = res[0], su = res[1], dr = res[2];   // dr: 사이트에서 직접 신청한 수 (못 읽으면 null, 그때는 전체 인원만 보여 준다)
      since = j.since; var by = {};
      var at = function (id) { var p = C.places[id] || [/^c_/.test(id) ? 'club' : 'event', id]; return by[id] = by[id] || { id: id, g: p[0], name: p[1], live: p[2], su: su && p[2] ? 0 : null, dr: dr && su && p[2] ? 0 : null, wt: 0, v: 0, n: 0, map: 0, ch: [] }; };   // 목록에서 빠진 곳은 id로 보여 준다
      j.rows.forEach(function (x) {
        if (/^view_/.test(x.pid)) { at(x.pid.slice(5)).v += x.n; return; }
        var o = at(x.pid);
        if (MAP.indexOf(x.ch) >= 0) o.map += x.n; else { o.n += x.n; o.ch.push([x.ch, x.n]); } });
      (su || []).forEach(function (x) { if (!C.places[x.court_id]) return; var o = at(x.court_id); o.su = (o.su || 0) + x.confirmed; o.wt += x.waiting; });
      if (su) (dr || []).forEach(function (x) { if (C.places[x.pid] && x.n) { var o = at(x.pid); if (o.su !== null) o.dr = x.n; } });   // 예시 코트(optest)는 뺀다
      if (rep) at(rep);
      D = Object.keys(by).map(function (k) { by[k].ch.sort(function (a, b) { return b[1] - a[1]; }); return by[k]; }).sort(function (a, b) { return b.n - a.n || (b.su || 0) - (a.su || 0) || b.map - a.map || b.v - a.v || a.name.localeCompare(b.name, 'ko'); });
      if (rep) report(); else draw();
    }).catch(function (e) { if (q === seq) M.innerHTML = '<p>' + esc(ERR[e.message] || '지금 숫자를 불러올 수 없어요. 잠시 뒤 새로고침해 주세요.') + '</p>'; });
  }
  function period() {   // 실제로 센 기간: 첫 기록 전과 오늘 뒤는 뺀다
    var r = range(), a = since && since > r[0] ? since : r[0], b = r[1] > today ? today : r[1];
    return !all && a === r[0] && b === r[1] ? y + '년 ' + m + '월 한 달' : a.slice(0, 4) + '년 ' + md(a) + (a === b ? ' 하루' : '부터 ' + (a.slice(0, 4) === b.slice(0, 4) ? '' : b.slice(0, 4) + '년 ') + md(b) + '까지'); }
  function what(o) { return o.g === 'event' ? '신청 페이지로 연결' : '문의/예약 버튼 누름'; }
  function when() { return all ? '지금까지와 앞으로 여는 일정 기준' : m + '월에 여는 일정 기준'; }
  function line(o) {
    return period() + ' 피클볼 지도 pickle_lab(playpickleballkorea.com)에서 "' + o.name + '" ' + (o.v ? '정보를 ' + o.v + '번 봤고, ' : '') + (o.g === 'event' ? '신청 페이지로 ' + o.n + '번 연결됐어요' : '문의/예약 버튼이 ' + o.n + '번 눌렸어요') +
      (o.ch.length > 1 || (o.ch.length && o.g !== 'event') ? ' (' + o.ch.map(function (c) { return c[0] + ' ' + c[1] + '번'; }).join(', ') + ')' : '') + '.' + (o.map ? ' 지도 버튼은 따로 ' + o.map + '번이에요.' : '') + (o.su ? (o.dr !== null ? ' 오픈플레이는 사이트에서 직접 신청한 인원이 ' + o.dr + '명, 모집판 전체 인원은 ' : ' 오픈플레이 신청 인원은 ') + o.su + '명' + (o.wt ? ', 대기 ' + o.wt + '명' : '') + '이에요(' + when() + ').' : ''); }

  // ---------- 한 곳 리포트: 그림 한 장으로 그린다 (다른 곳의 숫자와 전용 링크가 섞여 나가지 않게) ----------
  function picture(o) {
    var W = 1080, P = 72, cv = document.createElement('canvas'), x = cv.getContext('2d'), F = getComputedStyle(document.body).fontFamily, INK = '#14213d', MUTED = '#50586a', NAVY = '#1b2f5e', BALL = '#e4f03c', LINE = '#dfe0cf';
    function t(s, px, py, size, color, bold, align) { x.font = (bold ? '700 ' : '400 ') + size + 'px ' + F; x.fillStyle = color; x.textAlign = align || 'left'; x.fillText(s, px, py); }
    function wrap(s, size, bold, w) {   // 낱말 단위로 줄을 바꾸고, 한 낱말이 너무 길 때만 글자에서 끊는다
      x.font = (bold ? '700 ' : '400 ') + size + 'px ' + F; var out = [], cur = '';
      s.split(' ').forEach(function (wd) { var n = cur ? cur + ' ' + wd : wd;
        if (x.measureText(n).width <= w) { cur = n; return; }
        if (cur) out.push(cur); cur = '';
        wd.split('').forEach(function (c) { if (x.measureText(cur + c).width > w) { out.push(cur); cur = ''; } cur += c; }); });
      return out.concat(cur || []); }
    function box(bx, by, w, h, rad, fill, stroke) { x.beginPath(); x.roundRect(bx, by, w, h, rad); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } }
    function paint(H) {
      x.fillStyle = '#fcfcf5'; x.fillRect(0, 0, W, H); x.fillStyle = BALL; x.fillRect(0, 0, W, 128);
      x.beginPath(); x.arc(P + 17, 64, 17, 0, 7); x.fillStyle = INK; x.fill();
      t('pickle_lab', P + 50, 78, 40, INK, true); t('홍보 효과 리포트', W - P, 77, 36, INK, true, 'right');
      var yy = 220; wrap(o.name, 58, true, W - 2 * P).forEach(function (s) { t(s, P, yy, 58, INK, true); yy += 76; });
      t(period(), P, yy - 6, 34, MUTED); yy += 38;
      var tw = (W - 2 * P - 24) / 2;
      [['정보를 본 횟수', o.v || (o.n || o.map ? null : 0)], [what(o), o.n]].forEach(function (k, i) { var bx = P + i * (tw + 24);
        box(bx, yy, tw, 212, 24, '#fff', LINE); t(k[0], bx + 32, yy + 62, 32, MUTED);
        if (k[1] === null) { t('집계 전', bx + 32, yy + 156, 52, MUTED, true); return; }
        var v = k[1].toLocaleString('ko-KR'); t(v, bx + 32, yy + 166, 88, INK, true); var vw = x.measureText(v).width; t('번', bx + 42 + vw, yy + 166, 40, INK); });
      yy += 212;
      if (o.su !== null) {
        yy += 24; box(P, yy, W - 2 * P, 212, 24, '#fff', LINE); t(o.dr !== null ? '오픈플레이 직접 신청 인원' : '오픈플레이 신청 인원', P + 32, yy + 62, 32, MUTED); t(when(), W - P - 32, yy + 62, 29, MUTED, false, 'right');
        var sv = (o.dr !== null ? o.dr : o.su).toLocaleString('ko-KR'), sx = [o.dr !== null ? '모집판 전체 ' + o.su.toLocaleString('ko-KR') + '명' : '', o.wt ? '대기 ' + o.wt.toLocaleString('ko-KR') + '명' : ''].filter(Boolean).join(', '); t(sv, P + 32, yy + 166, 88, INK, true); t('명', P + 42 + x.measureText(sv).width, yy + 166, 40, INK); if (sx) t(sx, W - P - 32, yy + 164, 34, INK, false, 'right'); yy += 212; }
      yy += 78;
      if (o.ch.length > 1 || (o.ch.length && o.g !== 'event')) {
        t('어떤 버튼을 눌렀나요?', P, yy, 38, INK, true); yy += 28;
        var bx = P + 390, max = o.ch[0][1], full = W - P - bx - 130;
        o.ch.forEach(function (c) { t(c[0], P, yy + 42, 32, INK); var w = Math.max(10, full * c[1] / max); box(bx, yy + 17, w, 32, [0, 8, 8, 0], NAVY); t(c[1].toLocaleString('ko-KR') + '번', bx + w + 16, yy + 43, 32, INK, true); yy += 62; });
        yy += 64; }
      var N = []; if (o.map) N.push('길찾기(지도) 버튼은 따로 ' + o.map.toLocaleString('ko-KR') + '번 눌렸어요.');
      N.push(o.g === 'event' ? '버튼을 누른 횟수예요. 실제로 신청한 사람 수는 아니에요.' : '버튼을 누른 횟수예요. 실제로 문의하거나 예약한 사람 수는 아니에요.');
      N.push('같은 창에서 여러 번 보거나 같은 버튼을 여러 번 눌러도 한 번으로 셌어요.');
      if (o.dr !== null) N.push('직접 신청은 pickle_lab 사이트에서 본인이 신청한 인원이에요. 모집판 전체에는 운영자가 넣은 인원도 들어 있어요. 둘 다 확정과 결제 대기를 더했고, 한 사람이 여러 번 신청하면 신청마다 셌어요.');
      else if (o.su !== null) N.push('신청 인원은 pickle_lab 모집판의 확정과 결제 대기를 더한 수예요. 운영자가 직접 넣은 인원도 들어 있고, 한 사람이 여러 번 신청하면 신청마다 셌어요.');
      else if (o.live) N.push('pickle_lab에서 바로 받은 오픈플레이 신청은 이 숫자에 들어 있지 않아요.');
      N.forEach(function (s) { wrap(s, 29, false, W - 2 * P - 30).forEach(function (l, i) { if (!i) { x.beginPath(); x.arc(P + 7, yy - 10, 5, 0, 7); x.fillStyle = MUTED; x.fill(); } t(l, P + 30, yy, 29, MUTED); yy += 44; }); yy += 6; });
      yy += 14; x.fillStyle = LINE; x.fillRect(P, yy, W - 2 * P, 2); t('전국 피클볼 지도 pickle_lab', P, yy + 60, 30, INK, true); t('playpickleballkorea.com', W - P, yy + 60, 30, NAVY, true, 'right');
      return yy + 108; }
    cv.width = W; cv.height = 10; var H = paint(10); cv.height = H; paint(H); return cv; }
  function report() {
    var o = D.filter(function (k) { return k.id === rep; })[0], ym = today.slice(0, 7), cur = y + '-' + ('0' + m).slice(-2), cv = picture(o), s = line(o), nav = navigator;
    M.innerHTML = '<p><button type="button" class="btn sm ghost" id="ck-b">&lsaquo; 전체 목록</button></p>' +
      '<div class="ck-r"><button type="button" data-a="0" aria-pressed="' + !all + '">한 달씩</button><button type="button" data-a="1" aria-pressed="' + all + '">지금까지 전부</button></div>' +
      (all ? '' : '<div class="opa-wk"><button type="button" data-m="-1" aria-label="이전 달"' + (!since || cur <= since.slice(0, 7) ? ' disabled' : '') + '>&lsaquo;</button><h1 class="ck-h">' + y + '년 ' + m + '월</h1><button type="button" data-m="1" aria-label="다음 달"' + (cur >= ym ? ' disabled' : '') + '>&rsaquo;</button></div>') +
      '<img class="ck-i" width="' + cv.width + '" height="' + cv.height + '" alt="' + esc(s) + '" src="' + cv.toDataURL('image/png') + '">' +
      '<p class="btns"><button type="button" class="btn" id="ck-v">그림 저장</button> <button type="button" class="btn ghost" id="ck-c">문장 복사</button></p>' +
      '<p class="small">이 그림을 저장해서 보내세요. 휴대폰에서는 그림을 길게 눌러 저장해도 돼요. 화면을 캡처하면 주소창의 전용 링크가 같이 찍힐 수 있어요.</p>';
    steps();
    document.getElementById('ck-b').onclick = function () { history.back(); };
    M.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { all = b.dataset.a === '1'; load(); }; });
    copy(document.getElementById('ck-c'), s);
    document.getElementById('ck-v').onclick = function () { cv.toBlob(function (bl) {
      var f = new File([bl], ('홍보효과_' + o.name.replace(/[\\/:*?"<>|\s]+/g, '_') + '_' + (all ? today : cur) + '.png'), { type: 'image/png' });
      if (matchMedia('(pointer:coarse)').matches && nav.canShare && nav.canShare({ files: [f] })) { nav.share({ files: [f] }).catch(function () { /* 공유를 닫음 */ }); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }, 'image/png'); };
  }
  function copy(b, t) { var old = b.textContent; b.onclick = function () { navigator.clipboard.writeText(t).then(function () { b.textContent = '복사됨'; setTimeout(function () { b.textContent = old; }, 1600); }, function () { window.prompt('아래 문장을 복사하세요', t); }); }; }
  function steps() { M.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { m += +b.dataset.m; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } load(); }; }); }
  addEventListener('popstate', function (e) { rep = (e.state && e.state.rep) || null; if (!rep) all = false; load(); });   // 뒤로 가기는 목록으로
  function item(o) {
    return '<li><div class="ck-t"><b>' + esc(o.name) + '</b><strong>' + o.n + '번</strong></div><p>' + (o.v ? '<span class="mp">본 횟수 ' + o.v + '</span>' : '') + o.ch.map(function (c) { return '<span>' + esc(c[0]) + ' <b>' + c[1] + '</b></span>'; }).join('') + (o.su ? (o.dr !== null ? '<span>직접 신청 <b>' + o.dr + '명</b></span><span class="mp">모집판 전체 ' + o.su + '명</span>' : '<span>오픈플레이 신청 <b>' + o.su + '명</b></span>') : '') + (o.map ? '<span class="mp">지도 ' + o.map + '</span>' : '') + '</p>' +
      '<button type="button" class="btn sm ghost" data-rep="' + esc(o.id) + '">리포트 보기</button></li>'; }
  function draw() {
    if (off0 === null) { try { if (localStorage.getItem('pl_noclick') === null) localStorage.setItem('pl_noclick', '1'); } catch (e) { /* 저장소를 못 쓰는 브라우저 */ } off0 = 1; }   // 이 화면을 연 기기는 내 기기: 처음 한 번 자동으로 켠다. 직접 끄면('0') 다시 켜지 않는다
    var sum = function (g) { return D.reduce(function (s, o) { return s + (o.g === g ? o.n : 0); }, 0); }, cur = today.slice(0, 7), ym = range()[0].slice(0, 7), T = D.filter(function (o) { return o.g === tab; }), L = T.filter(function (o) { return o.n || o.map || o.su; }), L0 = T.filter(function (o) { return !o.n && !o.map && !o.su; }), off = false;
    try { off = localStorage.getItem('pl_noclick') === '1'; } catch (e) { /* 저장소를 못 쓰는 브라우저 */ }
    M.innerHTML = '<div class="opa-who">SY 전용 화면 | 이 주소를 다른 사람에게 보내지 마세요.</div>' +
      '<div class="opa-wk"><button type="button" data-m="-1" aria-label="이전 달"' + (!since || ym <= since.slice(0, 7) ? ' disabled' : '') + '>&lsaquo;</button><h1 class="ck-h">' + y + '년 ' + m + '월</h1><button type="button" data-m="1" aria-label="다음 달"' + (ym >= cur ? ' disabled' : '') + '>&rsaquo;</button></div>' +
      '<div class="ck-g">' + G.map(function (g) { return '<button type="button" data-g="' + g[0] + '" aria-pressed="' + (g[0] === tab) + '"><span>' + g[1] + '</span><b>' + sum(g[0]).toLocaleString('ko-KR') + '</b></button>'; }).join('') + '</div>' +
      (L.length ? '<ol class="ck-l">' + L.map(item).join('') + '</ol>' : '<p class="ck-e">이 달에는 아직 누른 기록이 없어요.</p>') +
      (L0.length ? '<details class="ck-d"><summary>보기만 하고 아직 누르지 않은 곳 ' + L0.length + '곳</summary><ol class="ck-l">' + L0.map(item).join('') + '</ol></details>' : '') +
      '<ul class="small ck-n"><li>큰 숫자는 버튼을 누른 횟수예요. 실제로 신청한 사람 수는 아니에요.</li><li>본 횟수는 그곳 페이지를 열거나 지도에서 눌러 본 횟수예요.</li><li>같은 창에서 여러 번 보거나 누르면 한 번만 세요. 그래서 GA4 숫자와 조금 다를 수 있어요.</li><li>직접 신청은 그 달에 여는 오픈플레이에 사이트에서 본인이 신청한 인원이에요. 모집판 전체에는 운영자가 넣은 인원도 들어 있어요.</li><li>지도 버튼은 큰 숫자에 넣지 않고 따로 적었어요.</li>' + (since ? '<li>' + since.slice(0, 4) + '년 ' + md(since) + '부터 센 기록이에요.</li>' : '') + '</ul>' +
      '<label class="ck-o"><input type="checkbox" id="ck-off"' + (off ? ' checked' : '') + '> 이 기기의 내 방문과 클릭은 세지 않기</label><p class="small" id="ck-s"></p>';
    steps();
    M.querySelectorAll('[data-rep]').forEach(function (b) { b.onclick = function () { rep = b.dataset.rep; history.pushState({ rep: rep }, ''); report(); scrollTo(0, 0); }; });
    M.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { tab = b.dataset.g; draw(); var n = M.querySelector('[data-g=' + tab + ']'); if (n) n.focus(); }; });
    var box = document.getElementById('ck-off'), say = function () { document.getElementById('ck-s').textContent = box.checked ? '켜져 있어요. 이 브라우저에서는 이 화면, GA4, 방문자 수에 모두 안 들어가요. 휴대폰과 컴퓨터, 카카오톡 안의 화면은 각각 이 주소를 한 번씩 열어 주세요.' : '꺼져 있어요. 이 브라우저에서 내가 보고 누른 것도 함께 세어져요.'; };
    say();
    box.onchange = function () { try { localStorage.setItem('pl_noclick', box.checked ? '1' : '0'); } catch (e) { box.checked = false; } say(); };
  }
  if (!KEY || !C.url) { M.innerHTML = '<p>전용 링크로 들어와야 보여요. 처음 받은 링크 전체를 눌러 주세요.</p>'; return; }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState !== 'visible') return; if (iso(new Date(Date.now() + 9 * 36e5)) !== today) location.reload(); else load(); });   // 켜 둔 화면으로 돌아오면 최신 숫자로
  try { rep = (history.state && history.state.rep) || null; } catch (e) { rep = null; }
  load();
})();
