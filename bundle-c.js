window.SANDBOX_HARNESS = "<!doctype html>\n<html>\n<head>\n<meta charset=\"utf-8\">\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'; img-src 'none'; style-src 'unsafe-inline'\">\n<\/head>\n<body>\n<script>\n/* Runs inside a sandboxed, opaque-origin iframe: no page DOM, no storage, no network.\n   The learner's code runs in a Worker so an infinite loop can be terminated. */\nvar WORKER_SRC = `\nself.onmessage = function (e) {\n  var d = e.data, out = [], fn;\n  try {\n    fn = new Function(d.code + \"\\\\n;return typeof \" + d.entry + \" === 'function' ? \" + d.entry + \" : undefined;\")();\n  } catch (err) {\n    self.postMessage({ type: 'error', message: 'Your code threw while loading: ' + (err && err.message ? err.message : String(err)) });\n    return;\n  }\n  if (typeof fn !== 'function') {\n    self.postMessage({ type: 'error', message: 'No function named ' + d.entry + ' was found in your code.' });\n    return;\n  }\n  for (var i = 0; i < d.tests.length; i++) {\n    var t = d.tests[i];\n    try {\n      var got = fn.apply(null, t.args);\n      var ok = JSON.stringify(got) === JSON.stringify(t.expect);\n      out.push({ name: t.name, ok: ok, got: JSON.stringify(got), expect: JSON.stringify(t.expect) });\n    } catch (err) {\n      out.push({ name: t.name, ok: false, got: 'threw: ' + (err && err.message ? err.message : String(err)), expect: JSON.stringify(t.expect) });\n    }\n  }\n  self.postMessage({ type: 'done', results: out });\n};\n`;\n\nwindow.addEventListener('message', function (e) {\n  var d = e.data;\n  if (!d || d.type !== 'run') return;\n  var blob = new Blob([WORKER_SRC], { type: 'text/javascript' });\n  var url = URL.createObjectURL(blob);\n  var w = new Worker(url);\n  var finished = false;\n  var killer = setTimeout(function () {\n    if (finished) return;\n    finished = true;\n    try { w.terminate(); } catch (err) {}\n    parent.postMessage({ type: 'timeout', limit: d.timeout }, '*');\n  }, d.timeout);\n  w.onmessage = function (ev) {\n    if (finished) return;\n    finished = true;\n    clearTimeout(killer);\n    try { w.terminate(); } catch (err) {}\n    parent.postMessage(ev.data, '*');\n  };\n  w.onerror = function (err) {\n    if (finished) return;\n    finished = true;\n    clearTimeout(killer);\n    try { w.terminate(); } catch (e2) {}\n    parent.postMessage({ type: 'error', message: 'Runtime error: ' + (err && err.message ? err.message : 'unknown') }, '*');\n  };\n  w.postMessage({ code: d.code, entry: d.entry, tests: d.tests });\n});\n<\/script>\n<\/body>\n<\/html>\n";
/* Page side of the practice runner: hands code to a sandboxed, opaque-origin iframe
   and waits for a verdict. The learner's code never runs in this page. */
(function (g) {
  var harness = g.SANDBOX_HARNESS || '';

  function run(opts) {
    return new Promise(function (resolve) {
      var timeout = opts.timeout || 3000;
      var frame = document.createElement('iframe');
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.setAttribute('title', 'code sandbox');
      frame.style.cssText = 'position:absolute;width:0;height:0;border:0;left:-9999px;top:0';
      var settled = false;
      var watchdog = null;

      function finish(res) {
        if (settled) return;
        settled = true;
        try { clearTimeout(watchdog); } catch (e) {}
        try { window.removeEventListener('message', onMsg); } catch (e) {}
        try { frame.remove(); } catch (e) {}
        resolve(res);
      }
      function onMsg(ev) {
        if (ev.source !== frame.contentWindow) return;
        var d = ev.data || {};
        if (d.type === 'done') finish({ status: 'done', results: d.results || [] });
        else if (d.type === 'timeout') finish({ status: 'timeout', limit: timeout });
        else if (d.type === 'error') finish({ status: 'error', message: d.message || 'error' });
      }

      window.addEventListener('message', onMsg);
      watchdog = setTimeout(function () { finish({ status: 'killed' }); }, timeout + 3000);
      frame.srcdoc = harness;
      frame.onload = function () {
        try {
          frame.contentWindow.postMessage({ type: 'run', code: String(opts.code || ''), entry: opts.entry, tests: opts.tests || [], timeout: timeout }, '*');
        } catch (e) {
          finish({ status: 'error', message: 'sandbox could not start' });
        }
      };
      document.body.appendChild(frame);
    });
  }

  g.Runner = { run: run };
})(window);

/* Course app: dashboard, day practice with sandboxed runner, unit checkpoints. */
(function () {
  var META = window.COURSE_UNIT_META || [];
  var RAW = window.COURSE_DAYS || [];
  var LS = 'node-course-v2';
  var DAYS = [];
  var U = [];
  /* Day numbers come from array position, never from the data: moving a day in
     data/days.js renumbers it and leaves its exercise, tests and saved progress
     alone, because progress is keyed by the day's stable id. */
  (function buildUnits() {
    var byUnit = {};
    META.forEach(function (m) {
      var u = { n: m.n, ar: m.ar, en: m.en, canAr: m.canAr, canEn: m.canEn, days: [] };
      U.push(u); byUnit[m.n] = u;
    });
    RAW.forEach(function (d, i) {
      var u = byUnit[d.unit];
      if (!u) return;
      d.d = i + 1;
      d.key = d.id || ('day-' + d.d);
      DAYS.push(d);
      u.days.push(d);
      d.unit = u;
    });
    U = U.filter(function (u) { return u.days.length > 0; });
  })();
  var TOTAL = DAYS.length;

  var S = load();
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(LS));
      if (s && s.done) { s.units = s.units || {}; s.code = s.code || {}; return s; }
    } catch (e) {}
    return { done: {}, units: {}, code: {}, startDay: 1, target: '', started: false };
  }
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function toAr(n) { return String(n).replace(/[0-9]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'[Number(c)]; }); }
  function num(n) { return '<span class="num" dir="ltr">' + toAr(n) + '</span>'; }
  function pair(a, b) { return '<span class="num" dir="ltr">' + toAr(a) + '/' + toAr(b) + '</span>'; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function dayByN(n) { for (var i = 0; i < DAYS.length; i++) if (DAYS[i].d === n) return DAYS[i]; return null; }

  function doneCount() {
    var n = 0;
    for (var i = 0; i < DAYS.length; i++) if (S.done[DAYS[i].key]) n++;
    return n;
  }
  function nextDay() {
    for (var i = 0; i < DAYS.length; i++) if (!S.done[DAYS[i].key]) return DAYS[i];
    return null;
  }
  function streak() {
    var dates = {};
    DAYS.forEach(function (d) { var v = S.done[d.key]; if (v) dates[v] = 1; });
    var n = 0, d = new Date();
    if (!dates[today()]) d.setDate(d.getDate() - 1);
    while (true) {
      var key = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      if (!dates[key]) break;
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }
  function unitState(n) {
    if (!S.units[n]) S.units[n] = { best: 0, passed: false };
    return S.units[n];
  }
  function unitUnlocked(u) {
    if (u.n === 1) return true;
    if (unitState(u.n - 1).passed) return true;
    return u.days[0].d <= (S.startDay || 1);
  }
  function dayUnlocked(d) {
    return unitUnlocked(d.unit) || d.d <= (S.startDay || 1);
  }
  function daysToTarget() {
    if (!S.target) return null;
    var t = new Date(S.target + 'T23:59:59');
    var left = Math.ceil((t - new Date()) / 86400000);
    var remaining = TOTAL - doneCount();
    return { left: left, remaining: remaining, perDay: left > 0 ? Math.ceil(remaining / left) : remaining };
  }

  var app = document.getElementById('app');
  var view = { name: 'home' };

  function go(name, opts) {
    view = { name: name };
    if (opts) for (var k in opts) view[k] = opts[k];
    try {
      var h = name === 'day' && view.n ? '#d' + view.n : (name === 'ck' && view.n ? '#u' + view.n : '');
      if (h && location.hash !== h) history.replaceState(null, '', h);
    } catch (e) {}
    render();
  }
  /* A day is addressable: #d25 opens day 25, #u7 opens unit 7's checkpoint. */
  function fromHash() {
    var m = /^#d(\d+)$/.exec(location.hash || '');
    if (m && dayByN(Number(m[1]))) { view = { name: 'day', n: Number(m[1]) }; return; }
    m = /^#u(\d+)$/.exec(location.hash || '');
    if (m) { view = { name: 'ck', n: Number(m[1]) }; }
  }
  fromHash();

  /* ---------------- home ---------------- */
  function homeView() {
    var nd = nextDay();
    var done = doneCount();
    var pct = Math.round((done / TOTAL) * 100);
    var st = streak();
    var t = daysToTarget();
    var curUnitN = nd ? nd.unit.n : U.length;

    var paceStat = t
      ? '<div class="mini"><b>' + num(t.perDay) + '</b><small>يوم/يوم مطلوب</small></div>'
      : '<div class="mini"><b>—</b><small>من غير تاريخ خلاص</small></div>';

    var head;
    if (nd) {
      head = '<div class="chips">' +
          '<span class="chip on">النهارده · يوم ' + toAr(nd.d) + '</span>' +
          '<span class="chip">وحدة ' + toAr(curUnitN) + ' من ' + toAr(U.length) + '</span>' +
          '<span class="chip">' + toAr(nd.unit.days.length) + ' أيام في الوحدة</span>' +
        '</div>' +
        '<h1>' + esc(nd.tAr) + '</h1>' +
        '<div class="themeEn">' + esc(nd.tEn) + '</div>' +
        '<div class="dayline">' + esc(nd.unit.ar) + ' · ' + toAr(nd.quiz.length) + ' أسئلة و' + toAr(nd.task.tests.length) + ' حالات اختبار في اليوم ده</div>' +
        '<div class="row heroCtas">' +
          '<button class="btn primary" id="startToday">ابدأ تمرين النهارده</button>' +
          '<a class="btn ghost small" href="https://mnashat2508-prog.github.io/node-diagnostic/" target="_blank" rel="noopener">الاختبار التشخيصي</a>' +
        '</div>' +
        (done === 0
          ? '<p class="startnote">أول مرة هنا؟ الاختبار التشخيصي بيحدد تبدأ من أنهي يوم. لو مش عايز، ابدأ من يوم ١ على طول — التمرين بيتصحح لوحده في المتصفح.</p>'
          : '');
    } else {
      head = '<div class="chips"><span class="chip on">المسار كامل</span><span class="chip">' + num(TOTAL) + ' يوم</span></div>' +
        '<h1>خلّصت المسار كله</h1>' +
        '<div class="themeEn">' + TOTAL + ' / ' + TOTAL + ' days</div>' +
        '<div class="dayline">ارجع لأي يوم عايز تراجعه، أو غيّر بدايتك من إعدادات المسار تحت.</div>' +
        '<div class="row heroCtas"><button class="btn primary" data-day="1">راجع من يوم ١</button></div>';
    }

    var unitsPanel = '<div class="panel">' +
      '<div class="panelhead"><h2>الوحدات</h2><span class="sub">' + num(U.length) + ' وحدات · ' + num(TOTAL) + ' يوم</span></div>' +
      '<div class="units">' + U.map(function (u, i) {
        var locked = !unitUnlocked(u);
        var us = unitState(u.n);
        var udone = u.days.filter(function (d) { return S.done[d.key]; }).length;
        var upct = Math.round((udone / u.days.length) * 100);
        return '<div class="unitcard' + (locked ? ' locked' : '') + (us.passed ? ' passed' : '') + '" style="--i:' + i + '">' +
          '<div class="uhead">' +
            '<div class="unum">' + toAr(u.n) + '</div>' +
            '<div class="ut"><div class="ut-en">' + esc(u.en) + '</div><div class="ut-ar">' + esc(u.ar) + '</div></div>' +
            '<span class="ustamp">' + toAr(udone) + '/' + toAr(u.days.length) + '</span>' +
          '</div>' +
          '<div class="cando ucan">' + esc(u.canAr) + '</div>' +
          '<div class="days">' + u.days.map(function (d) {
            var cls = S.done[d.key] ? 'done' : (nd && nd.d === d.d ? 'now' : '');
            if (!dayUnlocked(d)) cls += ' locked';
            return '<button class="dchip ' + cls + '" data-day="' + d.d + '">' + toAr(d.d) + '</button>';
          }).join('') + '</div>' +
          '<div class="ubar"><i style="width:' + upct + '%"></i></div>' +
          '<div class="ufoot">' +
            (locked
              ? '<span class="stamp">مقفول · بعد الوحدة ' + toAr(u.n - 1) + '</span>'
              : (us.passed ? '<span class="stamp ok">الـ checkpoint عدّى</span>' : '<span class="stamp">checkpoint مطلوب</span>')) +
            (locked
              ? ''
              : '<button class="btn small ghost" data-ck="' + u.n + '">' + (us.passed ? 'أعد المحاولة' : 'اعمل الـ checkpoint') + '</button>') +
          '</div>' +
        '</div>';
      }).join('') + '</div>' +
    '</div>';

    var settingsPanel = '<div class="panel" id="settings">' +
      '<div class="panelhead"><h2>إعدادات المسار</h2><span class="sub">البداية وتاريخ الخلاص</span></div>' +
      '<div class="setgrid">' +
        '<label class="fieldlab">أبدأ من يوم<input type="number" min="1" max="' + TOTAL + '" id="startInput" value="' + (S.startDay || 1) + '"></label>' +
        '<label class="fieldlab">خلاص المسار بتاريخ<input type="date" id="targetInput" value="' + (S.target || '') + '"></label>' +
        '<button class="btn small primary" id="saveSettings">حفظ</button>' +
      '</div>' +
      '<p class="note small setnote">الاختبار التشخيصي بيوريك المواضيع اللي محتاجها. لو نتيجتك قوية في الأساسيات، ابدأ من يوم أعلى — الأيام اللي قبل بدايتك بتفضل مفتوحة للمراجعة.</p>' +
    '</div>';

    return '<section class="screen">' +
      '<div class="hero dash">' +
        '<div class="heroMain">' + head + '</div>' +
        '<div class="heroSide">' +
          '<div class="meterHead"><b dir="ltr">' + toAr(pct) + '٪</b><span>خلصت ' + pair(done, TOTAL) + ' يوم</span></div>' +
          '<div class="finishbar"><i style="width:' + pct + '%"></i></div>' +
          '<div class="statrow">' +
            '<div class="mini"><b>' + num(st) + '</b><small>ستريك</small></div>' +
            '<div class="mini"><b>' + pair(done, TOTAL) + '</b><small>مكتمل</small></div>' +
            '<div class="mini"><b>' + toAr(curUnitN) + '</b><small>الوحدة الحالية</small></div>' +
            paceStat +
          '</div>' +
          (t ? '' : '<button class="linkbtn" id="toSettings">حدد تاريخ الخلاص</button>') +
        '</div>' +
      '</div>' +
      unitsPanel +
      settingsPanel +
      '</section>';
  }

  /* ---------------- day ---------------- */
  function dayView(n) {
    var d = dayByN(n);
    if (!d) return homeView();
    var code = S.code[d.key] !== undefined ? S.code[d.key] : d.task.starter;
    var quizAns = S['q' + d.key] || {};
    return '<section class="screen daypage">' +
      '<div class="daymain">' +
        '<div class="taskhead">' +
          '<button class="backbtn" id="homeBtn">→</button>' +
          '<div class="th"><div class="k">' + esc(d.unit.ar) + ' · يوم ' + toAr(d.d) + '</div><div class="n">' + esc(d.tAr) + '</div>' +
            (d.spine ? '<div class="spine"><span class="slab">في المشروع</span>' + esc(d.spine) + '</div>' : '') +
          '</div>' +
          (S.done[d.key] ? '<span class="stamp ok">مكتمل</span>' : '') +
        '</div>' +

        '<div class="panel"><div class="panelhead"><h2>الفكرة</h2><span class="sub">' + esc(d.tEn) + '</span></div>' +
          '<div class="concept">' + d.concept.map(function (p) { return '<p>' + p + '</p>'; }).join('') + '</div>' +
          '<ul class="kb">' + d.keys.map(function (k) { return '<li>' + k + '</li>'; }).join('') + '</ul>' +
        '</div>' +

        '<div class="panel"><div class="panelhead"><h2>كود مرجعي</h2><span class="sub">' + esc(d.ref.file) + '</span></div>' +
          codeBlock(d.ref.src, d.ref.file) +
          (d.ref.out ? '<div class="outblock"><div class="olabel">الناتج المتوقع</div><pre>' + esc(d.ref.out) + '</pre></div>' : '') +
          (d.ref.needs ? '<p class="note small" style="margin-top:8px">بيحتاج: <code>' + esc(d.ref.needs) + '</code></p>' : '') +
        '</div>' +

        '<div class="panel">' +
          '<div class="panelhead"><h2>التمرين</h2><span class="sub">runs in a sandbox</span></div>' +
          '<div class="concept"><p>' + d.task.brief + '</p></div>' +
          '<div class="editorwrap">' +
            '<div class="codehead"><span class="fname">solution.js</span><button class="copybtn" id="resetCode">استرجع البداية</button></div>' +
            '<textarea id="editor" spellcheck="false" dir="ltr">' + esc(code) + '</textarea>' +
          '</div>' +
          '<div class="runbar"><button class="btn primary" id="runBtn">شغّل التمرين</button><span class="note small" id="runState"></span></div>' +
          '<div id="testOut"></div>' +
          '<details class="hintbox"><summary>تلميح</summary><div class="hintbody">' + esc(d.task.hint) + '</div></details>' +
        '</div>' +

        '<div class="panel"><div class="panelhead"><h2>أسئلة سريعة</h2><span class="sub">' + toAr(d.quiz.length) + ' أسئلة</span></div>' +
          '<div class="quiz">' + d.quiz.map(function (q, qi) {
            var sel = quizAns[qi];
            return '<div class="q" data-qi="' + qi + '">' + esc(q.q) + '</div>' +
              q.o.map(function (o, oi) {
                var cls = '';
                if (sel !== undefined) {
                  if (oi === q.a) cls = ' right';
                  else if (oi === sel) cls = ' wrong';
                }
                return '<button class="opt' + cls + '" data-qi="' + qi + '" data-oi="' + oi + '">' + esc(o) + '</button>';
              }).join('') +
              (sel !== undefined ? '<div class="fb">' + esc(q.why) + '</div>' : '');
          }).join('') + '</div>' +
        '</div>' +

        '<div class="panel"><div class="panelhead"><h2>سؤال انترفيو</h2><span class="sub">model answer</span></div>' +
          '<div class="iq"><div class="qlabel">Interview question</div><div class="qtext">' + esc(d.iq.q) + '</div>' +
            '<button class="btn small ghost" id="revealIq" style="margin-top:10px">اعرض الإجابة النموذجية</button>' +
            '<div class="model" id="iqModel"><div class="mhead">Model answer</div><ol>' + d.iq.a.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol><div class="noteAr">' + esc(d.iq.ar) + '</div></div>' +
          '</div>' +
        '</div>' +

        '<div class="taskfoot"><button class="btn primary wide" id="finishBtn">خلصت اليوم</button></div>' +
      '</div>' +

      '<aside class="dayaside"><div class="panel">' +
        '<div class="panelhead"><h2>خريطة اليوم</h2></div>' +
        '<ul class="toc">' +
          '<li><b>الفكرة</b> · شرح قصير</li>' +
          '<li><b>كود مرجعي</b> · ' + esc(d.ref.file) + '</li>' +
          '<li><b>التمرين</b> · ' + toAr(d.task.tests.length) + ' حالات اختبار</li>' +
          '<li><b>أسئلة</b> · ' + toAr(d.quiz.length) + '</li>' +
          '<li><b>انترفيو</b> · سؤال + إجابة</li>' +
        '</ul>' +
        '<div class="daynav">' +
          (dayByN(n - 1) ? '<button class="btn small ghost" data-day="' + (n - 1) + '">اليوم السابق</button>' : '') +
          (dayByN(n + 1) ? '<button class="btn small ghost" data-day="' + (n + 1) + '">اليوم التالي</button>' : '') +
        '</div>' +
      '</div></aside>' +
      '</section>';
  }

  function codeBlock(src, file) {
    return '<div class="codeblock"><div class="codehead"><span class="fname">' + esc(file) + '</span>' +
      '<button class="copybtn" data-copy="' + esc(src).replace(/\n/g, '&#10;') + '">نسخ</button></div>' +
      '<pre class="code"><code>' + esc(src) + '</code></pre></div>';
  }

  /* ---------------- checkpoint ---------------- */
  function checkpointItems(u, attempt) {
    var items = [];
    u.days.forEach(function (d) {
      d.quiz.forEach(function (q) { items.push({ q: q.q, o: q.o, a: q.a, why: q.why, day: d.d }); });
    });
    var offset = ((attempt || 0) * 3) % Math.max(1, items.length);
    return items.slice(offset).concat(items.slice(0, offset)).slice(0, 8);
  }
  function checkpointView(n) {
    var u = U.filter(function (x) { return x.n === n; })[0];
    if (!u) return homeView();
    var attempt = (S['ck' + n] || 0) + 1;
    var items = checkpointItems(u, attempt - 1);
    var ans = {};
    S['cka' + n] = {};
    save();
    return '<section class="screen">' +
      '<div class="taskhead"><button class="backbtn" id="homeBtn">→</button>' +
        '<div class="th"><div class="k">checkpoint · وحدة ' + toAr(n) + '</div><div class="n">' + esc(u.ar) + '</div></div></div>' +
      '<div class="panel"><div class="panelhead"><h2>اختبار الوحدة</h2><span class="sub">' + toAr(items.length) + ' أسئلة · النجاح ٦ من ٨</span></div>' +
        '<p class="note small">الـ checkpoint بيفتح الوحدة اللي بعدها. الأسئلة من أيام الوحدة كلها، وكل محاولة بتغيّر الترتيب.</p>' +
        '<div class="quiz" id="ckQuiz">' + items.map(function (q, i) {
          return '<div class="q">' + esc(q.q) + '</div>' + q.o.map(function (o, oi) {
            return '<button class="opt" data-i="' + i + '" data-o="' + oi + '">' + esc(o) + '</button>';
          }).join('');
        }).join('') + '</div>' +
        '<div class="runbar"><button class="btn primary" id="ckSubmit">صحّح</button><span class="note small" id="ckState"></span></div>' +
      '</div></section>';
  }

  /* ---------------- render ---------------- */
  function render() {
    var html;
    if (view.name === 'day') html = dayView(view.n);
    else if (view.name === 'ck') html = checkpointView(view.n);
    else html = homeView();
    app.innerHTML = html;
    bind();
    window.scrollTo(0, 0);
    var sn = document.getElementById('streakNum');
    if (sn) sn.textContent = toAr(streak());
    var lv = document.getElementById('levelNum');
    if (lv) lv.innerHTML = pair(doneCount(), TOTAL);
    var pr = document.getElementById('dayProgress');
    if (pr) pr.style.width = Math.round((doneCount() / TOTAL) * 100) + '%';
  }

  function bind() {
    var b;
    if ((b = document.getElementById('homeBtn'))) b.onclick = function () { go('home'); };
    if ((b = document.getElementById('startToday'))) b.onclick = function () { var nd = nextDay(); if (nd) go('day', { n: nd.d }); };
    if ((b = document.getElementById('toSettings'))) b.onclick = function () {
      var el = document.getElementById('settings');
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    if ((b = document.getElementById('saveSettings'))) b.onclick = function () {
      var s = Number(document.getElementById('startInput').value) || 1;
      S.startDay = Math.max(1, Math.min(TOTAL, s));
      S.target = document.getElementById('targetInput').value || '';
      save(); render();
    };
    app.querySelectorAll('[data-day]').forEach(function (el) {
      el.onclick = function () {
        var n = Number(el.getAttribute('data-day'));
        var d = dayByN(n);
        if (!d) return;
        if (!dayUnlocked(d)) { alert('الوحدة دي مقفولة. عدّي الـ checkpoint اللي قبلها الأول.'); return; }
        go('day', { n: n });
      };
    });
    app.querySelectorAll('[data-ck]').forEach(function (el) {
      el.onclick = function () { go('ck', { n: Number(el.getAttribute('data-ck')) }); };
    });
    app.querySelectorAll('[data-copy]').forEach(function (el) {
      el.onclick = function () {
        var text = el.getAttribute('data-copy');
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () {
          el.textContent = 'تم النسخ'; el.classList.add('ok');
          setTimeout(function () { el.textContent = 'نسخ'; el.classList.remove('ok'); }, 1400);
        });
      };
    });

    if (view.name === 'day') bindDay();
    if (view.name === 'ck') bindCheckpoint();
  }

  function bindDay() {
    var d = dayByN(view.n);
    var editor = document.getElementById('editor');
    if (editor) {
      editor.addEventListener('input', function () { S.code[d.key] = editor.value; save(); });
      editor.addEventListener('keydown', function (e) {
        if (e.key === 'Tab') {
          e.preventDefault();
          var s = editor.selectionStart, en = editor.selectionEnd;
          editor.value = editor.value.slice(0, s) + '  ' + editor.value.slice(en);
          editor.selectionStart = editor.selectionEnd = s + 2;
          S.code[d.key] = editor.value; save();
        }
      });
    }
    var rc = document.getElementById('resetCode');
    if (rc) rc.onclick = function () { S.code[d.key] = d.task.starter; save(); render(); };

    var runBtn = document.getElementById('runBtn');
    if (runBtn) runBtn.onclick = function () {
      var out = document.getElementById('testOut');
      var st = document.getElementById('runState');
      var code = (document.getElementById('editor') || {}).value || '';
      S.code[d.key] = code; save();
      st.textContent = 'بيتشغّل في sandbox معزول…';
      out.innerHTML = '';
      runBtn.disabled = true;
      window.Runner.run({ code: code, entry: d.task.entry, tests: d.task.tests, timeout: 3000 }).then(function (res) {
        runBtn.disabled = false;
        st.textContent = '';
        if (res.status === 'timeout' || res.status === 'killed') {
          out.innerHTML = '<div class="verdict bad"><div class="vtitle">الوقت خلص</div><div class="vbody">الكود لف أكتر من ' + toAr(3) + ' ثواني من غير ما يخلص — يمكن عندك loop مش بتقف. الصفحة وتقدّمك زي ما هما، عدّل وشغّل تاني.</div></div>';
          return;
        }
        if (res.status === 'error') {
          out.innerHTML = '<div class="verdict bad"><div class="vtitle">الكود مقفش</div><div class="vbody">' + esc(res.message) + '</div></div>';
          return;
        }
        var results = res.results || [];
        var passed = results.filter(function (r) { return r.ok; }).length;
        var allOk = passed === results.length && results.length > 0;
        out.innerHTML = '<div class="verdict ' + (allOk ? 'good' : 'bad') + '">' +
          '<div class="vtitle">' + (allOk ? 'عدّى · ' + toAr(passed) + '/' + toAr(results.length) : 'فشل · ' + toAr(passed) + '/' + toAr(results.length)) + '</div>' +
          (allOk ? '<div class="vbody">كل حالات الاختبار نجحت. تقدر تكمّل للأسئلة.</div>' : '<div class="vbody">شوف أول حالة فاشلة تحت.</div>') +
          '</div>' +
          '<div class="testlist">' + results.map(function (r) {
            return '<div class="testrow ' + (r.ok ? 'ok' : 'no') + '">' +
              '<span class="tmark">' + (r.ok ? '✓' : '✕') + '</span>' +
              '<span class="tname">' + esc(r.name) + '</span>' +
              (!r.ok ? '<div class="tdetail"><span class="tl">متوقع</span><code>' + esc(r.expect) + '</code><span class="tl">طلع</span><code>' + esc(r.got) + '</code></div>' : '') +
              '</div>';
          }).join('') + '</div>';
        if (allOk) { S['ex' + d.key] = true; save(); }
      });
    };

    app.querySelectorAll('.opt[data-qi]').forEach(function (el) {
      el.onclick = function () {
        var qi = Number(el.getAttribute('data-qi')), oi = Number(el.getAttribute('data-oi'));
        var key = 'q' + d.key;
        S[key] = S[key] || {};
        if (S[key][qi] !== undefined) return;
        S[key][qi] = oi; save(); render();
      };
    });

    var ri = document.getElementById('revealIq');
    if (ri) ri.onclick = function () {
      var m = document.getElementById('iqModel');
      m.classList.add('open');
      ri.style.display = 'none';
    };

    var fin = document.getElementById('finishBtn');
    if (fin) fin.onclick = function () {
      var qs = S['q' + d.key] || {};
      var answered = Object.keys(qs).length;
      if (!S['ex' + d.key]) { alert('لازم التمرين يعدّي الأول — شغّل الكود لحد ما كل حالات الاختبار تنجح.'); return; }
      if (answered < d.quiz.length) { alert('جاوب على أسئلة اليوم كلها الأول.'); return; }
      S.done[d.key] = today(); save();
      var nd = nextDay();
      if (nd) go('day', { n: nd.d }); else go('home');
    };
  }

  function bindCheckpoint() {
    var n = view.n;
    var u = U.filter(function (x) { return x.n === n; })[0];
    var items = checkpointItems(u, (S['ck' + n] || 0));
    var picked = {};
    app.querySelectorAll('.opt[data-i]').forEach(function (el) {
      el.onclick = function () {
        var i = Number(el.getAttribute('data-i')), o = Number(el.getAttribute('data-o'));
        picked[i] = o;
        app.querySelectorAll('.opt[data-i="' + i + '"]').forEach(function (x) { x.classList.remove('sel'); });
        el.classList.add('sel');
      };
    });
    var sub = document.getElementById('ckSubmit');
    if (sub) sub.onclick = function () {
      var right = 0;
      items.forEach(function (q, i) { if (picked[i] === q.a) right++; });
      S['ck' + n] = (S['ck' + n] || 0) + 1;
      var passed = right >= 6;
      var st = unitState(n);
      st.best = Math.max(st.best, right);
      if (passed) st.passed = true;
      save();
      var html = '<div class="verdict ' + (passed ? 'good' : 'bad') + '"><div class="vtitle">' +
        (passed ? 'عدّيت · ' + toAr(right) + '/' + toAr(items.length) : 'مش كفاية · ' + toAr(right) + '/' + toAr(items.length)) +
        '</div><div class="vbody">' + (passed ? 'الوحدة اللي بعدها اتفتحت.' : 'راجع الأيام اللي فاتت وجرب تاني — الأسئلة بتتغير.') + '</div></div>';
      html += '<div class="row" style="margin-top:12px"><button class="btn primary" id="ckBack">رجوع للوحدات</button>' +
        (passed ? '' : '<button class="btn ghost" id="ckRetry">محاولة تانية</button>') + '</div>';
      app.querySelector('.panel').innerHTML = '<div class="panelhead"><h2>النتيجة</h2></div>' + html;
      var bk = document.getElementById('ckBack');
      if (bk) bk.onclick = function () { go('home'); };
      var rt = document.getElementById('ckRetry');
      if (rt) rt.onclick = function () { go('ck', { n: n }); };
    };
  }

  render();
})();

/* Desktop motion layer: scroll reveals, counters, confetti. Phone stays light. */
(function () {
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wide = window.innerWidth >= 760;
  var root = document.documentElement;
  if (!wide || reduced) return;
  root.classList.add('motion');

  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }) : null;

  function decorate() {
    var els = document.querySelectorAll('#app .hero, #app .panel, #app .unitcard, #app .iq');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.classList.contains('reveal')) continue;
      el.classList.add('reveal');
      el.style.transitionDelay = Math.min(i * 45, 240) + 'ms';
      if (io) io.observe(el); else el.classList.add('in');
    }
    var vh = window.innerHeight;
    for (var j = 0; j < els.length; j++) {
      var r = els[j].getBoundingClientRect();
      if (r.top < vh * 0.95) els[j].classList.add('in');
    }
  }

  function countUp(el) {
    if (!el || el.dataset.counted === '1') return;
    var txt = el.textContent.trim();
    var m = txt.match(/^(\d+)(.*)$/);
    if (!m) return;
    var target = parseInt(m[1], 10), suffix = m[2];
    if (target <= 0) return;
    el.dataset.counted = '1';
    var start = performance.now(), dur = 650;
    function tick(t) {
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = target + suffix;
    }
    requestAnimationFrame(tick);
  }
  function animateNumbers() {
    ['#streakNum', '.pct', '.lvlbig', '.pstat b'].forEach(function (sel) {
      var els = document.querySelectorAll(sel);
      for (var i = 0; i < els.length; i++) countUp(els[i]);
    });
  }

  function confetti() {
    if (reduced) return;
    var c = document.createElement('canvas');
    c.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:95';
    c.width = window.innerWidth; c.height = window.innerHeight;
    document.body.appendChild(c);
    var ctx = c.getContext('2d');
    var colors = ['#3ddc97', '#4f8cff', '#ffbe4d', '#e9eefb', '#2f6ae0'];
    var parts = [];
    for (var i = 0; i < 110; i++) {
      parts.push({ x: c.width / 2 + (Math.random() - 0.5) * 220, y: c.height * 0.34 + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 3, g: 0.28 + Math.random() * 0.12,
        s: 3 + Math.random() * 5, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        col: colors[i % colors.length], life: 1 });
    }
    var t0 = performance.now();
    function frame(t) {
      var elapsed = t - t0;
      ctx.clearRect(0, 0, c.width, c.height);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        p.life = Math.max(0, 1 - elapsed / 2600);
        ctx.save(); ctx.globalAlpha = p.life; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.col; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); ctx.restore();
      }
      if (elapsed < 2600) requestAnimationFrame(frame); else c.remove();
    }
    requestAnimationFrame(frame);
  }

  var app = document.getElementById('app');
  var lastHtml = '';
  var mo = new MutationObserver(function () {
    decorate();
    animateNumbers();
    var html = app.innerHTML;
    if (html !== lastHtml) {
      lastHtml = html;
      var passed = document.querySelector('.result .panel h2');
      if (passed && /عدّيت|Passed/.test(passed.textContent)) confetti();
    }
  });
  if (app) mo.observe(app, { childList: true, subtree: true });
  decorate();
  animateNumbers();

  var amb = document.querySelector('.ambient');
  if (amb) {
    var raf = null;
    window.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        amb.style.transform = 'translate3d(0,' + (window.scrollY * -0.04) + 'px,0)';
        raf = null;
      });
    }, { passive: true });
  }
})();
