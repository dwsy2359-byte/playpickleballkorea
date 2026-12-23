// 연결 버튼 클릭 수 (openplay/clicks.html, SY 전용, 한국어만). 키는 주소의 # 뒤에서 읽는다 (# 뒤는 서버로 가지 않음). GA4와 외부 스크립트를 넣지 않는다.
(function () {
  'use strict';
  var C = window.OPCFG || {}, M = document.getElementById('opa'), KEY = '';
  try { KEY = decodeURIComponent(location.hash.slice(1)).trim(); } catch (e) { KEY = ''; }
  addEventListener('hashchange', function () { location.reload(); });
  var G = [['openplay', '오픈플레이'], ['court', '다른 코트'], ['club', '클럽'], ['event', '대회/클래스']], MAP = ['네이버 지도', '구글 지도'];
  var ERR = { bad_key: '링크가 맞지 않아요. 링크를 잃어버렸으면 Claude에게 "클릭 화면 링크 다시 만들기"라고 말해 주세요.' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function md(s) { return +s.slice(5, 7) + '월 ' + +s.slice(8) + '일'; }
  var today = iso(new Date(Date.now() + 9 * 36e5)), y = +today.slice(0, 4), m = +today.slice(5, 7), tab = 'openplay', D = null, since = null, seq = 0, off0 = null;
  function range() { return [iso(new Date(Date.UTC(y, m - 1, 1))), iso(new Date(Date.UTC(y, m, 0)))]; }
  function rpc(fn, body) {
    var h = { 'Content-Type': 'application/json', apikey: C.key };
    if (/^eyJ/.test(C.key)) h.Authorization = 'Bearer ' + C.key;
    return fetch(C.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) throw new Error((j && j.message) || 'net'); return j; }); });
  }
  function load() {
    var r = range(), q = ++seq;
    rpc('op_click_stats', { p_key: KEY, p_from: r[0], p_to: r[1] }).then(function (j) {
      if (q !== seq) return;
      since = j.since; var by = {};
      j.rows.forEach(function (x) {
        var p = C.places[x.pid] || [/^c_/.test(x.pid) ? 'club' : 'event', x.pid], o = by[x.pid] = by[x.pid] || { g: p[0], name: p[1], n: 0, map: 0, ch: [] };   // 목록에서 빠진 곳은 id로 보여 준다
        if (MAP.indexOf(x.ch) >= 0) o.map += x.n; else { o.n += x.n; o.ch.push([x.ch, x.n]); } });
      D = Object.keys(by).map(function (k) { by[k].ch.sort(function (a, b) { return b[1] - a[1]; }); return by[k]; }).sort(function (a, b) { return b.n - a.n || b.map - a.map || a.name.localeCompare(b.name, 'ko'); });
      draw();
    }).catch(function (e) { if (q === seq) M.innerHTML = '<p>' + esc(ERR[e.message] || '지금 숫자를 불러올 수 없어요. 잠시 뒤 새로고침해 주세요.') + '</p>'; });
  }
  function period() {   // 실제로 센 기간: 첫 기록 전과 오늘 뒤는 뺀다
    var r = range(), a = since && since > r[0] ? since : r[0], b = r[1] > today ? today : r[1];
    return a === r[0] && b === r[1] ? y + '년 ' + m + '월 한 달' : y + '년 ' + md(a) + (a === b ? ' 하루' : '부터 ' + md(b) + '까지'); }
  function line(o) {
    return period() + ' 피클볼 지도 pickle_lab(playpickleballkorea.com)에서 "' + o.name + '" 연결 버튼이 ' + o.n + '번 눌렸어요' +
      (o.ch.length ? ' (' + o.ch.map(function (c) { return c[0] + ' ' + c[1] + '번'; }).join(', ') + ')' : '') + '.' + (o.map ? ' 지도 버튼은 따로 ' + o.map + '번이에요.' : ''); }
  function draw() {
    if (off0 === null) { try { if (localStorage.getItem('pl_noclick') === null) localStorage.setItem('pl_noclick', '1'); } catch (e) { /* 저장소를 못 쓰는 브라우저 */ } off0 = 1; }   // 이 화면을 연 기기는 내 기기: 처음 한 번 자동으로 켠다. 직접 끄면('0') 다시 켜지 않는다
    var sum = function (g) { return D.reduce(function (s, o) { return s + (o.g === g ? o.n : 0); }, 0); }, cur = today.slice(0, 7), ym = range()[0].slice(0, 7), L = D.filter(function (o) { return o.g === tab; }), off = false;
    try { off = localStorage.getItem('pl_noclick') === '1'; } catch (e) { /* 저장소를 못 쓰는 브라우저 */ }
    M.innerHTML = '<div class="opa-who">SY 전용 화면 | 이 주소를 다른 사람에게 보내지 마세요.</div>' +
      '<div class="opa-wk"><button type="button" data-m="-1" aria-label="이전 달"' + (!since || ym <= since.slice(0, 7) ? ' disabled' : '') + '>&lsaquo;</button><h1 class="ck-h">' + y + '년 ' + m + '월</h1><button type="button" data-m="1" aria-label="다음 달"' + (ym >= cur ? ' disabled' : '') + '>&rsaquo;</button></div>' +
      '<div class="ck-g">' + G.map(function (g) { return '<button type="button" data-g="' + g[0] + '" aria-pressed="' + (g[0] === tab) + '"><span>' + g[1] + '</span><b>' + sum(g[0]).toLocaleString('ko-KR') + '</b></button>'; }).join('') + '</div>' +
      (L.length ? '<ol class="ck-l">' + L.map(function (o, i) {
        return '<li><div class="ck-t"><b>' + esc(o.name) + '</b><strong>' + o.n + '번</strong></div><p>' + o.ch.map(function (c) { return '<span>' + esc(c[0]) + ' <b>' + c[1] + '</b></span>'; }).join('') + (o.map ? '<span class="mp">지도 ' + o.map + '</span>' : '') + '</p>' +
          '<button type="button" class="btn sm ghost" data-copy="' + i + '">제안용 문장 복사</button></li>'; }).join('') + '</ol>'
        : '<p class="ck-e">이 달에는 아직 누른 기록이 없어요.</p>') +
      '<ul class="small ck-n"><li>버튼을 누른 횟수예요. 실제로 신청한 사람 수는 아니에요.</li><li>같은 사람이 같은 버튼을 이어서 여러 번 누르면 한 번만 세요. 그래서 GA4 숫자와 조금 다를 수 있어요.</li><li>지도 버튼은 큰 숫자에 넣지 않고 따로 적었어요.</li>' + (since ? '<li>' + since.slice(0, 4) + '년 ' + md(since) + '부터 센 기록이에요.</li>' : '') + '</ul>' +
      '<label class="ck-o"><input type="checkbox" id="ck-off"' + (off ? ' checked' : '') + '> 이 기기의 내 방문과 클릭은 세지 않기</label><p class="small" id="ck-s"></p>';
    M.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { m += +b.dataset.m; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } load(); }; });
    M.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { tab = b.dataset.g; draw(); var n = M.querySelector('[data-g=' + tab + ']'); if (n) n.focus(); }; });
    M.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { var t = line(L[+b.dataset.copy]);
      navigator.clipboard.writeText(t).then(function () { b.textContent = '복사됨'; setTimeout(function () { b.textContent = '제안용 문장 복사'; }, 1600); }, function () { window.prompt('아래 문장을 복사하세요', t); }); }; });
    var box = document.getElementById('ck-off'), say = function () { document.getElementById('ck-s').textContent = box.checked ? '켜져 있어요. 이 브라우저에서는 이 화면, GA4, 방문자 수에 모두 안 들어가요. 휴대폰과 컴퓨터, 카카오톡 안의 화면은 각각 이 주소를 한 번씩 열어 주세요.' : '꺼져 있어요. 이 브라우저에서 내가 보고 누른 것도 함께 세어져요.'; };
    say();
    box.onchange = function () { try { localStorage.setItem('pl_noclick', box.checked ? '1' : '0'); } catch (e) { box.checked = false; } say(); };
  }
  if (!KEY || !C.url) { M.innerHTML = '<p>전용 링크로 들어와야 보여요. 처음 받은 링크 전체를 눌러 주세요.</p>'; return; }
  load();
})();
