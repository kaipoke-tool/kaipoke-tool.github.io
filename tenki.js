(function kaipokeTenki() {
  if (window.__kpTenki) { window.__kpTenki.close(); return; }
  var last = null, marked = [];
  var FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif';
  var panel = document.createElement('div');
  // 窓の形・見出し・ボタンは、3つのアプリで同じにしている（色だけ違う）
  panel.style.cssText = 'position:fixed;top:16px;right:16px;width:350px;max-height:88vh;overflow:auto;z-index:2147483647;background:rgba(255,255,255,.92);-webkit-backdrop-filter:saturate(180%) blur(24px);backdrop-filter:saturate(180%) blur(24px);color:#1d1d1f;border:1px solid rgba(0,0,0,.08);border-radius:22px;padding:16px;box-sizing:border-box;font:14px/1.55 ' + FONT + ';letter-spacing:.01em;box-shadow:0 20px 60px rgba(0,0,0,.2),0 2px 6px rgba(0,0,0,.06);text-align:left;';

  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text) e.textContent = text;
    return e;
  }
  var btnCss = 'display:block;width:100%;margin:8px 0 0;padding:10px 12px;border:0;border-radius:12px;background:#f5f5f7;color:#1d1d1f;box-shadow:none;font:inherit;text-align:left;cursor:pointer;';
  var mainCss = 'background:#248a3d;color:#fff;text-align:center;font-weight:600;border-radius:980px;box-shadow:0 6px 16px rgba(36,138,61,.28);padding:11px 12px;';
  var toolCss = 'flex:1;border:0;border-radius:12px;padding:9px 6px;font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;background:#f5f5f7;color:#1d1d1f;text-align:center;';
  var roundCss = 'flex:none;border:none;background:#e8e8ed;width:28px;height:28px;border-radius:50%;font-size:14px;line-height:28px;padding:0;cursor:pointer;color:#6e6e73;';

  // ---- 窓を動かす・たたむ（3つのアプリで同じ動き） ----
  function setupWindow(head, foldBtn, posKey, onFold) {
    function place(x, y) {
      x = Math.max(0, Math.min(x, window.innerWidth - 120));
      y = Math.max(0, Math.min(y, window.innerHeight - 48));
      panel.style.left = x + 'px'; panel.style.top = y + 'px'; panel.style.right = 'auto';
    }
    try { var p = JSON.parse(localStorage.getItem(posKey) || 'null'); if (p && typeof p.x === 'number') place(p.x, p.y); } catch (e) {}
    head.style.cursor = 'grab'; head.style.userSelect = 'none';
    head.title = 'つかんで動かせます（ダブルクリックで右上に戻ります）';
    head.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || (e.target.closest && e.target.closest('button'))) return;
      e.preventDefault();
      var r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      // カイポケの中の枠の上でも動かせるように、動かしている間だけ透明な板をかぶせる
      var cover = el('div', 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483646;cursor:grabbing;');
      document.body.appendChild(cover);
      function mv(ev) { place(ev.clientX - dx, ev.clientY - dy); }
      function up() {
        cover.remove();
        document.removeEventListener('mousemove', mv, true);
        document.removeEventListener('mouseup', up, true);
        try { localStorage.setItem(posKey, JSON.stringify({ x: parseFloat(panel.style.left), y: parseFloat(panel.style.top) })); } catch (e2) {}
      }
      document.addEventListener('mousemove', mv, true);
      document.addEventListener('mouseup', up, true);
    });
    head.addEventListener('dblclick', function (e) {
      if (e.target.closest && e.target.closest('button')) return;
      panel.style.left = 'auto'; panel.style.top = '16px'; panel.style.right = '16px';
      try { localStorage.removeItem(posKey); } catch (e2) {}
    });
    var folded = false, gap = head.style.marginBottom;
    foldBtn.title = '小さくたたむ';
    foldBtn.onmousedown = function (e) { e.preventDefault(); };
    foldBtn.onclick = function () {
      folded = !folded;
      [].forEach.call(panel.children, function (c) {
        if (c === head) return;
        if (folded) { c.__kpDisp = c.style.display; c.style.display = 'none'; }
        else c.style.display = c.__kpDisp || '';
      });
      head.style.marginBottom = folded ? '0' : gap;
      foldBtn.textContent = folded ? '+' : '–';
      foldBtn.title = folded ? '広げる' : '小さくたたむ';
      if (onFold) onFold(folded);
    };
  }

  function docs() {
    var ds = [];
    (function walk(w) {
      try { if (w.document && w.document.body) ds.push(w.document); } catch (e) { return; }
      for (var i = 0; i < w.frames.length; i++) walk(w.frames[i]);
    })(window);
    return ds;
  }
  function isField(t) {
    if (!t || panel.contains(t)) return false;
    if (t.tagName === 'TEXTAREA') return true;
    if (t.tagName === 'INPUT' && /^(text|search|)$/i.test(t.type)) return true;
    return !!t.isContentEditable;
  }
  function onFocus(e) { if (isField(e.target)) last = e.target; }
  // Esc で閉じる（日本語入力の変換を Esc で取り消したときは閉じない）
  function onKey(e) { if (e.key === 'Escape' && !e.isComposing && e.keyCode !== 229) window.__kpTenki.close(); }
  var allDocs = docs();
  allDocs.forEach(function (d) { d.addEventListener('focusin', onFocus, true); d.addEventListener('keydown', onKey, true); });

  // 元に戻すための記録（アプリが入れる前の中身）と、文字数チェックで赤くした欄
  var history = [], flagged = [], currentItems = [];
  window.__kpTenki = {
    close: function () {
      panel.remove();
      marked.concat(flagged).forEach(function (f) { f.style.outline = ''; f.style.outlineOffset = ''; });
      history.forEach(function (h) { h.f.removeEventListener('input', onEdit); });
      allDocs.forEach(function (d) { d.removeEventListener('focusin', onFocus, true); d.removeEventListener('keydown', onKey, true); });
      window.__kpTenki = null;
    }
  };

  var head = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:12px;');
  head.appendChild(el('span', 'flex:none;width:30px;height:30px;border-radius:8px;background:linear-gradient(135deg,#a8f0c0,#30d158 45%,#248a3d);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25);'));
  var ttl = el('span', 'flex:1;min-width:0;font-size:17px;font-weight:700;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;');
  ttl.appendChild(document.createTextNode('カイポケ転記アプリ'));
  ttl.appendChild(el('span', 'font-size:12px;font-weight:500;color:#86868b;margin-left:6px;', '15.7'));
  head.appendChild(ttl);
  var foldBtn = el('button', roundCss, '–');
  var close = el('button', roundCss, '×');
  close.title = '閉じる';
  close.onclick = function () { window.__kpTenki.close(); };
  head.appendChild(foldBtn);
  head.appendChild(close);
  panel.appendChild(head);
  setupWindow(head, foldBtn, 'kaipoke-pos-tenki');

  // 入れた数（例：9 / 10 項目を入れました）
  var summary = el('div', 'margin:0 0 2px;');
  var sumNum = el('span', 'font-size:26px;font-weight:700;letter-spacing:-.02em;');
  var sumText = el('span', 'font-size:13px;color:#6e6e73;margin-left:4px;');
  summary.appendChild(sumNum); summary.appendChild(sumText);
  summary.style.display = 'none';
  panel.appendChild(summary);
  var status = el('div', 'margin:0 0 10px;font-size:13px;line-height:1.6;color:#6e6e73;white-space:pre-wrap;', 'コピーした文章を読み取っています…');
  panel.appendChild(status);
  var input = el('textarea', 'width:100%;height:84px;box-sizing:border-box;font:inherit;border:1px solid #d2d2d7;border-radius:12px;padding:10px 12px;background:#fff;outline-color:#248a3d;resize:vertical;');
  panel.appendChild(input);
  // 一番大事なボタン：色がゆっくり流れ、ふちがやわらかく光る（動きを減らす設定の人には止めたまま）
  function fancyButton(b) {
    b.style.background = 'linear-gradient(110deg,#3fbf6a,#74d98f,#4cc7a8,#74d98f,#3fbf6a)';
    b.style.backgroundSize = '300% 100%';
    b.style.textShadow = '0 1px 2px rgba(0,80,30,.35)';
    var glowLo = '0 0 0 1px rgba(255,255,255,.55) inset, 0 0 4px 1px rgba(48,190,100,.35), 0 6px 16px rgba(48,190,100,.25)';
    var glowHi = '0 0 0 1px rgba(255,255,255,.9) inset, 0 0 14px 4px rgba(48,190,100,.7), 0 6px 16px rgba(48,190,100,.25)';
    b.style.boxShadow = glowLo;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (!b.animate) return;
      b.animate([{ backgroundPosition: '0% 50%' }, { backgroundPosition: '100% 50%' }, { backgroundPosition: '0% 50%' }],
        { duration: 6000, iterations: Infinity, easing: 'ease-in-out' });
      b.animate([{ boxShadow: glowLo }, { boxShadow: glowHi }, { boxShadow: glowLo }],
        { duration: 2400, iterations: Infinity, easing: 'ease-in-out' });
    } catch (e) {}
  }
  var load = el('button', btnCss + mainCss, '読み込む');
  fancyButton(load);
  panel.appendChild(load);
  // 長すぎる欄があるときだけ出す（赤）
  var overBox = el('div', 'display:none;margin:0 0 8px;padding:8px 12px;background:#fff2f0;color:#d70015;border-radius:12px;font-size:12.5px;line-height:1.6;white-space:pre-wrap;');
  panel.appendChild(overBox);
  // この画面に入らなかった項目があるときだけ出す（灰色の小さな文字）
  var missBox = el('div', 'display:none;margin:0 0 4px;font-size:12px;line-height:1.6;color:#6e6e73;white-space:pre-wrap;');
  panel.appendChild(missBox);

  // AIの画面からコピーした文章には、目に見えない文字が入っていることがある（空欄が空欄に見えなくなる）ので取り除く
  // ジェミニが付ける飾りの記号（見出しの「##」、太字の「**」、区切り線「---」など）も取り除く
  function clean(t) {
    t = t.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad]/g, '');
    t = t.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/__([^_\n]+)__/g, '$1');
    return t.split('\n').filter(function (l) {
      var x = l.trim();
      return !/^[#＃*＊_>`~=]+$/.test(x) && !/^[-－ー―—]{2,}$/.test(x);
    }).map(function (l) { return l.replace(/^\s*#{1,6}\s+/, ''); }).join('\n').trim();
  }
  function parse(text) {
    var items = [];
    text.split('@@@').forEach(function (block) {
      block = block.trim();
      var i = block.indexOf('|||');
      if (!block || i < 0) return;
      var name = clean(block.slice(0, i));
      if (name) items.push({ name: name, body: clean(block.slice(i + 3)) });
    });
    return items;
  }

  function norm(s) { return (s || '').replace(/[\s　・･·.\-‐－:：、，,。（）()「」【】]/g, ''); }

  // 見出しと項目名の似ている度合い（完全一致 3、一方が他方を含む 2〜3、それ以外は2文字ずつの一致率 0〜1）
  function similarity(a, b) {
    if (a === b) return 3;
    if (a.length >= 2 && b.length >= 2 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)) return 2 + Math.min(a.length, b.length) / Math.max(a.length, b.length);
    var x = [], y = [], m = 0;
    for (var i = 0; i < a.length - 1; i++) x.push(a.substr(i, 2));
    for (var j = 0; j < b.length - 1; j++) y.push(b.substr(j, 2));
    if (!x.length || !y.length) return 0;
    x.forEach(function (g) { var k = y.indexOf(g); if (k >= 0) { m++; y.splice(k, 1); } });
    return 2 * m / (a.length - 1 + b.length - 1);
  }

  // 項目名に一番似ている見出し（または目標の文）を探し、その下か右にある、まだ使っていない入力欄を返す
  // 今回のAIの出力に出てくる項目名（似ている見出しを探すときに、ほかの項目の見出しを横取りしないため）
  var itemKeys = [];

  function fieldsFor(name, used) {
    var key = norm(name);
    if (!key) return [];
    var q = name.match(/[（(]([^）)]+)[）)]\s*$/), colMode = null;
    if (q && /備考|回数|品目|内容/.test(q[1])) colMode = 'last';
    else if (q && /事業所|サービス名|項目/.test(q[1])) colMode = 'first';
    var heads = [];
    var FIELD = 'textarea,input[type=text],input:not([type])';
    allDocs.forEach(function (d) {
      [].forEach.call(d.querySelectorAll('th,td,label,div,span'), function (c) {
        if (c.closest('[data-kp-panel]')) return;
        var inner = c.querySelectorAll(FIELD), direct = null, raw = c.textContent;
        if (c.querySelector('select,input[type=radio],input[type=checkbox]') && !inner.length) return;
        if (inner.length > 1) return;
        if (inner.length === 1) {
          // 見出しの文字と入力欄が同じ枠に入っている場合は、その欄に直接入れる
          direct = inner[0];
          if (used.indexOf(direct) >= 0 || !direct.getBoundingClientRect().width) return;
          raw = raw.replace(direct.textContent, '');
        }
        var t = norm(raw);
        if (!t || t.length > 120) return;
        var s = similarity(t, key);
        // 項目名か見出しが短い（「目標」など）ときは完全一致のときだけ使う
        // （「目標」が「目標とする生活」や「課題に対する目標と…」と取り違えられないように）
        if (s < 3 && Math.min(key.length, t.length) < 4) return;
        // 似ているだけの見出しが、ほかの項目の見出しそのものなら使わない
        // （例：「具体策についての本人・家族の意向」を「本人・家族の意欲・意向」の欄に入れない）
        if (s < 3 && itemKeys.indexOf(t) >= 0) return;
        if (s >= 0.5) heads.push({ c: c, s: s, direct: direct });
      });
      // 枠に入っていない見出しの文字（例：【健康状態について：…】）も見出しとして扱う
      var walker = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT, null, false), node;
      while ((node = walker.nextNode())) {
        var pe = node.parentElement;
        if (!pe || pe.closest('[data-kp-panel]') || /^(TEXTAREA|SCRIPT|STYLE|OPTION)$/.test(pe.tagName)) continue;
        var t2 = norm(node.data);
        if (!t2 || t2.length > 120) continue;
        // 「cm　体重」のように、前の単位などと続いている短い見出しは、後ろが同じなら同じ見出しとみなす
        if (t2.length > key.length && t2.slice(-key.length) === key && !/[一-龥々ぁ-んァ-ヶー]/.test(t2.charAt(t2.length - key.length - 1))) t2 = key;
        var s2 = similarity(t2, key);
        if (s2 < 3 && Math.min(key.length, t2.length) < 4) continue;
        if (s2 < 0.5) continue;
        if (s2 < 3 && itemKeys.indexOf(t2) >= 0) continue;
        // 表のマスの中の文字なら、マス全体の位置を使う（見出しが2行に分かれていても右の欄を見つけられるように）
        var cell = pe.closest('td,th');
        var rect;
        if (cell && !cell.querySelector(FIELD)) rect = cell.getBoundingClientRect();
        else { var range = d.createRange(); range.selectNodeContents(node); rect = range.getBoundingClientRect(); }
        heads.push({ c: pe, s: s2, rect: rect });
      }
    });
    // 近くに入力欄が1つもない文字（説明文や飾りの中の言葉）は、見出しとして扱わない
    heads = heads.filter(function (h) {
      if (h.direct) return true;
      var s = h.c.closest('table') || h.c.parentElement;
      for (var k = 0; k < 4 && s && !s.querySelector('textarea,input'); k++) s = s.parentElement;
      if (!s || s === s.ownerDocument.body || s === s.ownerDocument.documentElement) return false;
      // 見出しのすぐ近く（縦に300ピクセル以内）に入力欄があるか
      var r = h.rect || h.c.getBoundingClientRect();
      return [].some.call(s.querySelectorAll('textarea,input[type=text],input:not([type])'), function (f) {
        var q = f.getBoundingClientRect();
        if (!q.width) return false;
        var gap = Math.max(0, q.top - r.bottom, r.top - q.bottom);
        return gap < 300;
      });
    });
    heads.sort(function (a, b) { return b.s - a.s; });
    // 完全に同じ見出しがあるときは、似ているだけの見出し（例：短期目標に対する長期目標）は使わない
    if (heads.length && heads[0].s === 3) heads = heads.filter(function (x) { return x.s === 3; });
    for (var h = 0; h < heads.length; h++) {
      if (heads[h].direct) return [heads[h].direct];
      var hd = heads[h].c, r = heads[h].rect || hd.getBoundingClientRect();
      if (!r.width) continue;
      var scope = hd.closest('table') || hd.parentElement;
      for (var k = 0; k < 4 && scope && !scope.querySelector('textarea,input'); k++) scope = scope.parentElement;
      if (!scope) continue;
      var every = [].filter.call(scope.querySelectorAll('textarea,input[type=text],input:not([type])'), function (f) {
        return f.getBoundingClientRect().width > 0;
      });
      var all = every.filter(function (f) { return used.indexOf(f) < 0; });
      // 見出しが上にある表（列の見出し）
      var isBelow = function (f) {
        var q = f.getBoundingClientRect(), cx = q.left + q.width / 2;
        return q.top >= r.bottom - 4 && cx >= r.left && cx <= r.right;
      };
      var below = all.filter(isBelow);
      below.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
      // 見出しが左にある表（行の見出し・目標の文）
      var isRight = function (f) {
        var q = f.getBoundingClientRect(), cy = q.top + q.height / 2;
        return q.left >= r.right - 4 && cy >= r.top && cy <= r.bottom;
      };
      var right = all.filter(isRight);
      right.sort(function (a, b) { return a.getBoundingClientRect().left - b.getBoundingClientRect().left; });
      // 項目名の（ ）の中で、入れる列を決める（例：本人・家族の満足度（事業所名）→ 左の列、（備考）→ 右の列）
      // 縦に長い見出しの右に、左の列と右の列が並んでいるとき、行ごとに組で入るようにする
      if (right.length && colMode) {
        var lefts = right.map(function (f) { return f.getBoundingClientRect().left; });
        var target = colMode === 'first' ? Math.min.apply(null, lefts) : Math.max.apply(null, lefts);
        right = right.filter(function (f) { return Math.abs(f.getBoundingClientRect().left - target) < 30; });
        right.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
      }
      // 同じ行の右に欄があれば、それを優先する（目標の行の下にある別の欄を拾わないため）
      if (right.length) return right;
      // 見出しのすぐ下に接している欄（見出しより横に長い欄でも）を最優先にする
      // （例：【健康状態について：…】の下の横長の欄。真ん中で判断すると、その下の表の欄を選んでしまう）
      var touching = all.filter(function (f) {
        var q = f.getBoundingClientRect();
        return q.top >= r.bottom - 4 && q.top - r.bottom < 40 && q.left < r.right && q.right > r.left;
      });
      touching.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
      if (touching.length && (!below.length || touching[0].getBoundingClientRect().top < below[0].getBoundingClientRect().top - 2)) {
        return [touching[0]].concat(below);
      }
      if (below.length) return below;
      // ここから先は、右にも下にも欄が1つもない見出しだけ（使い終わった見出しが別の欄を拾わないように）
      if (every.some(isRight) || every.some(isBelow)) continue;
      // 見出しが横に長い欄の左上に小さく書かれている場合：見出しのすぐ下で、見出しと横位置が重なる欄
      var near = all.filter(function (f) {
        var q = f.getBoundingClientRect();
        return q.top >= r.bottom - 4 && q.top - r.bottom < 80 && q.left < r.right && q.right > r.left;
      });
      near.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
      if (near.length) return [near[0]];
    }
    return [];
  }

  // ---- 評価のドロップダウン（プラン実践状況・目標達成状況） ----
  // 項目名と同じ見出しの列にある、まだ使っていないドロップダウンを上から順に返す
  function selectsFor(name, usedSel) {
    var key = norm(name), out = [];
    if (!key || key.length < 4) return out;
    allDocs.forEach(function (d) {
      [].forEach.call(d.querySelectorAll('th,td,div,span'), function (c) {
        if (out.length || c.closest('[data-kp-panel]') || c.querySelector('select,textarea,input')) return;
        var t = norm(c.textContent);
        if (!t || t.length > 20) return;
        var sim = similarity(t, key);
        // 「評価」のような短い見出しを「総合評価」と取り違えないように、短い見出しは完全一致だけ
        if (sim < 3 && Math.min(t.length, key.length) < 4) return;
        if (sim < 0.6) return;
        var r = c.getBoundingClientRect();
        if (!r.width) return;
        var scope = c.closest('table') || c.parentElement;
        for (var k = 0; k < 4 && scope && !scope.querySelector('select'); k++) scope = scope.parentElement;
        if (!scope) return;
        var sels = [].filter.call(scope.querySelectorAll('select'), function (sl) {
          var qr = sl.getBoundingClientRect(), cx = qr.left + qr.width / 2;
          return qr.width > 0 && qr.top >= r.bottom - 4 && cx >= r.left && cx <= r.right && usedSel.indexOf(sl) < 0;
        });
        sels.sort(function (x, y) { return x.getBoundingClientRect().top - y.getBoundingClientRect().top; });
        out = sels;
      });
    });
    return out;
  }
  // 見出しの文字（例：利用者の変化（利用者自身））が書かれている行
  function rowByLabel(base) {
    var found = null;
    allDocs.forEach(function (d) {
      [].forEach.call(d.querySelectorAll('td,th'), function (c) {
        if (found || c.closest('[data-kp-panel]') || c.querySelector('select,textarea,input')) return;
        if (norm(c.textContent) === base) found = c.closest('tr');
      });
    });
    return found;
  }
  // AIの言葉（「実施」「達成」など）と同じ選択肢
  function optionFor(sel, body) {
    var b = norm(body);
    return [].filter.call(sel.options, function (o) { return norm(o.text) === b; })[0] || null;
  }
  function isBlankChoice(body) { return /^[\-－ー―—‐]?$/.test((body || '').trim()); }
  // 「特記事項なし」などだけのときは入れない（欄は空のまま）
  var SKIP_RE = /^(特記事項なし|特記なし|特になし|なし|該当なし|記載なし)[。．.]?$/;
  // 「〇〇に関する記録や変化はみられない」のような、記録がないことだけを書いた文も入れない（備考は空のままにする）
  var NO_RECORD_RE = /(記録|記載)(や変化|・変化|や報告)?(は|が|も)?(特に)?(みられない|見られない|みられません|見られません|ない|なし|ありません)[。．.]?$/;
  function isEmptyNote(body) {
    var b = (body || '').trim();
    return SKIP_RE.test(b) || (b.length <= 40 && b.split(/[。．]/).filter(function (x) { return x.trim(); }).length <= 1 && NO_RECORD_RE.test(b));
  }

  // カイポケが受け付けない文字を、Windows で入力したときと同じ文字に置き換える
  // （AIは「〜」を U+301C で出すが、カイポケは Windows の「～」U+FF5E しか受け付けない）
  var FIX = { '〜': '～', '−': '－', '—': '―', '‖': '∥', '¢': '￠', '£': '￡', '¬': '￢' };
  function fixChars(text) { return text.replace(/[〜−—‖¢£¬]/g, function (c) { return FIX[c]; }); }

  function setValue(f, text) {
    if (f.tagName === 'SELECT') {
      var w0 = f.ownerDocument.defaultView;
      f.value = text;
      ['input', 'change'].forEach(function (t) { f.dispatchEvent(new w0.Event(t, { bubbles: true })); });
      return;
    }
    if (f.isContentEditable) {
      f.focus();
      f.ownerDocument.execCommand('selectAll', false, null);
      f.ownerDocument.execCommand('insertText', false, text);
    } else {
      var win = f.ownerDocument.defaultView;
      var proto = f.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(f, text);
      ['input', 'change', 'keyup', 'blur'].forEach(function (t) { f.dispatchEvent(new win.Event(t, { bubbles: true })); });
    }
  }
  function put(f, text) {
    text = fixChars(text);
    // 元に戻すために、最初に入れる前の中身を覚えておく
    if (!history.some(function (h) { return h.f === f; })) {
      history.push({ f: f, prev: valueOf(f) });
      f.addEventListener('input', onEdit);
    }
    setValue(f, text);
    if (marked.indexOf(f) < 0) marked.push(f);
    paintLimit(f);
    refreshTools();
  }

  function putSelect(sel, opt) {
    if (!history.some(function (h) { return h.f === sel; })) history.push({ f: sel, prev: sel.value });
    setValue(sel, opt.value);
    if (marked.indexOf(sel) < 0) marked.push(sel);
    paintLimit(sel);
    refreshTools();
  }

  // ---- 文字数チェック ----
  // 欄のそばにある「最大2行(幅全角30文字)」「最大500文字」などを読み取る（ほかの欄の表示を拾わないよう、その欄だけを含む所まで）
  function limitOf(f) {
    for (var e = f.parentElement, k = 0; e && k < 4; e = e.parentElement, k++) {
      if (e.querySelectorAll('textarea,input[type=text],input:not([type])').length > 1) break;
      var s = (e.textContent || '').normalize('NFKC');
      var m = s.match(/最大\s*(\d+)\s*行\s*[(（]?\s*幅?\s*全角\s*(\d+)\s*文字/);
      if (m) return { lines: +m[1], width: +m[2] };
      var m2 = s.match(/最大\s*(\d+)\s*文字/);
      if (m2) return { chars: +m2[1] };
    }
    return null;
  }
  // 何行になるか（全角1文字＝1、半角＝0.5 として、幅で折り返して数える）
  function rowsOf(v, width) {
    if (!v) return 0;
    var rows = 0;
    v.split(/\r?\n/).forEach(function (line) {
      var w = 0;
      Array.from(line).forEach(function (c) { w += /[\x20-\x7E｡-ﾟ]/.test(c) ? 0.5 : 1; });
      rows += Math.max(1, Math.ceil(w / width));
    });
    return rows;
  }
  function measure(f, lim) {
    var v = valueOf(f) || '', chars = Array.from(v);
    if (lim.chars) {
      var over = chars.length > lim.chars;
      return { n: chars.length, over: over, cut: over ? chars.length - lim.chars : 0, text: chars.length + '文字／最大' + lim.chars + '文字' };
    }
    var rows = rowsOf(v, lim.width), cut = 0;
    // 長すぎるときは、後ろから何文字けずれば収まるかを数える
    if (rows > lim.lines) {
      var rest = chars.slice();
      while (rest.length && rowsOf(rest.join(''), lim.width) > lim.lines) { rest.pop(); cut++; }
    }
    return { n: rows, over: rows > lim.lines, cut: cut, text: rows + '行／最大' + lim.lines + '行' };
  }
  function overText(r) { return r.text + (r.cut ? '（あと' + r.cut + '文字けずる）' : ''); }
  // 長すぎる欄は赤い枠、ほかはアプリが入れた欄なら緑の枠
  function paintLimit(f) {
    if (f.tagName === 'SELECT') { if (marked.indexOf(f) >= 0) { f.style.outline = '2px solid #34c759'; f.style.outlineOffset = '1px'; } return null; }
    var lim = limitOf(f), r = lim ? measure(f, lim) : null;
    if (r && r.over) {
      f.style.outline = '2.5px solid #ff3b30'; f.style.outlineOffset = '1px';
      if (flagged.indexOf(f) < 0) flagged.push(f);
    } else if (marked.indexOf(f) >= 0) {
      f.style.outline = '2px solid #34c759'; f.style.outlineOffset = '1px';
    } else if (flagged.indexOf(f) >= 0) {
      f.style.outline = ''; f.style.outlineOffset = '';
    }
    return r;
  }
  function onEdit(e) {
    paintLimit(e.target);
    renderOver();
  }
  function overList(fields) {
    var out = [];
    fields.forEach(function (f) { var r = paintLimit(f); if (r && r.over) out.push({ f: f, r: r }); });
    return out;
  }

  function copy(text) {
    try { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {}); } catch (e) {}
  }
  function valueOf(f) { return f.isContentEditable ? f.textContent : f.value; }
  // 欄の所まで画面を動かし、少しの間 青く光らせる（そのまま書き直せるように、カーソルも置く）
  function showField(f) {
    f.scrollIntoView({ block: 'center', behavior: 'smooth' });
    try { f.focus({ preventScroll: true }); } catch (e) {}
    f.style.outline = '3px solid #0a84ff'; f.style.outlineOffset = '2px';
    f.style.boxShadow = '0 0 0 7px rgba(10,132,255,.22)';
    clearTimeout(f.__kpGlow);
    f.__kpGlow = setTimeout(function () {
      f.style.boxShadow = ''; f.style.outline = ''; f.style.outlineOffset = '';
      paintLimit(f);
    }, 1600);
  }

  // ---- 丸いボタン（ラジオボタン）：例「目標 達成/未達成」→「達成」「未達成」 ----
  function radioLabel(r) {
    var t = '';
    if (r.labels && r.labels.length) t = r.labels[0].textContent;
    else {
      var nx = r.nextSibling;
      while (nx && nx.nodeType === 3 && !nx.data.trim()) nx = nx.nextSibling;
      if (nx) t = nx.nodeType === 3 ? nx.data : (/^(LABEL|SPAN)$/.test(nx.tagName) ? nx.textContent : '');
    }
    return norm(t);
  }
  // 見出しの下にある丸いボタンを、組ごとに上から並べて返す
  // 見出しを比べるときは、全角・半角（「＊１」と「*1」）や「※」の違いを同じとみなす
  function hnorm(t) { return norm(t).normalize('NFKC').replace(/[*※]/g, '*').replace(/[〜～~]/g, '~'); }
  function radioGroupsFor(name) {
    var key = hnorm(name), groups = [], found = false;
    if (!key || key.length < 2) return groups;
    allDocs.forEach(function (d) {
      [].forEach.call(d.querySelectorAll('th,td,div,span'), function (c) {
        if (found || c.closest('[data-kp-panel]') || c.querySelector('select,textarea,input')) return;
        var t = hnorm(c.textContent);
        if (!t || t.length > 30) return;
        var sim = similarity(t, key);
        if (sim < 3 && Math.min(t.length, key.length) < 4) return;
        if (sim < 0.8) return;
        var r = c.getBoundingClientRect();
        if (!r.width) return;
        var scope = c.closest('table') || c.parentElement;
        for (var k = 0; k < 4 && scope && !scope.querySelector('input[type=radio]'); k++) scope = scope.parentElement;
        if (!scope) return;
        var rs = [].filter.call(scope.querySelectorAll('input[type=radio]'), function (x) {
          var q = x.getBoundingClientRect(), cx = q.left + q.width / 2;
          return q.width > 0 && q.top >= r.bottom - 4 && cx >= r.left - 4 && cx <= r.right + 4;
        });
        if (!rs.length) return;
        found = true;
        var byName = {};
        rs.forEach(function (x) {
          var n = x.name || ('_' + groups.length);
          if (!byName[n]) { byName[n] = []; groups.push(byName[n]); }
          byName[n].push(x);
        });
        groups.sort(function (a, b) { return a[0].getBoundingClientRect().top - b[0].getBoundingClientRect().top; });
      });
    });
    return groups;
  }
  function radioFor(group, body) {
    // 「Ⅱa」と「IIa」、全角と半角の違いは同じとみなす
    var nf = function (t) { return t.normalize('NFKC').toUpperCase(); };
    var b = nf(norm(body));
    // 「0. はい」「1. いいえ」のように頭に番号がついた選択肢は、番号を外して比べる
    var strip = function (t) { return t.replace(/^[0-9]+/, ''); };
    return group.filter(function (x) { return nf(radioLabel(x)) === b; })[0] ||
      group.filter(function (x) { return strip(nf(radioLabel(x))) === strip(b); })[0] || null;
  }
  // 見出しの右や、同じ行の中にある丸いボタン（例：「相談方法 ○来所 ○電話」「浴室（○有 ○無）」）
  // 見出しの文字のすぐ後ろにある丸いボタンの組を、n 番目まで探して返す
  function radioGroupAfter(name, nth) {
    var key = hnorm(name).replace(/\*$/, ''), hit = null;
    if (!key || key.length < 2) return null;
    allDocs.forEach(function (d) {
      if (hit) return;
      var w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT, null, false), node, anchors = [];
      while ((node = w.nextNode())) {
        var pe = node.parentElement;
        if (!pe || pe.closest('[data-kp-panel],label,option,script,style')) continue;
        var t = hnorm(node.data).replace(/\*$/, '');
        // 「｜自室（」のように前に区切りの記号があっても、見出しで終わっていれば同じとみなす
        if (t === key || (t.length > key.length && t.slice(-key.length) === key && !/[一-龥ぁ-んァ-ヶA-Za-z0-9０-９]/.test(t.charAt(t.length - key.length - 1)))) { anchors.push(node); continue; }
        // 見出しが2行に分かれているとき（「障害高齢者の」「日常生活自立度」）は、枠の中の文字全体で比べる
        var cell = pe.closest('th,td');
        if (cell && !cell.querySelector('input,select,textarea') && hnorm(cell.textContent).replace(/\*$/, '') === key && anchors.indexOf(cell) < 0) anchors.push(cell);
      }
      // 長い質問の文（基本チェックリストなど）は、少し書き方がちがっても、いちばん近い文の行を使う
      // （「同じ事を聞く」と「同じことを聞く」、「いわれますか」と「言われますか」など）
      if (!anchors.length && key.length >= 10) {
        var best = null, bs = 0;
        [].forEach.call(d.querySelectorAll('td,th'), function (c) {
          if (c.closest('[data-kp-panel]') || c.querySelector('input,select,textarea')) return;
          var tr = c.closest('tr');
          if (!tr || !tr.querySelector('input[type=radio]')) return;
          var t = hnorm(c.textContent);
          if (t.length < 8 || t.length > 120) return;
          var v = similarity(t, key);
          if (v > bs) { bs = v; best = c; }
        });
        if (best && bs >= 0.7) anchors.push(best);
      }
      anchors.some(function (a) {
        var row = (a.nodeType === 3 ? a.parentElement : a).closest('tr');
        var radios = [].filter.call(d.querySelectorAll('input[type=radio]'), function (r) {
          return r.getBoundingClientRect().width > 0 && (a.compareDocumentPosition(r) & 4) && (!row || row.contains(r));
        });
        if (!radios.length) return false;
        var names = [];
        radios.forEach(function (r) { if (names.indexOf(r.name) < 0) names.push(r.name); });
        var nm = names[nth - 1];
        if (!nm) return false;
        // 同じ名前の組は、行の外のものも含める（「自室（○有 _階 ○無）」のように分かれている場合）
        hit = [].filter.call(d.querySelectorAll('input[type=radio]'), function (r) { return r.name === nm; });
        return true;
      });
    });
    return hit;
  }

  // 「*1」の欄（介護保険が使えるかどうか）は、AIには「介護保険の適用」と書いてもらう
  function radioNames(name) {
    var k = norm(name).normalize('NFKC');
    if (/^(介護保険の適用|介護保険適用|介護保険の対象|[*※]1)$/.test(k)) return ['*1', '＊1', '※1'];
    return [name];
  }
  // 「介護サービス：通所型サービス」のように、丸いボタンと、その横で選ぶものを「：」で区切って書いたもの
  function splitChoice(body) {
    var m = body.match(/^([^：:]{1,10})[：:]\s*([\s\S]+)$/);
    return m ? { label: m[1].trim(), sub: m[2].trim() } : { label: body.trim(), sub: '' };
  }
  // 丸いボタンのすぐ後ろ（次の丸いボタンより前）にある、ドロップダウンか入力欄
  function controlAfter(r) {
    var d = r.ownerDocument, w = d.createTreeWalker(d.body, NodeFilter.SHOW_ELEMENT, null, false), n;
    w.currentNode = r;
    while ((n = w.nextNode())) {
      if (n.tagName === 'INPUT' && n.type === 'radio') return null;
      if (n.tagName === 'SELECT' || n.tagName === 'TEXTAREA' || (n.tagName === 'INPUT' && /^(text|)$/i.test(n.type))) return n;
    }
    return null;
  }
  // ドロップダウンの中から、AIの言葉にいちばん近い選択肢（「福祉用具貸与」→「介護予防福祉用具貸与」など）
  // よく使う呼び名を、カイポケの選択肢の言葉に直す（「デイケア」→「通所リハ」など）
  var NICK = [
    [/デイケア/g, '通所リハ'], [/デイサービス|デイ(?!ケア)/g, '通所介護'], [/ヘルパー|ホームヘルプ/g, '訪問介護'],
    [/(福祉用具)?レンタル/g, '福祉用具貸与'], [/ショートステイ|ショート/g, '短期入所'], [/訪問看護ステーション|訪看/g, '訪問看護']
  ];
  // ドロップダウンの中から、AIの言葉にいちばん近い選択肢を選ぶ
  // カイポケの予防の選択肢は、頭に「予」がつく（「通所リハ」と「予通所リハ」など）。予防プランの画面なので、予のついたほうを選ぶ
  function closestOption(sel, text) {
    var t0 = text;
    NICK.forEach(function (n) { t0 = t0.replace(n[0], n[1]); });
    // 総合事業のデイサービス・ヘルパーは、この事業所では「通所独自」「訪問独自」を使う
    // （「独自/定率」「みなし」などと書いてあれば、その言葉のとおりに選ぶ）
    if (!/独自|みなし|定率|定額/.test(t0)) {
      t0 = t0.replace(/^(介護予防|予防|予)?(通所介護(相当サービス)?|通所型サービス)$/, '通所独自')
             .replace(/^(介護予防|予防|予)?(訪問介護(相当サービス)?|訪問型サービス)$/, '訪問独自');
    }
    var keys = [];
    [text, t0].forEach(function (k) {
      k = norm(k).normalize('NFKC');
      var base = k.replace(/^(介護予防|予防|予)/, '');
      [k, base, '予' + base, '予防' + base].forEach(function (x) { if (x && keys.indexOf(x) < 0) keys.push(x); });
    });
    var isPrev = function (t) { return /^予|予防|独自|みなし/.test(t); };
    var best = null, bs = 0;
    [].forEach.call(sel.options, function (o) {
      var t = norm(o.text).normalize('NFKC');
      if (!t || /^[\-－ー―—‐]+$/.test(t)) return;
      var v = Math.max.apply(null, keys.map(function (k) { return similarity(t, k); }));
      if (v >= 0.5 && isPrev(t)) v += 0.05;
      if (v > bs) { bs = v; best = o; }
    });
    return bs >= 0.5 ? best : null;
  }

  // ---- 利用者基本情報：表と裏で画面が分かれているので、その画面の分だけ入れる ----
  // AIの文章に「@@@【表】|||」「@@@【裏】|||」の区切りがあれば使う
  var sideNote = '';
  function pickPageSide(items) {
    sideNote = '';
    var has = items.some(function (it) { return /^【(表|裏)】$/.test(it.name.trim()); });
    if (!has) return items;
    var text = '';
    allDocs.forEach(function (d) { if (d.body) text += d.body.textContent; });
    var side = (text.indexOf('今までの生活') >= 0 && text.indexOf('友人') >= 0) ? '裏' : '表';
    var cur = null, out = [];
    items.forEach(function (it) {
      var m = it.name.trim().match(/^【(表|裏)】$/);
      if (m) { cur = m[1]; return; }
      if (cur === null || cur === side) out.push(it);
    });
    sideNote = side + 'の画面の分を入れました。' + (side === '表' ? '裏の画面を開いたら、もう一度押してください。' : '');
    return out;
  }
  function radioBox(r) { return r.closest('td') || r.parentElement; }
  function putRadio(r, group) {
    if (!history.some(function (h) { return h.group === group; })) {
      history.push({ f: r, group: group, prev: group.filter(function (x) { return x.checked; })[0] || null });
    }
    if (!r.checked) r.click();
    var box = radioBox(r);
    box.style.outline = '2px solid #34c759'; box.style.outlineOffset = '-2px';
    if (marked.indexOf(box) < 0) marked.push(box);
    refreshTools();
  }

  // ---- サービス評価表：目標ごとに画面が分かれているので、その画面の目標に合う分だけ入れる ----
  // 評価表の画面でなければ ''、目標がまだ空なら '\u0000' を返す
  function pageGoal() {
    var v = '';
    allDocs.forEach(function (d) {
      if (v || !d.body || (d.body.textContent || '').indexOf('目標達成しない原因') < 0) return;
      [].forEach.call(d.querySelectorAll('th,td'), function (c) {
        if (v || c.closest('[data-kp-panel]') || norm(c.textContent) !== '目標') return;
        var tr = c.closest('tr');
        var f = tr && [].filter.call(tr.querySelectorAll('textarea,input[type=text]'), function (x) { return !c.contains(x); })[0];
        if (f) v = (f.value || '').trim();
      });
      if (!v) v = '\u0000';
    });
    return v;
  }
  var goalNote = '';
  function pickGoalSection(items) {
    goalNote = '';
    var g = pageGoal();
    if (!g) return items;
    // 「@@@目標|||…」ごとに区切る（目標の欄は画面で選んだものなので、書きかえない）
    var secs = [], cur = null;
    items.forEach(function (it) {
      if (norm(it.name) === '目標') { cur = { goal: it.body, items: [] }; secs.push(cur); return; }
      if (!cur) { cur = { goal: '', items: [] }; secs.push(cur); }
      cur.items.push(it);
    });
    if (secs.length <= 1) return achieved(secs.length ? secs[0].items : items);
    if (g === '\u0000') { goalNote = '先に「支援計画表の目標を選択」で目標を選んでから、もう一度押してください。'; return []; }
    var key = norm(g), best = null, bs = -1;
    secs.forEach(function (sc) { var v = similarity(norm(sc.goal), key); if (v > bs) { bs = v; best = sc; } });
    if (bs < 0.5) { goalNote = 'この画面の目標に合う分が、AIの文章の中に見つかりませんでした。'; return []; }
    goalNote = '目標「' + (best.goal.length > 16 ? best.goal.slice(0, 16) + '…' : best.goal) + '」の分を入れました。';
    return achieved(best.items);
  }
  // 「達成」のときは、「目標達成しない原因」の欄は書かない（AIが書いていても入れない）
  function achieved(list) {
    var ok = list.some(function (it) { return /達成\/?未達成|達成未達成/.test(norm(it.name)) && norm(it.body) === '達成'; });
    if (!ok) return list;
    return list.filter(function (it) { return norm(it.name).indexOf('目標達成しない原因') < 0; });
  }

  // ---- 有料老人ホームの分は入れない ----
  // 「本人・家族の満足度（事業所名）」が有料老人ホームのときは、その事業所名と、続く備考・評価をまとめてはずす
  // （介護保険のサービスではないので、モニタリング表には載せない）
  var FACILITY = /有料老人ホーム/;
  var droppedFacility = [];
  function dropFacility(items) {
    var out = [], dropping = false;
    droppedFacility = [];
    items.forEach(function (it) {
      var n = norm(it.name);
      var isSat = n.indexOf('満足度') >= 0, isOffice = isSat && n.indexOf('事業所') >= 0;
      if (isOffice) {
        dropping = FACILITY.test(it.body);
        if (dropping) droppedFacility.push(it.body.trim());
      } else if (!isSat) dropping = false;
      if (!dropping) out.push(it);
    });
    return out;
  }

  function run(text) {
    var parsed = parse(text);
    var items = pickPageSide(pickGoalSection(dropFacility(parsed)));
    if (!items.length && parsed.length && goalNote) {
      input.style.display = 'none'; load.style.display = 'none';
      status.textContent = goalNote;
      return;
    }
    if (!items.length) {
      input.style.display = ''; load.style.display = '';
      status.textContent = '項目が見つかりません。AIの出力が「@@@項目名|||」の形になっているか確認してください。\n下の枠に貼り付けて（Ctrl+V）「読み込む」を押すこともできます。';
      return;
    }
    input.style.display = 'none';
    load.style.display = 'none';

    // 自動で入れる先を決める（同じ項目名が2回目なら、まだ使っていない次の欄）
    itemKeys = items.map(function (it) { return norm(it.name); });
    var used = [], usedSel = [], occ = {};
    // 予防プラン3ページ目：「本人の取組」「家族・地域の支援…」「介護保険サービス」の直後のサービスの欄は、その文章と同じ行に入れる
    var ROW_HEAD = /^(本人の取組|家族・地域の支援、民間サービス等|介護保険サービス)$/;
    var ROW_ITEM = /^(介護保険の適用|介護保険適用|[*＊※]1|サービス種別|サービス提供者|頻度|期間)$/;
    var anchorRow = null;
    var inRow = function (el) { return !anchorRow || anchorRow.contains(el); };
    items.forEach(function (it, idx) {
      it.done = false; it.field = null; it.sel = null; it.radio = null;
      // 同じ項目名の何番目か（空欄の項目も数える。ドロップダウンを上から何番目に入れるかに使う）
      var nth = occ[it.name] = (occ[it.name] || 0) + 1;
      it.nth = nth;
      // 空欄の項目は、入れるものがないので「入らなかった項目」にも出さない
      it.skip = isEmptyNote(it.body) || !it.body.trim();
      // 「（評価）」の項目は、同じ行のドロップダウンを選ぶ
      // 例：本人・家族の満足度（評価）→ その前の事業所名・備考と同じ行、利用者の変化（利用者自身・評価）→ その行
      // （「目標達成しない原因（計画作成者の評価）」のような長い文章は、評価のドロップダウンではないので除く）
      var ev = it.body.trim().length <= 10 && it.name.match(/^(.*?)[（(]([^）)]*)評価[）)]\s*$/);
      if (ev) {
        var inner = ev[2].replace(/[・、\s]+$/, '');
        var baseName = ev[1] + (inner ? '（' + inner + '）' : ''), base = norm(baseName);
        var anchor = null;
        for (var j = idx - 1; j >= 0; j--) { if (items[j].field && norm(items[j].name).indexOf(base) === 0) { anchor = items[j].field; break; } }
        var row = anchor && anchor.closest('tr');
        if (!row) row = rowByLabel(base);
        var rs = row ? [].filter.call(row.querySelectorAll('select'), function (sl) { return usedSel.indexOf(sl) < 0 && sl.getBoundingClientRect().width > 0; })[0] : null;
        if (rs && (isBlankChoice(it.body) || optionFor(rs, it.body))) {
          usedSel.push(rs);
          if (isBlankChoice(it.body)) { it.skip = true; return; }
          it.opt = optionFor(rs, it.body); it.sel = rs;
        }
        return;
      }
      // 評価（「実施」「達成」など）は、同じ見出しの列のドロップダウンを選ぶ
      // 同じ項目名の n 番目は、その列の上から n 番目のドロップダウンに入れる
      // （空欄の項目があっても、後ろの「実施」「達成」が上につまってずれないように）
      var sels = it.body.trim().length <= 10 ? selectsFor(it.name, []) : [];
      var pick = sels[nth - 1];
      if (pick && usedSel.indexOf(pick) >= 0) pick = null;
      // 選択肢にある言葉（または「-」）のときだけドロップダウンとして扱う。そうでなければ文章の欄を探す
      if (pick && (isBlankChoice(it.body) || optionFor(pick, it.body))) {
        usedSel.push(pick);
        if (isBlankChoice(it.body)) { it.skip = true; return; }
        it.opt = optionFor(pick, it.body);
        it.sel = pick;
        return;
      }
      if (sels.length && isBlankChoice(it.body)) { it.skip = true; return; }
      // 丸いボタン（「達成」「未達成」など。「介護サービス：通所型サービス」のように横で選ぶものも）
      var ch = splitChoice(it.body);
      if (ch.label.length <= 10) {
        var grp = null;
        var rowMode = anchorRow && ROW_ITEM.test(norm(it.name).normalize('NFKC'));
        radioNames(it.name).some(function (nm) {
          if (rowMode) {
            grp = radioGroupsFor(nm).filter(function (g) { return inRow(g[0]); })[0] || null;
          } else grp = radioGroupsFor(nm)[nth - 1] || radioGroupAfter(nm, nth);
          return grp;
        });
        if (grp) {
          var rb = radioFor(grp, ch.label);
          if (rb) {
            it.radio = rb; it.group = grp;
            if (ch.sub) {
              var ctl = controlAfter(rb);
              if (ctl && ctl.tagName === 'SELECT') { it.subSel = ctl; it.subOpt = closestOption(ctl, ch.sub); if (!it.subOpt) it.subMiss = ch.sub; }
              else if (ctl) it.subField = ctl;
              else it.subMiss = ch.sub;
              it.subText = ch.sub;
            }
            return;
          }
          if (isBlankChoice(it.body)) { it.skip = true; return; }
        }
      }
      // 「特記事項なし」で入れない項目も、欄は使ったことにする（後ろの項目の順番がずれないように）
      var cands = fieldsFor(it.name, used);
      if (anchorRow && ROW_ITEM.test(norm(it.name))) cands = cands.filter(inRow);
      it.field = cands[0] || null;
      if (it.field && ROW_HEAD.test(norm(it.name) === norm('家族・地域の支援、民間サービス等') ? '家族・地域の支援、民間サービス等' : it.name.trim())) anchorRow = it.field.closest('tr');
      if (it.field) used.push(it.field);
    });
    items.forEach(function (it) { it.total = occ[it.name]; });
    var targets = items.filter(function (it) { return !it.skip && (it.field || it.sel || it.radio); });
    var filled = targets.filter(function (it) {
      if (it.radio) { var on = it.group.filter(function (x) { return x.checked; })[0]; return on && on !== it.radio && radioLabel(on) !== '未選択' && !on.defaultChecked; }
      if (it.sel) return it.sel.selectedIndex > 0 && it.sel.value !== it.opt.value;
      var v = valueOf(it.field); return v && v.trim() && v !== fixChars(it.body);
    });
    if (filled.length && !confirm('すでに文字が入っている欄が ' + filled.length + ' 個あります。AIの文章で置き換えますか？\n（キャンセルすると、空の欄にだけ入れます）')) {
      targets = targets.filter(function (it) { return filled.indexOf(it) < 0; });
    }
    items.forEach(function (it) {
      if (it.skip) return;
      if (targets.indexOf(it) >= 0) {
        if (it.radio) {
          putRadio(it.radio, it.group);
          if (it.subSel && it.subOpt) putSelect(it.subSel, it.subOpt);
          if (it.subField) put(it.subField, it.subText);
        } else if (it.sel) putSelect(it.sel, it.opt); else put(it.field, it.body);
        it.done = true;
      } else { it.field = null; it.sel = null; it.radio = null; }
    });
    currentItems = items;
    render();
    var blanks = items.some(function (it) { return it.skip; });
    var subMiss = items.filter(function (it) { return it.done && it.subMiss; }).map(function (it) { return it.subMiss; });
    status.textContent = (droppedFacility.length ? '「' + droppedFacility.join('」「') + '」は介護保険のサービスではないので、入れませんでした。\n' : '') +
      (goalNote ? goalNote + '\n' : '') + (sideNote ? sideNote + '\n' : '') + (subMiss.length ? '「' + subMiss.join('」「') + '」は選択肢に見つからなかったので、横の欄は自分で選んでください。\n' : '') + (blanks ? '空欄のままの所は、内容から読み取れなかった部分です。\n' : '') + '確かめてから、カイポケで保存してください';
  }

  // 入れた数・長すぎる欄・入らなかった項目を、窓に出し直す
  function render() { renderSummary(); renderOver(); renderMiss(); }
  function wanted() { return currentItems.filter(function (it) { return !it.skip; }); }
  function renderSummary() {
    var want = wanted(), done = want.filter(function (it) { return it.done; });
    summary.style.display = '';
    sumNum.textContent = done.length;
    sumText.textContent = '/ ' + want.length + ' 項目を入れました';
  }
  function renderOver() {
    var lines = [];
    currentItems.forEach(function (it) {
      if (!it.done || !it.field) return;
      var lim = limitOf(it.field), r = lim && measure(it.field, lim);
      paintLimit(it.field);
      if (r && r.over) lines.push('・' + it.name + '：' + (r.cut ? 'あと' + r.cut + '文字けずる' : r.text));
    });
    overBox.style.display = lines.length ? '' : 'none';
    overBox.textContent = lines.length ? '⚠ 長すぎる欄があります（赤い枠）\n' + lines.slice(0, 5).join('\n') + (lines.length > 5 ? '\n…ほか' : '') : '';
  }
  function renderMiss() {
    missBox.textContent = '';
    var rest = wanted().filter(function (it) { return !it.done; });
    missBox.style.display = rest.length ? '' : 'none';
    if (!rest.length) return;
    missBox.appendChild(el('div', 'margin:2px 0 4px;color:#1d1d1f;font-weight:600;', '入れる所が見つからなかったもの'));
    missBox.appendChild(el('div', 'margin:0 0 6px;', '押すと、その文章をコピーします。自分で貼り付けてください（Ctrl + V）'));
    var wrap = el('div', 'display:flex;flex-direction:column;gap:4px;');
    rest.forEach(function (it) {
      // 例：「3つ目のプラン実践状況（実施）」「総合評価（11月に転倒して…）」
      var body = it.body.replace(/\s+/g, ' ');
      var label = (it.total > 1 ? it.nth + 'つ目の' : '') + it.name + '（' + (body.length > 14 ? body.slice(0, 14) + '…' : body) + '）';
      var c = el('button', 'border:1px solid #d2d2d7;background:#fff;color:#1d1d1f;border-radius:10px;padding:5px 10px;font:inherit;font-size:12.5px;cursor:pointer;text-align:left;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;', label);
      c.title = it.body;
      c.onmousedown = function (e) { e.preventDefault(); };
      // 押したら文章をコピーするだけ（貼り付けは自分で Ctrl + V）
      c.onclick = function () {
        copy(it.body);
        c.textContent = '✓ ' + label;
        status.textContent = '「' + it.name + '」の文章をコピーしました。\n入れたい所に貼り付けてください（Ctrl + V）';
      };
      wrap.appendChild(c);
    });
    missBox.appendChild(wrap);
    // 1つも自動で入らなかったとき（見出しが見つからない画面）は、クリックした欄から順に全部入れられるようにする
    if (!wanted().some(function (it) { return it.done; })) {
      var bulk = el('button', btnCss + 'text-align:center;font-size:12.5px;padding:8px;', 'クリックした欄から順に、全部入れる');
      bulk.onmousedown = function (e) { e.preventDefault(); };
      bulk.onclick = function () {
        if (!last || !last.ownerDocument.contains(last)) { status.textContent = '最初の項目の欄を1回クリックしてから、もう一度押してください。'; return; }
        var d = last.ownerDocument;
        var fs = [].filter.call(d.querySelectorAll('textarea,input[type=text],input:not([type]),[contenteditable=""],[contenteditable=true]'), function (f) {
          return isField(f) && f.getBoundingClientRect().width > 0;
        });
        var list2 = currentItems.filter(function (it) { return !it.sel; });
        var start = fs.indexOf(last);
        var plan = list2.map(function (it, i) { return { it: it, f: fs[start + i] }; }).filter(function (pl) { return pl.f && !pl.it.skip; });
        var n = plan.filter(function (pl) { var v = valueOf(pl.f); return v && v.trim() && v !== fixChars(pl.it.body); }).length;
        if (n && !confirm('すでに文字が入っている欄が ' + n + ' 個あります。AIの文章で置き換えますか？')) return;
        plan.forEach(function (pl) { put(pl.f, pl.it.body); pl.it.field = pl.f; pl.it.done = true; });
        render();
        status.textContent = 'クリックした欄から順に入れました。項目と欄の組み合わせを確かめてから保存してください。';
      };
      missBox.appendChild(bulk);
    }
  }

  // ---- 元に戻す・文字数をチェック ----
  var tools = el('div', 'display:flex;gap:6px;margin-top:12px;padding-top:12px;border-top:1px solid rgba(0,0,0,.08);');
  var undoBtn = el('button', toolCss, '↩︎ 元に戻す');
  var checkBtn = el('button', toolCss, '文字数チェック');
  var reloadBtn = el('button', toolCss, '↻ 読み直す');
  reloadBtn.title = '新しくコピーした原案を、窓を開いたまま読み込みます';
  tools.appendChild(undoBtn); tools.appendChild(checkBtn); tools.appendChild(reloadBtn);
  // 窓を開いたまま、新しくコピーした原案を読み込む
  reloadBtn.onmousedown = function (e) { e.preventDefault(); };
  reloadBtn.onclick = function () {
    var ask = function () {
      summary.style.display = 'none'; overBox.style.display = 'none'; missBox.style.display = 'none';
      input.value = ''; input.style.display = ''; load.style.display = '';
      status.textContent = '新しい原案を下の枠に貼り付けて（Ctrl+V）、「読み込む」を押してください。';
      input.focus();
    };
    try {
      navigator.clipboard.readText().then(function (t) {
        if (t && t.indexOf('@@@') >= 0 && t.indexOf('|||') >= 0) run(t); else ask();
      }, ask);
    } catch (e) { ask(); }
  };
  function refreshTools() {
    undoBtn.disabled = !history.length;
    undoBtn.style.opacity = history.length ? '1' : '.4';
    undoBtn.style.cursor = history.length ? 'pointer' : 'default';
  }
  undoBtn.onmousedown = checkBtn.onmousedown = function (e) { e.preventDefault(); };  undoBtn.onclick = function () {
    if (!history.length) return;
    if (!confirm('アプリが入れた ' + history.length + ' か所の欄を、入れる前の状態に戻します。よろしいですか？\n（入れたあとに手で直した文も消えます）')) return;
    history.forEach(function (h) {
      if (h.group) {
        if (h.prev) h.prev.click(); else h.group.forEach(function (x) { x.checked = false; });
        var bx = radioBox(h.f); bx.style.outline = ''; bx.style.outlineOffset = '';
        return;
      }
      h.f.removeEventListener('input', onEdit);
      setValue(h.f, h.prev);
      h.f.style.outline = ''; h.f.style.outlineOffset = '';
    });
    var n = history.length;
    history = []; marked = []; flagged = [];
    currentItems.forEach(function (it) { it.done = false; it.field = null; it.sel = null; it.radio = null; });
    if (currentItems.length) render();
    refreshTools();
    status.textContent = n + ' か所の欄を、入れる前の状態に戻しました。\nもう一度入れるときは、「↻ 読み直す」を押してください。';
  };
  checkBtn.onclick = function () {
    // この画面の、文字数の決まりがある欄をすべて調べる
    var fields = [];
    allDocs.forEach(function (d) {
      [].forEach.call(d.querySelectorAll('textarea,input[type=text],input:not([type])'), function (f) {
        if (!panel.contains(f) && f.getBoundingClientRect().width > 0 && limitOf(f)) fields.push(f);
      });
    });
    var overs = overList(fields);
    if (currentItems.length) renderOver();
    if (!fields.length) { status.textContent = 'この画面には、文字数の決まり（「最大2行」など）が書かれた欄が見つかりませんでした。'; return; }
    if (!overs.length) { status.textContent = '文字数の決まりがある ' + fields.length + ' 個の欄を調べました。長すぎる欄はありません。'; return; }
    status.textContent = '⚠ 長すぎる欄が ' + overs.length + ' 個あります（赤い枠の欄）。\n' +
      overs.slice(0, 5).map(function (o) { return '・' + overText(o.r); }).join('\n') + (overs.length > 5 ? '\n…ほか' : '') +
      '\nその欄で文章を短くすると、赤い枠が消えます。';
    overs[0].f.scrollIntoView({ block: 'center' });
  };

  load.onclick = function () { run(input.value); };
  panel.appendChild(tools);
  refreshTools();
  panel.setAttribute('data-kp-panel', '1');
  document.body.appendChild(panel);

  var asked = false;
  try {
    if (navigator.clipboard && navigator.clipboard.readText) {
      asked = true;
      navigator.clipboard.readText().then(function (t) {
        if (t && t.indexOf('@@@') >= 0 && t.indexOf('|||') >= 0) run(t);
        else status.textContent = 'コピーした文章にAIの原案が見つかりません。\nAIの文章を下の枠に貼り付けて（Ctrl+V）、「読み込む」を押してください。';
      }, function () {
        status.textContent = 'AIの文章を下の枠に貼り付けて（Ctrl+V）、「読み込む」を押してください。';
        input.focus();
      });
    }
  } catch (e) {}
  if (!asked) { status.textContent = 'AIの文章を下の枠に貼り付けて（Ctrl+V）、「読み込む」を押してください。'; input.focus(); }
})();
