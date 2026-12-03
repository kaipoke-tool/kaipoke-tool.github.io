(function kaipokeCopy(startMode, initialText) {
  if (window.__kpCopy) { window.__kpCopy.close(); if (!startMode) return; }
  var VERSION = '8.8';
  var BLUE = '#0071e3';
  var FONT = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif';
  // 'start' = 開いたところ、'pick' = 画面の枠を選んでいる、'paste' = 貼り付けた文章
  var mode = 'start', unit = 'cell';
  var selected = [], hovered = null, picking = true;
  var pageNames = startMode !== 'paste';
  var sourceText = '', autoText = '', counts = {};
  var sessionNames = [], sessionWords = [], justLearned = [];

  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text) e.textContent = text;
    return e;
  }
  var btnCss = 'display:block;width:100%;margin:8px 0 0;padding:10px 12px;border:0;border-radius:12px;background:#f5f5f7;color:#1d1d1f;font:inherit;font-weight:500;text-align:center;cursor:pointer;';
  var MAIN = 'background:' + BLUE + ';color:#fff;font-weight:600;border-radius:980px;padding:12px;box-shadow:0 6px 16px rgba(0,113,227,.28);';
  var SMALL = 'flex:none;border:1px solid #d2d2d7;background:#fff;color:#1d1d1f;border-radius:8px;padding:5px 10px;font:inherit;font-size:12.5px;cursor:pointer;';
  var roundCss = 'flex:none;border:none;background:#e8e8ed;width:28px;height:28px;border-radius:50%;font-size:14px;line-height:28px;padding:0;cursor:pointer;color:#6e6e73;';
  var SUB = 'font-size:12px;color:#6e6e73;';

  // ---- 伏せる言葉を覚えておく（このサイトのこのブラウザの中だけに保存。第7版と同じ保存場所） ----
  var MEMO_KEY = 'kaipoke-copy-memo-v1';
  function loadMemo() {
    try { var m = JSON.parse(localStorage.getItem(MEMO_KEY) || 'null'); if (m && Array.isArray(m.names) && Array.isArray(m.words)) return m; } catch (e) {}
    return { names: [], words: [] };
  }
  // 覚える言葉として使えないもの（「いて」のような切れ端、「本人」「○○」など）
  var NEVER = ['本人', '利用者', '家族', '長女', '長男', '次女', '次男', '妻', '夫', '娘', '息子', '孫', '職員', 'ご本人', '本人様', 'ご家族', '利用者様'];
  function badTerm(s) {
    s = (s || '').normalize('NFKC').trim();
    if (s.length < 2 || s.length > 30) return true;
    if (/[○〇●◯＊*×✕■□]|伏せ字|電話番号|郵便番号|生年月日|（|）|\(|\)/.test(s)) return true;
    if (NEVER.indexOf(s) >= 0) return true;
    // ひらがなだけの短い言葉（「いて」「から」など）は覚えない
    if (/^[ぁ-んー]+$/.test(s) && s.length <= 2) return true;
    // 文の切れ端（「について」「しました」など）を含むものは覚えない
    if (/^[ぁ-ん]/.test(s) && /(について|ました|ます|です|ている|ており|ので|から|まで|ため|こと|もの|よう)/.test(s)) return true;
    return false;
  }
  var memo = loadMemo();
  // 前の版で覚えてしまった切れ端は、開いたときに自動で忘れる
  (function () {
    var before = memo.names.length + memo.words.length;
    memo.names = memo.names.filter(function (s) { return !badTerm(s); });
    memo.words = memo.words.filter(function (s) { return !badTerm(s); });
    if (memo.names.length + memo.words.length !== before) { try { localStorage.setItem(MEMO_KEY, JSON.stringify(memo)); } catch (e) {} }
  })();
  function saveMemo() { try { localStorage.setItem(MEMO_KEY, JSON.stringify(memo)); return true; } catch (e) { return false; } }

  // ---- 窓を動かす・たたむ ----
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
      var cover = el('div', 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483646;cursor:grabbing;');
      cover.setAttribute('data-kp-copy-panel', '1');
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
  var allDocs = docs();

  // ================= 窓の見た目 =================
  var panel = el('div', 'position:fixed;top:16px;right:16px;width:360px;max-height:90vh;overflow:auto;z-index:2147483647;background:rgba(255,255,255,.96);-webkit-backdrop-filter:saturate(180%) blur(24px);backdrop-filter:saturate(180%) blur(24px);color:#1d1d1f;border:1px solid rgba(0,0,0,.08);border-radius:22px;padding:16px;box-sizing:border-box;font:14px/1.55 ' + FONT + ';letter-spacing:.01em;box-shadow:0 20px 60px rgba(0,0,0,.2),0 2px 6px rgba(0,0,0,.06);text-align:left;');
  panel.setAttribute('data-kp-copy-panel', '1');
  var head = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:12px;');
  head.appendChild(el('span', 'flex:none;width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,#64d2ff,#0071e3 60%,#5e5ce6);'));
  var ttl = el('span', 'flex:1;min-width:0;font-size:16px;font-weight:700;letter-spacing:-.01em;white-space:nowrap;');
  ttl.appendChild(document.createTextNode('カイポケ画面コピー'));
  ttl.appendChild(el('span', 'font-size:12px;font-weight:500;color:#86868b;margin-left:6px;', VERSION));
  head.appendChild(ttl);
  var foldBtn = el('button', roundCss, '–');
  var closeBtn = el('button', roundCss, '×');
  closeBtn.title = '閉じる';
  head.appendChild(foldBtn); head.appendChild(closeBtn);
  panel.appendChild(head);

  var msg = el('div', 'font-weight:600;font-size:14px;margin:0 0 10px;white-space:pre-wrap;');
  panel.appendChild(msg);

  // ---- 開いたところ ----
  var startArea = el('div');
  var legendPick = el('div', 'display:flex;flex-wrap:wrap;gap:4px 14px;' + SUB + 'margin-bottom:10px;');
  var lg1 = el('span'); lg1.appendChild(el('span', 'display:inline-block;width:18px;height:11px;border:1.5px dashed ' + BLUE + ';border-radius:3px;vertical-align:-1px;margin-right:4px;')); lg1.appendChild(document.createTextNode('マウスを乗せている所'));
  var lg2 = el('span'); lg2.appendChild(el('span', 'display:inline-block;width:18px;height:11px;border:2.5px solid ' + BLUE + ';border-radius:3px;vertical-align:-1px;margin-right:4px;box-sizing:border-box;')); lg2.appendChild(document.createTextNode('選んだ所'));
  legendPick.appendChild(lg1); legendPick.appendChild(lg2);
  startArea.appendChild(legendPick);

  var unitWrap = el('div');
  unitWrap.appendChild(el('div', SUB + 'margin-bottom:4px;', '選ぶ大きさ'));
  var unitBar = el('div', 'display:flex;gap:2px;padding:2px;background:#e8e8ed;border-radius:10px;margin-bottom:10px;');
  var unitBtns = {};
  [['cell', '1枠', '枠1つ'], ['row', '横1列', '1日分・目標1つ'], ['table', '表ぜんぶ', '表全体']].forEach(function (u) {
    var b = el('button', 'flex:1;padding:6px 2px;border:0;border-radius:8px;font:inherit;font-size:13px;line-height:1.3;cursor:pointer;background:transparent;color:#1d1d1f;');
    b.appendChild(document.createTextNode(u[1]));
    b.appendChild(el('span', 'display:block;font-size:10.5px;color:#86868b;font-weight:400;', u[2]));
    b.onclick = function () { unit = u[0]; refreshUnit(); };
    unitBtns[u[0]] = b; unitBar.appendChild(b);
  });
  unitWrap.appendChild(unitBar);
  startArea.appendChild(unitWrap);

  var pasteBox = el('textarea', 'display:block;width:100%;height:132px;box-sizing:border-box;margin:0 0 10px;padding:10px 14px;border:2px dashed ' + BLUE + ';border-radius:14px;background:rgba(0,113,227,.05);color:#0b4a8b;font:13px/1.7 ' + FONT + ';text-align:left;resize:none;outline-color:' + BLUE + ';');
  pasteBox.placeholder = 'PDF・Word・メールの文章を伏せるとき\n① 文章を全部選択（Ctrl + A）\n② コピー（Ctrl + C）\n③ ここに貼り付け（Ctrl + V）\n貼り付けると、すぐに伏せます';
  startArea.appendChild(pasteBox);
  var warnBox = el('div', 'background:#fff8e1;color:#7a4b00;border-radius:12px;padding:8px 12px;font-size:12.5px;', '⚠ 利用者の氏名・住所の表は選ばないでください');
  startArea.appendChild(warnBox);
  panel.appendChild(startArea);

  // ---- 伏せた文章（選んだあと・貼り付けたあと） ----
  var resultArea = el('div');
  resultArea.style.display = 'none';
  var doneBox = el('div', 'display:none;background:#e9f7ef;color:#0a6b35;border-radius:12px;padding:9px 12px;font-size:13px;margin-bottom:10px;white-space:pre-wrap;');
  resultArea.appendChild(doneBox);
  var topRow = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:8px;');
  var countLbl = el('span', 'flex:1;' + SUB);
  var resetBtn = el('button', SMALL, '選び直す');
  topRow.appendChild(countLbl); topRow.appendChild(resetBtn);
  resultArea.appendChild(topRow);
  var unitSlot = el('div');
  resultArea.appendChild(unitSlot);
  var legendRes = el('div', 'display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;' + SUB + 'margin-bottom:6px;');
  var BLUE_MARK = 'background:rgba(0,113,227,.16);border-radius:4px;box-shadow:0 0 0 1px rgba(0,113,227,.12);';
  var YEL_MARK = 'background:rgba(255,204,0,.42);border-radius:4px;';
  var lr1 = el('span'); lr1.appendChild(el('span', BLUE_MARK + 'padding:0 4px;margin-right:4px;color:#0b4a8b;', '青')); lr1.appendChild(document.createTextNode('伏せた所'));
  var lr2 = el('span'); lr2.appendChild(el('span', YEL_MARK + 'padding:0 4px;margin-right:4px;', '黄')); lr2.appendChild(document.createTextNode('名前が残っていそうな所'));
  var totalLbl = el('span', 'margin-left:auto;font-size:11.5px;color:#86868b;');
  legendRes.appendChild(lr1); legendRes.appendChild(lr2); legendRes.appendChild(totalLbl);
  resultArea.appendChild(legendRes);

  // 確認の枠：枠の後ろに同じ文を置き、伏せた所（青）と残っていそうな所（黄）だけ色を塗る
  var TA_CSS = 'font:13px/1.6 ' + FONT + ';letter-spacing:.01em;word-spacing:0;word-break:normal;line-break:auto;text-align:left;text-indent:0;text-transform:none;font-variant:normal;font-feature-settings:normal;tab-size:8;padding:10px 12px;border:1px solid transparent;border-radius:12px;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:break-word;box-sizing:border-box;';
  var pvWrap = el('div', 'position:relative;background:#fff;border-radius:12px;margin-bottom:8px;');
  var backdrop = el('div', 'position:absolute;top:0;left:0;right:0;bottom:0;overflow:hidden;color:transparent;pointer-events:none;' + TA_CSS);
  var preview = el('textarea', 'position:relative;display:block;width:100%;height:240px;margin:0;background:transparent;color:#1d1d1f;resize:vertical;outline-color:' + BLUE + ';' + TA_CSS + 'border-color:#d2d2d7;');
  pvWrap.appendChild(backdrop); pvWrap.appendChild(preview);
  resultArea.appendChild(pvWrap);

  var candBox = el('div', 'margin-bottom:8px;');
  resultArea.appendChild(candBox);
  var addRow = el('div', 'display:flex;gap:6px;margin-bottom:8px;');
  var addIn = el('input', 'flex:1;min-width:0;box-sizing:border-box;font:inherit;font-size:13px;padding:7px 10px;border:1px solid #d2d2d7;border-radius:8px;background:#fff;outline-color:' + BLUE + ';');
  addIn.placeholder = 'ほかに伏せたい名前（「、」で区切る）';
  var addBtn = el('button', SMALL + 'padding:6px 12px;', '伏せる');
  addRow.appendChild(addIn); addRow.appendChild(addBtn);
  resultArea.appendChild(addRow);
  var memoBox = el('div', 'margin-bottom:8px;');
  resultArea.appendChild(memoBox);
  var yellowNote = el('div', 'text-align:center;font-size:12.5px;color:#9a6100;margin:4px 0 0;', '黄色の所を確かめてからコピーしてください');
  resultArea.appendChild(yellowNote);
  // 一番大事なボタン：色がゆっくり流れ、ふちがやわらかく光る（動きを減らす設定の人には止めたまま）
  function fancyButton(b) {
    b.style.background = 'linear-gradient(110deg,#4aa0ff,#7bbcff,#8a8cf5,#7bbcff,#4aa0ff)';
    b.style.backgroundSize = '300% 100%';
    b.style.textShadow = '0 1px 2px rgba(0,60,140,.35)';
    var glowLo = '0 0 0 1px rgba(255,255,255,.55) inset, 0 0 4px 1px rgba(74,160,255,.35), 0 6px 16px rgba(74,160,255,.25)';
    var glowHi = '0 0 0 1px rgba(255,255,255,.9) inset, 0 0 14px 4px rgba(74,160,255,.7), 0 6px 16px rgba(74,160,255,.25)';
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
  var copyBtn = el('button', btnCss + MAIN, 'コピーして閉じる');
  fancyButton(copyBtn);
  resultArea.appendChild(copyBtn);
  var againBtn = el('button', btnCss + 'background:transparent;color:#6e6e73;font-weight:400;', '別の所をコピーする');
  againBtn.style.display = 'none';
  resultArea.appendChild(againBtn);
  panel.appendChild(resultArea);
  document.body.appendChild(panel);

  var pickingBeforeFold = false;
  setupWindow(head, foldBtn, 'kaipoke-pos-copy', function (folded) {
    if (folded) { pickingBeforeFold = picking; picking = false; hovered = null; hideTag(); }
    else picking = pickingBeforeFold;
    paint();
  });

  function refreshUnit() {
    Object.keys(unitBtns).forEach(function (k) {
      var on = k === unit, b = unitBtns[k];
      b.style.background = on ? '#fff' : 'transparent';
      b.style.fontWeight = on ? '600' : '400';
      b.style.boxShadow = on ? '0 1px 3px rgba(0,0,0,.12),0 0 0 .5px rgba(0,0,0,.04)' : 'none';
    });
    hovered = null; hideTag(); paint();
  }

  // ================= 画面の枠を選ぶ =================
  function boxOf(t) {
    for (var e = t; e && e.ownerDocument && e !== e.ownerDocument.body; e = e.parentElement) {
      if (e.closest('[data-kp-copy-panel]')) return null;
      var cs = e.ownerDocument.defaultView.getComputedStyle(e), r = e.getBoundingClientRect();
      var bordered = (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') || (parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== 'none');
      if (bordered && r.width > 20 && r.height > 14 && !/^(TEXTAREA|INPUT|SELECT|BUTTON|IMG)$/.test(e.tagName)) return e;
    }
    return null;
  }
  function unitOf(t) {
    if (!t || !t.closest || t.closest('[data-kp-copy-panel]')) return null;
    if (unit === 'cell') return t.closest('td,th') || boxOf(t);
    if (unit === 'row') return t.closest('tr') || boxOf(t);
    return t.closest('table') || boxOf(t);
  }
  // 画面の枠線は、元の線を覚えておいて、外すときに元に戻す
  function outlineOn(e, style) {
    if (!e.__kpOut) e.__kpOut = [e.style.outline, e.style.outlineOffset];
    e.style.outline = style; e.style.outlineOffset = '-3px';
  }
  function outlineOff(e) {
    if (e.__kpOut) { e.style.outline = e.__kpOut[0]; e.style.outlineOffset = e.__kpOut[1]; e.__kpOut = null; }
  }
  var painted = [];
  function paint() {
    painted.forEach(outlineOff);
    painted = [];
    selected.forEach(function (e) { outlineOn(e, '2.5px solid ' + BLUE); painted.push(e); });
    if (hovered && selected.indexOf(hovered) < 0) { outlineOn(hovered, '2px dashed ' + BLUE); painted.push(hovered); }
  }

  // マウスのそばの札（「この1日分を選ぶ」など）
  var tag = null;
  function hideTag() { if (tag) { tag.remove(); tag = null; } }
  function tagText(u) {
    var on = selected.indexOf(u) >= 0, what;
    if (u.tagName === 'TR') {
      var first = u.cells[0] ? cellText(u.cells[0]) : '';
      what = /^(R|H|S|令和|平成|昭和)?\s*\d{1,4}\s*[.\/年]\s*\d{1,2}\s*[.\/月]\s*\d{1,2}/.test(first) ? '1日分' : '横1列';
    } else if (u.tagName === 'TABLE') what = '表ぜんぶ';
    else what = '枠';
    return 'この' + what + (on ? 'を外す' : 'を選ぶ');
  }
  function showTag(u, ev) {
    var d = u.ownerDocument;
    if (!tag || tag.ownerDocument !== d) {
      hideTag();
      tag = d.createElement('div');
      tag.setAttribute('data-kp-copy-panel', '1');
      tag.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;background:' + BLUE + ';color:#fff;border-radius:7px;padding:3px 9px;font:12px/1.5 ' + FONT + ';white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.18);';
      d.body.appendChild(tag);
    }
    tag.textContent = tagText(u);
    var vw = d.defaultView.innerWidth, vh = d.defaultView.innerHeight;
    var x = ev.clientX + 14, y = ev.clientY + 18;
    if (x + tag.offsetWidth > vw - 4) x = ev.clientX - tag.offsetWidth - 10;
    if (y + tag.offsetHeight > vh - 4) y = ev.clientY - tag.offsetHeight - 10;
    tag.style.left = x + 'px'; tag.style.top = y + 'px';
  }
  function onMove(e) {
    if (!picking) return;
    var u = unitOf(e.target);
    if (u !== hovered) { hovered = u; paint(); }
    if (u) showTag(u, e); else hideTag();
  }
  function onClick(e) {
    if (!picking) return;
    var u = unitOf(e.target);
    if (!u) return;
    e.preventDefault(); e.stopPropagation();
    if (mode === 'paste') { selected = []; }
    var i = selected.indexOf(u);
    if (i >= 0) selected.splice(i, 1); else selected.push(u);
    selected = selected.filter(function (s) { return s === u || !(u.contains(s) || s.contains(u)); });
    paint(); showTag(u, e);
    selectionChanged();
  }
  function onKey(e) { if (e.key === 'Escape' && !e.isComposing && e.keyCode !== 229) window.__kpCopy.close(); }
  function isEditable(n) {
    return n && n.nodeType === 1 && (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) || n.isContentEditable);
  }
  // 窓を開いている間に Ctrl + V すると、貼り付けた文章をすぐ伏せる
  function onPasteEvt(e) {
    var t = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement);
    var inPanel = t && t.closest && t.closest('[data-kp-copy-panel]');
    if (inPanel && t !== pasteBox) return;
    if (!inPanel && isEditable(t)) return;
    var txt = e.clipboardData && e.clipboardData.getData('text/plain');
    if (!txt || !txt.trim()) return;
    e.preventDefault(); e.stopPropagation();
    pasted(txt);
  }
  allDocs.forEach(function (d) {
    d.addEventListener('mousemove', onMove, true);
    d.addEventListener('click', onClick, true);
    d.addEventListener('keydown', onKey, true);
    d.addEventListener('paste', onPasteEvt, true);
  });

  // ================= 表の文字を読み取る =================
  var SENSITIVE = ['氏名', '利用者名', '利用者氏名', 'お名前', 'フリガナ', 'ふりがな', 'カナ氏名', '被保険者氏名', '生年月日', '住所', '現住所', '電話番号', '電話', 'TEL', '携帯電話', '連絡先', '緊急連絡先', '被保険者番号', '保険者番号', '個人番号', 'マイナンバー', 'メールアドレス', 'メール', 'E-mail', 'Email'];
  function norm(s) { return (s || '').replace(/[\s　:：・]/g, ''); }

  function cellText(cell) {
    var out = [], skip = [];
    var w = cell.ownerDocument.createTreeWalker(cell, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null, false), n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) {
        var pe = n.parentElement;
        if (skip.indexOf(n) >= 0 || !pe || pe.closest('select,textarea,script,style,option,[data-kp-copy-panel]')) continue;
        if (inSkipZone(n)) continue;
        out.push(n.data);
      } else if (n.tagName === 'TEXTAREA' || (n.tagName === 'INPUT' && /^(text|search|)$/i.test(n.type))) {
        if (n.value.trim()) out.push(' ' + n.value + ' ');
      } else if (n.tagName === 'SELECT') {
        var o = n.options[n.selectedIndex];
        if (o && o.text.trim() && !/^[－\-ー—]+$/.test(o.text.trim())) out.push(' 【' + o.text.trim() + '】 ');
      } else if (n.tagName === 'INPUT' && /^(radio|checkbox)$/i.test(n.type)) {
        var nx = n.nextSibling, label = '';
        if (nx && nx.nodeType === 3) { label = nx.data.trim(); skip.push(nx); }
        if (n.checked && label) out.push(' 【' + label + '】 ');
      } else if (n.tagName === 'BR') { out.push(' '); }
      // 表の中の表（カイポケの2表など）は、枠と枠のあいだを空ける
      else if (n.tagName === 'TD' || n.tagName === 'TH') { out.push(' '); }
    }
    return out.join('')
      .replace(/\d+\s*行\s*[\/／]\s*最大\s*\d+\s*行\s*[（(][^)）]*[)）]/g, '')
      .replace(/(^|\s)\d+\s*文字(?=\s|$)/g, ' ')
      .replace(/[▼▲▽△↑↓]/g, '')
      .replace(/[+＋]\s*項目を追加/g, ' ')
      .replace(/[ \t　\r\n]+/g, ' ').trim()
      // 縦書きの見出し（「短 期 目 標」）は1文字ずつの間をつめる
      .replace(/^(?:[一-龥ぁ-んァ-ヶ] )+[一-龥ぁ-んァ-ヶ]$/, function (s) { return s.replace(/ /g, ''); });
  }

  // 表のマスを、結合（rowspan・colspan）も考えた「升目」に並べる
  function gridOf(table) {
    var grid = [];
    [].forEach.call(table.rows, function (row, r) {
      grid[r] = grid[r] || [];
      var c = 0;
      [].forEach.call(row.cells, function (cell) {
        while (grid[r][c]) c++;
        for (var i = 0; i < (cell.rowSpan || 1); i++) for (var j = 0; j < (cell.colSpan || 1); j++) {
          grid[r + i] = grid[r + i] || [];
          grid[r + i][c + j] = cell;
        }
        c += cell.colSpan || 1;
      });
    });
    return grid;
  }
  function posOf(g, cell) {
    for (var r = 0; r < g.length; r++) for (var c = 0; c < (g[r] || []).length; c++) if (g[r][c] === cell) return { R: r, C: c };
    return null;
  }
  function isLabelCell(cell) { return !cell.querySelector('textarea,input,select') && cellText(cell); }
  function bg(e) { var b = e.ownerDocument.defaultView.getComputedStyle(e).backgroundColor; return /rgba\(.*,\s*0\)|transparent/.test(b) ? '' : b; }
  function isHeadBg(c) { var b = bg(c); return c.tagName === 'TH' || (b && !/^rgba?\(255,\s*255,\s*255/.test(b)); }
  // 同じ列の上にある見出し（TH、または背景色が付いているマス）
  function headerAbove(cell, g, R, C) {
    var cellBg = bg(cell);
    for (var r2 = R - 1; r2 >= 0; r2--) {
      var tc = g[r2] && g[r2][C];
      if (!tc || tc === cell || tc.parentElement === cell.parentElement) continue;
      var headerLike = tc.tagName === 'TH' || (bg(tc) && bg(tc) !== cellBg);
      if (headerLike && isLabelCell(tc)) return cellText(tc);
    }
    return '';
  }
  function short(s) { return s.length > 30 ? s.slice(0, 30) + '…' : s; }
  // 1枠の見出し：同じ行の左にある項目名と、同じ列の上にある見出し
  // sens には、見出しの書式（TH・背景色）で「氏名」「電話」などと書かれた見出しがあるかを入れる
  function labelsOf(cell, sens) {
    var table = cell.closest('table'), out = [];
    if (!table) return out;
    var g = gridOf(table), p = posOf(g, cell);
    if (!p) return out;
    for (var c2 = p.C - 1; c2 >= 0; c2--) {
      var lc = g[p.R][c2];
      if (lc && lc !== cell && isLabelCell(lc)) {
        var lt = cellText(lc);
        out.push(lt);
        if (sens && isHeadBg(lc) && SENSITIVE.indexOf(norm(lt)) >= 0) sens.hit = true;
        break;
      }
    }
    var h = headerAbove(cell, g, p.R, p.C);
    if (h) { out.push(h); if (sens && SENSITIVE.indexOf(norm(h)) >= 0) sens.hit = true; }
    return out.map(short).filter(function (s, i, a) { return a.indexOf(s) === i; });
  }
  // ---- ケアプラン2表：介護保険の対象（*1 に○）のサービスだけ写す ----
  // カイポケの2表は表の中に表が入った作りなので、画面の上の位置で見分ける。
  // 「サービス種別」の列の1つ1つの枠について、同じ高さの「*1」の列に○がなければ、
  // その高さの「サービス内容」から右（事業所・頻度・期間）の文字を写さない。ニーズや目標は残す。
  // 「*1」の列が見つからないときは、同じ高さに「有料老人ホーム」とあるサービスだけはずす。
  var MARU = /[○〇◯●]/;
  var skippedRows = 0, skipZones = [];
  function isPlan2(doc) {
    var t = (doc.body && doc.body.textContent) || '';
    return t.indexOf('サービス種別') >= 0 && t.indexOf('頻度') >= 0;
  }
  function flat(e) { return (e.textContent || '').normalize('NFKC').replace(/\s/g, ''); }
  function isLeaf(c) { return !c.querySelector('td,th'); }
  function overlapY(r, y0, y1) { return r.bottom > y0 + 2 && r.top < y1 - 2; }
  function centerIn(r, x0, x1) { var cx = (r.left + r.right) / 2; return cx >= x0 && cx <= x1; }
  function findZones(doc) {
    skipZones = [];
    if (!doc || !isPlan2(doc)) return;
    var cells = [].slice.call(doc.querySelectorAll('td,th')).filter(function (c) { return !c.closest('[data-kp-copy-panel]'); });
    var hKind = null, hMark = null, hContent = null;
    cells.forEach(function (c) {
      var t = flat(c);
      if (!hKind && t === 'サービス種別') hKind = c;
      else if (!hMark && /^[*※]1$/.test(t)) hMark = c;
      else if (!hContent && t === 'サービス内容') hContent = c;
    });
    if (!hKind) return;
    var rK = hKind.getBoundingClientRect(), rM = hMark && hMark.getBoundingClientRect();
    var rC = (hContent || hKind).getBoundingClientRect();
    // 一番外側の表の右端まで（事業所・頻度・期間）
    var tb = hKind.closest('table');
    while (tb && tb.parentElement && tb.parentElement.closest('table')) tb = tb.parentElement.closest('table');
    var right = (tb || hKind).getBoundingClientRect().right;
    var leaves = cells.filter(function (c) { return isLeaf(c) && c.getBoundingClientRect().width > 0; });
    leaves.forEach(function (c) {
      if (c === hKind) return;
      var r = c.getBoundingClientRect(), t = flat(c);
      if (!t || /項目を追加/.test(t) || r.top < rK.bottom - 2 || !centerIn(r, rK.left, rK.right)) return;
      var y0 = r.top, y1 = r.bottom, insured;
      if (rM) {
        insured = leaves.some(function (m) {
          var q = m.getBoundingClientRect();
          return m !== hMark && centerIn(q, rM.left, rM.right) && overlapY(q, y0, y1) &&
            (MARU.test(m.textContent) || m.querySelector('img,svg') || m.querySelector('input:checked'));
        });
      } else {
        insured = !leaves.some(function (m) {
          var q = m.getBoundingClientRect();
          return q.left >= rK.left - 2 && overlapY(q, y0, y1) && /有料老人ホーム/.test(m.textContent);
        });
      }
      if (insured) return;
      // 同じ高さから始まる「サービス内容」の枠も、そのサービスの分としてはずす
      leaves.forEach(function (m) {
        var q = m.getBoundingClientRect();
        if (centerIn(q, rC.left, rC.right) && Math.abs(q.top - y0) < 8) y1 = Math.max(y1, q.bottom);
      });
      skipZones.push({ doc: doc, x0: rC.left - 2, x1: right + 2, y0: y0 - 2, y1: y1 + 2 });
    });
  }
  // その文字が、はずすサービスの場所にあるか
  function inSkipZone(node) {
    if (!skipZones.length) return false;
    var d = node.ownerDocument, rg = d.createRange();
    rg.selectNodeContents(node);
    var r = rg.getBoundingClientRect();
    if (!r.width && !r.height) return false;
    var cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    return skipZones.some(function (z) { return z.doc === d && cx >= z.x0 && cx <= z.x1 && cy >= z.y0 && cy <= z.y1; });
  }
  // 横1列：マスごとに上の見出しを付ける（【年月日】R8.11.18【区分】電話【内容】…）
  function rowText(row) {
    var table = row.closest('table');
    var g = table ? gridOf(table) : null, R = table ? [].indexOf.call(table.rows, row) : -1;
    var parts = [], anyHead = false, maskNext = false, prefix = [];
    // 左の結合した見出し（モニタリング表の「短期目標」など）
    if (g && g[R]) {
      for (var c = 0; c < g[R].length; c++) {
        var lc = g[R][c];
        if (!lc || lc.parentElement === row) break;
        if (isLabelCell(lc) && isHeadBg(lc)) { var lt = cellText(lc); if (prefix.indexOf(lt) < 0) prefix.push(lt); }
      }
    }
    [].forEach.call(row.cells, function (cell) {
      var txt = cellText(cell);
      if (!txt) return;
      var hdr = '';
      if (g) { var p = posOf(g, cell); if (p) hdr = headerAbove(cell, g, p.R, p.C); }
      // 見出しの書式（TH・背景色）のマスが「氏名」「電話」などのときだけ、その隣を伏せる（「区分：電話」のような値では伏せない）
      if (maskNext || SENSITIVE.indexOf(norm(hdr)) >= 0) { maskNext = false; count('見出しの隣のマス', 1); txt = '（伏せ字）'; }
      else if (SENSITIVE.indexOf(norm(txt)) >= 0 && isHeadBg(cell)) maskNext = true;
      if (hdr && norm(hdr) !== norm(txt)) { anyHead = true; parts.push('【' + short(hdr) + '】' + txt); }
      else parts.push(txt);
    });
    var body = anyHead ? parts.join(' ') : parts.join(' ｜ ');
    return (prefix.length ? '【' + prefix.join('／') + '】' : '') + body;
  }
  function isHeaderRow(row) {
    var cells = [].filter.call(row.cells, function (c) { return cellText(c); });
    return cells.length > 0 && cells.every(function (c) { return isHeadBg(c) && isLabelCell(c); });
  }
  function tableText(tb) {
    var rows = [].slice.call(tb.rows);
    var useful = rows.filter(function (r) { return !isHeaderRow(r); });
    if (!useful.length) useful = rows;
    return useful.map(rowText).filter(function (l) { return l; }).join('\n');
  }
  function unitText(e) {
    if (e.tagName === 'TABLE') return tableText(e);
    if (e.tagName === 'TR') return rowText(e);
    var body = cellText(e);
    if (!body) return '';
    if (/^(TD|TH)$/.test(e.tagName)) {
      var sens = { hit: false }, labels = labelsOf(e, sens);
      if (sens.hit) { count('見出しの隣のマス', 1); body = '（伏せ字）'; }
      if (labels.length) return '【' + labels.join('／') + '】' + body;
    }
    return body;
  }
  function pickText() {
    var ordered = selected.slice().sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    // 2表なら、はずすサービスの場所を先に調べておく
    var docsSeen = [], zones = [];
    ordered.forEach(function (e) {
      var d = e.ownerDocument;
      if (docsSeen.indexOf(d) >= 0) return;
      docsSeen.push(d); findZones(d); zones = zones.concat(skipZones);
    });
    skipZones = zones;
    // 知らせる数は、選んだ所の中にあるものだけ
    skippedRows = zones.filter(function (z) {
      return ordered.some(function (e) {
        var r = e.getBoundingClientRect();
        return e.ownerDocument === z.doc && r.left < z.x1 && r.right > z.x0 && r.top < z.y1 && r.bottom > z.y0;
      });
    }).length;
    return ordered.map(function (e) {
      var s = unitText(e);
      return (e.tagName === 'TABLE' && s) ? '\n' + s + '\n' : s;
    }).filter(function (s) { return s; }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  // ================= 個人情報を伏せる =================
  var SURNAMES = ('佐藤 鈴木 高橋 田中 伊藤 渡辺 渡邊 渡邉 山本 中村 小林 加藤 吉田 山田 佐々木 山口 松本 井上 木村 斎藤 斉藤 齋藤 齊藤 清水 山崎 山﨑 池田 橋本 阿部 石川 山下 中島 石井 小川 前田 岡田 長谷川 藤田 後藤 近藤 村上 遠藤 青木 坂本 福田 太田 西村 藤井 金子 岡本 藤原 中野 三浦 原田 中川 松田 竹内 小野 田村 中山 和田 石田 森田 上田 内田 柴田 酒井 宮崎 横山 高木 安藤 宮本 大野 小島 谷口 今井 工藤 高田 増田 丸山 杉山 村田 大塚 新井 小山 平野 藤本 河野 上野 野口 武田 松井 千葉 岩崎 菅原 木下 久保 佐野 野村 松尾 市川 菊地 菊池 杉本 古川 大西 島田 水野 桜井 櫻井 高野 吉川 山内 西田 飯田 菅野 中西 服部 樋口 福島 川口 永井 松岡 田口 山中 森本 土屋 矢野 広瀬 廣瀬 秋山 石原 松下 大橋 松浦 吉村 岩田 本田 小池 浅野 荒木 大久保 野田 小松 熊谷 宮田 川村 大石 中田 北村 内藤 桑原 吉岡 今村 大谷 田代 緒方 永田 坂口 園田 松永 宮原 古賀 中尾 江口 上村 吉永 林田 坂田 米村 平田 田上 村山 西山 北野 星野 黒木 黒田 白石 宮川 片山 大川 川上 川崎 川原 竹田 竹下 坂井 中原 原口 浜田 濱田 浦田 牧野 松村 山根 岩本 岩下 甲斐 尾崎 福永 福本 吉本 有村 松元 田島 立石 安田 西川 堀田 堀江 堀内 堀口 増井 早川 小西 小沢 小澤 大森 大島 大山 大竹 大槻 大坪 大澤 大沢 大平 大場 大城 大村 大津 大木 小倉 小原 小田 小田切 小椋 小柳 小泉 小笠原 小谷 小坂 小関 小早川 小堀 小松原 高村 高山 高畑 高島 高松 高瀬 高梨 高井 高見 高崎 高岡 高原 高石 高須 高嶋 竹中 竹本 竹村 竹原 竹島 竹井 武藤 武井 武内 武石 須藤 須田 首藤 進藤 新藤 新田 新谷 新村 新垣 仲村 仲宗根 比嘉 金城 宮城 玉城 知念 島袋 上原 照屋 外間 安里 宮里 当山 窪田 保坂 保田 細川 細井 細田 細谷 本間 本多 本郷 本山 本村 前川 前原 前野 松山 松川 松島 松原 松野 松崎 松谷 松坂 三宅 三好 三上 三井 三木 三谷 三輪 三沢 三澤 水谷 水口 水上 溝口 皆川 宮下 宮内 宮沢 宮澤 宮地 宮脇 宮野 宮坂 村井 村松 村瀬 村岡 望月 森下 森山 森川 森岡 森口 森永 森井 守屋 八木 矢島 矢田 柳田 柳沢 柳澤 山岸 山野 山村 山元 山上 山川 山浦 山形 山脇 山辺 山添 湯浅 横田 横井 横川 吉井 吉野 吉沢 吉澤 吉原 吉武 吉松 吉成 米田 米山 和泉 若林 若松 鷲尾 渡部 植田 植松 上山 内山 内野 梅田 梅原 梅本 江藤 遠山 大田 岡崎 岡村 岡野 奥田 奥村 奥山 奥野 小沼 落合 尾上 加納 加賀 河合 川合 川端 川島 川田 川本 川西 川瀬 神田 菊田 岸本 岸田 北川 北原 北島 北山 木内 木本 清田 日下 久野 国分 熊田 栗原 栗田 黒川 黒沢 黒澤 児玉 権藤 斎木 坂上 坂元 坂下 桜田 佐伯 佐久間 笹本 笹川 笹木 沢田 澤田 塩田 塩谷 篠原 篠田 柴崎 島崎 島村 清野 白井 白鳥 杉浦 杉田 杉原 鈴村 関口 関根 瀬戸 瀬川 曽根 曾根 滝沢 瀧澤 田辺 田邊 田畑 田原 田淵 田端 谷川 谷本 谷村 千田 塚本 塚田 津田 土田 土井 筒井 寺田 寺島 寺本 寺西 戸田 富田 冨田 豊田 長尾 長沢 長澤 長井 長島 長嶋 長野 中井 中谷 中嶋 中本 中澤 中沢 中江 永野 永松 成田 西岡 西尾 西野 西本 西原 西沢 西澤 根本 野崎 野中 野沢 野澤 萩原 橋口 長谷部 畑中 畠山 浜口 濱口 早田 春山 日高 平井 平山 平川 平松 平沢 広田 廣田 福井 福岡 福原 福山 藤川 藤崎 藤沢 藤澤 藤村 藤野 藤岡 藤山 古田 古谷 古屋 細野 堀川 本橋 牧田 間宮 真鍋 丸田 丸岡 水島 水田 宮森 宮尾 向井 村中 室田 茂木 元木 籾井 森谷 守田 諸橋 八島 安井 安原 安本 矢口 矢吹 山岡 横溝 横尾 吉崎 米沢 米澤 若山 和久井 鶴田 鶴岡 津村 角田 一ノ瀬 一条 井口 井田 井出 井戸 井川 井村 伊東 伊達 稲垣 稲田 稲葉 今泉 今野 岩井 岩永 岩瀬 岩村 宇野 宇田川 内海 江川 江崎 及川 大井 大内 大河内 大熊 大越 大串 大倉 大塩 大里 大貫 大畑 大林 大原 大宮 大矢 大和田 岡部 小形 尾形 緒形 押田 鬼塚 小野寺 小幡 恩田 笠原 梶原 梶山 片岡 片桐 門田 金井 金田 金沢 金澤 金本 鎌田 上条 亀井 亀田 河村 河田 河本 河原 菅沼 木原 木戸 木部 久米 倉田 倉持 栗林 黒岩 桑田 郡司 小出 小嶋 越智 小寺 駒井 権田 西郷 才田 坂巻 相良 佐川 桜木 佐竹 里見 真田 塩崎 重松 宍戸 品川 篠崎 柴山 渋谷 島津 嶋田 志村 下田 下村 庄司 白川 新開 末永 菅谷 杉江 杉村 鈴江 須永 住吉 関谷 相馬 曽我 高倉 高梁 高柳 滝口 武市 田嶋 立花 立川 田所 谷田 玉井 田丸 丹羽 千野 塚越 月岡 辻本 辻村 土橋 坪井 坪内 鶴見 手塚 寺尾 寺井 遠野 徳永 徳田 徳山 戸塚 富永 友田 豊島 鳥居 長友 中林 長浜 中道 永江 永吉 那須 南雲 新見 西浦 西島 西崎 西森 二宮 布施 根岸 野上 野呂 野間 萩野 橋爪 橋田 長谷 波多野 花田 羽田 浜野 早坂 春木 坂東 東山 久松 菱田 姫野 平岡 平賀 平林 広中 福地 福留 藤堂 船田 船橋 古市 古沢 古澤 別府 北條 北条 保科 堀越 本庄 前島 牧原 正木 増山 町田 松木 松倉 松平 松葉 松宮 丸井 三島 水落 溝上 三田 光田 三橋 三原 箕輪 宮前 三吉 村越 室井 目黒 毛利 持田 本木 森尾 森崎 森脇 諸井 八代 安川 安永 矢部 山県 山路 山名 山森 結城 湯川 横内 横瀬 吉江 吉住 吉留 依田 米倉 若杉 若月 脇田 衛藤 安東 安部 佐保 羽田野 釘宮 御手洗 宇都宮 戸高 帯刀 足立 板井 指原 疋田 木許 三重野 是永 日名子 吉良 清家 渕野 高司 河室 柳井 岩尾 一宮 米持 浦松 竹尾 狩生 梶西 浜崎 濱崎 冨高 富高 生田 安達 阿南 稙田 小手川 薬師寺 仲道 大神 宗像 末松 末廣 末広 宇佐美 宇佐川 竹野 田北 津留 御厨 都甲 秦野 姫島 中津留 中野渡 平原 平尾 平塚 平良 平石 平嶋 平島 広畑 廣畑 廣中 広末 河津 河内 川野 川畑 河辺 河上 河端 甲斐野 安心院 野尻 野津 野本 野々村 野々山 野原 野坂 野瀬 野林 野老 能美 能勢 能登 野見山 古庄 古荘 古閑 古財 古野 古舘 古館 小野原 小野塚 小野木 小俣 小川原 小宮 小宮山 小森 小山内 小崎 小浜 小濱 小畑 小牧 小松崎 小峰 小峯 小向 小村 小室 小柳津 小藪 小藤 小磯 小代 小笠 小串 小河 小方 小片 尾方 尾関 尾谷 尾田 尾中 尾野 尾畑 尾本 尾花 尾辻 尾家 押川 押尾 押切 押野 越川 越田 越野 恩塚 恩地 加来 加地 加島 加瀬 加世田 加治 加治木 加集 加茂 加門 加用 香月 香田 香取 香西 香山 賀川 賀来 賀村 賀屋 嘉村 嘉数 嘉納 柿本 柿沼 柿崎 柿原 角野 角谷 角川 角南 角尾 角屋 笠井 笠松 笠置 笠間 笠木 梶田 梶川 梶本 梶谷 梶浦 梶村 梶野 柏木 柏原 柏田 柏倉 柏崎 柏谷 片平 片野 片倉 片寄 勝田 勝又 勝間田 勝山 勝野 勝木 勝部 桂木 葛西 葛城 門脇 門間 門馬 門倉 門井 門口 金丸 金光 金森 金谷 金原 金崎 金岡 金久保 兼子 兼田 兼松 上杉 上島 上嶋 上谷 上地 上西 上畑 上平 上松 上本 上森 上野原 上之園 神尾 神谷 神山 神野 神崎 神保 神園 神林 亀山 亀谷 亀岡 亀川 亀本 蒲池 蒲生 鴨下 鴨川 唐沢 唐澤 唐木 河原崎 川井 川北 川久保 川越 川路 川添 川副 川谷 川内 川中 川名 川東 川俣 川又 川満 川嶋 菅 菅井 菅田 菅生 菅家 菅波 菅又 神吉 岸井 岸川 岸野 岸上 岸部 北浦 北尾 北岡 北沢 北澤 北園 北田 北畑 北林 北見 北本 北森 北脇 木口 木佐貫 木崎 木島 木田 木谷 木野 木藤 木全 木俣 木元 木山 木脇 城田 城戸 城山 城間 城野 京田 京極 清原 清武 清永 清宮 清川 清本 清末 桐山 桐原 桐生 桐谷 久木田 久々宮 久保木 久保山 久保寺 久住 久富 久永 久原 久留 久留島 熊野 熊坂 熊倉 熊沢 熊澤 熊井 隈本 倉本 倉橋 倉石 倉沢 倉澤 倉岡 倉内 栗山 栗本 栗須 栗栖 黒坂 黒崎 黒須 黒瀬 黒野 黒松 黒宮 黒江 桑野 桑名 桑山 桑島 桑本 小糸 合田 甲田 甲野 幸田 高妻 高月 高本 高森 高屋 高口 高宮 高安 高垣 高江 高尾 高城 高杉 高谷 高津 高辻 高友 高西 高根 高場 高浜 高濱 高久 高平 高藤 高丸 高吉 高良 国枝 国井 国崎 国武 国見 国広 國廣 国松 國松 国本 國分 五島 五嶋 五十嵐 小玉 児島 古藤 近野 今田 今中 今西 今福 今宮 今別府 紺野 権野 齊木 佐々 佐々野 佐古 佐郷 佐田 佐土原 佐原 佐村 佐本 佐山 佐脇 早乙女 坂野 坂内 坂尾 坂倉 坂谷 坂根 坂部 坂間 坂村 坂梨 酒匂 酒見 酒本 崎山 崎田 崎村 崎元 作田 桜庭 櫻田 櫻木 迫田 笹原 笹田 笹野 笹島 笹尾 笹岡 笹倉 笹山 指宿 定松 貞方 貞松 里中 里村 真壁 真島 真野 真弓 鮫島 沢井 沢口 沢村 澤井 澤口 澤村 塩見 塩入 塩川 塩沢 塩澤 塩野 塩原 塩月 塩塚 四宮 重田 重富 重光 重永 重野 重本 重村 重森 宍倉 雫石 七条 柴 柴原 柴谷 柴野 柴本 渋川 渋沢 渋澤 島内 島尾 島岡 島川 島倉 島野 島原 島本 島谷 清水谷 下川 下平 下元 下條 下里 白木 白坂 白崎 白須 白土 白浜 白濱 白水 白藤 白根 白幡 白田 新川 新庄 新城 新堀 新山 新留 新名 須崎 須賀 須貝 須山 須原 須之内 末吉 末次 末光 末武 菅本 杉 杉崎 杉下 杉野 杉森 杉谷 杉岡 鈴川 鈴森 住田 瀬尾 瀬口 瀬下 瀬田 瀬野 瀬谷 関 関戸 関本 関野 関川 関屋 関原 仙波 仙石 宗形 宗田 相沢 相澤 相川 相田 相原 相葉 曽我部 曾我部 曽田 園部 園山 園尾 外山 外園 大保 大渕 大淵 大崎 大滝 大瀧 大津留 大友 大中 大庭 大羽 大浜 大濱 大東 大藤 大歳 大長 大根田 大野木 大登 大浦 大前 大町 大松 大見 大溝 大峰 大宅 大薮 大屋 大脇 大城戸 高岸 高光 高宗 竹川 竹沢 竹澤 竹谷 竹添 竹之内 竹花 竹藤 竹森 竹山 田浦 田頭 田尾 田岡 田河 田川 田窪 田倉 田子 田坂 田崎 田沢 田澤 田添 田谷 田知本 田手 田渕 田部 田部井 田港 田宮 田本 田谷野 多田 多賀 多々良 多和田 只野 立野 立山 立和名 館野 辰巳 谷 谷内 谷岡 谷垣 谷崎 谷地 谷中 谷野 谷藤 谷山 谷脇 種田 玉置 玉木 玉利 玉川 玉田 玉野 玉村 樽井 丹下 丹野 千原 長岡 長瀬 長田 長松 長嶺 長森 長山 長吉 長部 長倉 長坂 長堀 塚原 塚野 塚崎 津島 津野 津久井 津曲 辻 辻井 辻田 辻野 辻岡 土谷 土持 土生 常田 常盤 坪田 坪根 坪山 鶴丸 鶴崎 鶴原 鶴巻 鶴谷 寺内 寺岡 寺川 寺坂 寺沢 寺澤 寺下 寺山 照井 天野 戸川 戸谷 戸村 戸井田 戸澤 戸沢 土肥 土居 東田 東野 東谷 東條 東海林 時田 時任 時松 徳丸 徳重 徳本 徳光 徳井 徳原 徳野 戸部 富岡 富沢 富澤 冨永 富樫 富松 友永 友松 友部 鳥越 鳥谷 鳥山 中垣 中上 中川原 中窪 中込 中坂 中里 中路 中塩 中城 中須 中瀬 中園 中曽根 中台 中竹 中出 中留 中根 中浜 中濱 中畑 中平 中福 中藤 中前 中牧 中松 中丸 中溝 中務 中森 中屋 中吉 中脇 永石 永尾 永岡 永川 永沢 永澤 永末 永瀬 永留 永友 永原 永嶺 永峰 永森 永山 名倉 名取 名和 夏目 鍋島 成川 成富 成松 成瀬 成宮 成澤 成沢 新原 西家 西垣 西窪 西坂 西里 西條 西園 西谷 西出 西中 西畑 西林 西牧 西丸 西元 西脇 二階堂 二村 二瓶 布川 沼田 沼尻 根津 根来 萩尾 萩本 萩森 萩谷 萩元 箱崎 箱田 橋場 橋村 橋谷 畑山 畑野 畑田 畠中 畠田 八田 花岡 花房 花沢 花澤 花井 馬場 浜中 浜本 浜村 濱野 濱本 濱村 林 林原 林部 原 原尾 原島 原嶋 原村 原井 春田 坂野上 樋渡 樋田 樋上 東島 東原 引地 疋野 久田 久間 久光 久本 久家 菱沼 菱川 日野 日比野 日比 日向野 兵藤 平光 平出 平戸 平中 平本 平間 平谷 平沼 蛭田 広岡 広川 広津 広野 廣川 廣野 深町 深見 深谷 深沢 深澤 深田 深井 深堀 深江 福間 福崎 福嶋 福住 福光 福元 福森 福谷 福浦 藤枝 藤尾 藤掛 藤方 藤城 藤平 藤間 藤丸 藤巻 藤森 藤吉 藤生 藤代 二見 二神 舟橋 船越 船津 船山 船木 古堅 別所 星 星川 星田 星加 保志 保村 細見 細貝 堀 堀米 堀池 堀部 堀本 堀尾 堀場 本城 本吉 本松 本宮 前沢 前澤 前園 前畑 前山 前村 牧 牧村 牧本 牧瀬 牧口 槙 槇 槙野 槇野 正田 増永 増本 増岡 増渕 益田 益子 町井 町野 松江 松隈 松熊 松重 松添 松園 松任 松土 松広 松廣 松藤 松丸 松見 松森 間瀬 丸谷 丸野 丸茂 丸橋 丸本 丸尾 三ケ尾 三住 三瀬 三竹 三戸 三苫 三舩 三船 三森 見城 水城 水沢 水澤 水本 水元 水間 溝渕 溝部 溝田 道下 道上 道野 満田 光岡 光安 光永 光吉 光本 光井 緑川 皆木 南野 南田 南條 峰岸 峰村 峯岸 箕浦 宮口 宮窪 宮越 宮園 宮副 宮武 宮永 宮西 宮端 宮平 宮部 宮丸 宮元 宮守 宮良 向山 向田 村木 村口 村崎 村下 村本 村吉 室伏 室山 室谷 元田 元山 元村 本永 籾山 百瀬 桃井 森 森内 森石 森高 森戸 森野 森原 森藤 森松 森元 守谷 守本 守山 守永 八木沢 八坂 八巻 矢崎 矢沢 矢澤 矢頭 矢作 矢原 矢板 矢代 矢後 柳川 柳原 柳本 柳谷 柳瀬 薮内 薮田 山家 山尾 山方 山際 山北 山越 山城 山住 山瀬 山谷 山西 山之内 山之上 山端 山畑 山平 山藤 山増 山宮 山室 山屋 山吉 山和 湯本 湯田 湯野 湯沢 湯澤 由井 由良 弓削 横堀 横松 横矢 横谷 吉家 吉浦 吉賀 吉兼 吉実 吉末 吉高 吉竹 吉谷 吉津 吉中 吉延 吉藤 吉弘 吉廣 吉益 吉光 吉宮 吉水 吉峰 吉元 吉森 吉山 与那嶺 米谷 米原 米本 米満 米永 寄田 力石 若井 若宮 若生 若尾 若田 若原 若本 脇本 脇坂 脇山 和佐 渡瀬 渡久地 綿貫 稲富 稲村 稲本 稲森 稲川 稲毛 稲吉 稲生 井元 井手 井手口 井之上 井ノ上 井原 井本 井藤 井坂 井沢 井澤 井関 井筒 井野 井端 井町 井山 伊佐 伊集院 伊津野 伊原 伊吹 伊与田 池上 池内 池永 池本 池谷 池野 池島 池端 池辺 池邉 生駒 生島 生方 石神 石倉 石黒 石坂 石崎 石津 石塚 石動 石飛 石野 石橋 石丸 石松 石峰 石渡 石森 石山 石谷 石本 石元 泉 泉田 泉谷 泉川 磯貝 磯崎 磯部 磯野 磯田 磯村 板垣 板倉 板谷 板橋 板野 市原 市村 市来 市丸 市田 市橋 市野 一木 一井 一瀬 一ノ宮 五木田 糸井 糸山 糸永 稲留 犬飼 犬塚 猪股 猪俣 猪野 猪瀬 今岡 今川 今城 今関 今津 入江 入佐 入田 色川 岩切 岩城 岩倉 岩佐 岩坂 岩重 岩谷 岩月 岩槻 岩津 岩坪 岩野 岩橋 岩渕 岩淵 岩見 岩元 岩山 植野 植村 上岡田 上園 上床 上釜 宇佐見 牛島 牛尾 牛田 牛山 臼井 内川 内倉 内堀 内村 内間 内宮 内本 梅木 梅崎 梅沢 梅澤 梅津 梅野 梅村 梅谷 浦川 浦上 浦野 浦本 漆原 瓜生 江頭 江上 江尻 江島 江副 江田 江波戸 江原 江村 江本 榎本 榎田 海老原 海老沢 海老名 遠田 扇谷 大岩 大江 大川内 大北 大楠 大草 大窪 大隈 大河原 大迫 大須賀 大薗 大園 大曽根 大高 大舘 大立 大谷内 大寺 大戸 大徳 大泊 大西山 大沼 大堀 大牧 大藪 大山内 大湯 大和久 太田原 太田黒 太田尾 岡 岡上 岡島 岡嶋 岡添 岡留 岡安 岡元 岡谷 岡林 岡松 奥井 奥垣 奥谷 奥原 奥平 奥本 奥園 奥薗 奥川 長船 長内 筬島').split(' ');
  var OFFICES = ["長門在宅リハビリテーションクリニック通所リハビリテーション長門", "楽々園指定通所介護事業所(佐伯市デイサービスセンター楽々園)", "JAおおいた福祉サービスセンター福祉用具貸与事業所", "特別養護老人ホーム長良苑「短期入所生活介護事業所」", "佐伯社会福祉協議会デイサービスセンター「なおかわ」", "佐伯市社協デイサービスセンター「上浦ふれあい荘」", "直川苑指定短期入所生活介護事業所(ユニット空床)", "JAおおいた福祉サービスセンター訪問介護事業所", "グリーンコープ臼杵デイサービスセンターひととき", "介護老人保健施設つくみかん サテライトみなみ", "佐伯市老人デイサービスセンターE型「水明園」", "佐伯市老人デイサービスセンターB型「中川園」", "大分リハビリテーション病院訪問リハビリ事業所", "指定小規模多機能型居宅介護 宅老所はたのうら", "特別養護老人ホームはまゆう(空床型ユニット)", "佐伯市社協ヘルパーステーション「かみうら」", "佐伯市社協デイサービスセンター「なおかわ」", "佐伯市社協デイサービスセンター「よのうづ」", "津久見市医師会訪問看護ステーションやすら木", "ショートステイ彦岳の太陽ユニット型(空床)", "佐伯市社協デイサービスセンター「やよい」", "佐伯市社協デイサービスセンター「つるみ」", "臼杵市医師会訪問看護ステーションコスモス", "株式会社宮崎ヒューマンサービス延岡営業所", "臼杵市医師会地域包括支援センターコスモス", "佐伯市社協ヘルパーステーション「かまえ」", "南海医療センター附属訪問看護ステーション", "はまゆうショートステイ(ユニット型個室)", "訪問介護・介護予防訪問介護事業所しらうめ", "佐伯市地域包括支援センター「ばんじょう」", "生活協同組合コープおおいた介護センター", "佐伯市社協デイサービスセンター「うめ」", "蒲江やすらぎホームヘルパーステーション", "特養長良苑ユニット型短期入所介護事業所", "定期巡回・随時対応型訪問介護看護ながと", "佐伯市社協ヘルパーステーション「うめ」", "デイサービスセンターはれやかパートII", "多摩市多摩センター地域包括支援センター", "デイサービスセンターはれやか・すえひろ", "リバーサイド桃花苑デイサービスセンター", "長門在宅リハビリテーションクリニック", "Day service KOKORO", "佐伯市地域包括支援センター「あまべ」", "はたのうら指定短期入所生活介護事業所", "臼杵市医師会コスモスケアステーション", "株式会社サニープレイス 駅前調剤薬局", "JAおおいた大分福祉サービスセンター", "社会福祉法人長陽会老人居宅介護等事業", "泉の里通所リハビリテーションセンター", "デイサービスセンターロイヤルなおかわ", "佐伯市地域包括支援センター「さいき」", "九州福祉医療サービス株式会社佐伯支店", "南海医療センター附属介護老人保健施設", "ベストプレイス訪問介護ステーション", "ヘルパーステーションコスモなおかわ", "小規模多機能型居宅介護施設カトレア", "緑の園デイサービスセンターほのぼの", "マルコ商事(株)シルバーケア事業所", "医療法人 優心会 ハートクリニック", "ケア・ラポート南風台ショートステイ", "看護小規模多機能型居宅介護 つなぐ", "ヘルパーステーションすいれん津久見", "四国医療サービス株式会社愛媛事業所", "福岡市早良第4地域包括支援センター", "緑の園ホームヘルパーステーション", "デイサービスセンターメルヘン別府", "Greenガーデンほうかん南大分", "蒲江やすらぎデイサービスセンター", "西都市北地区地域包括支援センター", "直川苑指定短期入所生活介護事業所", "通所リハビリテーション佐伯の太陽", "帰巖会 みえ病院訪問看護サービス", "看護・介護総合サービス佐伯の太陽", "訪問看護ステーションMahalo", "佐伯市老人短期入所施設「悠久園」", "ヘルパーステーション喫茶去津久見", "訪問看護ステーションほのはな臼杵", "佐伯市医師会訪問看護ステーション", "ホームヘルパーステーション鶴望野", "ヘルパーステーションほっとはーと", "訪問リハビリテーション鶴見の太陽", "24時間ケアサポート 佐伯の太陽", "デイサービスセンター喫茶去津久見", "医心館訪問看護ステーション菊名", "佐伯市社協ヘルパーステーション", "ホームヘルプサービスしーとぴあ", "デイサービスセンター・どんぐり", "番匠のしらべ指定通所介護事業所", "株式会社フロンティア大分営業所", "けいわ訪問看護ステーション大分", "株式会社サン・ルーム佐伯営業所", "特別養護老人ホームそうだ藤の森", "生活サポートセンターみんなの家", "デイサービスセンター愛情苑B型", "ヘルパーステーション第2遊友館", "デイサービスセンターほんじょう", "臼杵病院訪問リハビリテーション", "訪問入浴サービスセンター喫茶去", "デイサービスセンター愛情苑鶴見", "24時間ケアサポート佐伯の太陽", "デイサービスセンター彦岳の太陽", "佐伯市弥生デイサービスセンター", "佐伯市国民健康保険米水津診療所", "医心館訪問介護ステーション菊名", "JAおおいた南部福祉用具事業所", "ヘルパーステーションカリス中島", "デイサービスセンターはたのうら", "ふくしサービスセンターおひさま", "ヘルパーステーション佐伯の太陽", "訪問看護ステーション佐伯の太陽", "津久見市医師会立津久見中央病院", "けいわ訪問看護ステーション佐伯", "大分市東部訪問看護ステーション", "臼杵病院通所リハビリテーション", "宇水園訪問入浴サービスセンター", "通所リハビリテーションさるびあ", "デイサービスセンターやまぼうし", "株式会社サン・ルーム豊肥営業所", "訪問看護ステーションみそら佐伯", "うすき介護ヘルパーステーション", "花みずき短期入所生活介護事業所", "デイサービスセンター「やよい」", "訪問看護ステーションはぁとここ", "デイサービスセンター愛情苑八幡", "しおさいショートステイセンター", "白梅デイサービスセンターいこい", "訪問看護ステーションすまいる", "緑の園ショートステイセンター", "デイサービスセンターゆうあい", "訪問介護ステーションしらうめ", "介護老人保健施設 つくみかん", "はなぞのデイサービスセンター", "臼杵病院デイサービスセンター", "デイサービスセンターうめの里", "小規模デイサービスだん・だん", "ヘルパーステーションはれやか", "訪問介護ステーション豊かな木", "はまゆうヘルパーステーション", "RE' Fine デイ南大分", "偕生園ショートステイサービス", "訪問介護ステーション 樹の里", "デイサービスセンター・もみじ", "訪問介護ステーションみのはな", "臼杵病院訪問看護ステーション", "ホームヘルプサービスやわらぎ", "しおさいデイサービスセンター", "株式会社マツモト・メディカル", "ヘルパーステーションばんぷく", "ヘルパーステーションあいあい", "豊寿苑ショートステイサービス", "へルパーステーションながしま", "佐伯市国民健康保険鶴見診療所", "デイサービスセンターおあしす", "デイサービスセンターやわらぎ", "津久見市地域包括支援センター", "合同会社おひさまケアセンター", "駅川圏域地域包括支援センター", "南海社会保険介護老人保健施設", "ホームヘルプサービスすてっぷ", "有限会社佐伯ケア・サービス", "ヘルパーステーションながと", "コープおおいた介護センター", "デイサービスセンターみなみ", "介護予防センター愛情苑鶴岡", "デイサービスセンター春日荘", "訪問看護ステーションさいき", "保戸島デイサービスセンター", "誠寿園デイサービスセンター", "ヘルパーステーション喫茶去", "ヘルパーステーションなごみ", "介護予防センター愛情苑八幡", "デイサービスセンターきづな", "訪問看護ステーションほの花", "誠寿園ホームヘルプサービス", "愛情苑サテライトはたのうら", "訪問介護ステーション潮の風", "和泉ショートステイサービス", "デイサービスセンター潮の風", "ヘルパーステーションきぼう", "デイサービスセンター海悠園", "清流苑デイサービスセンター", "西都市地域包括支援センター", "宇水園ヘルパーステーション", "南大分地域包括支援センター", "デイサービスセンター遊友館", "カインド佐伯訪問介護事業所", "特養はまゆう(従来型)空床", "デイサービスコスモなおかわ", "ヘルパーステーション福久路", "番匠のひかりヘルパー事業所", "ヘルパーステーション遊友館", "清流苑訪問看護ステーション", "大分リハビリテーション病院", "デイサービスセンターこでら", "介護老人保健施設鶴見の太陽", "小規模多機能ホームこすもす", "訪問介護ステーション実の花", "短期入所生活介護鶴見の太陽", "ケアステーションほんじょう", "清流苑ヘルパーステーション", "訪問介護事業所フェニックス", "介護老人保健施設つくみかん", "よつばファミリークリニック", "宇水園デイサービスセンター", "デイサービスセンター福寿園", "通所リハビリテーション万里", "訪問看護ステーションあさひ", "デイサービスセンター喫茶去", "介護予防センター愛情苑女島", "花みずき指定通所介護事業所", "デイサービスセンター鶴望園", "訪問看護ステーション心葉", "訪問介護事業所 なのはな", "有限会社大分エンゼル商事", "ニチイケアセンター津久見", "下川薬局佐伯センター調剤", "指定通所介護いいあんばい", "デイサービスセンター悠映", "長門デイサービスセンター", "そうごう薬局津久見港町店", "訪問看護ステーション長門", "榮やデイサービスセンター", "万葉訪問介護ステーション", "ヘルパーステーション悠鶴", "直川苑指定通所介護事業所", "蒲江デイサービスセンター", "日本ケア・テック株式会社", "ヘルパーステーション彦岳", "ヘルパーステーションえん", "デイサービスセンターえん", "デイサービスおとなの学校", "デイケアセンターふうりん", "訪問介護センターひだまり", "ヘルパーステーション愛運", "在宅支援クリニックえがお", "ゆう調剤薬局佐伯コスモ店", "みえ訪問看護ステーション", "つくみかん訪問介護事業所", "デイサービスセンター悠凪", "近藤医院デイケアこすもす", "直川苑指定訪問介護事業所", "ショートステイ彦岳の太陽", "グループホームうめの里", "デイサービスカリス中島", "やまおか在宅クリニック", "訪問介護事業所 あかり", "はまゆうショートステイ", "マルコ商事シルバーケア", "やよい・まちの訪問看護", "訪問看護ステーション和", "介護老人保健施設鶴望野", "百華苑短期入所サービス", "介護老人保健施設豊西苑", "訪問介護事業所ほほえみ", "ニチイケアセンター大分", "介護老人保健施設泉の里", "介護老人保健施設和の風", "介護センターロイヤル", "株式会社ユーミーケア", "ゆう調剤薬局佐伯東店", "株式会社サン・ヘルプ", "ブンゴヤヘルス・ケア", "デイサービスあいの里", "ケアサポートすみよし", "九州福祉医療サービス", "永富調剤薬局 市浜店", "デイサービスいきいき", "ライトケア 合同会社", "すみれヘルパー事業所", "ケアセンターよらんせ", "ながと通所介護事業所", "デイサービス きぼう", "デイサービス 樹の里", "大分白屋介護事業部", "リバーサイド桃花苑", "メディケアサポート", "デイサービスちあき", "デイサービス夢工房", "ケアパートナー賀来", "ハートステーション", "デイサービスななみ", "訪問看護フローラ和", "グリーンコープ臼杵", "はれやかパートII", "佐伯社会福祉協議会", "ゆう調剤薬局佐伯店", "株式会社エイド宮崎", "ライフサポート城村", "訪問リハやつか整形", "塩月内科小児科医院", "訪問ヘルパー白ゆり", "ショートステイ中島", "デイサービス花の里", "ケアバンク株式会社", "さいき長寿苑そよ風", "デイケアやつか整形", "合同会社ぷるとわ", "宅老所はたのうら", "有限会社宮明薬局", "南海医療センター", "池田医院訪問看護", "下川薬局光陽台店", "有限会社ひまわり", "大分エンゼル商事", "デイサービス寿楽", "つくみクリニック", "フロンティア大分", "しもかわ調剤薬局", "レッツ倶楽部中島", "有限会社ハピネス", "JAおおいた南部", "あおぞら訪問介護", "デイケアみたらい", "ファン薬局日代店", "デイサービス城東", "ハートクリニック", "訪問看護 くるみ", "クレイン調剤薬局", "グループホーム陽", "ロイヤルなおかわ", "アルプス歯科医院", "株式会社ナガヨシ", "帰巖会 みえ病院", "上浦ふれあい荘", "訪問介護 曽根", "鶴田クリニック", "ベストケア大分", "セントケア臼杵", "ベストケア宇佐", "ブンゴヤヘルス", "津久見中央病院", "サニープレイス", "ふうせんかずら", "ベストプレイス", "ラポート南風台", "津久見市医師会", "セントケア宇佐", "鶴岡クリニック", "コスモなおかわ", "すどクリニック", "すいれん津久見", "大東よつば病院", "彦陽クリニック", "セントケア佐伯", "かまえ調剤薬局", "米水津診療所", "上岡調剤薬局", "蛇崎調剤薬局", "ほのはな臼杵", "麻生歯科医院", "KOKORO", "利光歯科医院", "南佐調剤薬局", "カインド佐伯", "番匠のひかり", "Mahalo", "蒲江やすらぎ", "そうだ藤の森", "佐伯調剤薬局", "臼杵市医師会", "佐伯中央病院", "JAおおいた", "喫茶去津久見", "メルヘン別府", "おとなの学校", "佐伯市医師会", "番匠のしらべ", "ほっとはーと", "フェニックス", "みつばち薬局", "ユーミーケア", "いいあんばい", "鶴見診療所", "佐伯市社協", "フローラ和", "大分豊寿苑", "うすき介護", "しーとぴあ", "みつば薬局", "鶴見の太陽", "彦岳の太陽", "エイド宮崎", "みそら佐伯", "いちご薬局", "ケアバンク", "カリス中島", "つくみかん", "やまぼうし", "はたのうら", "やつか整形", "さいき福祉", "はぁとここ", "佐伯の太陽", "ライトケア", "みえ病院", "うめの里", "金田医院", "よのうづ", "クレイン", "さるびあ", "臼杵病院", "ナガヨシ", "佐伯ケア", "曽根病院", "あいの里", "ぷるとわ", "はれやか", "カトレア", "やわらぎ", "ほのぼの", "すてっぷ", "ひととき", "はまゆう", "やすら木", "近藤医院", "池田医院", "みたらい", "はなぞの", "どんぐり", "しらうめ", "豊かな木", "大石医院", "ばんぷく", "ハピネス", "ふうりん", "徳永装器", "花みずき", "よらんせ", "しおさい", "こすもす", "おあしす", "ひだまり", "花の里", "優心会", "和の風", "長良苑", "ニチイ", "直川苑", "帰巖会", "白ゆり", "きづな", "鶴望園", "夢工房", "泉の里", "清流苑", "偕生園", "宇水園", "水明園", "百華苑", "海悠園", "誠寿園", "春日荘", "潮の風", "鶴望野", "豊西苑", "喫茶去", "悠久園", "緑の園", "豊寿苑", "遊友館", "楽々園", "中川園", "樹の里", "愛情苑", "福寿園", "医心館", "福久路", "榮や", "彦岳", "愛運", "寿楽", "白梅", "Y"];
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  var escList = function (a) { return a.slice().sort(function (x, y) { return y.length - x.length; }).map(escRe).join('|'); };
  function count(k, n) { if (n) counts[k] = (counts[k] || 0) + n; }
  var KIN = ['利用者', '職員', '家族', '看護師', '医師', '先生', '担当者', '介護者', '主治医', 'ヘルパー', 'ケアマネ', '相談員', '本人',
    '長女', '次女', '三女', '長男', '次男', '三男', '妻', '夫', '娘', '息子', '孫', '嫁', '婿', '姉', '兄', '弟', '妹', '母', '父', '祖母', '祖父', '叔母', '叔父', '伯母', '伯父', '義母', '義父', '皆', 'お客', '奥',
    '患者', '入居者', '入所者', '関係者', '主介護者', '保護者', '後見人', '代理人', '契約者', '被保険者', '申請者', '代表者', '連絡先', '緊急連絡先', '相手', '先方', '旦那', '主人', '近所', '隣人', '友人', '知人', '姑', '舅', 'カナ', 'フリガナ', '各位'];
  var TITLE = ['先生', '医師', '院長', '部長', '課長', '主任', '所長', '社長', '会長', '師長', '看護師', '様方', '方', '家', '宅', 'さん', '一家', '夫妻', '兄弟', '姉妹'];
  // 役職（この前後にある名前を伏せる。役職名そのものは残す）
  var JOBS = ['サービス提供責任者', 'サ責', '施設長', '副施設長', '管理者', '生活相談員', '支援相談員', '相談員', 'ケアマネージャー', 'ケアマネジャー', 'ケアマネ', '介護支援専門員', '計画作成担当者', '機能訓練指導員', '生活支援員', '支援員', '指導員',
    '看護師長', '看護師', '准看護師', '看護職員', '保健師', 'ナース', 'ヘルパー', '介護福祉士', '介護士', '介護職員', '理学療法士', '作業療法士', '言語聴覚士', '管理栄養士', '栄養士', '薬剤師', '歯科衛生士', '社会福祉士', '精神保健福祉士', '民生委員',
    '主治医', '担当医', '嘱託医', '往診医', '医師', '歯科医', '院長', '副院長', '所長', '事務長', '室長', '部長', '課長', '係長', '主任', '師長', '社長', '会長', 'リーダー', '職員', 'スタッフ', 'ドライバー', '運転手', 'PT', 'OT', 'ST', 'CM', 'Dr.', 'Dr', 'Ns', '先生'];
  var JOB_RE = escList(JOBS);
  // 役職の前にあっても名前ではない言葉（「生活相談員」の「生活」など）
  var STOP_PRE = ['生活', '支援', '主任', '副', '管理', '計画作成', '機能訓練', '看護', '介護', '訪問', '担当', 'サービス', '提供', '理学', '作業', '言語', '歯科', '民生', '保健', '栄養', '薬剤', '事務', '総務', '主治', '専門', '精神', '社会', '福祉', '責任', '統括', '新人', '常勤', '非常勤', '夜勤', '日勤', '早番', '遅番', '前任', '後任', '新任', '元', '現', '旧', '当', '各', '他', '同', '本', '前', '新', '次', '代理', '代行', '准', '施設', '事業所', '包括', '居宅', '病院', '医院', '医療', '本日', '今日', '明日', '昨日', '午前', '午後', '夕方', '夜間', '日中', '今回', '前回', '次回', '先日', '後日', '当日', '毎日', '毎週', '会議', '担当者', '男性', '女性', '若手', '全', '複数', '別', '歴代', '専任', '兼務', '兼任', '所属', '外部', '内部', 'デイ', 'ショート', 'ステイ', 'ケア', 'グループ', 'ホーム', 'センター', 'ステーション', 'フロア', 'ユニット', 'チーム', 'サブ', '通所', '入所', '短期', '長期', '地域', '在宅', '利用', '家族', '本人', '利用者', '登録', '同行', '派遣', '病棟', '外来', '退院', '調整', '認定', '児童', '就労', '相談', '高齢', '役所', '市役所', '社協', '営業', '自治', '町内', '老人', '婦人', '会社', '担任', '学校', '校長', '当該', '外国人', '日本人', '交代', '来所', '来訪', '不在', '同席', '対応', '連絡', '確認', '報告', '面談', '変更', '退職', '着任', '休み', '欠勤', '出勤', '在籍', '配置', '全員', '以外', '研修', '業務', '体制', '経験', '資格', '募集', '採用', '整形', '精神科', '皮膚科', '耳鼻科', '泌尿器科', '眼科', '内科', '外科', '産業', '診療所', '関係', '機関', '関係機関', '医療機関', '事業者', '法人', '行政', '判断', '意見', '所見', '自立', '一部自立', '全介助', '一部介助', '半介助', '見守り', '要介助', '介助', '全面介助', '軽介助', '自力', '可能', '不可', '困難', '良好', '普通', '時々', '常時', '問題', '支障', '軽度', '中度', '重度', '部分介助', '要支援', '要介護', '座位', '立位', '臥位', '歩行', '移乗', '移動', '着衣', '入浴', '排泄', '食事', '整容', '口腔', '水分'].concat(KIN);
  function isStop(n) {
    if (n.length >= 3 && /[課部室所科局係院会]$/.test(n) && SURNAMES.indexOf(n) < 0) return true;
    return STOP_PRE.some(function (w) { return n === w || (w.length >= 2 && (n.indexOf(w) === 0 || n.slice(-w.length) === w)); });
  }
  // 「先生」「医師」の前にあっても名前ではない言葉
  var NOTNAME = ['介助', '援助', '補助', '手助', '救助', '様子', '調子', '椅子', '帽子', '菓子', '障子', '息子', '弟子', '女子', '男子', '双子', '丈夫', '工夫', '長男', '次男', '三男', '一人', '二人', '三人', '本人', '他人', '友人', '知人', '主人', '老人', '成人', '個人', '明治', '政治', '退治', '全治', '完治', '主治', '動作', '操作', '発作', '制作', '一緒', '一時', '一部', '一日', '一度', '一回', '人', '家人', '世話', '年代', '時代', '交代', '現代', '理美', '介', '太', '美', '子', '実'];
  var ROLE = ['担当', '主治', '訪問', '専門', '歯科', '眼科', '内科', '外科', '整形', '精神科', '皮膚科', '耳鼻科', '泌尿器科', '病院', '医院', '診療所', '学校', '産業'];
  // ひらがなの「〇〇さん」で、名前ではないもの
  var KANA_NOT = ['おばあ', 'おじい', 'おかあ', 'おとう', 'おにい', 'おねえ', 'ばあ', 'じい', 'かあ', 'とう', 'にい', 'ねえ', 'おじ', 'おば', 'ばあば', 'じいじ', 'みな', 'おく', 'おきゃく', 'あか', 'おこ', 'おじょう', 'ぼっ', 'おぼっ', 'むすこ', 'むすめ', 'まご', 'よめ', 'むこ', 'おむこ', 'おまわり', 'おいしゃ', 'いしゃ', 'かんごし', 'となり', 'おとなり', 'しゅじん', 'ごしゅじん', 'だんな', 'おやご', 'おかみ', 'ごくろう', 'おつかれ', 'ごちそう', 'ありがと', 'おめでと', 'ちび', 'ひと', 'みなさ', 'こども', 'おこさ'];
  var PREF = '北海道|青森県|岩手県|宮城県|秋田県|山形県|福島県|茨城県|栃木県|群馬県|埼玉県|千葉県|東京都|神奈川県|新潟県|富山県|石川県|福井県|山梨県|長野県|岐阜県|静岡県|愛知県|三重県|滋賀県|京都府|大阪府|兵庫県|奈良県|和歌山県|鳥取県|島根県|岡山県|広島県|山口県|徳島県|香川県|愛媛県|高知県|福岡県|佐賀県|長崎県|熊本県|大分県|宮崎県|鹿児島県|沖縄県';
  // 空白をはさんで並んでいても、名前ではないカタカナの言葉
  var KATA_OK = ['デイ', 'サービス', 'ショート', 'ステイ', 'ケア', 'ケアマネ', 'ヘルパー', 'ホーム', 'センター', 'ステーション', 'プラン', 'ケアプラン', 'リハビリ', 'リハ', 'ベッド', 'トイレ', 'ポータブル', 'オムツ', 'パッド', 'シャワー', 'チェア', 'ナース', 'コール', 'スタッフ', 'カンファレンス', 'モニタリング', 'アセスメント', 'サマリー', 'レベル', 'バイタル', 'チェック', 'メモ', 'ページ', 'ファイル', 'システム', 'カイポケ', 'タクシー', 'バス', 'マッサージ', 'ストレッチ', 'レクリエーション', 'レク', 'イベント', 'テレビ', 'ラジオ', 'スーパー', 'コンビニ', 'クリニック', 'グループ', 'ユニット', 'フロア', 'ショートステイ', 'デイサービス', 'デイケア', 'リーダー', 'サブ', 'チーム', 'メンバー', 'ゴミ', 'パン', 'ジュース', 'コーヒー', 'ミルク', 'ヨーグルト', 'ゼリー', 'カレー', 'パジャマ', 'ズボン', 'シャツ', 'タオル', 'マスク', 'ガーゼ', 'テープ', 'インスリン', 'カテーテル', 'ストーマ', 'エアマット', 'マット', 'スロープ', 'シルバーカー', 'ステッキ', 'カート', 'メール', 'ファックス', 'コピー', 'プリント', 'サイン', 'ハンコ', 'カード', 'ノート', 'レシート', 'ポイント', 'スケール', 'ADL', 'オンライン', 'アプリ', 'スマホ', 'ライン', 'パソコン'];
  var NAME_END ='子郎夫男美江代恵枝雄彦也太介助作蔵吉治司朗輔平造乃奈香里佳花菜絵世穂実樹斗翔輝人史志士哉';

  // カイポケの画面から、利用者・家族・ケアマネ・主治医などの名前を読み取る
  var PRIMARY_LABELS = ['利用者名', '氏名', '利用者氏名', 'お名前', '被保険者氏名', 'フリガナ', 'ふりがな', 'カナ氏名'];
  var OTHER_LABELS = ['家族氏名', '家族名', '緊急連絡先氏名', '連絡先氏名', 'キーパーソン', '主介護者', '介護者氏名', '担当ケアマネ', 'ケアマネジャー', 'ケアマネージャー', '担当ケアマネジャー', '介護支援専門員', '介護支援専門員氏名', '主治医', '主治医氏名', '医師名', '担当医', '担当者', '担当者名', '担当者氏名'];
  function findNames() {
    var first = [], rest = [];
    function add(list, s, strict) {
      s = (s || '').normalize('NFKC').replace(/[（(].*?[)）]/g, ' ').replace(/(様|さん|殿|先生)\s*$/, '').replace(/[ 　]+/g, ' ').trim();
      if (s.length < 2 || s.length > 20 || /\d/.test(s)) return;
      if (!/^[一-龥々ぁ-んァ-ヶー]{1,8}( ?[一-龥々ぁ-んァ-ヶー]{1,8})?$/.test(s)) return;
      if (strict && s.replace(/ /g, '').length > 12) return;
      if (KIN.indexOf(s) >= 0 || JOBS.indexOf(s) >= 0 || badTerm(s) || isOffice(s)) return;
      list.push(s);
    }
    allDocs.forEach(function (d) {
      [].forEach.call(d.querySelectorAll('th,td,dt,label,span,div'), function (c) {
        if (c.closest('[data-kp-copy-panel]') || c.children.length > 3) return;
        var t = norm(c.textContent), nx = c.nextElementSibling;
        if (PRIMARY_LABELS.indexOf(t) >= 0 && nx) {
          add(first, nx.textContent);
          var m = nx.textContent.match(/[（(]([^)）]+)[)）]/);
          if (m) add(first, m[1]);
        } else if (OTHER_LABELS.indexOf(t) >= 0 && nx) {
          add(rest, nx.textContent, true);
        }
        var m2 = (c.children.length === 0 ? c.textContent : '').match(/^(?:利用者名?|氏名)\s*[:：]\s*(.+)$/);
        if (m2) add(first, m2[1]);
      });
      var body = d.body.innerText || '', re = /([一-龥々]{1,5})[ 　]+([一-龥々ぁ-ん]{1,5})[ 　]*様/g, m3;
      while ((m3 = re.exec(body))) add(rest, m3[1] + ' ' + m3[2]);
    });
    var names = first.concat(rest);
    return names.filter(function (n, i) { return names.indexOf(n) === i; });
  }

  // 事業所名・病院名は伏せない（一覧にある名前を、伏せる前に別の記号に置きかえておき、最後に戻す）
  function userWords() { return memo.words.concat(sessionWords).map(function (w) { return w.normalize('NFKC').trim(); }).filter(function (w) { return w; }); }
  function isOffice(s) { return OFFICES.indexOf(s.normalize('NFKC')) >= 0; }
  function protect(t) {
    // 自分で伏せた・入れた言葉が一覧にあるときは、その事業所名は守らない（伏せる方を優先）
    var uw = userWords().concat(memo.names, sessionNames).map(function (w) { return w.normalize('NFKC').trim(); }).filter(function (w) { return w.length >= 2; });
    var list = OFFICES.filter(function (o) { return !uw.some(function (w) { return o.indexOf(w) >= 0; }); });
    var kept = [];
    if (list.length) {
      var re = new RegExp(list.map(function (o) { return o.split(' ').map(escRe).join('[ 　]*'); }).join('|'), 'g');
      t = t.replace(re, function (m) { kept.push(m); return '' + String.fromCharCode(0xE100 + kept.length - 1) + ''; });
    }
    return { text: t, back: function (s) { return s.replace(/([-])/g, function (a, ch) { return kept[ch.charCodeAt(0) - 0xE100]; }); } };
  }

  function mask(text) {
    counts = {};
    var names = pageNames ? findNames() : [];
    var t = text.split(' ｜ ').join('\u0001').normalize('NFKC').split('\u0001').join(' ｜ ').replace(/\(伏せ字\)/g, '（伏せ字）');
    // もともと文章にある「本人」は伏せた印ではないので、色を付けないように記号で取っておく
    t = t.replace(/本人/g, '');
    var P = protect(t);
    t = P.text;
    // PDFなどの文章の「利用者名 山田 太郎」「家族氏名 山田 花子」から名前を読み取る（本文の名前も伏せるため）
    var NAME_LBL = '利用者名|利用者氏名|被保険者氏名|氏名|お名前';
    var FAM_LBL = '家族氏名|家族名|緊急連絡先氏名|連絡先氏名|主介護者|キーパーソン|介護者氏名';
    var SEP = '(?:[ 　]*[:：｜][ 　]*|[ 　]+)';
    [NAME_LBL, FAM_LBL].forEach(function (lbl) {
      var re = new RegExp('(?:^|[\\s｜】])(?:' + lbl + ')' + SEP + '([一-龥々]{1,5}[ 　]?[一-龥々ぁ-んァ-ヶー]{1,5})(?=[ 　]*(?:様|殿|さん)?(?:[ 　（(]|｜|\\n|$))', 'g'), m;
      while ((m = re.exec(t))) {
        var s = m[1].replace(/[ 　]+/g, ' ').trim();
        if (s.indexOf(' ') < 0) { var sm = s.match(new RegExp('^(' + escList(SURNAMES.filter(function (x) { return x.length >= 2; })) + ')(.+)$')); if (sm) s = sm[1] + ' ' + sm[2]; }
        if (!badTerm(s) && KIN.indexOf(s) < 0 && JOBS.indexOf(s) < 0 && names.indexOf(s) < 0) names.push(s);
      }
    });
    // 見出しのすぐ後ろの値をまるごと伏せる（例：住所 ｜ 大分県… → 住所 ｜ （伏せ字））
    var VAL_LBL = '利用者名|利用者氏名|被保険者氏名|氏名|お名前|フリガナ|ふりがな|カナ氏名|生年月日|現住所|住所|電話番号|携帯電話|携帯番号|TEL|Tel|FAX|連絡先|緊急連絡先|被保険者番号|保険者番号|個人番号|マイナンバー|メールアドレス|E-mail|Email|' + FAM_LBL;
    var NEXT_LBL = VAL_LBL + '|性別|年齢|要介護度|要介護状態区分|認定有効期間|認定日|担当者|事業所名|作成日|作成者|計画作成者';
    t = t.replace(new RegExp('(^|[\\n｜】]|[ 　])((?:' + VAL_LBL + ')' + SEP + ')([^｜\\n]*?)(?=[ 　]*(?:｜|\\n|$)|[ 　]+(?:' + NEXT_LBL + ')(?:[ 　:：｜]))', 'g'), function (all, pre, lbl, val) {
      var v = val.trim();
      if (!v || /^[（(](伏せ字|電話番号|郵便番号|生年月日|番号|住所|メール)[）)]$/.test(v)) return all;
      count('見出しの後ろ', 1);
      return pre + lbl + (/住所/.test(lbl) ? '（住所）' : '（伏せ字）');
    });
    // 利用者の氏名（フルネーム → 本人、名字・名前だけ → ○○）。2人目以降（家族など）のフルネームは ○○
    var primary = names[0];
    memo.names.concat(sessionNames).forEach(function (s) {
      s = s.normalize('NFKC').replace(/(様|さん|殿)\s*$/, '').replace(/[ 　]+/g, ' ').trim();
      if (s && names.indexOf(s) < 0) names.push(s);
    });
    names.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
      var full = n.split(' ').map(escRe).join('[ \\u3000]*');
      var rep = n === primary ? '本人' : '○○';
      t = t.replace(new RegExp(full, 'g'), function () { count(n === primary ? '利用者の氏名' : '入力した名前', 1); return rep; });
    });
    // 名字＋名前の形の名前を自動で見つける（例：佐藤和子、田中 一郎）
    var extraSur = names.map(function (n) { return n.split(' ')[0]; }).filter(function (s) { return /^[一-龥々]+$/.test(s); });
    var surAll = escList(SURNAMES.concat(extraSur));
    var surLong = escList(SURNAMES.concat(extraSur).filter(function (s) { return s.length >= 2; }));
    var primaryKey = primary ? primary.replace(/[ 　]/g, '') : '';
    var nameRep = function (sur, given) {
      if ((sur + given) === primaryKey) { count('利用者の氏名', 1); return '本人'; }
      count('名字と名前', 1); return '○○';
    };
    var notGiven = function (g) {
      return /[院局科町市区村郡県駅店所館校社署課係部長生師員医薬寺宮橋線通団地城山川池湖島園公棟階室港湾台丘坂浦岬苑荘舎庁器具品物費料代金額量数率法式型類]$/.test(g) || /^[市区町村郡県都府道駅港病医店]/.test(g) || TITLE.indexOf(g) >= 0 ||
        JOBS.some(function (j) { return g.indexOf(j) === 0; });
    };
    t = t.replace(new RegExp('(' + surAll + ')[ \\u3000]+([一-龥々]{1,3})(?![一-龥々])', 'g'), function (all, s, g) { return notGiven(g) ? all : nameRep(s, g); });
    t = t.replace(new RegExp('(' + surLong + ')[ \\u3000]+([ァ-ヶー]{2,5})(?![ァ-ヶー])', 'g'), function (all, s, g) {
      return JOBS.indexOf(g) >= 0 || isStop(g) ? all : nameRep(s, g);
    });
    t = t.replace(new RegExp('(' + surLong + ')[ \\u3000]+([ぁ-ん]{2,4})', 'g'), function (all, s, g) {
      var tail = '';
      if (g.length > 2 && /[はがをにのともへでや]$/.test(g)) { tail = g.slice(-1); g = g.slice(0, -1); }
      return nameRep(s, g) + tail;
    });
    t = t.replace(new RegExp('(' + surLong + ')([一-龥々]{1,3})(?![一-龥々])', 'g'), function (all, s, g) { return notGiven(g) ? all : nameRep(s, g); });
    // 続柄のすぐ後ろの名前（例：妻 和子、長女の由美が）
    t = t.replace(new RegExp('(内縁の妻|内縁の夫|祖母|祖父|叔母|叔父|伯母|伯父|義母|義父|義姉|義兄|義妹|義弟|長女|次女|三女|長男|次男|三男|息子|妻|夫|娘|孫|嫁|婿|姉|兄|弟|妹|母|父|甥|姪)(の|・|[ 　])?([一-龥々]{1,2}[' + NAME_END + '])(?![一-龥々])', 'g'), function (all, rel, sep, nm) {
      if (NOTNAME.indexOf(nm) >= 0) return all;
      count('続柄の後ろの名前', 1);
      return rel + (sep || '') + '○○';
    });
    // 役職の前後の名前（例：田中施設長、山田サ責、サ責 西園寺より、相談員の佐藤）
    t = t.replace(new RegExp('(' + surLong + ')([一-龥々]{0,3}?)([ 　・]?)(' + JOB_RE + ')', 'g'), function (all, s, g, sp, job) {
      count('役職の前後の名前', 1);
      if (g && isStop(g)) return '○○' + g + sp + job;
      return '○○' + sp + job;
    });
    t = t.replace(new RegExp('(^|[^一-龥々ァ-ヶーA-Za-z○])([一-龥々]{2,4}?|[ァ-ヶー]{2,6}?)([ 　・]?)(' + JOB_RE + ')', 'g'), function (all, pre, n, sp, job) {
      if (isStop(n) || NOTNAME.indexOf(n) >= 0 || JOBS.indexOf(n) >= 0) return all;
      count('役職の前後の名前', 1);
      return pre + '○○' + sp + job;
    });
    t = t.replace(new RegExp('(' + JOB_RE + ')((?:[ 　・:：]|の)?)(' + surLong + ')([一-龥々]{0,2})(?![一-龥々])', 'g'), function (all, job, sp, s, g) {
      count('役職の前後の名前', 1);
      return job + sp + '○○' + (g && (isStop(g) || (g.length >= 2 && notGiven(g))) ? g : '');
    });
    t = t.replace(new RegExp('(' + JOB_RE + ')((?:[ 　・:：]|の)?)([一-龥々]{2,4})(?=さん|様|氏|より|から)', 'g'), function (all, job, sp, n) {
      if (isStop(n) || NOTNAME.indexOf(n) >= 0) return all;
      count('役職の前後の名前', 1);
      return job + sp + '○○';
    });
    t = t.replace(new RegExp('(' + JOB_RE + ')([ 　・:：]|の)([ァ-ヶー]{2,6})(?=さん|様|氏|より|から|が|は|に|へ|と|、|。|\\s|$)', 'g'), function (all, job, sp, n) {
      if (isStop(n) || JOBS.indexOf(n) >= 0) return all;
      count('役職の前後の名前', 1);
      return job + sp + '○○';
    });
    // 名前の、名字だけ・名前だけ → ○○
    names.forEach(function (n) {
      n.split(' ').forEach(function (p) {
        if (p.length < 2) return;
        t = t.replace(new RegExp(escRe(p), 'g'), function () { count('利用者の氏名', 1); return '○○'; });
      });
    });
    // 名前の読み（例：（サトウ イチロウ））
    t = t.replace(/[（(][ァ-ヶー]{2,6}[ 　]+[ァ-ヶー]{2,6}[)）]/g, function () { count('名前の読み', 1); return ''; });
    t = t.replace(/(本人|○○)[ 　]*[（(][ァ-ヶー･・ 　]+[)）]/g, function (all, w) { count('名前の読み', 1); return w; });
    // 〇〇さん・〇〇様（続柄・役職は残す）
    var PREFIX = KIN.concat(JOBS).sort(function (a, b) { return b.length - a.length; });
    t = t.replace(/([一-龥々ァ-ヶー]{1,8})(さん|様|氏(?!名)|ちゃん|くん|君|先生|医師)/g, function (all, w, hon) {
      if (KIN.indexOf(w) >= 0 || ROLE.indexOf(w) >= 0 || JOBS.indexOf(w) >= 0 || w === '○○' || w === '本人' || isStop(w)) return all;
      if (JOBS.some(function (j) { return w.length > j.length && w.slice(-j.length) === j; })) return all;
      for (var i = 0; i < PREFIX.length; i++) {
        if (w.indexOf(PREFIX[i]) === 0 && w.length > PREFIX[i].length) { count('〇〇さん・〇〇様', 1); return PREFIX[i] + '○○' + hon; }
      }
      count('〇〇さん・〇〇様', 1);
      return '○○' + hon;
    });
    // ひらがなの名前＋さん（例：はなこさん）。「おばあちゃん」などは残す
    t = t.replace(/(^|[^ぁ-ん])([ぁ-ん]{2,6})(さん|ちゃん|くん|様)/g, function (all, pre, w, hon) {
      var lead = '';
      if (w.length > 2 && /[一-龥々ァ-ヶー]/.test(pre) && /^[のはがをにともへでや]/.test(w)) { lead = w.charAt(0); w = w.slice(1); }
      if (w.length < 2 || KANA_NOT.indexOf(w) >= 0 || /^(お|ご)/.test(w) && w.length <= 3) return all;
      count('〇〇さん・〇〇様', 1);
      return pre + lead + '○○' + hon;
    });
    // カタカナの名前（例：ヤマダ タロウ）。「ポータブル トイレ」などの言葉は残す
    t = t.replace(/(^|[^ァ-ヶー])([ァ-ヶー]{2,7})[ 　]([ァ-ヶー]{2,7})(?![ァ-ヶー])/g, function (all, pre, a, b) {
      if (KATA_OK.indexOf(a) >= 0 || KATA_OK.indexOf(b) >= 0 || JOBS.indexOf(a) >= 0 || JOBS.indexOf(b) >= 0 || isStop(a) || isStop(b)) return all;
      count('カタカナの名前', 1);
      return pre + '○○';
    });
    // 「○○さん」の前に空白で離れて残った名字（例：西園寺 和夫さん → 西園寺 ○○さん、ヤマダ タロウさん）
    t = t.replace(/(^|[^一-龥々ァ-ヶー])([一-龥々]{3,4}|[ァ-ヶー]{2,6})[ 　]+○○(?=さん|様|氏|ちゃん|くん|君|先生|$|[^一-龥々ァ-ヶー])/g, function (all, pre, w) {
      if (isStop(w) || KIN.indexOf(w) >= 0 || JOBS.indexOf(w) >= 0 || NOTNAME.indexOf(w) >= 0) return all;
      count('〇〇さん・〇〇様', 1);
      return pre + '○○';
    });
    // メールアドレス
    t = t.replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, function () { count('メールアドレス', 1); return '（メール）'; });
    // 電話番号（0から始まる10〜11けた。区切りが「-」「ー」「空白」「( )」でも見つける）
    t = t.replace(/(?:\+81[\s\-]?)?\(?0\d{0,4}\)?(?:[\s\-‐ー−()]?\d){8,14}/g, function (all) {
      var d = all.replace(/\D/g, '').replace(/^81/, '0');
      if (d.charAt(0) !== '0' || d.length < 10) return all;
      var want = /^0[5789]0/.test(d) ? 11 : 10, n = 0, i = 0;
      for (; i < all.length; i++) { if (/\d/.test(all.charAt(i))) { n++; if (n === want) break; } }
      count('電話番号', 1);
      return '（電話番号）' + all.slice(i + 1);
    });
    t = t.replace(/〒\s*\d{3}[-－ー]?\d{4}|(^|[^0-9０-９\-－])\d{3}[-－]\d{4}(?![0-9０-９\-－])/g, function (all, pre) { count('郵便番号', 1); return (pre || '') + '（郵便番号）'; });
    t = t.replace(/(明治|大正|昭和|平成|令和|[12]\d{3})\s*\d{1,2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日\s*(生まれ|生)/g, function () { count('生年月日', 1); return '（生年月日）'; });
    t = t.replace(/[0-9０-９]{8,}/g, function () { count('番号', 1); return '（番号）'; });
    // 住所（番地まであるもの）
    t = t.replace(/(東京都|北海道|京都府|大阪府|[一-龥]{2,3}県)?[一-龥ァ-ヶ]{1,7}[市区町村郡][一-龥ァ-ヶぁ-ん]{0,10}[0-9０-９一二三四五六七八九十]+(丁目|番地|番|号|[-－])[0-9０-９\-－ー番号]*/g,
      function () { count('住所', 1); return '（住所）'; });
    // 住所（番地のないもの。例：大分県佐伯市、横浜市青葉区、佐伯市に住む）
    t = t.replace(new RegExp('(?:' + PREF + ')(?:[一-龥ヶ]{1,6}?[市郡])?(?:[一-龥ヶ]{1,5}?[区町村])?', 'g'), function () { count('住所', 1); return '（住所）'; });
    t = t.replace(/[一-龥ヶ]{1,5}市[一-龥ヶ]{1,4}区(?![分別切間域画内長議])|[一-龥ヶ]{1,4}郡[一-龥ヶ]{1,4}[町村](?![内長議会])|[一-龥ヶ]{1,5}市[一-龥ヶ]{1,5}町(?![内長議会])/g, function () { count('住所', 1); return '（住所）'; });
    t = t.replace(/([一-龥ヶ]{2,5}[市区町村])(?=在住|に住|に在住|へ転居|に転居|から転居|に引っ越|へ引っ越|に引越|へ引越|出身|の自宅|の実家)/g, function (all) {
      if (SURNAMES.indexOf(all) >= 0 || /^(地区|市区|学区|同市|同町|同区|同村|当市|隣町|隣市|市町村|区市町村)$/.test(all)) return all;
      count('住所', 1); return '（住所）';
    });
    // 住所の続き（町名・番地・建物名・部屋番号）もまとめて伏せる
    // 県のない「佐伯市 鶴岡町前 1丁目…」のように、市町村のあとに空白をはさんで町名や番地が続くもの
    t = t.replace(/([一-龥ヶ]{1,5}[市区町村郡])(?=[ 　]+[一-龥々ヶァ-ヶー0-9０-９]{0,12}(?:前|町|丁目|番地|番|号|[0-9]))/g, function (all) {
      if (/^(地区|市区|学区|同市|同町|当市|市町村)$/.test(all)) return all;
      count('住所', 1); return '（住所）';
    });
    // （例：佐伯市 鶴岡町前 1丁目 2番3号 有料老人ホームさくら 201号 → すべて（住所））
    // 建物名＋部屋番号（例：有料老人ホームあおぞら 101号室）は、住所の近くでなくても伏せる
    t = t.replace(/[一-龥々ヶァ-ヶーA-Za-z0-9・-]{0,12}(?:有料老人ホーム|老人ホーム|グループホーム|サービス付き高齢者向け住宅|サ高住|マンション|アパート|ハイツ|コーポ|レジデンス|ヴィラ|メゾン|荘|寮|団地)[一-龥々ヶァ-ヶーぁ-んA-Za-z0-9・-]{0,15}?[ 　]?[0-9◯〇○]{1,5}(?:[\-‐ー－][0-9]{1,4})?(?:号室|号棟|号)/g, function () { count('住所', 1); return '（住所）'; });
    var PLACE_OK = /[0-9]|丁目|番地|番|号|大字|字|(前|町|丁|通|通り|台|丘|団地|地区|区|村|郡|浦|島|新田)$/;
    for (var k = 0; k < 8; k++) {
      var before = t;
      t = t.replace(/（住所）([ 　]?|[ 　]*\n[ 　]*)([^\s｜、。，,（）()「」]{1,40})/g, function (all, sp, g) {
        var nl = sp.indexOf('\n') >= 0;
        if (/^(在住|出身|方面|に|で|へ|から|まで|を|が|は|の|と|より|要介護|要支援|介護|認定|電話|TEL|Tel|FAX|携帯)/.test(g)) return all;
        // 住所のすぐ後ろの施設名は、事業所の一覧にあっても住所の一部として伏せる
        var ph = g.match(/^[-]/);
        if (ph) { count('住所', 1); return '（住所）' + g.slice(ph[0].length); }
        // 次の行に続くときは、建物名か「〇丁目」「〇番」「〇号」のときだけ続ける
        var b = g.match(/^[一-龥々ヶァ-ヶーぁ-んA-Za-z0-9・]{0,12}?(?:有料老人ホーム|老人ホーム|グループホーム|ホーム|マンション|アパート|ハイツ|コーポ|レジデンス|ハウス|ヴィラ|メゾン|パレス|コート|荘|寮|ビル|団地|棟|号室|階)/);
        if (b && b[0]) {
          // 建物名の後ろ（「はなみずき」など）も続けて伏せる。「に入居」「で生活」などが来たらそこで止める
          var tail = g.slice(b[0].length), cut = tail.search(/(に|で|へ|を|が|から|まで|より|は)(入|住|滞|在|転|通|泊|移|戻|帰|行|来|生|暮|過|い|お|あ|す)/);
          if (cut >= 0) tail = tail.slice(0, cut);
          else if (/^(に|で|へ|を|が|から|まで|より|は|の|と)(?=[一-龥々]|$)/.test(tail)) tail = '';
          count('住所', 1); return '（住所）' + g.slice(b[0].length + tail.length);
        }
        var p = g.match(/^[一-龥々ヶァ-ヶーA-Za-z0-9\-‐ー－・]+/);
        if (nl && !(p && /丁目|番地|番|号/.test(p[0]))) return all;
        if (p && PLACE_OK.test(p[0]) && (/丁目|番|号/.test(p[0]) || !(/^(週|月|毎|朝|昼|夕|夜|約)/.test(p[0]) || /(回|時|分|歳|才|年|月|日|%|kg|cm|度|錠|mg|ml)$/.test(p[0])))) { count('住所', 1); return '（住所）' + g.slice(p[0].length); }
        return all;
      });
      if (t === before) break;
    }
    t = t.replace(/（住所）(?:[ 　]*（住所）)+/g, '（住所）');
    // 覚えている言葉・入れた言葉
    userWords().filter(function (w) { return !badTerm(w); }).sort(function (a, b) { return b.length - a.length; }).forEach(function (w) {
      t = t.replace(new RegExp(escRe(w), 'g'), function () { count('覚えている言葉', 1); return '（伏せ字）'; });
    });
    t = P.back(t);
    // 取っておいた「本人」を戻し、その場所を覚えておく（色を付けないため）
    plainHonnin = [];
    var out = '', i0 = 0, k;
    while ((k = t.indexOf('', i0)) >= 0) { out += t.slice(i0, k); plainHonnin.push(out.length); out += '本人'; i0 = k + 1; }
    return out + t.slice(i0);
  }
  var plainHonnin = [];

  // ---- 名前が残っていそうな所（黄色）を探す。事業所名・病院名は探さない ----
  var FACILITY_END = /(病院|医院|クリニック|診療所|薬局|苑|荘|園|ホーム|センター|ステーション|事業所|内科|外科|歯科)$/;
  function findCands(text) {
    var P = protect(text), t = P.text, out = [], m;
    function add(s) {
      s = (s || '').trim();
      if (s.length < 2 || out.indexOf(s) >= 0 || /本人|○○|（|[-]/.test(s) || FACILITY_END.test(s) || isStop(s)) return;
      out.push(s);
    }
    var re1 = new RegExp('(^|[^一-龥々])([一-龥々]{1,4})[ 　]([一-龥々]{1,3}[' + NAME_END + '])(?![一-龥々])', 'g');
    while ((m = re1.exec(t))) { if (NOTNAME.indexOf(m[3]) < 0 && !isStop(m[2]) && !isStop(m[3])) add(m[2] + ' ' + m[3]); }
    var re2 = /(^|[^一-龥々])([一-龥々]{3,5})(?![一-龥々])/g;
    while ((m = re2.exec(t))) {
      var w = m[2];
      if (!/[子郎夫美江恵枝雄彦也太蔵吉治朗輔乃奈香里佳穂樹翔輝]$/.test(w)) continue;
      if (NOTNAME.some(function (n) { return n.length >= 2 && w.slice(-n.length) === n; }) || isStop(w)) continue;
      add(w);
    }
    var re3 = /([ァ-ヶー]{2,8})[ 　]([ァ-ヶー]{2,8})/g;
    while ((m = re3.exec(t))) { if (!isStop(m[1]) && !isStop(m[2]) && JOBS.indexOf(m[1]) < 0 && JOBS.indexOf(m[2]) < 0) add(m[1] + ' ' + m[2]); }
    var re4 = new RegExp('(^|[^一-龥々ァ-ヶー○])([一-龥々]{2,4}?)[ 　]?(?:' + JOB_RE + ')', 'g');
    while ((m = re4.exec(t))) { if (!isStop(m[2]) && NOTNAME.indexOf(m[2]) < 0 && JOBS.indexOf(m[2]) < 0) add(m[2]); }
    var re5 = new RegExp('(?:' + JOB_RE + ')(?:[ 　・:：]|の)?([一-龥々]{2,4})(?![一-龥々])', 'g');
    while ((m = re5.exec(t))) { if (!isStop(m[1]) && NOTNAME.indexOf(m[1]) < 0 && JOBS.indexOf(m[1]) < 0 && !/^(より|から)/.test(m[1])) add(m[1]); }
    var re6 = /(^|[^一-龥々])([一-龥々]{2})[ 　]+○○/g;
    while ((m = re6.exec(t))) { if (!isStop(m[2]) && KIN.indexOf(m[2]) < 0 && NOTNAME.indexOf(m[2]) < 0) add(m[2]); }
    return out.slice(0, 20);
  }

  // ================= 確認の枠に色を付ける =================
  var MARK_SRC = '（伏せ字）|（電話番号）|（郵便番号）|（生年月日）|（番号）|（住所）|（メール）|本人|○○';
  var MARK_ONLY = new RegExp('^(?:' + MARK_SRC + ')$');
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  var lastCands = [], maskedText = '';
  function paintMarks() {
    var text = preview.value;
    lastCands = findCands(text);
    var src = MARK_SRC + (lastCands.length ? '|' + lastCands.slice().sort(function (a, b) { return b.length - a.length; }).map(escRe).join('|') : '');
    var re = new RegExp(src, 'g'), html = '', last = 0, m;
    // もともと文章にあった「本人」には色を付けない（手で直したあとは、どれが元の「本人」か分からないので付けない）
    var same = text === maskedText;
    while ((m = re.exec(text))) {
      if (!m[0]) { re.lastIndex++; continue; }
      if (m[0] === '本人' && (!same || plainHonnin.indexOf(m.index) >= 0)) continue;
      html += esc(text.slice(last, m.index));
      html += '<span style="all:unset;' + (MARK_ONLY.test(m[0]) ? BLUE_MARK : YEL_MARK) + 'color:transparent;">' + esc(m[0]) + '</span>';
      last = re.lastIndex;
    }
    html += esc(text.slice(last));
    backdrop.innerHTML = html + '\n ';
    var sb = preview.offsetWidth - preview.clientWidth - 2;
    backdrop.style.paddingRight = (12 + Math.max(0, sb)) + 'px';
    backdrop.scrollTop = preview.scrollTop;
    renderCands();
  }
  preview.addEventListener('input', paintMarks);
  preview.addEventListener('scroll', function () { backdrop.scrollTop = preview.scrollTop; });
  preview.addEventListener('mouseup', function () { backdrop.scrollTop = preview.scrollTop; });

  function chip(text, bgc, onclick, title) {
    var c = el('button', 'display:inline-flex;align-items:center;gap:4px;border:0;border-radius:980px;padding:3px 10px;margin:0 4px 4px 0;font:inherit;font-size:12.5px;cursor:pointer;color:#1d1d1f;background:' + bgc + ';', text);
    if (title) c.title = title;
    c.onclick = onclick;
    return c;
  }
  function renderCands() {
    candBox.textContent = '';
    yellowNote.style.display = lastCands.length ? '' : 'none';
    if (!lastCands.length) return;
    candBox.appendChild(el('div', SUB + 'margin-bottom:4px;', '名前が残っていそうな言葉（押すと伏せます）'));
    lastCands.forEach(function (s) {
      candBox.appendChild(chip(s + ' ＋', 'rgba(255,204,0,.42)', function () { addTerms([s]); }, '「' + s + '」を伏せて、このパソコンで覚えます'));
    });
  }
  function renderMemo() {
    memoBox.textContent = '';
    var all = memo.names.map(function (s) { return { s: s, k: 'names' }; }).concat(memo.words.map(function (s) { return { s: s, k: 'words' }; }));
    if (!all.length) return;
    all.sort(function (a, b) { return (justLearned.indexOf(b.s) >= 0) - (justLearned.indexOf(a.s) >= 0); });
    var box = el('details', 'background:#f5f5f7;border-radius:12px;padding:8px 10px;');
    if (justLearned.length) box.open = true;
    var sm = el('summary', SUB + 'cursor:pointer;', 'このパソコンで覚えた言葉（' + all.length + '）次から最初から伏せます');
    box.appendChild(sm);
    var wrap = el('div', 'margin-top:6px;');
    all.forEach(function (x) {
      var isNew = justLearned.indexOf(x.s) >= 0;
      var c = el('span', 'display:inline-flex;align-items:center;gap:2px;background:#fff;border-radius:980px;padding:2px 4px 2px 10px;margin:0 4px 4px 0;font-size:12px;box-shadow:0 0 0 1px ' + (isNew ? 'rgba(0,113,227,.5)' : 'rgba(0,0,0,.08)') + ';', (isNew ? '新 ' : '') + x.s);
      var del = el('button', 'border:0;background:none;color:#86868b;cursor:pointer;font:inherit;font-size:11px;padding:0 4px;', '✕');
      del.title = '「' + x.s + '」を忘れる';
      del.onclick = function () {
        memo[x.k].splice(memo[x.k].indexOf(x.s), 1);
        [sessionNames, sessionWords].forEach(function (a) { var i = a.indexOf(x.s); if (i >= 0) a.splice(i, 1); });
        saveMemo();
        regenerate(true);
        msg.textContent = '「' + x.s + '」を忘れました。次から自動では伏せません。';
      };
      c.appendChild(del);
      wrap.appendChild(c);
    });
    box.appendChild(wrap);
    box.appendChild(el('div', 'font-size:11px;color:#86868b;', '覚えなくていいものは ✕ で外せます'));
    memoBox.appendChild(box);
  }

  // ---- 名前と、それ以外の言葉（病院名など）を分けて覚える ----
  function isNameLike(s) {
    return /[ 　]/.test(s) || /^[一-龥々ぁ-んァ-ヶー]{2,6}$/.test(s) && !/(病院|医院|クリニック|内科|外科|歯科|町|市|区|村|園|苑|荘|ホーム|センター|施設|事業所|ステーション)$/.test(s);
  }
  var rejected = [];
  function remember(s) {
    s = s.normalize('NFKC').replace(/[ 　]+/g, ' ').trim();
    if (!s) return;
    if (badTerm(s)) { if (rejected.indexOf(s) < 0) rejected.push(s); return; }
    var k = isNameLike(s) ? 'names' : 'words';
    if (memo.names.indexOf(s) < 0 && memo.words.indexOf(s) < 0) memo[k].push(s);
    var a = k === 'names' ? sessionNames : sessionWords;
    if (a.indexOf(s) < 0) a.push(s);
    if (justLearned.indexOf(s) < 0) justLearned.push(s);
  }
  function addTerms(list) {
    list = list.map(function (s) { return s.trim(); }).filter(function (s) { return s; });
    if (!list.length) return;
    learnManual();
    rejected = [];
    list.forEach(remember);
    saveMemo();
    regenerate(false);
    msg.textContent = rejected.length ? '「' + rejected.join('」「') + '」は伏せる言葉にできません。必要なら枠の中で直接書き換えてください。' : '伏せました。入れた言葉は、このパソコンで覚えます。';
  }

  // ---- 確認の枠の中で手で伏せた言葉を見つけて覚える ----
  function isMaskLike(s) {
    return /^[\s○〇●◯＊*×✕■□XxＸ（）()伏せ字]+$/.test(s) && /[○〇●◯＊*×✕■□XxＸ]|伏せ字/.test(s);
  }
  function learnManual() {
    var a = autoText, b = preview.value;
    if (!a || a === b) return [];
    var p = 0;
    while (p < a.length && p < b.length && a.charAt(p) === b.charAt(p)) p++;
    var s = 0;
    while (s < a.length - p && s < b.length - p && a.charAt(a.length - 1 - s) === b.charAt(b.length - 1 - s)) s++;
    var A = a.slice(p, a.length - s), B = b.slice(p, b.length - s), found = [];
    var n = A.length, m = B.length;
    if (!n || n * m > 4000000) return [];
    // 文字ごとの一致（LCS）で、消えた所と入った所の組を見つける
    var dp = new Uint16Array((n + 1) * (m + 1)), W = m + 1;
    for (var i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--)
      dp[i * W + j] = A.charAt(i) === B.charAt(j) ? dp[(i + 1) * W + j + 1] + 1 : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
    var x = 0, y = 0, del = '', ins = '';
    function flush() {
      var d = del.trim();
      if (d.length >= 2 && d.length <= 20 && !/[。、｜\n]/.test(d) && !MARK_ONLY.test(d) && !badTerm(d) && isMaskLike(ins)) found.push(d);
      del = ''; ins = '';
    }
    while (x < n || y < m) {
      if (x < n && y < m && A.charAt(x) === B.charAt(y)) { flush(); x++; y++; }
      else if (y < m && (x >= n || dp[x * W + y + 1] >= dp[(x + 1) * W + y])) { ins += B.charAt(y); y++; }
      else { del += A.charAt(x); x++; }
    }
    flush();
    found.forEach(remember);
    if (found.length) saveMemo();
    autoText = b;
    return found;
  }

  // ================= 画面の切り替え =================
  function setUnitPlace(where) { where.appendChild(unitWrap); }
  function showStart() {
    mode = 'start'; picking = true; sourceText = ''; autoText = ''; selected = []; hovered = null; paint();
    startArea.style.display = ''; resultArea.style.display = 'none';
    startArea.insertBefore(unitWrap, pasteBox);
    pasteBox.value = '';
    msg.textContent = 'コピーしたい所を押すか、文章を Ctrl + V で貼り付けてください';
    // 開いてすぐ Ctrl + V を押せば、この枠に貼り付けられるようにしておく
    try { pasteBox.focus({ preventScroll: true }); } catch (e) {}
  }
  function showResult() {
    startArea.style.display = 'none'; resultArea.style.display = '';
    doneBox.style.display = 'none'; againBtn.style.display = 'none';
    if (mode === 'pick') {
      countLbl.innerHTML = '';
      countLbl.appendChild(document.createTextNode('選んだ数 '));
      countLbl.appendChild(el('b', 'font-size:20px;color:#1d1d1f;margin:0 2px;', String(selected.length)));
      countLbl.appendChild(document.createTextNode(' か所'));
      setUnitPlace(unitSlot);
      resetBtn.textContent = '選び直す';
      msg.textContent = skippedRows
        ? '2表で *1 に○がないサービス（' + skippedRows + 'つ）は、はずしました。確かめたら「コピーして閉じる」を押してください'
        : 'ほかの所も押せます。確かめたら「コピーして閉じる」を押してください';
    } else {
      countLbl.textContent = '貼り付けた文章';
      resetBtn.textContent = 'やめる';
      msg.textContent = '伏せました。確かめたら「コピーして閉じる」を押してください';
    }
  }
  function regenerate(keepManual) {
    if (keepManual) learnManual();
    if (!sourceText) return;
    autoText = maskedText = mask(sourceText);
    preview.value = autoText;
    var total = Object.keys(counts).reduce(function (a, k) { return a + counts[k]; }, 0);
    totalLbl.textContent = total ? '自動で伏せた所 ' + total + 'か所' : '';
    totalLbl.title = Object.keys(counts).map(function (k) { return k + ' ' + counts[k] + 'か所'; }).join('\n');
    paintMarks();
    renderMemo();
  }
  function selectionChanged() {
    if (!selected.length) { learnManual(); showStart(); return; }
    learnManual();
    mode = 'pick';
    counts = {};
    sourceText = pickText();
    regenerate(false);
    showResult();
  }
  function pasted(txt) {
    learnManual();
    mode = 'paste'; selected = []; hovered = null; paint(); hideTag();
    sourceText = txt.replace(/\r\n/g, '\n');
    regenerate(false);
    showResult();
    preview.scrollTop = 0;
  }
  resetBtn.onclick = function () { learnManual(); showStart(); };
  againBtn.onclick = function () { learnManual(); justLearned = []; showStart(); };
  addBtn.onclick = function () {
    var more = addIn.value.split(/[、,，\/／\n]+/);
    addIn.value = '';
    addTerms(more);
  };
  addIn.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); addBtn.onclick(); } });

  copyBtn.onclick = function () {
    var learned = learnManual();
    var text = preview.value;
    // コピーしたら枠を閉じて、画面の上に「コピーしました」を少しだけ出す（× の押し忘れをなくすため）
    var done = function () {
      var note = '✓ コピーしました。使いたい所に貼り付けてください' + (learned.length ? '\n手で伏せた言葉を覚えました：' + learned.join('、') : '');
      window.__kpCopy.close();
      var toast = el('div', 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:90vw;background:#0a6b35;color:#fff;border-radius:14px;padding:12px 20px;font:600 15px/1.6 ' + FONT + ';box-shadow:0 10px 30px rgba(0,0,0,.25);white-space:pre-wrap;text-align:center;transition:opacity .4s;pointer-events:none;', note);
      (document.body || document.documentElement).appendChild(toast);
      setTimeout(function () { toast.style.opacity = '0'; }, learned.length ? 4000 : 2500);
      setTimeout(function () { toast.remove(); }, learned.length ? 4500 : 3000);
    };
    var fallback = function () { preview.focus(); preview.select(); try { if (document.execCommand('copy')) { done(); return; } } catch (e) {} msg.textContent = '文章を選んだ状態にしました。Ctrl + C でコピーしてください。'; };
    try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
  };

  window.__kpCopy = {
    close: function () {
      selected = []; hovered = null; picking = false; paint(); hideTag();
      allDocs.forEach(function (d) {
        d.removeEventListener('mousemove', onMove, true);
        d.removeEventListener('click', onClick, true);
        d.removeEventListener('keydown', onKey, true);
        d.removeEventListener('paste', onPasteEvt, true);
      });
      panel.remove();
      window.__kpCopy = null;
    },
    _mask: function (s) { return mask(s); },
    _cands: function (s) { return findCands(s); }
  };
  closeBtn.onclick = function () { window.__kpCopy.close(); };
  refreshUnit();
  showStart();
  if (startMode === 'paste') {
    if (initialText) pasted(initialText);
    else { msg.textContent = '文章を Ctrl + V で貼り付けてください'; pasteBox.focus(); }
  }
})();
