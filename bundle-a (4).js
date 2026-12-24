/* Units 1-2: Node runtime & modules, async for backends. */
(function (g) {
  g.COURSE_UNITS = (g.COURSE_UNITS || []).concat([

  { n: 1, en: 'Node runtime & modules', ar: 'الـ runtime والـ modules',
    canEn: 'I can explain the event loop, keep the thread free, and use modules and packages correctly.',
    canAr: 'أشرح الـ event loop، وأمنع الكود إنه يوقف السيرفر، وأستخدم الـ modules والـ packages صح.',
    days: [
      { d: 1, tEn: 'The event loop', tAr: 'الـ event loop',
        concept: [
          'Node بيشغّل الـ JavaScript على thread واحدة. الـ I/O بيتنفّذ برّه الـ thread دي، والـ event loop بيرجع يستدعي الـ callback لما يخلص — عشان كده سيرفر واحد بيخدم آلاف الـ requests من غير آلاف الـ threads.',
          'أي كود متزامن تقيل (loop كبيرة، <code>JSON.parse</code> على ملف ضخم، <code>readFileSync</code>) بيقفل الـ thread، وكل الـ requests بتستنى معاه. الترتيب: المتزامن، بعده <code>nextTick</code>، بعده الـ microtasks، وبعدين الـ I/O ثم الـ timers.'
        ],
        keys: [
          'الكود المتزامن بيوقف كل حاجة على العملية.',
          '<code>process.nextTick</code> قبل الـ promises، والـ microtasks بتخلص قبل أي timer.',
          'الشغل التقيل على الـ CPU يروح worker thread أو خدمة تانية.'
        ],
        ref: { file: 'order.js', needs: '', out: '1 sync\n2 nextTick\n3 micro\n4 io\n5 timer', src: "const fs = require('node:fs');\nconsole.log('1 sync');\nprocess.nextTick(() => console.log('2 nextTick'));\nPromise.resolve().then(() => console.log('3 micro'));\nfs.readFile(__filename, () => {\n  console.log('4 io');\n  setTimeout(() => console.log('5 timer'), 0);\n});" },
        task: {
          brief: 'اكتب <code>expectedOrder(tasks)</code> بترجّع الـ ids بترتيب التنفيذ في Node. القاعدة: كل اللي <code>sync</code> الأول بترتيب الدخل، بعده <code>nextTick</code>، بعده <code>micro</code>، بعده <code>io</code>، وفي الآخر <code>timer</code>.',
          entry: 'expectedOrder',
          starter: "function expectedOrder(tasks) {\n  // tasks: [{ id: 'a', phase: 'sync' | 'nextTick' | 'micro' | 'io' | 'timer' }]\n  // رجّع array من الـ ids بترتيب التنفيذ\n  return [];\n}",
          solution: "function expectedOrder(tasks) {\n  var order = ['sync', 'nextTick', 'micro', 'io', 'timer'];\n  var out = [];\n  order.forEach(function (ph) {\n    tasks.forEach(function (t) { if (t.phase === ph) out.push(t.id); });\n  });\n  return out;\n}",
          tests: [
            { name: 'sync before everything', args: [[{ id: 'a', phase: 'timer' }, { id: 'b', phase: 'sync' }]], expect: ['b', 'a'] },
            { name: 'nextTick before micro', args: [[{ id: 'x', phase: 'micro' }, { id: 'y', phase: 'nextTick' }]], expect: ['y', 'x'] },
            { name: 'full ordering', args: [[{ id: 't', phase: 'timer' }, { id: 'i', phase: 'io' }, { id: 'm', phase: 'micro' }, { id: 'n', phase: 'nextTick' }, { id: 's', phase: 'sync' }]], expect: ['s', 'n', 'm', 'i', 't'] },
            { name: 'keeps input order inside a phase', args: [[{ id: 'a1', phase: 'io' }, { id: 'a2', phase: 'io' }]], expect: ['a1', 'a2'] }
          ],
          hint: 'مش محتاج loop معقدة: لف على المراحل بالترتيب ولف جوه على الـ tasks.'
        },
        quiz: [
          { q: 'A handler runs a 300 ms synchronous loop. What happens to other requests?', o: ['They are served on another thread', 'They wait until the loop finishes', 'They get 503'], a: 1, why: 'One thread runs your JS, so blocking code stalls every request.' },
          { q: 'Which runs first: process.nextTick or Promise.then?', o: ['process.nextTick', 'Promise.then', 'They interleave'], a: 0, why: 'The nextTick queue drains before the promise microtask queue.' }
        ],
        iq: { q: 'Node is single-threaded. How does it handle thousands of requests, and where does that break?', a: ['Single-threaded for JS execution, not for I/O: libuv hands I/O to the OS or a thread pool.', 'Concurrency comes from parking the thread while waiting, so one thread holds many connections.', 'It breaks on CPU-bound or synchronous work, which blocks every request.', 'That work goes to worker_threads, a queue, or a separate service.'], ar: 'ابدأ بـ "single-threaded for JS, not for I/O" واذكر اللي بيكسر الموديل.' }
      },
      { d: 2, tEn: 'Modules and resolution', tAr: 'الـ modules والتحليل',
        concept: [
          'الـ CommonJS (<code>require</code>) بيتحمّل بشكل متزامن وبيتكاش في <code>require.cache</code>: نفس المسار = نفس الـ instance، فالـ state في module بتفضل عايشة بين الـ requests. الـ ESM (<code>import</code>) بيتربط قبل التنفيذ وبيتنفّذ مرة واحدة.',
          'التحليل: لو الاسم بيبدأ بـ <code>./</code> يبقى مسار؛ غير كده يبقى package بيتدوّر عليه في <code>node_modules</code> من فولدر الملف لفوق. المدمج زي <code>node:fs</code> بياخد الأولوية.'
        ],
        keys: [
          'الـ module بيتنفّذ مرة واحدة، والـ exports بيتكاش.',
          'خلّي الـ singletons للـ infra (pool، logger) مش لبيانات الـ request.',
          '<code>require</code> لملف ESM محتاج <code>await import()</code> من CJS.'
        ],
        ref: { file: 'cache.js', needs: '', out: 'same: true\nvalue: 2', src: "const a = require('./counter');\nconst b = require('./counter');\na.inc(); a.inc();\nconsole.log('same:', a === b);\nconsole.log('value:', b.get());" },
        task: {
          brief: 'اكتب <code>classifySpecifier(spec)</code> بترجّع <code>{ kind, name }</code>: <code>core</code> للـ built-ins (اللي بتبدأ بـ <code>node:</code> أو من القائمة fs/path/http/crypto/os/util/stream)، و<code>relative</code> لللي بتبدأ بـ <code>./</code> أو <code>../</code> أو <code>/</code>، و<code>package</code> لأي حاجة تانية. الـ name للـ package هو اسم الحزمة من غير subpath.',
          entry: 'classifySpecifier',
          starter: "var CORE = ['fs', 'path', 'http', 'crypto', 'os', 'util', 'stream'];\nfunction classifySpecifier(spec) {\n  // رجّع { kind: 'core' | 'relative' | 'package', name: '...' }\n  return { kind: 'package', name: spec };\n}",
          solution: "var CORE = ['fs', 'path', 'http', 'crypto', 'os', 'util', 'stream'];\nfunction classifySpecifier(spec) {\n  if (spec.indexOf('node:') === 0) return { kind: 'core', name: spec.slice(5) };\n  if (CORE.indexOf(spec) >= 0) return { kind: 'core', name: spec };\n  if (spec.indexOf('./') === 0 || spec.indexOf('../') === 0 || spec.indexOf('/') === 0) return { kind: 'relative', name: spec };\n  var name = spec.charAt(0) === '@' ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];\n  return { kind: 'package', name: name };\n}",
          tests: [
            { name: 'node: prefix is core', args: ['node:fs'], expect: { kind: 'core', name: 'fs' } },
            { name: 'bare builtin is core', args: ['http'], expect: { kind: 'core', name: 'http' } },
            { name: 'relative path', args: ['../lib/db.js'], expect: { kind: 'relative', name: '../lib/db.js' } },
            { name: 'package keeps the scope', args: ['@scope/pkg/sub'], expect: { kind: 'package', name: '@scope/pkg' } },
            { name: 'package subpath', args: ['express/lib/router'], expect: { kind: 'package', name: 'express' } }
          ],
          hint: 'ابدأ بالـ node: ثم القائمة، ثم المسارات، والباقي package.'
        },
        quiz: [
          { q: 'Requiring the same path from two files gives you:', o: ['Two instances', 'The same cached instance', 'A fresh one per request'], a: 1, why: 'CommonJS caches by resolved filename.' },
          { q: 'What does `exports = fn` usually do?', o: ['Exports fn', 'Leaves module.exports empty', 'Throws'], a: 1, why: 'Reassigning the local exports drops its link to module.exports.' }
        ],
        iq: { q: 'Where do you keep a database pool, and why does the module system matter?', a: ['In a module that creates the pool once and exports it.', 'Both CJS and ESM evaluate a module once, so every importer gets the same pool.', 'The same property is a hazard for per-request state, which must never live at module level.'], ar: 'singleton للـ infra، وممنوع للـ request state.' }
      },
      { d: 3, tEn: 'npm and version ranges', tAr: 'الـ npm والـ versions',
        concept: [
          '<code>package.json</code> بيفصل <code>dependencies</code> (وقت التشغيل) عن <code>devDependencies</code> (اختبارات وأدوات). <code>npm ci</code> بيثبّت من الـ lockfile بالظبط ويفشل لو مش متطابق — ده اللي بيخلي الـ CI والـ Docker قابلين للتكرار.',
          'الـ semver: <code>^1.4.2</code> من 1.4.2 لأقل من 2.0.0، و<code>~1.4.2</code> من 1.4.2 لأقل من 1.5.0، والرقم المجرّد = النسخة دي بالظبط.'
        ],
        keys: ['^ يسمح بـ minor و patch، ~ يسمح بـ patch بس.', 'الـ lockfile هو اللي بيثبّت الشجرة فعلياً.', 'ثبّت نسخة Node بـ engines و .nvmrc.'],
        ref: { file: 'install.sh', needs: '', out: 'npm ci installs the lockfile exactly', src: "npm ci        # في CI و Docker\nnpm install   # على جهازك وقت التطوير" },
        task: {
          brief: 'اكتب <code>satisfies(version, range)</code> اللي بتدعم <code>^</code> و<code>~</code> والنسخة المحددة، وترجّع boolean. النسخ دايماً <code>major.minor.patch</code>.',
          entry: 'satisfies',
          starter: "function satisfies(version, range) {\n  return false;\n}",
          solution: "function parse(v) {\n  var p = v.split('.').map(Number);\n  return { major: p[0], minor: p[1], patch: p[2] };\n}\nfunction satisfies(version, range) {\n  var v = parse(version);\n  var op = range.charAt(0);\n  var r = parse(op === '^' || op === '~' ? range.slice(1) : range);\n  if (op === '^') return v.major === r.major && (v.minor > r.minor || (v.minor === r.minor && v.patch >= r.patch));\n  if (op === '~') return v.major === r.major && v.minor === r.minor && v.patch >= r.patch;\n  return v.major === r.major && v.minor === r.minor && v.patch === r.patch;\n}",
          tests: [
            { name: 'caret allows a newer minor', args: ['1.9.0', '^1.4.2'], expect: true },
            { name: 'caret blocks a new major', args: ['2.0.0', '^1.4.2'], expect: false },
            { name: 'caret blocks an older patch', args: ['1.4.1', '^1.4.2'], expect: false },
            { name: 'tilde blocks a new minor', args: ['1.5.0', '~1.4.2'], expect: false },
            { name: 'exact match only', args: ['1.4.3', '1.4.2'], expect: false }
          ],
          hint: 'حوّل النسختين لأرقام مرة واحدة، وبعدها قارن major/minor/patch.'
        },
        quiz: [
          { q: 'A dependency is ^2.3.1. Which version is accepted?', o: ['2.3.0', '2.9.4', '3.0.0'], a: 1, why: '^2.3.1 allows up to but not including 3.0.0.' },
          { q: 'Why npm ci in CI?', o: ['It is faster', 'It installs the lockfile and fails on mismatch', 'It updates packages'], a: 1, why: 'Reproducibility: the build uses exactly the locked tree.' }
        ],
        iq: { q: 'A build passes locally and fails in CI on a dependency. What do you check?', a: ['Whether CI runs npm ci or npm install.', 'Whether the lockfile is committed and in sync.', 'Whether the Node version matches engines.', 'Then the changelog of the package that moved.'], ar: 'lockfile ثم نسخة Node ثم changelog.' }
      },
      { d: 4, tEn: 'Config and failing fast', tAr: 'الـ config والفشل بدري',
        concept: [
          'الـ config بيتقرأ من <code>process.env</code> مرة واحدة عند الإقلاع، بيتحوّل لنوعه، وبيتفحص قبل ما السيرفر يفتح. لو الـ <code>DATABASE_URL</code> ناقص، العملية لازم تموت برسالة واضحة وبـ exit code غير صفر — عشان Docker وK8s يعرفوا إن الإقلاع فشل.',
          'مفيش أسرار في الكود ولا في git، ومفيش <code>process.env</code> متفرقة في الملفات: ملف واحد بيصدّر object متحقق منه.'
        ],
        keys: ['التحقق مرة واحدة عند الإقلاع.', 'الأسرار من الـ environment أو secret manager.', 'الفشل بـ exit code غير صفر عشان يعيد المحاولة.'],
        ref: { file: 'boot.js', needs: '', out: 'refuse to boot: PORT must be a positive integer', src: "const port = Number(process.env.PORT);\nif (!Number.isInteger(port) || port <= 0) {\n  console.error('refuse to boot: PORT must be a positive integer');\n  process.exit(1);\n}\napp.listen(port);" },
        task: {
          brief: 'اكتب <code>loadConfig(env)</code> بترجّع <code>{ ok: true, config }</code> أو <code>{ ok: false, errors }</code>. المطلوب: <code>PORT</code> رقم صحيح موجب، <code>DATABASE_URL</code> بيبدأ بـ <code>postgres://</code>، و<code>POOL_SIZE</code> اختياري (الافتراضي 10) من 1 لـ 50. رجّع كل الأخطاء مش أول واحد.',
          entry: 'loadConfig',
          starter: "function loadConfig(env) {\n  return { ok: true, config: {} };\n}",
          solution: "function loadConfig(env) {\n  var errors = [];\n  var port = Number(env.PORT);\n  if (!Number.isInteger(port) || port <= 0) errors.push('PORT must be a positive integer');\n  if (!env.DATABASE_URL || env.DATABASE_URL.indexOf('postgres://') !== 0) errors.push('DATABASE_URL must start with postgres://');\n  var pool = env.POOL_SIZE === undefined ? 10 : Number(env.POOL_SIZE);\n  if (!Number.isInteger(pool) || pool < 1 || pool > 50) errors.push('POOL_SIZE must be between 1 and 50');\n  if (errors.length) return { ok: false, errors: errors };\n  return { ok: true, config: { port: port, databaseUrl: env.DATABASE_URL, poolSize: pool } };\n}",
          tests: [
            { name: 'valid env boots with default pool', args: [{ PORT: '3000', DATABASE_URL: 'postgres://db/app' }], expect: { ok: true, config: { port: 3000, databaseUrl: 'postgres://db/app', poolSize: 10 } } },
            { name: 'bad port is reported', args: [{ PORT: 'abc', DATABASE_URL: 'postgres://db/app' }], expect: { ok: false, errors: ['PORT must be a positive integer'] } },
            { name: 'collects every error', args: [{ DATABASE_URL: 'mysql://db/app', POOL_SIZE: '99' }], expect: { ok: false, errors: ['PORT must be a positive integer', 'DATABASE_URL must start with postgres://', 'POOL_SIZE must be between 1 and 50'] } }
          ],
          hint: 'اجمع الأخطاء في array، وارجع ok:false لو فيه أي خطأ.'
        },
        quiz: [
          { q: 'Where should a missing required env var be caught?', o: ['On first use in a request', 'At startup', 'In the client'], a: 1, why: 'Fail fast: a bad config is a deploy problem, not a user surprise.' },
          { q: 'A service exits with code 0 in Kubernetes after a failed boot. Result?', o: ['It restarts', 'It is treated as success and stays down', 'It restarts twice'], a: 1, why: 'Exit 0 means completed successfully, so no restart.' }
        ],
        iq: { q: 'How does your service behave when a required dependency is missing at startup?', a: ['Config is validated at boot and the process exits non-zero with a clear message.', 'Readiness checks gate traffic until dependencies answer.', 'Secrets come from the environment or a secret manager, never the repo.', 'A bad deploy fails in the pipeline instead of half-working.'], ar: 'الفشل عند الإقلاع أرخص من الفشل بعد أول request.' }
      }
    ] },

  { n: 2, en: 'Async for backends', ar: 'الـ async في الباك إند',
    canEn: 'I can write correct async code, bound concurrency, add timeouts and retries, and reason about results.',
    canAr: 'أكتب async code صح، وأحدد سقف التوازي، وأحط timeout و retry، وأفهم نتيجة كل عملية.',
    days: [
      { d: 5, tEn: 'Promises and error paths', tAr: 'الـ promises ومسارات الخطأ',
        concept: [
          '<code>await</code> بيوقف الدالة بس مش السيرفر. <code>try/catch</code> بيمسك اللي جاي من <code>await</code>، لكن مش بيمسك promise نسيته من غير await — ده بيبقى unhandled rejection، والافتراضي في Node الحالي إن العملية تموت.',
          '<code>array.forEach(async ...)</code> غلطة كلاسيكية: <code>forEach</code> مش بيستنى حاجة، فالكود بيكمل والأخطاء بتضيع. الصح <code>for...of</code> مع await للترتيب، أو <code>Promise.all</code> لما الترتيب مش مهم.'
        ],
        keys: ['await بيوقف الدالة مش الـ loop.', 'forEach + async = شغل مقطوع وأخطاء ضايعة.', 'Promise.all بيرفض بأول خطأ والباقي بيكمل في الخلفية.'],
        ref: { file: 'settle.js', needs: '', out: 'fulfilled,rejected', src: "const settled = await Promise.allSettled([\n  load(1),\n  load(2).then(() => { throw new Error('boom'); })\n]);\nconsole.log(settled.map(s => s.status).join(','));" },
        task: {
          brief: 'اكتب <code>summarise(results)</code> اللي بتستقبل نتيجة <code>Promise.allSettled</code> (كل عنصر فيه <code>status</code> و<code>value</code> أو <code>reason</code>) وترجّع <code>{ ok, failed, values, errors }</code>: عدد الناجح، عدد الفاشل، الـ values الناجحة بترتيبها، ورسائل الأخطاء بترتيبها.',
          entry: 'summarise',
          starter: "function summarise(results) {\n  return { ok: 0, failed: 0, values: [], errors: [] };\n}",
          solution: "function summarise(results) {\n  var out = { ok: 0, failed: 0, values: [], errors: [] };\n  results.forEach(function (r) {\n    if (r.status === 'fulfilled') { out.ok++; out.values.push(r.value); }\n    else { out.failed++; out.errors.push(r.reason); }\n  });\n  return out;\n}",
          tests: [
            { name: 'counts both sides', args: [[{ status: 'fulfilled', value: 'a' }, { status: 'rejected', reason: 'E1' }, { status: 'fulfilled', value: 'b' }]], expect: { ok: 2, failed: 1, values: ['a', 'b'], errors: ['E1'] } },
            { name: 'keeps order of values', args: [[{ status: 'fulfilled', value: 1 }, { status: 'fulfilled', value: 2 }]], expect: { ok: 2, failed: 0, values: [1, 2], errors: [] } },
            { name: 'all failed', args: [[{ status: 'rejected', reason: 'x' }, { status: 'rejected', reason: 'y' }]], expect: { ok: 0, failed: 2, values: [], errors: ['x', 'y'] } }
          ],
          hint: 'لف مرة واحدة، وقرر من status.'
        },
        quiz: [
          { q: 'What does await suspend?', o: ['The process', 'The current async function', 'All promises'], a: 1, why: 'Other work keeps running on the loop.' },
          { q: 'Why is forEach(async) wrong?', o: ['It does not await the callbacks', 'It throws', 'It runs sequentially'], a: 0, why: 'forEach ignores returned promises, so completion and errors are lost.' }
        ],
        iq: { q: 'How are async errors handled in your service?', a: ['Awaited calls that can fail are wrapped where the decision is made, and rethrown as typed errors.', 'One HTTP error handler maps error types to status codes and log levels.', 'Fire-and-forget promises get an explicit catch; process handlers only log and exit.', 'Every outbound call has a timeout so a hang becomes a typed failure.'], ar: 'مسك في مكان واحد، تحويل لشكل واحد، تسجيل مرة واحدة.' }
      },
      { d: 6, tEn: 'Concurrency control', tAr: 'التحكم في التوازي',
        concept: [
          '<code>Promise.all</code> بيبدأ كل حاجة مرة واحدة. على 5000 صف، ده بيفتح 5000 اتصال ويوقع الـ database. الـ concurrency limit بسيط: عدد ثابت من الـ workers بيسحبوا من مؤشر مشترك.',
          'اختار حسب الحاجة: <code>Promise.all</code> لما كل النتايج مطلوبة، <code>allSettled</code> لما عايز تكمّل حتى لو جزء فشل، والـ sequential لما فيه اعتماد أو rate limit.'
        ],
        keys: ['سقف التوازي رقم واضح في الكود.', 'خلّيه متساوي مع pool الـ DB أو أقل.', 'allSettled لما الفشل الجزئي مقبول.'],
        ref: { file: 'limit.js', needs: '', out: 'peak 2', src: "async function mapLimit(items, limit, fn) {\n  var out = new Array(items.length);\n  var next = 0;\n  async function worker() {\n    while (next < items.length) {\n      var i = next++;\n      out[i] = await fn(items[i], i);\n    }\n  }\n  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));\n  return out;\n}" },
        task: {
          brief: 'اكتب <code>schedule(durations, limit)</code>: محاكاة لخطة تشغيل jobs بوقت تنفيذ معروف. الـ jobs بتشتغل على <code>limit</code> مسارات متوازية، وكل مسار بياخد أول job متاح ويبدأه بعد ما يخلص اللي قبله. رجّع array فيه <code>{ start, end }</code> لكل job (بترتيب الـ jobs). الوقت بيبدأ من 0.',
          entry: 'schedule',
          starter: "function schedule(durations, limit) {\n  // رجّع [{ start, end }] لكل job\n  return [];\n}",
          solution: "function schedule(durations, limit) {\n  var lanes = new Array(limit).fill(0);\n  return durations.map(function (d) {\n    var lane = 0;\n    for (var i = 1; i < lanes.length; i++) if (lanes[i] < lanes[lane]) lane = i;\n    var start = lanes[lane];\n    lanes[lane] = start + d;\n    return { start: start, end: lanes[lane] };\n  });\n}",
          tests: [
            { name: 'single lane runs one after another', args: [[10, 5], 1], expect: [{ start: 0, end: 10 }, { start: 10, end: 15 }] },
            { name: 'two lanes run in parallel', args: [[10, 5], 2], expect: [{ start: 0, end: 10 }, { start: 0, end: 5 }] },
            { name: 'third job takes the free lane', args: [[10, 5, 2], 2], expect: [{ start: 0, end: 10 }, { start: 0, end: 5 }, { start: 5, end: 7 }] },
            { name: 'lane count above job count is fine', args: [[3, 4], 5], expect: [{ start: 0, end: 3 }, { start: 0, end: 4 }] }
          ],
          hint: 'خلّي array فيه وقت نهاية كل مسار، واختار المسار اللي بيخلص بدري.'
        },
        quiz: [
          { q: 'Importing 5,000 rows with a pool of 10. What do you use?', o: ['Promise.all on all rows', 'A worker pool capped at 10', 'One by one'], a: 1, why: 'The cap keeps the database healthy and stays much faster than sequential.' },
          { q: 'Promise.all rejects on the first error. The others?', o: ['Are cancelled', 'Keep running', 'Never start'], a: 1, why: 'Nothing cancels them; their results are dropped.' }
        ],
        iq: { q: 'How do you stop a backend from overwhelming a dependency?', a: ['Bound concurrency explicitly, tied to the pool size or the provider quota.', 'Timeouts and pool sizes come from config.', 'Batching instead of unbounded fan-out.', 'Pool saturation is in metrics so limits are tuned from data.'], ar: 'سمّي السقف وقول جاي منين.' }
      },
      { d: 7, tEn: 'Timeouts and retries', tAr: 'الـ timeout والـ retry',
        concept: [
          'أي نداء شبكة من غير timeout هو bug: ممكن يعلّق ويسحب معاه اتصالات وذاكرة. <code>AbortController</code> بيلغي الطلب فعلاً، مش بيسيبه في الخلفية.',
          'الـ retry للأخطاء المؤقتة بس (timeout، 502، 503، 429) وبـ backoff مع jitter وسقف محاولات. 400 أو 401 أو 409 مش هتنجح بالإعادة، وأي إعادة على كتابة لازم تكون idempotent.'
        ],
        keys: ['timeout على كل نداء خارجي.', 'retry للأخطاء المؤقتة فقط.', 'backoff مع jitter يمنع الموجة المتزامنة.'],
        ref: { file: 'retry.js', needs: '', out: 'attempt 1 failed: 503\nattempt 2 failed: 503\nresult: ok after 3 calls', src: "async function retry(fn, attempts) {\n  let last;\n  for (let i = 1; i <= attempts; i++) {\n    try { return await fn(i); }\n    catch (err) { last = err; console.log('attempt', i, 'failed:', err.message); await sleep(20 * i); }\n  }\n  throw last;\n}" },
        task: {
          brief: 'اكتب <code>retryPlan(input)</code> اللي بترجّع <code>{ retry, delayMs }</code>. الـ input فيه <code>status</code> و<code>attempt</code> و<code>maxAttempts</code>. الحالات المؤقتة: 408، 429، 500، 502، 503، 504. لو الحالة مؤقتة وفيه محاولات باقية، <code>retry: true</code> و<code>delayMs = min(1000, 100 * 2^(attempt-1))</code>. غير كده <code>retry: false</code> و<code>delayMs: 0</code>.',
          entry: 'retryPlan',
          starter: "function retryPlan(input) {\n  return { retry: false, delayMs: 0 };\n}",
          solution: "var RETRYABLE = [408, 429, 500, 502, 503, 504];\nfunction retryPlan(input) {\n  var canRetry = RETRYABLE.indexOf(input.status) >= 0 && input.attempt < input.maxAttempts;\n  if (!canRetry) return { retry: false, delayMs: 0 };\n  return { retry: true, delayMs: Math.min(1000, 100 * Math.pow(2, input.attempt - 1)) };\n}",
          tests: [
            { name: 'retries a 503 with 100ms', args: [{ status: 503, attempt: 1, maxAttempts: 3 }], expect: { retry: true, delayMs: 100 } },
            { name: 'does not retry a 400', args: [{ status: 400, attempt: 1, maxAttempts: 3 }], expect: { retry: false, delayMs: 0 } },
            { name: 'stops at the attempt cap', args: [{ status: 503, attempt: 3, maxAttempts: 3 }], expect: { retry: false, delayMs: 0 } },
            { name: 'backoff grows', args: [{ status: 429, attempt: 4, maxAttempts: 5 }], expect: { retry: true, delayMs: 800 } },
            { name: 'backoff is capped at 1s', args: [{ status: 500, attempt: 6, maxAttempts: 7 }], expect: { retry: true, delayMs: 1000 } }
          ],
          hint: 'array للحالات المؤقتة، وMath.min للسقف.'
        },
        quiz: [
          { q: 'Which should NOT be retried?', o: ['503', '400', 'Connection reset'], a: 1, why: 'A 400 means the request itself is wrong.' },
          { q: 'Why add jitter?', o: ['Readable logs', 'Avoids synchronized retry waves', 'Smaller payloads'], a: 1, why: 'Jitter spreads retries across clients.' }
        ],
        iq: { q: 'A dependency you call is slow. How do you keep your API fast and honest?', a: ['Timeouts smaller than my own request budget.', 'Limited retries with backoff, only on idempotent calls.', 'Degrade: cached value, partial response, or a clear 503.', 'Dependency latency in metrics to tune the numbers.'], ar: 'الـ timeout بتاعك أصغر من اللي بيكلمك.' }
      },
      { d: 8, tEn: 'Streams and buffers', tAr: 'الـ streams والـ buffers',
        concept: [
          '<code>fs.readFile</code> بيحمّل الملف كله في الذاكرة، والملف الكبير بيوقّع السيرفر. الـ stream بيقرأ chunks (64 كيلو افتراضي) وبتتعامل معاه بـ <code>for await...of</code> أو <code>pipeline</code>.',
          'أي body أو ملف جاي من العميل لازم له سقف حجم، وإلا يبقى عندك DoS بسيط. <code>stream.pipeline</code> بيوصّل الأخطاء ويقفل الموارد في مكان واحد.'
        ],
        keys: ['الملف الكبير stream مش readFile.', 'سقف حجم على أي input من العميل.', 'pipeline بدل ما تربط الأحداث بإيدك.'],
        ref: { file: 'count.js', needs: '', out: 'lines: 10000', src: "let lines = 0;\nfor await (const chunk of fs.createReadStream('big.log')) {\n  for (const ch of chunk) if (ch === 10) lines++;\n}\nconsole.log('lines:', lines);" },
        task: {
          brief: 'اكتب <code>parseChunks(chunks)</code>: بتستقبل array من strings (كل عنصر chunk ممكن يقطع سطر في النص) وبترجّع array بالسطور الكاملة، مع إكمال السطر المقطوع بين chunk والتاني، وتتجاهل آخر سطر لو مش منتهي بسطر جديد.',
          entry: 'parseChunks',
          starter: "function parseChunks(chunks) {\n  return [];\n}",
          solution: "function parseChunks(chunks) {\n  var buf = '';\n  var out = [];\n  chunks.forEach(function (c) {\n    buf += c;\n    var parts = buf.split('\\n');\n    buf = parts.pop();\n    parts.forEach(function (line) { out.push(line); });\n  });\n  return out;\n}",
          tests: [
            { name: 'splits complete lines', args: [['a\nb\n']], expect: ['a', 'b'] },
            { name: 'joins a line split across chunks', args: [['he', 'llo\n']], expect: ['hello'] },
            { name: 'drops an incomplete trailing line', args: [['a\nb']], expect: ['a'] },
            { name: 'handles several lines per chunk', args: [['1\n2\n', '3\n4']], expect: ['1', '2', '3'] }
          ],
          hint: 'خزّن الجزء المتبقي في متغير، واقسم على السطر الجديد، وسيب آخر عنصر في المتغير.'
        },
        quiz: [
          { q: 'Why is readFile risky for uploads?', o: ['It is slow', 'It loads the whole file into memory', 'It cannot read binary'], a: 1, why: 'Large uploads exhaust memory; streams keep it bounded.' },
          { q: 'What must accompany any body read?', o: ['A size limit', 'A cache', 'A retry loop'], a: 0, why: 'Without a cap a client can stream unlimited bytes.' }
        ],
        iq: { q: 'A 1 GB export crashes the server. What do you change?', a: ['Stream rows out instead of building the file in memory.', 'Give the user an async job with a download link.', 'Handle backpressure and client disconnect.', 'Watch per-request memory to confirm.'], ar: 'stream + async job + cleanup.' }
      }
    ] }

  ]);
})(typeof window !== 'undefined' ? window : globalThis);

/* Units 3-4: HTTP from scratch, Express in practice. */
(function (g) {
  g.COURSE_UNITS = (g.COURSE_UNITS || []).concat([

  { n: 3, en: 'HTTP from scratch', ar: 'الـ HTTP من الأول',
    canEn: 'I can build and read raw HTTP: methods, status codes, headers, bodies and routing.',
    canAr: 'أبني وأقرأ HTTP خام: methods، status codes، headers، bodies، و routing.',
    days: [
      { d: 9, tEn: 'The request and the response', tAr: 'الـ request والـ response',
        concept: [
          'الـ HTTP رسالة نصية: سطر أول (method + path + version)، headers، سطر فاضي، وبعدين body. الـ <code>Content-Type</code> بيقول للطرف التاني إزاي يقرأ الـ body، والـ <code>Content-Length</code> بيقول طوله بالبايت.',
          '<code>node:http</code> بيديك الـ request كـ stream للـ body و<code>res</code> للرد. الرد لازم يبدأ بـ <code>writeHead</code> مرة واحدة وبعدها <code>end</code> — أي محاولة ترد تاني بترمي <code>ERR_HTTP_HEADERS_SENT</code>.'
        ],
        keys: ['headers مفاتيحها case-insensitive.', 'Content-Type بيحدد تحليل الـ body.', 'رد واحد لكل request: writeHead ثم end.'],
        ref: { file: 'server.js', needs: '', out: 'GET /health -> 200 {"ok":true}', src: "const http = require('node:http');\nconst server = http.createServer((req, res) => {\n  if (req.url === '/health') {\n    res.writeHead(200, { 'Content-Type': 'application/json' });\n    res.end(JSON.stringify({ ok: true }));\n    return;\n  }\n  res.writeHead(404);\n  res.end();\n});\nserver.listen(3000);" },
        task: {
          brief: 'اكتب <code>parseRequest(raw)</code> اللي بتستقبل نص request خام (سطر أول + headers) وبترجّع <code>{ method, path, headers }</code>. الـ headers بمفاتيح lowercase، والـ path من غير الـ query string.',
          entry: 'parseRequest',
          starter: "function parseRequest(raw) {\n  return { method: '', path: '', headers: {} };\n}",
          solution: "function parseRequest(raw) {\n  var lines = raw.split('\\n').map(function (l) { return l.replace(/\\r$/, ''); });\n  var first = lines[0].split(' ');\n  var headers = {};\n  for (var i = 1; i < lines.length; i++) {\n    if (!lines[i]) continue;\n    var idx = lines[i].indexOf(':');\n    if (idx < 0) continue;\n    headers[lines[i].slice(0, idx).trim().toLowerCase()] = lines[i].slice(idx + 1).trim();\n  }\n  return { method: first[0], path: first[1].split('?')[0], headers: headers };\n}",
          tests: [
            { name: 'reads method and path', args: ['GET /users HTTP/1.1\r\nHost: x\r\n'], expect: { method: 'GET', path: '/users', headers: { host: 'x' } } },
            { name: 'drops the query string', args: ['GET /orders?page=2 HTTP/1.1\r\nHost: x\r\n'], expect: { method: 'GET', path: '/orders', headers: { host: 'x' } } },
            { name: 'lowercases header names', args: ['POST /a HTTP/1.1\r\nContent-Type: application/json\r\nContent-Length: 12\r\n'], expect: { method: 'POST', path: '/a', headers: { 'content-type': 'application/json', 'content-length': '12' } } }
          ],
          hint: 'اقسم على السطور، أول سطر بـ space، وباقي السطور على أول ":" بس.'
        },
        quiz: [
          { q: 'What does Content-Type tell the receiver?', o: ['The body length', 'How to interpret the body', 'Who sent it'], a: 1, why: 'It names the media type of the body.' },
          { q: 'Calling res.end twice on one response gives you:', o: ['A second response', 'ERR_HTTP_HEADERS_SENT', 'Nothing'], a: 1, why: 'The response is already committed after the first write.' }
        ],
        iq: { q: 'Walk me through what happens between a client sending a request and your handler returning a response.', a: ['The TCP connection is accepted and the HTTP parser produces method, path, headers, then a body stream.', 'Routing picks a handler; middleware may read the body, which must be size-capped.', 'The handler produces a status, headers and body, and the response is written once.', 'Errors go to a single error handler that maps them to status codes.'], ar: 'الترتيب: parse، route، handler، response، error handler.' }
      },
      { d: 10, tEn: 'Routing and body parsing', tAr: 'الـ routing وقراءة الـ body',
        concept: [
          'الـ routing هو مطابقة method + path على handler. المسارات المتغيرة (<code>/users/:id</code>) بتتقرأ من <code>req.params</code>، والفلترة من <code>req.query</code>، والـ body بعد تحليله من <code>req.body</code>.',
          'قراءة الـ body لازم تكون بسقف حجم وبتحقق من الـ <code>Content-Type</code>؛ غير كده أي عميل يبعت جيجابايت ويوقع العملية. والمسار الأطول/الأخص لازم يتسجل قبل العام عشان المطابقة بالترتيب.'
        ],
        keys: ['params للـ path، query للفلترة، body للمحتوى.', 'سقف حجم على الـ body دايماً.', 'ترتيب تسجيل المسارات بيفرق.'],
        ref: { file: 'router.js', needs: '', out: 'GET /users/42 -> 200', src: "const routes = [];\nfunction route(method, pattern, handler) { routes.push({ method, pattern, handler }); }\nroute('GET', '/users/:id', (req, res) => {\n  res.writeHead(200, { 'Content-Type': 'application/json' });\n  res.end(JSON.stringify({ id: req.params.id }));\n});" },
        task: {
          brief: 'اكتب <code>matchRoute(routes, method, path)</code>: بتستقبل array من <code>{ method, path }</code> (فيه <code>:param</code>) وترجّع <code>{ path, params }</code> لأول مسار مطابق، أو <code>null</code>. المطابقة بالترتيب، والـ method لازم تتطابق بالظبط.',
          entry: 'matchRoute',
          starter: "function matchRoute(routes, method, path) {\n  return null;\n}",
          solution: "function matchRoute(routes, method, path) {\n  var target = path.split('?')[0].split('/').filter(Boolean);\n  for (var i = 0; i < routes.length; i++) {\n    var r = routes[i];\n    if (r.method !== method) continue;\n    var parts = r.path.split('/').filter(Boolean);\n    if (parts.length !== target.length) continue;\n    var params = {};\n    var ok = true;\n    for (var j = 0; j < parts.length; j++) {\n      if (parts[j].charAt(0) === ':') params[parts[j].slice(1)] = target[j];\n      else if (parts[j] !== target[j]) { ok = false; break; }\n    }\n    if (ok) return { path: r.path, params: params };\n  }\n  return null;\n}",
          tests: [
            { name: 'matches a static path', args: [[{ method: 'GET', path: '/health' }], 'GET', '/health'], expect: { path: '/health', params: {} } },
            { name: 'captures a param', args: [[{ method: 'GET', path: '/users/:id' }], 'GET', '/users/42'], expect: { path: '/users/:id', params: { id: '42' } } },
            { name: 'method must match', args: [[{ method: 'POST', path: '/users' }], 'GET', '/users'], expect: null },
            { name: 'first match wins', args: [[{ method: 'GET', path: '/users/:id' }, { method: 'GET', path: '/users/me' }], 'GET', '/users/me'], expect: { path: '/users/:id', params: { id: 'me' } } }
          ],
          hint: 'اقسم الـ path لأجزاء، وقارن جزء بجزء.'
        },
        quiz: [
          { q: 'Where does /users/42?id=7 put the 42?', o: ['req.query.id', 'req.params', 'req.body'], a: 1, why: 'Path segments land in params; the query string is separate.' },
          { q: 'What must accompany any request body read?', o: ['A size limit', 'A cache', 'A retry'], a: 0, why: 'Without a cap a client can stream unlimited bytes into memory.' }
        ],
        iq: { q: 'How do you validate and read a request body safely?', a: ['Check Content-Type, cap the size, parse once, validate with a schema.', 'Reject unknown fields and return a consistent error shape.', 'Never trust query or body types: coerce numbers and cap limits.', 'The rest of the app receives a typed, validated object.'], ar: 'سقف حجم + تحقق + شكل خطأ واحد.' }
      },
      { d: 11, tEn: 'Status codes and idempotency', tAr: 'الـ status codes والـ idempotency',
        concept: [
          'الـ status code جزء من العقد: <code>200</code> نجاح، <code>201</code> إنشاء مع <code>Location</code>، <code>204</code> نجاح بلا body، <code>400</code> طلب غلط، <code>401</code> مش متأكد من الهوية، <code>403</code> الهوية معروفة وممنوعة، <code>404</code> مش موجود، <code>409</code> تعارض مع الحالة، <code>422</code> محتوى مش صالح، <code>429</code> كتير أوي، <code>500</code> غلطة عندنا.',
          'الـ idempotency يعني إعادة الطلب بتسيب نفس الحالة: GET وPUT وDELETE نعم، POST لأ — عشان كده POST حساس للشبكة بياخد <code>Idempotency-Key</code> والسيرفر بيرجّع نفس النتيجة للمحاولة المكررة.'
        ],
        keys: ['401 مش 403: ناقص هوية مقابل ممنوع.', '201 مع Location، و204 بلا body.', 'POST مش idempotent من غير مفتاح.'],
        ref: { file: 'create.js', needs: '', out: 'first 201 /order-1\nreplay 201 /order-1 (same id)', src: "const seen = new Map();\nfunction createOrder(key, body) {\n  if (seen.has(key)) return seen.get(key);\n  const order = { id: 'order-' + (seen.size + 1), ...body };\n  seen.set(key, order);\n  return order;\n}" },
        task: {
          brief: 'اكتب <code>statusFor(input)</code>: بتستقبل <code>{ found, authenticated, allowed, valid, conflict }</code> وترجّع رقم الـ status بالترتيب: لو <code>!authenticated</code> → 401، لو <code>!allowed</code> → 403، لو <code>!found</code> → 404، لو <code>conflict</code> → 409، لو <code>!valid</code> → 422، غير كده 200.',
          entry: 'statusFor',
          starter: "function statusFor(input) {\n  return 200;\n}",
          solution: "function statusFor(input) {\n  if (!input.authenticated) return 401;\n  if (!input.allowed) return 403;\n  if (!input.found) return 404;\n  if (input.conflict) return 409;\n  if (!input.valid) return 422;\n  return 200;\n}",
          tests: [
            { name: 'missing auth', args: [{ found: true, authenticated: false, allowed: true, valid: true, conflict: false }], expect: 401 },
            { name: 'authenticated but not allowed', args: [{ found: true, authenticated: true, allowed: false, valid: true, conflict: false }], expect: 403 },
            { name: 'missing resource', args: [{ found: false, authenticated: true, allowed: true, valid: true, conflict: false }], expect: 404 },
            { name: 'conflict before validation', args: [{ found: true, authenticated: true, allowed: true, valid: false, conflict: true }], expect: 409 },
            { name: 'invalid content', args: [{ found: true, authenticated: true, allowed: true, valid: false, conflict: false }], expect: 422 }
          ],
          hint: 'if بالترتيب و return بدري.'
        },
        quiz: [
          { q: 'Which is the right code for a duplicate email on signup?', o: ['400', '409', '422'], a: 1, why: 'The request conflicts with current state.' },
          { q: '401 vs 403?', o: ['401 not authenticated, 403 not allowed', 'They are the same', '401 is a server error'], a: 0, why: 'Identity unknown vs identity known and refused.' }
        ],
        iq: { q: 'How do you make a POST endpoint safe to retry?', a: ['The client sends an Idempotency-Key header.', 'The server stores the key with the result and replays it for a repeat.', 'The write itself is transactional so a partial attempt leaves nothing behind.', 'The key expires after a window and is scoped per user.'], ar: 'مفتاح + تخزين النتيجة + transaction.' }
      },
      { d: 12, tEn: 'Errors at the HTTP layer', tAr: 'الأخطاء على مستوى HTTP',
        concept: [
          'الفرق بين 4xx و5xx هو مين المسؤول: 4xx العميل بيصلّح طلبه، 5xx إحنا. رد الـ 500 لازم يكون رسالة عامة + معرّف خطأ، والتفاصيل (stack، SQL) في اللوج بس.',
          'كل الردود لازم يكون لها نفس شكل الخطأ: <code>{ error: { code, message, details? } }</code> — عشان العميل يتعامل مع شكل واحد، والـ monitoring يقدر يعدّي الأخطاء بالـ code.'
        ],
        keys: ['4xx للعميل و5xx لينا.', 'شكل خطأ واحد لكل الـ API.', 'stack وSQL مبيطلعوش للعميل.'],
        ref: { file: 'error.js', needs: '', out: '{"error":{"code":"VALIDATION","message":"email is invalid"}}', src: "class AppError extends Error {\n  constructor(code, message, status) {\n    super(message);\n    this.code = code;\n    this.status = status;\n  }\n}\n// handler\nif (!isEmail(body.email)) throw new AppError('VALIDATION', 'email is invalid', 422);" },
        task: {
          brief: 'اكتب <code>toResponse(err)</code>: بتستقبل <code>{ code, message, status, expose }</code> وترجّع <code>{ status, body }</code>. لو <code>status >= 500</code> أو <code>expose</code> مش true، الـ body بيبقى <code>{ error: { code, message: Internal error } }</code> ومعاه <code>requestId</code> لو موجود. غير كده الرسالة الأصلية بترجع.',
          entry: 'toResponse',
          starter: "function toResponse(err) {\n  return { status: 500, body: { error: { code: 'INTERNAL', message: 'Internal error' } } };\n}",
          solution: "function toResponse(err) {\n  var status = err.status || 500;\n  if (status >= 500 || !err.expose) {\n    var body = { error: { code: err.code || 'INTERNAL', message: 'Internal error' } };\n    if (err.requestId) body.error.requestId = err.requestId;\n    return { status: status, body: body };\n  }\n  return { status: status, body: { error: { code: err.code, message: err.message } } };\n}",
          tests: [
            { name: 'client error is exposed', args: [{ code: 'VALIDATION', message: 'email is invalid', status: 422, expose: true }], expect: { status: 422, body: { error: { code: 'VALIDATION', message: 'email is invalid' } } } },
            { name: 'server error hides the message', args: [{ code: 'DB_DOWN', message: 'connect ECONNREFUSED', status: 500, expose: true }], expect: { status: 500, body: { error: { code: 'DB_DOWN', message: 'Internal error' } } } },
            { name: 'adds the request id when present', args: [{ code: 'DB_DOWN', message: 'boom', status: 503, expose: false, requestId: 'r-1' }], expect: { status: 503, body: { error: { code: 'DB_DOWN', message: 'Internal error', requestId: 'r-1' } } } }
          ],
          hint: 'شوف status الأول، وبعدين expose.'
        },
        quiz: [
          { q: 'What should a client get on an unexpected 500?', o: ['The stack trace', 'A generic message plus an error id', 'The SQL error'], a: 1, why: 'Details leak internals; the id finds them in logs.' },
          { q: 'In Express 4, an async handler rejection is:', o: ['Forwarded automatically', 'Swallowed and the request hangs', 'Converted to 500'], a: 1, why: 'Express 4 only catches synchronous throws; use next(err) or a wrapper.' }
        ],
        iq: { q: 'How do you decide between 400, 422, 409 and 500 for a failing request?', a: ['400 for a malformed request: bad JSON, wrong types at the transport level.', '422 when the body parses but fails business validation.', '409 when the request conflicts with current state, like a duplicate.', '500 only for our own bugs, with a generic body and an id for the logs.'], ar: 'الفرق بين malformed و invalid و conflict.' }
      }
    ] },

  { n: 4, en: 'Express in practice', ar: 'Express عملياً',
    canEn: 'I can structure an Express app: routers, middleware order, validation and one error handler.',
    canAr: 'أنظّم تطبيق Express: routers، ترتيب middleware، تحقق، ومعالج أخطاء واحد.',
    days: [
      { d: 13, tEn: 'App structure and routers', tAr: 'تركيب التطبيق والـ routers',
        concept: [
          'خلّي <code>app.js</code> يبني التطبيق و<code>server.js</code> يفتح البورت — كده الاختبارات بتشغّل التطبيق من غير شبكة. كل مجال (users، orders) له router خاص بيتسجل على مسار، والـ controller بيستقبل <code>req</code> و<code>res</code> ويرجّع الرد.',
          'الملفات المساعدة (db، config، logger) بتتزرع من برّه مش بتتطلب جوه الـ controller — ده اللي بيخلي الاختبار ممكن من غير قاعدة حقيقية.'
        ],
        keys: ['app منفصل عن listen.', 'router لكل مجال.', 'الـ dependencies بتتبعت من برّه.'],
        ref: { file: 'app.js', needs: 'express', out: 'GET /api/users/42 -> 200', src: "const express = require('express');\nconst app = express();\napp.use(express.json());\napp.use('/api/users', usersRouter);\napp.use('/api/orders', ordersRouter);\nmodule.exports = app;" },
        task: {
          brief: 'اكتب <code>mounts(paths)</code>: بتستقبل array من مسارات الـ routers (زي <code>"/api/users"</code>) وترجّع خريطة <code>{ router: prefix }</code> مرتبة بحيث الأطول يتسجل الأول (الأخص قبل العام)، و<code>"/"</code> في الآخر دايماً.',
          entry: 'mounts',
          starter: "function mounts(paths) {\n  return [];\n}",
          solution: "function mounts(paths) {\n  return paths.slice().sort(function (a, b) {\n    if (a === '/') return 1;\n    if (b === '/') return -1;\n    return b.split('/').length - a.split('/').length || b.length - a.length;\n  });\n}",
          tests: [
            { name: 'specific before general', args: [['/', '/api/users', '/api/users/:id']], expect: ['/api/users/:id', '/api/users', '/'] },
            { name: 'root last', args: [['/', '/health']], expect: ['/health', '/'] },
            { name: 'keeps order for same depth', args: [['/a/b', '/c/d']], expect: ['/a/b', '/c/d'] }
          ],
          hint: 'sort بمقارنة عدد الأجزاء، وroot في الآخر.'
        },
        quiz: [
          { q: 'Why keep app and listen in separate files?', o: ['Faster startup', 'Tests can use the app without a port', 'Express requires it'], a: 1, why: 'SuperTest and friends import the app directly.' },
          { q: 'Middleware order matters because:', o: ['Express runs them in registration order', 'They are sorted alphabetically', 'They run in parallel'], a: 0, why: 'Each calls next() to pass control forward in order.' }
        ],
        iq: { q: 'How do you structure an Express app so it stays testable as it grows?', a: ['Split app creation from server startup.', 'One router per resource, thin controllers, logic in services.', 'Dependencies (db, logger, config) injected rather than required deep inside.', 'One error handler and one validation layer at the boundary.'], ar: 'البنية هي اللي بتخلي الاختبار ممكن.' }
      },
      { d: 14, tEn: 'Middleware and order', tAr: 'الـ middleware والترتيب',
        concept: [
          'الـ middleware دالة <code>(req, res, next)</code>. لو ما نادتش <code>next()</code> وما ردّتش، الـ request بيعلّق لحد الـ timeout. ولو ردّت مرتين، هتاخد خطأ headers sent.',
          'الترتيب هو المنطق: logger، بعدين <code>express.json()</code>، بعدين auth، بعدين التحقق، بعدين الـ route، وفي الآخر 404 ثم معالج الأخطاء (أربع بارامترات). Auth لازم قبل أي route محمي.'
        ],
        keys: ['next() بتنقل لللي بعده.', 'auth قبل المسارات المحمية.', '404 بعد كل المسارات، والأخطاء في الآخر.'],
        ref: { file: 'chain.js', needs: 'express', out: 'log -> json -> auth -> route', src: "app.use(logger);\napp.use(express.json());\napp.use('/api', auth);\napp.use('/api', router);\napp.use(notFound);\napp.use(errorHandler);" },
        task: {
          brief: 'اكتب <code>orderMiddleware(names)</code>: بتستقبل array من أسماء middleware بالترتيب اللي اتسجلت بيه وترجّع الترتيب اللي هيتنفّذ، بشرط: <code>"auth"</code> لازم تتنفّذ قبل <code>"route"</code>، و<code>"404"</code> بعد <code>"route"</code>، و<code>"error"</code> آخر واحد. لو الشرط مش ممكن، ارجّع <code>null</code>.',
          entry: 'orderMiddleware',
          starter: "function orderMiddleware(names) {\n  return names;\n}",
          solution: "function orderMiddleware(names) {\n  var iAuth = names.indexOf('auth'), iRoute = names.indexOf('route');\n  var i404 = names.indexOf('404'), iErr = names.indexOf('error');\n  if (iAuth >= 0 && iRoute >= 0 && iAuth > iRoute) return null;\n  if (i404 >= 0 && iRoute >= 0 && i404 < iRoute) return null;\n  if (iErr >= 0 && iErr !== names.length - 1) return null;\n  return names;\n}",
          tests: [
            { name: 'a valid chain passes through', args: [['logger', 'json', 'auth', 'route', '404', 'error']], expect: ['logger', 'json', 'auth', 'route', '404', 'error'] },
            { name: 'auth after the route is impossible', args: [['route', 'auth']], expect: null },
            { name: '404 before the route is impossible', args: [['404', 'route']], expect: null },
            { name: 'error handler must be last', args: [['route', 'error', '404']], expect: null }
          ],
          hint: 'شوف مواقع العناصر بـ indexOf وقرر.'
        },
        quiz: [
          { q: 'Middleware that neither responds nor calls next() causes:', o: ['A 204', 'The request to hang', 'The next middleware to run'], a: 1, why: 'The chain only advances on next() or a response.' },
          { q: 'How does Express recognise the error handler?', o: ['By name', 'By four parameters', 'By being last'], a: 1, why: 'Arity four is the signal.' }
        ],
        iq: { q: 'What is the correct middleware order in your app, and why?', a: ['Request id and logging first so every later log carries them.', 'Body parsing with a size limit, then auth, then validation.', 'Routes, then a 404, then the single error handler.', 'Anything that can respond early stays before the expensive work.'], ar: 'الترتيب = المنطق: هوية، تحقق، شغل، أخطاء.' }
      },
      { d: 15, tEn: 'Validation at the boundary', tAr: 'التحقق عند الحدود',
        concept: [
          'التحقق بيحصل مرة واحدة عند مدخل الـ request: body، query، params. بعد كده الكود الداخلي بيستقبل بيانات متحققة ومحوّلة لنوعها، فمفيش <code>Number(req.query.limit)</code> متكرر في كل مكان.',
          'التحقق بيفصل بين شكل البيانات (schema) والقواعد التجارية. الشكل: النوع، الطول، النطاق، الحقول المسموحة. القواعد: الإيميل مش مستخدم قبل كده — دي بتروح للـ service أو للـ database.'
        ],
        keys: ['تحقق مرة واحدة عند الحدود.', 'الحقول غير المعروفة تترفض أو تتشال.', 'سقف على أي قيمة رقمية جاية من العميل.'],
        ref: { file: 'validate.js', needs: 'zod', out: '{ ok: false, errors: [\'limit must be between 1 and 100\'] }', src: "const schema = z.object({\n  limit: z.coerce.number().int().min(1).max(100).default(20),\n  cursor: z.string().optional()\n});\nconst parsed = schema.safeParse(req.query);\nif (!parsed.success) return res.status(422).json({ error: parsed.error.flatten() });" },
        task: {
          brief: 'اكتب <code>validateQuery(q)</code>: ترجّع <code>{ ok: true, value: { limit, cursor } }</code> أو <code>{ ok: false, errors: [...] }</code>. <code>limit</code> اختياري والافتراضي 20، ولازم يكون رقم صحيح من 1 لـ 100. <code>cursor</code> اختياري ولو موجود لازم يكون string مش فاضي. أي مفتاح تاني → خطأ <code>"unknown field: X"</code>.',
          entry: 'validateQuery',
          starter: "function validateQuery(q) {\n  return { ok: true, value: { limit: 20 } };\n}",
          solution: "function validateQuery(q) {\n  var errors = [];\n  var keys = Object.keys(q || {});\n  keys.forEach(function (k) { if (k !== 'limit' && k !== 'cursor') errors.push('unknown field: ' + k); });\n  var limit = q && q.limit !== undefined ? Number(q.limit) : 20;\n  if (!Number.isInteger(limit) || limit < 1 || limit > 100) errors.push('limit must be between 1 and 100');\n  var value = { limit: limit };\n  if (q && q.cursor !== undefined) {\n    if (typeof q.cursor !== 'string' || q.cursor === '') errors.push('cursor must be a non-empty string');\n    else value.cursor = q.cursor;\n  }\n  if (errors.length) return { ok: false, errors: errors };\n  return { ok: true, value: value };\n}",
          tests: [
            { name: 'defaults the limit', args: [{}], expect: { ok: true, value: { limit: 20 } } },
            { name: 'coerces a numeric string', args: [{ limit: '50' }], expect: { ok: true, value: { limit: 50 } } },
            { name: 'rejects an out of range limit', args: [{ limit: '500' }], expect: { ok: false, errors: ['limit must be between 1 and 100'] } },
            { name: 'rejects unknown fields', args: [{ limit: '10', role: 'admin' }], expect: { ok: false, errors: ['unknown field: role'] } },
            { name: 'keeps a valid cursor', args: [{ cursor: 'abc' }], expect: { ok: true, value: { limit: 20, cursor: 'abc' } } }
          ],
          hint: 'اجمع الأخطاء، وحوّل limit بـ Number، وارجع value بس لو مفيش أخطاء.'
        },
        quiz: [
          { q: 'Where must validation happen?', o: ['Client only', 'Server, always', 'Database only'], a: 1, why: 'Anyone can call the API directly.' },
          { q: 'Why reject unknown body fields?', o: ['Smaller payloads', 'It blocks mass assignment and privilege escalation', 'Faster parsing'], a: 1, why: 'Unexpected fields are how clients set role or is_admin.' }
        ],
        iq: { q: 'How do you keep validation consistent across many endpoints?', a: ['One schema per input, defined next to the route.', 'A shared validator middleware returns one error shape.', 'Types are coerced at the boundary so the interior never re-parses.', 'Limits and pagination are capped by default.'], ar: 'schema لكل input + شكل خطأ واحد.' }
      },
      { d: 16, tEn: 'Services, controllers and the error handler', tAr: 'الـ services والـ controllers ومعالج الأخطاء',
        concept: [
          'الـ controller بيحوّل HTTP لاستدعاء service، والـ service فيه القواعد التجارية، والـ repository بيتكلم مع قاعدة البيانات. الفصل ده بيخلي الاختبار ممكن ويخلي الـ service قابل لإعادة الاستخدام من job أو CLI.',
          'الأخطاء بترتفع من الـ service كأخطاء مصنّفة (<code>NotFound</code>، <code>Conflict</code>)، والـ controller بيسيبها تكمل لمعالج الأخطاء المركزي اللي بيحوّلها لـ status و body.'
        ],
        keys: ['controller رقيق: HTTP بس.', 'القواعد في service.', 'الأخطاء مصنّفة وبترتفع.' ],
        ref: { file: 'service.js', needs: '', out: '409 CONFLICT', src: "async function createUser(input, repo) {\n  const existing = await repo.findByEmail(input.email);\n  if (existing) throw new AppError('CONFLICT', 'email already used', 409);\n  return repo.insert(input);\n}" },
        task: {
          brief: 'اكتب <code>serviceResult(users, input)</code>: بتحاكي <code>createUser</code>. لو فيه مستخدم بنفس الإيميل ترجّع <code>{ error: { code: CONFLICT, status: 409 } }</code>. لو الإيميل مش موجود في الـ input ترجّع <code>{ error: { code: VALIDATION, status: 422 } }</code>. غير كده ترجّع <code>{ user: { id, email } }</code> مع <code>id</code> = <code>"u" + (users.length + 1)</code>.',
          entry: 'serviceResult',
          starter: "function serviceResult(users, input) {\n  return { user: { id: 'u1', email: input.email } };\n}",
          solution: "function serviceResult(users, input) {\n  if (!input || !input.email) return { error: { code: 'VALIDATION', status: 422 } };\n  var clash = users.some(function (u) { return u.email === input.email; });\n  if (clash) return { error: { code: 'CONFLICT', status: 409 } };\n  return { user: { id: 'u' + (users.length + 1), email: input.email } };\n}",
          tests: [
            { name: 'creates a new user', args: [[], { email: 'a@x.com' }], expect: { user: { id: 'u1', email: 'a@x.com' } } },
            { name: 'rejects a duplicate email', args: [[{ id: 'u1', email: 'a@x.com' }], { email: 'a@x.com' }], expect: { error: { code: 'CONFLICT', status: 409 } } },
            { name: 'rejects a missing email', args: [[], {}], expect: { error: { code: 'VALIDATION', status: 422 } } },
            { name: 'ids follow the list length', args: [[{ id: 'u1', email: 'a@x.com' }, { id: 'u2', email: 'b@x.com' }], { email: 'c@x.com' }], expect: { user: { id: 'u3', email: 'c@x.com' } } }
          ],
          hint: 'التحقق الأول، بعدين التعارض، بعدين الإنشاء.'
        },
        quiz: [
          { q: 'Where do business rules belong?', o: ['In the controller', 'In a service', 'In the router'], a: 1, why: 'Controllers translate HTTP; services hold rules and are reusable.' },
          { q: 'Why throw typed errors instead of returning null?', o: ['They are faster', 'The central handler can map them to status codes', 'They avoid logging'], a: 1, why: 'One place decides the response shape and log level.' }
        ],
        iq: { q: 'How is your Express code organised, and what does each layer own?', a: ['Routes and middleware handle HTTP concerns only.', 'Services own business rules and throw typed errors.', 'Repositories own SQL, so the service can be tested with a fake.', 'One error handler maps error types to responses and logs.'], ar: 'كل طبقة مسؤولة عن حاجة واحدة.' }
      }
    ] }

  ]);
})(typeof window !== 'undefined' ? window : globalThis);

/* Units 5-6: SQL & PostgreSQL, data modelling & API design. */
(function (g) {
  g.COURSE_UNITS = (g.COURSE_UNITS || []).concat([

  { n: 5, en: 'SQL & PostgreSQL', ar: 'الـ SQL و PostgreSQL',
    canEn: 'I can write joins and aggregates, design constraints, read a plan, and use transactions correctly.',
    canAr: 'أكتب joins و aggregates، وأصمّم constraints، وأقرأ خطة التنفيذ، وأستخدم transactions صح.',
    days: [
      { d: 17, tEn: 'Joins and aggregates', tAr: 'الـ joins والـ aggregates',
        concept: [
          'الـ <code>JOIN</code> بيوصل جدولين على شرط. <code>INNER JOIN</code> بيرجّع المتطابق بس، و<code>LEFT JOIN</code> بيحتفظ بكل صفوف الشمال وبيملا الناقص بـ NULL. الـ <code>WHERE</code> بيفلتر الصفوف قبل التجميع، والـ <code>HAVING</code> بيفلتر بعد <code>GROUP BY</code>.',
          '<code>COUNT(*)</code> بيعدّ الصفوف، و<code>COUNT(col)</code> بيتجاهل الـ NULL. و<code>SUM</code> مع <code>COALESCE</code> بيمنع الـ NULL في مجموع فاضي.'
        ],
        keys: ['WHERE قبل التجميع وHAVING بعده.', 'LEFT JOIN بيحتفظ بصفوف الشمال.', 'COUNT(col) بيتجاهل NULL.'],
        ref: { file: 'report.sql', needs: '', out: 'mona 3 450\n ali 1 120', src: "SELECT u.name, COUNT(o.id) AS orders, COALESCE(SUM(o.total), 0) AS total\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\nGROUP BY u.name\nHAVING COUNT(o.id) >= 1\nORDER BY total DESC;" },
        task: {
          brief: 'اكتب <code>ordersPerCustomer(orders)</code>: بتستقبل array من <code>{ customer, total }</code> وترجّع array من <code>{ customer, count, total }</code> مرتبة بالـ <code>total</code> تنازلياً، وبعدين بالاسم لو التساوي.',
          entry: 'ordersPerCustomer',
          starter: "function ordersPerCustomer(orders) {\n  return [];\n}",
          solution: "function ordersPerCustomer(orders) {\n  var map = {};\n  orders.forEach(function (o) {\n    if (!map[o.customer]) map[o.customer] = { customer: o.customer, count: 0, total: 0 };\n    map[o.customer].count++;\n    map[o.customer].total += o.total;\n  });\n  return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {\n    return b.total - a.total || a.customer.localeCompare(b.customer);\n  });\n}",
          tests: [
            { name: 'groups and sums', args: [[{ customer: 'mona', total: 100 }, { customer: 'ali', total: 120 }, { customer: 'mona', total: 350 }]], expect: [{ customer: 'mona', count: 2, total: 450 }, { customer: 'ali', count: 1, total: 120 }] },
            { name: 'empty input', args: [[]], expect: [] },
            { name: 'ties break by name', args: [[{ customer: 'z', total: 10 }, { customer: 'a', total: 10 }]], expect: [{ customer: 'a', count: 1, total: 10 }, { customer: 'z', count: 1, total: 10 }] }
          ],
          hint: 'خزّن في object بالمفتاح، وبعدين رتّب.'
        },
        quiz: [
          { q: 'Which clause filters after grouping?', o: ['WHERE', 'HAVING', 'LIMIT'], a: 1, why: 'WHERE filters rows before aggregation.' },
          { q: 'LEFT JOIN keeps:', o: ['Matched rows only', 'All left rows', 'All right rows'], a: 1, why: 'Unmatched left rows survive with NULLs on the right.' }
        ],
        iq: { q: 'A report returns the wrong totals. How do you debug the query?', a: ['Check the join cardinality: a one-to-many join multiplies rows and inflates sums.', 'Check whether filters belong in WHERE or HAVING.', 'Check NULL handling with COUNT and SUM.', 'Confirm with a smaller slice of data and compare against hand-computed numbers.'], ar: 'أغلب مشاكل التقارير من join بيضاعف الصفوف.' }
      },
      { d: 18, tEn: 'Schema and constraints', tAr: 'الـ schema والـ constraints',
        concept: [
          'الـ constraint هو الحقيقة الأخيرة: <code>NOT NULL</code>، <code>UNIQUE</code>، <code>FOREIGN KEY</code>، <code>CHECK</code>. لو الكود نسا يتحقق، قاعدة البيانات مش هتسمح ببيانات غلط. وده اللي بيمنع التعارض في حالة الطلبات المتزامنة.',
          'الفهرسة على الـ unique بتخلي التحقق سريع، والـ foreign key بيمنع صفوف يتيمة. ولو عندك حذف ناعم (<code>deleted_at</code>)، الـ unique لازم يبقى partial index على الصفوف الحية بس.'
        ],
        keys: ['constraints في الداتابيز مش بس في الكود.', 'UNIQUE بيمنع التعارض حتى مع تزامن.', 'soft delete محتاج partial unique index.'],
        ref: { file: 'schema.sql', needs: '', out: 'INSERT 0 1\nERROR: duplicate key value violates unique constraint', src: "CREATE TABLE users (\n  id bigserial PRIMARY KEY,\n  email text NOT NULL,\n  created_at timestamptz NOT NULL DEFAULT now()\n);\nCREATE UNIQUE INDEX users_email_live ON users (lower(email))\n  WHERE deleted_at IS NULL;" },
        task: {
          brief: 'اكتب <code>insertUser(users, input)</code>: بتحاكي قاعدة بيانات فيها unique على الإيميل (case-insensitive) و NOT NULL. ترجّع <code>{ ok: true, user }</code> أو <code>{ ok: false, error }</code> بقيم <code>"duplicate"</code> أو <code>"missing_email"</code>. الـ id بيبدأ من 1 وبيزيد.',
          entry: 'insertUser',
          starter: "function insertUser(users, input) {\n  return { ok: true, user: { id: 1, email: input.email } };\n}",
          solution: "function insertUser(users, input) {\n  if (!input || !input.email) return { ok: false, error: 'missing_email' };\n  var key = String(input.email).toLowerCase();\n  var clash = users.some(function (u) { return String(u.email).toLowerCase() === key; });\n  if (clash) return { ok: false, error: 'duplicate' };\n  return { ok: true, user: { id: users.length + 1, email: key } };\n}",
          tests: [
            { name: 'inserts a new email', args: [[], { email: 'A@X.com' }], expect: { ok: true, user: { id: 1, email: 'a@x.com' } } },
            { name: 'rejects a duplicate ignoring case', args: [[{ id: 1, email: 'a@x.com' }], { email: 'A@X.COM' }], expect: { ok: false, error: 'duplicate' } },
            { name: 'rejects a missing email', args: [[], {}], expect: { ok: false, error: 'missing_email' } },
            { name: 'ids keep growing', args: [[{ id: 1, email: 'a@x.com' }, { id: 2, email: 'b@x.com' }], { email: 'c@x.com' }], expect: { ok: true, user: { id: 3, email: 'c@x.com' } } }
          ],
          hint: 'قارن lowercase، وارجع الخطأ الصح لكل حالة.'
        },
        quiz: [
          { q: 'Why put UNIQUE in the database rather than only checking in code?', o: ['It is faster to write', 'It holds under concurrency', 'It saves disk'], a: 1, why: 'Two requests can pass a code check at the same time; the index cannot.' },
          { q: 'What does a foreign key prevent?', o: ['Duplicate rows', 'Orphan rows pointing at nothing', 'Slow queries'], a: 1, why: 'Referential integrity: the parent must exist.' }
        ],
        iq: { q: 'Where do you enforce data rules: application or database?', a: ['Both, with the database as the last line: NOT NULL, UNIQUE, FK and CHECK.', 'The application gives friendly errors; the database guarantees correctness.', 'Constraints are indexed so the checks stay cheap.', 'Soft deletes need partial unique indexes so old rows do not block new ones.'], ar: 'الكود بيدي رسالة، الداتابيز بتضمن الحقيقة.' }
      },
      { d: 19, tEn: 'Indexes and the query plan', tAr: 'الـ indexes وخطة التنفيذ',
        concept: [
          'الفهرس B-tree بيرتب القيم، فالبحث بيبقى لوجاريتمي بدل مسح كامل. الـ composite index بيتستخدم لو الشرط على العمود الأول (prefix rule)؛ <code>(user_id, created_at)</code> بيخدم <code>WHERE user_id = ? ORDER BY created_at</code> ومش بيخدم <code>WHERE created_at > ?</code>.',
          'كل index بيكلّف كتابة ومساحة. الوظائف على العمود (<code>WHERE lower(email) = ?</code> أو <code>created_at::date</code>) بتلغي استخدام الفهرس العادي إلا لو فيه expression index مطابق.'
        ],
        keys: ['prefix rule: العمود الأول لازم يكون في الشرط.', 'الوظيفة على العمود بتلغي الفهرس.', 'EXPLAIN ANALYZE بيوري الوقت الحقيقي.'],
        ref: { file: 'plan.sql', needs: '', out: 'Index Scan using orders_user_created on orders', src: "EXPLAIN ANALYZE\nSELECT id, total FROM orders\nWHERE user_id = 42\nORDER BY created_at DESC\nLIMIT 20;" },
        task: {
          brief: 'اكتب <code>canUseIndex(indexCols, queryCols)</code>: ترجّع <code>true</code> لو الـ composite index مفيد للاستعلام. القاعدة: أول عمود في الفهرس لازم يكون في شروط الاستعلام (equality)، وبعد كده أي عمود تالي في الفهرس موجود في الشروط كمان بيدعم الترتيب/الفلترة. لو أول عمود مش موجود → false.',
          entry: 'canUseIndex',
          starter: "function canUseIndex(indexCols, queryCols) {\n  return false;\n}",
          solution: "function canUseIndex(indexCols, queryCols) {\n  if (!indexCols.length || !queryCols.length) return false;\n  if (queryCols.indexOf(indexCols[0]) < 0) return false;\n  var useful = 1;\n  for (var i = 1; i < indexCols.length; i++) {\n    if (queryCols.indexOf(indexCols[i]) >= 0) useful++;\n    else break;\n  }\n  return useful >= 1;\n}",
          tests: [
            { name: 'leading column present', args: [['user_id', 'created_at'], ['user_id']], expect: true },
            { name: 'leading column missing', args: [['user_id', 'created_at'], ['created_at']], expect: false },
            { name: 'both columns present', args: [['user_id', 'created_at'], ['user_id', 'created_at']], expect: true },
            { name: 'empty query is not useful', args: [['user_id'], []], expect: false }
          ],
          hint: 'اختبر العمود الأول الأول، والباقي مش شرط.'
        },
        quiz: [
          { q: 'Which query uses an index on (user_id, created_at)?', o: ['WHERE created_at > now()', 'WHERE user_id = 1 ORDER BY created_at', 'WHERE lower(user_id) = 1'], a: 1, why: 'Equality on the leading column plus ordering on the next one.' },
          { q: 'What does an index cost?', o: ['Nothing', 'Write time and storage', 'Read time only'], a: 1, why: 'Every write maintains the index.' }
        ],
        iq: { q: 'A query got slow in production. How do you find out why?', a: ['Look at EXPLAIN ANALYZE for scans versus index usage and row estimates.', 'Check the predicate for functions on indexed columns or a missing leading column.', 'Check data growth: a seq scan is fine on small tables, fatal on large ones.', 'Add or adjust the index, then re-measure rather than assuming.'], ar: 'الخطة الأول، بعدها السبب، بعدها الفهرس.' }
      },
      { d: 20, tEn: 'Transactions and isolation', tAr: 'الـ transactions والـ isolation',
        concept: [
          'الـ transaction بتجمع عمليات: يا كلها تنجح يا كلها ترجع (<code>COMMIT</code> / <code>ROLLBACK</code>). الـ <code>READ COMMITTED</code> (الافتراضي في Postgres) بيمنع قراءة بيانات غير مكتملة، لكن مش بيمنع lost update في نمط read-modify-write.',
          'الحل: عملية ذرّية في الـ SQL (<code>UPDATE accounts SET balance = balance - 100 WHERE id = 1 AND balance >= 100</code>) أو <code>SELECT ... FOR UPDATE</code> لتحجز الصف. اختار اللي بيقلل التعارض.'
        ],
        keys: ['transaction = كل أو لا شيء.', 'read-modify-write محتاج قفل أو عملية ذرّية.', 'التحقق من الرصيد لازم يكون جزء من نفس الـ statement.'],
        ref: { file: 'transfer.sql', needs: '', out: 'COMMIT', src: "BEGIN;\nUPDATE accounts SET balance = balance - 100 WHERE id = 1 AND balance >= 100;\nUPDATE accounts SET balance = balance + 100 WHERE id = 2;\nCOMMIT;" },
        task: {
          brief: 'اكتب <code>transfer(accounts, from, to, amount)</code>: بتحاكي transaction. لو الرصيد مش كافي ترجّع <code>{ ok: false, error: "insufficient" }</code> من غير أي تغيير. لو الحساب مش موجود <code>{ ok: false, error: "missing_account" }</code>. غير كده ترجّع <code>{ ok: true, balances: { id: balance } }</code> للحسابين بس.',
          entry: 'transfer',
          starter: "function transfer(accounts, from, to, amount) {\n  return { ok: true, balances: {} };\n}",
          solution: "function transfer(accounts, from, to, amount) {\n  var a = accounts[from], b = accounts[to];\n  if (a === undefined || b === undefined) return { ok: false, error: 'missing_account' };\n  if (a < amount) return { ok: false, error: 'insufficient' };\n  accounts[from] = a - amount;\n  accounts[to] = b + amount;\n  var out = {};\n  out[from] = accounts[from];\n  out[to] = accounts[to];\n  return { ok: true, balances: out };\n}",
          tests: [
            { name: 'moves money', args: [{ a: 500, b: 100 }, 'a', 'b', 100], expect: { ok: true, balances: { a: 400, b: 200 } } },
            { name: 'refuses an overdraft', args: [{ a: 50, b: 0 }, 'a', 'b', 100], expect: { ok: false, error: 'insufficient' } },
            { name: 'refuses a missing account', args: [{ a: 500 }, 'a', 'zz', 100], expect: { ok: false, error: 'missing_account' } },
            { name: 'allows an exact balance', args: [{ a: 100, b: 0 }, 'a', 'b', 100], expect: { ok: true, balances: { a: 0, b: 100 } } }
          ],
          hint: 'اختبر الوجود والرصيد قبل أي تعديل.'
        },
        quiz: [
          { q: 'Two concurrent read-modify-write updates at READ COMMITTED can cause:', o: ['A lost update', 'A syntax error', 'Nothing'], a: 0, why: 'Both read the same value and one overwrites the other.' },
          { q: 'Which fix avoids the lost update?', o: ['Retry forever', 'An atomic UPDATE with the condition, or SELECT FOR UPDATE', 'A bigger pool'], a: 1, why: 'Lock the row or do the arithmetic inside the statement.' }
        ],
        iq: { q: 'How do you keep balances correct under concurrent requests?', a: ['Do the arithmetic in the database with a condition in the same statement.', 'Wrap related writes in one transaction so partial states never commit.', 'Use SELECT FOR UPDATE when the logic needs a read before the write.', 'Test it with concurrent requests, not just sequential ones.'], ar: 'الذرّية في الـ SQL، والـ transaction حوالين الكتابات.' }
      }
    ] },

  { n: 6, en: 'Data modelling & API design', ar: 'تصميم الداتا والـ API',
    canEn: 'I can model relations, design resource endpoints with pagination, and keep the API contract stable.',
    canAr: 'أصمّم العلاقات، وأصمّم endpoints بـ pagination، وأحافظ على عقد الـ API.',
    days: [
      { d: 21, tEn: 'Modelling relations', tAr: 'تصميم العلاقات',
        concept: [
          'واحد لكثير: المفتاح الأجنبي على جهة الكتير (<code>books.author_id</code>). كثير لكثير: جدول وصل بمفتاح مركب (<code>book_id, tag_id</code>). واحد لواحد: نفس المفتاح بس unique على الجهتين.',
          'القرار المهم: هل البيانات دي كيان بيتسأل عنه لوحده ولا مجرد وصف جوه كيان؟ سطور الأوردر كيان (بتتجمع وبتتفلتر)، وعنوان الشحن ممكن يكون أعمدة في الأوردر لو مش بيتسأل عنه لوحده.'
        ],
        keys: ['FK على جهة الكتير في واحد لكثير.', 'join table في كثير لكثير.', 'كيان مستقل لو بيتسأل عنه لوحده.'],
        ref: { file: 'model.sql', needs: '', out: 'books.author_id -> authors.id\nbook_tags(book_id, tag_id)', src: "CREATE TABLE books (\n  id bigserial PRIMARY KEY,\n  author_id bigint NOT NULL REFERENCES authors(id)\n);\nCREATE TABLE book_tags (\n  book_id bigint NOT NULL REFERENCES books(id),\n  tag_id bigint NOT NULL REFERENCES tags(id),\n  PRIMARY KEY (book_id, tag_id)\n);" },
        task: {
          brief: 'اكتب <code>modelRelations(relations)</code>: بتستقبل array من <code>{ from, to, type }</code> حيث type واحد من <code>many-to-one</code> أو <code>many-to-many</code>. ترجّع array من strings: لـ many-to-one <code>"from.column -> to.id"</code> (مثال: <code>"books.author_id -&gt; authors.id"</code> — العمود = اسم to من غير s + _id)، ولـ many-to-many اسم جدول الوصل <code>"a_b"</code> بالحروف مرتبة أبجدياً.',
          entry: 'modelRelations',
          starter: "function modelRelations(relations) {\n  return [];\n}",
          solution: "function singular(name) { return name.replace(/s$/, ''); }\nfunction modelRelations(relations) {\n  return relations.map(function (r) {\n    if (r.type === 'many-to-one') return r.from + '.' + singular(r.to) + '_id -> ' + r.to + '.id';\n    var pair = [singular(r.from), singular(r.to)].sort();\n    return pair[0] + '_' + pair[1] + 's';\n  });\n}",
          tests: [
            { name: 'many-to-one puts the key on the many side', args: [[{ from: 'books', to: 'authors', type: 'many-to-one' }]], expect: ['books.author_id -> authors.id'] },
            { name: 'many-to-many makes a join table', args: [[{ from: 'books', to: 'tags', type: 'many-to-many' }]], expect: ['book_tags'] },
            { name: 'join table name is order independent', args: [[{ from: 'tags', to: 'books', type: 'many-to-many' }]], expect: ['book_tags'] }
          ],
          hint: 'شيل الـ s من آخر الاسم، وفي many-to-many رتّب الاسمين.'
        },
        quiz: [
          { q: 'Where does the foreign key go in one-to-many?', o: ['On the many side', 'On the one side', 'In a join table'], a: 0, why: 'Each row on the many side points at its parent.' },
          { q: 'When should a nested list become its own table?', o: ['Always', 'When it is queried or aggregated on its own', 'When it is short'], a: 1, why: 'Separate rows can be indexed, joined and constrained.' }
        ],
        iq: { q: 'How do you decide between columns, a child table, or a JSON column?', a: ['Child table when the items are queried, aggregated or constrained independently.', 'Columns when the fields are fixed and always read with the parent.', 'JSON when the payload is opaque to the database and never filtered on.', 'Whatever I choose, the shape is enforced by constraints or a schema.'], ar: 'السؤال: هل هتتسأل عنه لوحده؟' }
      },
      { d: 22, tEn: 'Resources, pagination, versioning', tAr: 'الـ resources والـ pagination والـ versioning',
        concept: [
          'الـ REST بيمثل الموارد بمسارات أسماء جمع (<code>/orders/42/items</code>) والأفعال من الـ method. الفلترة والترتيب في الـ query string، والـ pagination بـ cursor أفضل من offset لأنه مش بيتزحلق مع الإدخال.',
          'التغيير اللي بيكسر العقد: حذف حقل، تغيير نوعه، تغيير معنى status. الإضافة متوافقة. لو لازم تكسر، اعمل <code>/v2</code> أو field جديد مع فترة انتقال.'
        ],
        keys: ['أسماء جمع + method = فعل.', 'cursor pagination للبيانات المتغيرة.', 'الإضافة متوافقة، الحذف كسر.'],
        ref: { file: 'list.js', needs: '', out: '{ data: [...], nextCursor: "42" }', src: "GET /orders?limit=20&cursor=eyJpZCI6NDJ9\n\n{\n  \"data\": [ { \"id\": 43 } ],\n  \"nextCursor\": \"43\"\n}" },
        task: {
          brief: 'اكتب <code>paginate(items, cursor, limit)</code>: العناصر مرتبة بالـ id تصاعدياً. الـ cursor هو آخر id اترجع (أو null للبداية)، و<code>limit</code> بحد أقصى 3 في الاختبار ده. ترجّع <code>{ data, nextCursor }</code> — الـ nextCursor آخر id في الصفحة لو فيه عناصر بعدها، وإلا <code>null</code>.',
          entry: 'paginate',
          starter: "function paginate(items, cursor, limit) {\n  return { data: [], nextCursor: null };\n}",
          solution: "function paginate(items, cursor, limit) {\n  var sorted = items.slice().sort(function (a, b) { return a.id - b.id; });\n  var start = 0;\n  if (cursor !== null && cursor !== undefined) {\n    for (var i = 0; i < sorted.length; i++) if (sorted[i].id > cursor) { start = i; break; }\n    if (start === 0) start = sorted.filter(function (x) { return x.id <= cursor; }).length;\n  }\n  var page = sorted.slice(start, start + limit);\n  var more = start + limit < sorted.length;\n  return { data: page, nextCursor: more && page.length ? page[page.length - 1].id : null };\n}",
          tests: [
            { name: 'first page', args: [[{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }], null, 2], expect: { data: [{ id: 1 }, { id: 2 }], nextCursor: 2 } },
            { name: 'second page', args: [[{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }], 2, 2], expect: { data: [{ id: 3 }, { id: 4 }], nextCursor: null } },
            { name: 'last page has no cursor', args: [[{ id: 1 }, { id: 2 }], 1, 2], expect: { data: [{ id: 2 }], nextCursor: null } },
            { name: 'sorts before slicing', args: [[{ id: 3 }, { id: 1 }], null, 1], expect: { data: [{ id: 1 }], nextCursor: 1 } }
          ],
          hint: 'رتّب الأول، وبعدين ابدأ من أول id أكبر من الـ cursor.'
        },
        quiz: [
          { q: 'Main advantage of cursor pagination?', o: ['Simpler', 'Stable when rows change', 'Fewer columns'], a: 1, why: 'Offset shifts when data is inserted or deleted.' },
          { q: 'Which is a breaking change?', o: ['Adding an optional field', 'Removing a field clients read', 'Adding an endpoint'], a: 1, why: 'Clients that read the removed field break.' }
        ],
        iq: { q: 'Design the list endpoint for orders.', a: ['GET /orders with limit and cursor, capped limit, stable ordering by (created_at, id).', 'Filters as query params with a whitelist, never raw column names from the client.', 'Response includes data and nextCursor, no total count unless asked (it is expensive).', 'Errors keep the same shape as every other endpoint.'], ar: 'limit بسقف، cursor، وترتيب ثابت.' }
      },
      { d: 23, tEn: 'The N+1 problem', tAr: 'مشكلة N+1',
        concept: [
          'لو جبت 20 أوردر وبعدين لكل أوردر استعلام للعميل، ده 21 استعلام. الـ latency بيتضاعف مع عدد الصفوف، والـ database بتتعب من round trips مش من الشغل نفسه.',
          'الحل: join واحد، أو استعلامين (الأوردرز + العملاء بـ <code>WHERE id IN (...)</code>) وبعدها تجميع في الذاكرة. الحل التاني أنضف لو العلاقة كبيرة أو متداخلة.'
        ],
        keys: ['N+1 = استعلام لكل صف.', 'join أو IN batch.', 'قيس عدد الاستعلامات في الاختبار.'],
        ref: { file: 'batch.js', needs: '', out: 'queries: 2', src: "const orders = await db.query('SELECT * FROM orders LIMIT 20');\nconst ids = orders.rows.map(o => o.customer_id);\nconst customers = await db.query('SELECT * FROM customers WHERE id = ANY($1)', [ids]);" },
        task: {
          brief: 'اكتب <code>attachCustomers(orders, customers)</code>: بترجّع array من <code>{ id, total, customer: { id, name } }</code> بترتيب الأوردرز، من غير ما تعمل استعلام لكل صف. لو العميل مش موجود، <code>customer: null</code>.',
          entry: 'attachCustomers',
          starter: "function attachCustomers(orders, customers) {\n  return orders.map(function (o) { return { id: o.id, total: o.total, customer: null }; });\n}",
          solution: "function attachCustomers(orders, customers) {\n  var byId = {};\n  customers.forEach(function (c) { byId[c.id] = { id: c.id, name: c.name }; });\n  return orders.map(function (o) {\n    return { id: o.id, total: o.total, customer: byId[o.customer_id] || null };\n  });\n}",
          tests: [
            { name: 'attaches the customer', args: [[{ id: 1, total: 50, customer_id: 7 }], [{ id: 7, name: 'mona' }]], expect: [{ id: 1, total: 50, customer: { id: 7, name: 'mona' } }] },
            { name: 'missing customer is null', args: [[{ id: 2, total: 10, customer_id: 9 }], []], expect: [{ id: 2, total: 10, customer: null }] },
            { name: 'keeps order and shares lookups', args: [[{ id: 1, total: 5, customer_id: 1 }, { id: 2, total: 6, customer_id: 1 }], [{ id: 1, name: 'ali' }]], expect: [{ id: 1, total: 5, customer: { id: 1, name: 'ali' } }, { id: 2, total: 6, customer: { id: 1, name: 'ali' } }] }
          ],
          hint: 'ابني خريطة بالـ id مرة واحدة.'
        },
        quiz: [
          { q: 'What is the N+1 problem?', o: ['One query per row', 'A slow join', 'Too many indexes'], a: 0, why: 'Each row triggers another round trip.' },
          { q: 'Which fix scales best for large child sets?', o: ['A join with all columns', 'Two queries with IN and in-memory grouping', 'Caching forever'], a: 1, why: 'Batching keeps queries constant as rows grow.' }
        ],
        iq: { q: 'How do you find and fix N+1 queries?', a: ['Log the query count per request and watch it grow with page size.', 'Replace per-row lookups with a join or one IN query and group in memory.', 'Add an index on the foreign key used by the batch.', 'Keep a test that asserts the query count for a list endpoint.'], ar: 'عدّ الاستعلامات، بعدين batch.' }
      },
      { d: 24, tEn: 'API contracts and change', tAr: 'عقد الـ API والتغيير',
        concept: [
          'العقد هو اللي العميل بيعتمد عليه: المسارات، الحقول، الأنواع، معاني الـ status. وثّقه (OpenAPI أو على الأقل مثال لكل endpoint) واختبره، عشان التغيير غير المقصود يبان في CI مش عند العميل.',
          'قبل أي تغيير اسأل: هل بيضيف ولا بيشيل؟ الإضافة (حقل اختياري، endpoint جديد) آمنة. الحذف أو تغيير النوع أو تغيير المعنى كسر — محتاج version أو فترة انتقال بحقلين.'
        ],
        keys: ['العقد مكتوب ومختبر.', 'الإضافة آمنة والحذف كسر.', 'التغيير الكاسر محتاج version.'],
        ref: { file: 'contract.json', needs: '', out: 'breaking: removed field "total"', src: "{\n  \"GET /orders\": {\n    \"response\": { \"id\": \"number\", \"total\": \"number\", \"status\": \"string\" }\n  }\n}" },
        task: {
          brief: 'اكتب <code>breakingChanges(oldShape, newShape)</code>: بتستقبل خريطة حقول لنوعها. ترجّع array من strings: <code>"removed: X"</code> لكل حقل اختفى، و<code>"type changed: X"</code> لكل حقل نوعه اتغير. الإضافات مش كسر. رتّب النتيجة: المحذوف الأول بعدين النوع، وكل واحد أبجدياً.',
          entry: 'breakingChanges',
          starter: "function breakingChanges(oldShape, newShape) {\n  return [];\n}",
          solution: "function breakingChanges(oldShape, newShape) {\n  var removed = [], changed = [];\n  Object.keys(oldShape).forEach(function (k) {\n    if (!(k in newShape)) removed.push('removed: ' + k);\n    else if (oldShape[k] !== newShape[k]) changed.push('type changed: ' + k);\n  });\n  return removed.sort().concat(changed.sort());\n}",
          tests: [
            { name: 'detects a removed field', args: [{ id: 'number', total: 'number' }, { id: 'number' }], expect: ['removed: total'] },
            { name: 'detects a type change', args: [{ id: 'number' }, { id: 'string' }], expect: ['type changed: id'] },
            { name: 'additions are compatible', args: [{ id: 'number' }, { id: 'number', note: 'string' }], expect: [] },
            { name: 'removed before changed', args: [{ a: 'number', b: 'number', c: 'string' }, { b: 'string' }], expect: ['removed: a', 'removed: c', 'type changed: b'] }
          ],
          hint: 'لف على مفاتيح القديم، وصنّف في مصفوفتين.'
        },
        quiz: [
          { q: 'Which change needs a new API version?', o: ['Adding a field', 'Changing a field type', 'Adding an endpoint'], a: 1, why: 'Existing clients parse the old type.' },
          { q: 'What makes a contract test useful?', o: ['It runs in CI on every change', 'It runs once at launch', 'It replaces integration tests'], a: 0, why: 'It catches accidental contract breaks before deploy.' }
        ],
        iq: { q: 'How do you roll out a breaking API change?', a: ['Add the new field or endpoint alongside the old one.', 'Migrate clients and monitor usage of the old shape.', 'Deprecate with a date and a clear error message.', 'Remove only when the old shape is unused.'], ar: 'إضافة، ترحيل، إعلان إيقاف، بعدين حذف.' }
      }
    ] }

  ]);
})(typeof window !== 'undefined' ? window : globalThis);
