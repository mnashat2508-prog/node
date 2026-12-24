/* Units 7-8: authentication & security, testing & observability. */
(function (g) {
  g.COURSE_UNITS = (g.COURSE_UNITS || []).concat([

  { n: 7, en: 'Auth & security', ar: 'المصادقة والأمان',
    canEn: 'I can store passwords properly, run sessions or JWTs, enforce ownership, and close the common holes.',
    canAr: 'أخزّن الباسورد صح، وأشغّل sessions أو JWT، وأفرض الملكية، وأقفل الثغرات الشائعة.',
    days: [
      { d: 25, tEn: 'Passwords and tokens', tAr: 'الباسوردات والـ tokens',
        concept: [
          'الباسورد بيتخزن hash بطيء مع salt (bcrypt / scrypt / argon2). السرعة عدو هنا: كل زيادة في التكلفة بتخلي تخمين الجدول المسروق أغلى. المقارنة بتحصل بالدالة نفسها، مش بـ <code>===</code>.',
          'الـ session معناها الحالة عندك (مفتاح عشوائي في الكوكيز + صف في الداتابيز) فتقدر تلغيها فوراً. الـ JWT معناه الحالة في الـ token نفسه، مفيش استعلام، لكن مفيش إلغاء من غير denylist. اختار حسب حاجتك للإلغاء الفوري.'
        ],
        keys: ['hash بطيء + salt، مش تشفير ولا SHA خام.', 'session تقدر تلغيها، JWT أسرع وأصعب في الإلغاء.', 'الـ token في cookie httpOnly مش في localStorage.'],
        ref: { file: 'auth.js', needs: '', out: 'match: true / false', src: "const { scryptSync, randomBytes, timingSafeEqual } = require('node:crypto');\nconst salt = randomBytes(16);\nconst hash = scryptSync(password, salt, 64);\nconst ok = timingSafeEqual(hash, scryptSync(attempt, salt, 64));" },
        task: {
          brief: 'اكتب <code>decodeJwt(token, now)</code>: بتفك الـ payload من token شكل <code>header.payload.signature</code> (base64url) وترجّع <code>{ valid, payload, reason }</code>. الـ valid بتبقى true لو الـ payload فيه <code>sub</code> و<code>exp</code> والـ <code>exp * 1000 &gt; now</code>. سبب الفشل: <code>"malformed"</code> أو <code>"expired"</code> أو <code>"missing_claims"</code>. (التحقق من التوقيع مش هنا — ده بيحتاج المفتاح.)',
          entry: 'decodeJwt',
          starter: "function decodeJwt(token, now) {\n  return { valid: false, payload: null, reason: 'malformed' };\n}",
          solution: "function decodeJwt(token, now) {\n  if (typeof token !== 'string') return { valid: false, payload: null, reason: 'malformed' };\n  var parts = token.split('.');\n  if (parts.length !== 3) return { valid: false, payload: null, reason: 'malformed' };\n  var payload;\n  try {\n    var json = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));\n    payload = JSON.parse(json);\n  } catch (e) { return { valid: false, payload: null, reason: 'malformed' } }\n  if (!payload || !payload.sub || !payload.exp) return { valid: false, payload: payload, reason: 'missing_claims' };\n  if (payload.exp * 1000 <= now) return { valid: false, payload: payload, reason: 'expired' };\n  return { valid: true, payload: payload, reason: null };\n}",
          tests: [
            { name: 'rejects a token without three parts', args: ['abc.def', 0], expect: { valid: false, payload: null, reason: 'malformed' } },
            { name: 'rejects missing claims', args: ['h.' + btoa(JSON.stringify({ sub: 'u1' })).replace(/=/g, '') + '.s', 0], expect: { valid: false, payload: { sub: 'u1' }, reason: 'missing_claims' } },
            { name: 'rejects an expired token', args: ['h.' + btoa(JSON.stringify({ sub: 'u1', exp: 100 })).replace(/=/g, '') + '.s', 200000], expect: { valid: false, payload: { sub: 'u1', exp: 100 }, reason: 'expired' } },
            { name: 'accepts a live token', args: ['h.' + btoa(JSON.stringify({ sub: 'u1', exp: 1000 })).replace(/=/g, '') + '.s', 500000], expect: { valid: true, payload: { sub: 'u1', exp: 1000 }, reason: null } }
          ],
          hint: 'atob مع تحويل - و _ لـ + و /، وشيل = من النهاية لو محتاج.'
        },
        quiz: [
          { q: 'How should passwords be stored?', o: ['Encrypted with a shared key', 'A salted slow hash', 'SHA-256'], a: 1, why: 'Slow salted hashing makes a stolen table expensive to crack.' },
          { q: 'What does a JWT signature prove?', o: ['The payload is secret', 'It was issued by the key holder and is unmodified', 'The user is active'], a: 1, why: 'Integrity and origin, not confidentiality.' }
        ],
        iq: { q: 'Session cookie or JWT: how do you choose?', a: ['If I need instant revocation and a single server or shared store, sessions are simpler.', 'JWTs help when many services must verify without a lookup per request.', 'Either way the token lives in an httpOnly, Secure cookie, short-lived, with rotation.', 'I add a denylist or short TTL when revocation matters with JWTs.'], ar: 'الإلغاء الفوري هو اللي بيحسم الاختيار.' }
      },
      { d: 26, tEn: 'Refresh tokens and rotation', tAr: 'الـ refresh والـ rotation',
        concept: [
          'الـ access token قصير العمر (دقايق) والـ refresh طويل، ومخزّن بشكل آمن. لما الـ access يخلص، العميل بيطلب واحد جديد بالـ refresh. ده بيقلل ضرر تسريب access token.',
          'الـ rotation: كل استخدام للـ refresh بيصدر واحد جديد ويلغي القديم. لو القديم استُخدم تاني، ده معناه إنه اتسرق — فالرد: ألغي العائلة كلها وسجّل الحادثة.'
        ],
        keys: ['access قصير + refresh طويل.', 'rotation = واحد جديد لكل استخدام.', 'إعادة استخدام قديم = سرقة → ألغي العائلة.'],
        ref: { file: 'rotate.js', needs: '', out: 'reuse detected, family revoked', src: "if (!store[token] || store[token].used) {\n  revokeFamily(store[token].family);\n  throw new AppError('TOKEN_REUSE', 'refresh token reused', 401);\n}\nstore[token].used = true;\nreturn issue(store[token].family);" },
        task: {
          brief: 'اكتب <code>useRefresh(store, token)</code>: الـ store فيه <code>{ token: { family, used } }</code>. لو الـ token مش موجود ترجّع <code>{ ok: false, reason: "unknown" }</code>. لو مستخدم قبل كده، علّم كل عائلة الـ token إنها ملغية وارجع <code>{ ok: false, reason: "reuse" }</code>. غير كده علّمه مستخدم وارجع <code>{ ok: true, token: "new-" + token }</code>.',
          entry: 'useRefresh',
          starter: "function useRefresh(store, token) {\n  return { ok: false, reason: 'unknown' };\n}",
          solution: "function useRefresh(store, token) {\n  var entry = store[token];\n  if (!entry) return { ok: false, reason: 'unknown' };\n  if (entry.used) {\n    Object.keys(store).forEach(function (k) { if (store[k].family === entry.family) store[k].revoked = true; });\n    return { ok: false, reason: 'reuse' };\n  }\n  entry.used = true;\n  return { ok: true, token: 'new-' + token };\n}",
          tests: [
            { name: 'fresh token rotates', args: [{ t1: { family: 'f1', used: false } }, 't1'], expect: { ok: true, token: 'new-t1' } },
            { name: 'unknown token fails', args: [{}, 'nope'], expect: { ok: false, reason: 'unknown' } },
            { name: 'second use is reuse', args: [{ t1: { family: 'f1', used: true } }, 't1'], expect: { ok: false, reason: 'reuse' } }
          ],
          hint: 'شوف الـ entry، بعدين used.'
        },
        quiz: [
          { q: 'What does rotation detect?', o: ['Expired tokens', 'Reuse of a stolen refresh token', 'Slow queries'], a: 1, why: 'Reuse means two parties hold the same token.' },
          { q: 'Why keep access tokens short-lived?', o: ['Less storage', 'Limits the damage of a leak', 'Avoids CORS'], a: 1, why: 'A short window limits misuse.' }
        ],
        iq: { q: 'How does your refresh flow behave when a token is stolen?', a: ['Access tokens expire in minutes, so a leaked one dies quickly.', 'Refresh tokens rotate, so the thief and the real user cannot both keep working.', 'Reuse revokes the whole family and is logged as a security event.', 'The user is asked to sign in again on that device.'], ar: 'rotation + إلغاء العائلة + log.' }
      },
      { d: 27, tEn: 'Authorisation: ownership and roles', tAr: 'الصلاحيات: الملكية والأدوار',
        concept: [
          'المصادقة بتقول مين أنت، الصلاحيات بتقول تعمل إيه. أشهر ثغرة في تطبيقات الـ API: IDOR — المستخدم بيغيّر الـ id في المسار ويشوف بيانات غيره، لأن الكود جاب المورد من غير ما يتأكد إنه بتاعه.',
          'الترتيب الصح: هل الطلب متصادق؟ هل الدور بيسمح بالفعل؟ هل المورد بتاعه؟ والأخير مش اختياري. الـ deny by default: أي endpoint جديد مقفول لحد ما تقرر مين يوصله.'
        ],
        keys: ['IDOR = فحص ملكية ناقص.', 'deny by default.', 'الصلاحية على السيرفر في كل request.'],
        ref: { file: 'authz.js', needs: '', out: '403 ownership', src: "const order = await repo.findById(req.params.id);\nif (!order) throw new NotFound();\nif (order.userId !== req.user.id && req.user.role !== 'admin') {\n  throw new Forbidden();\n}" },
        task: {
          brief: 'اكتب <code>canAccess(user, resource)</code>: ترجّع <code>true</code> لو <code>user.role === "admin"</code>، أو لو المورد <code>public</code>، أو لو <code>resource.ownerId === user.id</code>، أو لو المستخدم عنده الصلاحية المطلوبة في <code>user.perms</code> والـ resource محدد <code>requiredPerm</code>. غير كده false.',
          entry: 'canAccess',
          starter: "function canAccess(user, resource) {\n  return false;\n}",
          solution: "function canAccess(user, resource) {\n  if (!user || !resource) return false;\n  if (user.role === 'admin') return true;\n  if (resource.public === true) return true;\n  if (resource.ownerId !== undefined && resource.ownerId === user.id) return true;\n  if (resource.requiredPerm && Array.isArray(user.perms) && user.perms.indexOf(resource.requiredPerm) >= 0) return true;\n  return false;\n}",
          tests: [
            { name: 'admin passes', args: [{ id: 1, role: 'admin', perms: [] }, { ownerId: 99 }], expect: true },
            { name: 'owner passes', args: [{ id: 5, role: 'user', perms: [] }, { ownerId: 5 }], expect: true },
            { name: 'other user is denied', args: [{ id: 5, role: 'user', perms: [] }, { ownerId: 6 }], expect: false },
            { name: 'permission grant passes', args: [{ id: 5, role: 'user', perms: ['orders:read'] }, { ownerId: 6, requiredPerm: 'orders:read' }], expect: true },
            { name: 'public resource passes', args: [{ id: 5, role: 'user', perms: [] }, { ownerId: 6, public: true }], expect: true }
          ],
          hint: 'admin ثم public ثم owner ثم perm.'
        },
        quiz: [
          { q: 'A user reads another user order by changing the id. What is missing?', o: ['Authentication', 'An ownership check', 'Rate limiting'], a: 1, why: 'This is IDOR: the object is loaded without checking who owns it.' },
          { q: 'Safest default for a new endpoint?', o: ['Open to authenticated users', 'Deny until granted', 'Open to everyone'], a: 1, why: 'A forgotten check then fails closed.' }
        ],
        iq: { q: 'How do you make sure every endpoint checks permissions?', a: ['Authorisation lives in middleware plus an explicit ownership check in the service.', 'New routes start closed and are opened deliberately.', 'Tests include the negative case: another user must get 403 or 404.', 'Sensitive actions re-check the role from the database, not only the token claim.'], ar: 'اختبار سلبي لكل endpoint: مستخدم تاني لازم يترفض.' }
      },
      { d: 28, tEn: 'The common holes', tAr: 'الثغرات الشائعة',
        concept: [
          'الحقن: أي قيمة من العميل بتروح في نص استعلام = ثغرة. الحل parameterised queries دايماً. الحقن مش بس SQL — NoSQL و ORM raw fragments و shell كمان.',
          'Mass assignment: لو عملت <code>Object.assign(user, req.body)</code> العميل بيحدد <code>role</code>. الحل: قائمة حقول مسموحة. وكمان: rate limit على تسجيل الدخول، CORS مضبوط، CSP، وعدم تسريب تفاصيل في الأخطاء.'
        ],
        keys: ['parameterised queries دايماً.', 'قائمة حقول مسموحة للتحديث.', 'rate limit + CSP + CORS مضبوط.'],
        ref: { file: 'safe.js', needs: '', out: "SELECT * FROM users WHERE email = $1  [ 'a@x.com' ]", src: "await db.query('SELECT * FROM users WHERE email = $1', [email]);\n// never: 'SELECT * FROM users WHERE email = ' + email" },
        task: {
          brief: 'اكتب <code>safeUpdate(input, allowed)</code>: بترجّع <code>{ fields }</code> فيه الحقول المسموحة بس اللي موجودة في الـ input (مع تجاهل <code>role</code> و<code>isAdmin</code> دايماً)، أو <code>{ error: "no_fields" }</code> لو مفيش حقل. و<code>redact(obj)</code> بترجّع نسخة بدون أي مفتاح اسمه <code>password</code> أو <code>token</code> أو <code>authorization</code> (بأي حالة أحرف).',
          entry: 'safeUpdate',
          starter: "function safeUpdate(input, allowed) {\n  return { fields: {} };\n}",
          solution: "var BLOCKED = ['role', 'isadmin'];\nfunction safeUpdate(input, allowed) {\n  var fields = {};\n  allowed.forEach(function (k) {\n    if (BLOCKED.indexOf(k.toLowerCase()) >= 0) return;\n    if (input[k] !== undefined) fields[k] = input[k];\n  });\n  if (!Object.keys(fields).length) return { error: 'no_fields' };\n  return { fields: fields };\n}",
          tests: [
            { name: 'keeps allowed fields only', args: [{ name: 'mona', email: 'a@x.com', role: 'admin' }, ['name', 'email', 'role']], expect: { fields: { name: 'mona', email: 'a@x.com' } } },
            { name: 'reports nothing to update', args: [{ role: 'admin' }, ['role']], expect: { error: 'no_fields' } },
            { name: 'ignores blocked fields whatever the case', args: [{ isAdmin: true, name: 'x' }, ['isAdmin', 'name']], expect: { fields: { name: 'x' } } }
          ],
          hint: 'لف على allowed مش على input.'
        },
        quiz: [
          { q: 'How do you stop SQL injection?', o: ['Escape quotes', 'Parameterised queries', 'Block the word SELECT'], a: 1, why: 'Binding keeps data out of the SQL text.' },
          { q: 'What does CORS control?', o: ['Who can log in', 'Which origins a browser may read', 'Server rate limits'], a: 1, why: 'It is a browser read policy, not auth.' }
        ],
        iq: { q: 'What security checks do you run before shipping an endpoint?', a: ['Input validated and parameterised everywhere, with a field allowlist for writes.', 'Auth and ownership checks, plus a negative test for another user.', 'Rate limiting on auth and expensive routes, no secrets in logs.', 'Errors generic, headers set (CSP, HSTS), dependencies scanned.'], ar: 'قائمة قصيرة تتحقق قبل أي deploy.' }
      }
    ] },

  { n: 8, en: 'Testing & observability', ar: 'الاختبارات والمراقبة',
    canEn: 'I can test at the right level, isolate the database, and run a service you can debug from logs.',
    canAr: 'أختبر على المستوى الصح، وأعزل الداتابيز، وأشغّل خدمة تقدر تصلّحها من اللوج.',
    days: [
      { d: 29, tEn: 'node:test and assertions', tAr: 'node:test والـ assertions',
        concept: [
          'Node فيه test runner مدمج: <code>node --test</code> بيلاقي ملفات <code>*.test.js</code>، و<code>node:assert/strict</code> بيديك <code>equal</code> و<code>deepEqual</code> و<code>throws</code>. مفيش حاجة تتنصّب.',
          'الاختبار الجيد بيختبر سلوك: مدخل معروف → ناتج معروف. الأخطاء المتوقعة تتختبر بـ <code>assert.throws</code>، والحالات الحدّية (فاضي، صفر، null) جزء من المجموعة مش استثناء.'
        ],
        keys: ['node --test بيلاقي الملفات لوحده.', 'deepEqual للمصفوفات والكائنات.', 'الحالات الحدّية جزء من الاختبار.'],
        ref: { file: 'sum.test.js', needs: '', out: 'ok 1 - adds two numbers\nok 2 - throws on a string', src: "const test = require('node:test');\nconst assert = require('node:assert/strict');\n\ntest('adds two numbers', () => {\n  assert.equal(add(2, 3), 5);\n});\n\ntest('throws on a string', () => {\n  assert.throws(() => add('2', 3));\n});" },
        task: {
          brief: 'اكتب <code>deepEqual(actual, expected)</code>: مقارنة عميقة ترجّع <code>{ pass, path }</code>. لو متساويين <code>pass: true</code> و<code>path: null</code>. لو مختلفين <code>pass: false</code> و<code>path</code> = المسار لأول اختلاف زي <code>"a[1].b"</code> أو <code>"[0]"</code>. المصفوفات والكائنات والأرقام والـ null كلها مدعومة.',
          entry: 'deepEqual',
          starter: "function deepEqual(actual, expected) {\n  return { pass: false, path: '' };\n}",
          solution: "function same(a, b, path) {\n  if (a === b) return null;\n  if (typeof a !== typeof b) return path || 'value';\n  if (a === null || b === null) return path || 'value';\n  if (typeof a !== 'object') return path || 'value';\n  var aArr = Array.isArray(a), bArr = Array.isArray(b);\n  if (aArr !== bArr) return path || 'value';\n  if (aArr) {\n    if (a.length !== b.length) return path || 'length';\n    for (var i = 0; i < a.length; i++) {\n      var r = same(a[i], b[i], (path ? path : '') + '[' + i + ']');\n      if (r) return r;\n    }\n    return null;\n  }\n  var keys = Object.keys(a).concat(Object.keys(b).filter(function (k) { return !(k in a); }));\n  for (var j = 0; j < keys.length; j++) {\n    var k = keys[j];\n    var p = path ? path + '.' + k : k;\n    var res = same(a[k], b[k], p);\n    if (res) return res;\n  }\n  return null;\n}\nfunction deepEqual(actual, expected) {\n  var diff = same(actual, expected, '');\n  return diff === null ? { pass: true, path: null } : { pass: false, path: diff };\n}",
          tests: [
            { name: 'equal scalars pass', args: [5, 5], expect: { pass: true, path: null } },
            { name: 'different scalars fail', args: [5, 6], expect: { pass: false, path: 'value' } },
            { name: 'nested array path', args: [[{ a: 1 }, { b: 2 }], [{ a: 1 }, { b: 3 }]], expect: { pass: false, path: '[1].b' } },
            { name: 'objects with the same keys pass', args: [{ a: [1, 2] }, { a: [1, 2] }], expect: { pass: true, path: null } }
          ],
          hint: 'دالة مساعدة بترجع مسار أول اختلاف أو null.'
        },
        quiz: [
          { q: 'Which assert compares arrays and objects by value?', o: ['equal', 'deepEqual', 'ok'], a: 1, why: 'equal compares references for objects; deepEqual compares structure.' },
          { q: 'Where do edge cases belong?', o: ['In the same suite as the happy path', 'In production', 'Nowhere'], a: 0, why: 'Edge cases are the tests most likely to catch real bugs.' }
        ],
        iq: { q: 'What do you test in a backend service, and at which level?', a: ['Unit tests for pure logic: validation, calculations, mappers.', 'Integration tests for the HTTP layer against a real test database.', 'Contract tests for the response shape clients depend on.', 'A few end-to-end checks for critical flows only, since they are slow.'], ar: 'أغلب الاختبارات unit و integration، و e2e للحرج بس.' }
      },
      { d: 30, tEn: 'Integration tests and isolation', tAr: 'اختبارات التكامل والعزل',
        concept: [
          'اختبار التكامل بيعدّي على الـ HTTP والـ middleware والـ database الحقيقية — ده اللي بيكشف مشاكل حقيقية: تحويل الأنواع، الـ transaction، شكل الخطأ. الـ mocks بتحمي من التغيير مش من الواقع.',
          'العزل: كل اختبار يبدأ من حالة معروفة. الأسرع: transaction بتترجع في الآخر. الأبطأ: truncate أو قاعدة جديدة. والمهم إن الاختبارات متعتمدش على ترتيب بعضها أو على وقت حقيقي.'
        ],
        keys: ['integration للعقد مع الداتابيز.', 'transaction rollback للعزل.', 'مفيش اعتماد على الترتيب أو الساعة.'],
        ref: { file: 'api.test.js', needs: 'supertest', out: '201 and a persisted row', src: "const res = await request(app).post('/orders').send({ total: 10 });\nassert.equal(res.status, 201);\nconst row = await db.query('SELECT * FROM orders WHERE id = $1', [res.body.id]);\nassert.equal(row.rows.length, 1);" },
        task: {
          brief: 'اكتب <code>parseTap(lines)</code>: بتستقبل array من سطور TAP من <code>node --test</code> وترجّع <code>{ pass, fail, names }</code>. السطور اللي بتبدأ بـ <code>"ok N - name"</code> نجاح، و<code>"not ok N - name"</code> فشل. تجاهل أي سطر تاني.',
          entry: 'parseTap',
          starter: "function parseTap(lines) {\n  return { pass: 0, fail: 0, names: [] };\n}",
          solution: "function parseTap(lines) {\n  var out = { pass: 0, fail: 0, names: [] };\n  lines.forEach(function (line) {\n    var fail = /^not ok \\d+ - (.+)$/.exec(line);\n    if (fail) { out.fail++; out.names.push(fail[1].trim()); return; }\n    var ok = /^ok \\d+ - (.+)$/.exec(line);\n    if (ok) { out.pass++; out.names.push(ok[1].trim()); }\n  });\n  return out;\n}",
          tests: [
            { name: 'counts a passing test', args: [['ok 1 - adds two numbers']], expect: { pass: 1, fail: 0, names: ['adds two numbers'] } },
            { name: 'counts a failing test', args: [['not ok 2 - rejects empty']], expect: { pass: 0, fail: 1, names: ['rejects empty'] } },
            { name: 'ignores noise lines', args: [['TAP version 13', 'ok 1 - a', '# tests 1', '1..1']], expect: { pass: 1, fail: 0, names: ['a'] } }
          ],
          hint: 'regex للاتنين، وابدأ بـ not ok عشان مايتلخبطش مع ok.'
        },
        quiz: [
          { q: 'Which is an integration test?', o: ['A pure function with fixed input', 'HTTP through the app to a test database', 'A lint check'], a: 1, why: 'It exercises the real layers together.' },
          { q: 'How do you keep tests isolated and fast?', o: ['Run them in random order', 'Roll back a transaction per test', 'Use production data'], a: 1, why: 'A rollback gives a clean state without cross-test interference.' }
        ],
        iq: { q: 'How do you test a POST endpoint properly?', a: ['Assert the status, the response shape and the row actually persisted.', 'Cover the validation failure and the conflict path, not just success.', 'Run against a real test database with a transaction rollback per test.', 'Assert the query count for list endpoints so N+1 does not creep in.'], ar: 'الرد + الحالة في الداتابيز + المسار السلبي.' }
      },
      { d: 31, tEn: 'Structured logging', tAr: 'اللوج المنظّم',
        concept: [
          'اللوج في الإنتاج بيتقرأ بآلة: JSON بسطر واحد لكل حدث، فيه <code>level</code> و<code>time</code> و<code>msg</code> و<code>requestId</code>. النص الحر بيبقى غير قابل للبحث، والـ console.log المتفرق بيدفن المعلومة المهمة.',
          'الـ requestId بيتولد عند أول middleware وبيتنقل في كل اللوج والرد. أي شكوى من العميل بمعرّف = سطر واحد تعرفه. وممنوع تسجيل باسورد أو token أو Authorization.'
        ],
        keys: ['JSON سطر واحد لكل حدث.', 'requestId في كل سطر وفي رد الخطأ.', 'redact للأسرار قبل الكتابة.'],
        ref: { file: 'log.js', needs: '', out: '{"level":"info","msg":"order created","requestId":"r-1","orderId":42}', src: "function log(level, msg, fields) {\n  process.stdout.write(JSON.stringify({ level, time: new Date().toISOString(), msg, ...fields }) + '\\n');\n}\nlog('info', 'order created', { requestId: req.id, orderId: 42 });" },
        task: {
          brief: 'اكتب <code>logLine(level, msg, fields)</code>: ترجّع string JSON فيه <code>level</code> و<code>msg</code> وكل الـ fields، مع حذف أي مفتاح اسمه <code>password</code> أو <code>token</code> أو <code>authorization</code> (بأي حالة)، وحذف أي قيمة <code>undefined</code>. المفاتيح مرتبة أبجدياً داخل الـ object.',
          entry: 'logLine',
          starter: "function logLine(level, msg, fields) {\n  return '';\n}",
          solution: "var HIDE = ['password', 'token', 'authorization'];\nfunction logLine(level, msg, fields) {\n  var out = { level: level, msg: msg };\n  Object.keys(fields || {}).forEach(function (k) {\n    if (HIDE.indexOf(k.toLowerCase()) >= 0) return;\n    if (fields[k] === undefined) return;\n    out[k] = fields[k];\n  });\n  var sorted = {};\n  Object.keys(out).sort().forEach(function (k) { sorted[k] = out[k]; });\n  return JSON.stringify(sorted);\n}",
          tests: [
            { name: 'keeps safe fields', args: ['info', 'order created', { orderId: 42 }], expect: '{"level":"info","msg":"order created","orderId":42}' },
            { name: 'drops secrets', args: ['info', 'login', { password: 'x', userId: 7 }], expect: '{"level":"info","msg":"login","userId":7}' },
            { name: 'drops undefined', args: ['warn', 'slow', { ms: 900, cache: undefined }], expect: '{"level":"warn","ms":900,"msg":"slow"}' },
            { name: 'sorts keys', args: ['error', 'boom', { z: 1, a: 2 }], expect: '{"a":2,"level":"error","msg":"boom","z":1}' }
          ],
          hint: 'ابنِ object جديد، بعدين رتّب مفاتيحه قبل JSON.stringify.'
        },
        quiz: [
          { q: 'Why structured logs instead of text?', o: ['They are shorter', 'They can be filtered and aggregated by field', 'They look better'], a: 1, why: 'Machines need fields to search and count.' },
          { q: 'What belongs in every log line for a request?', o: ['The user password', 'The request id', 'The full body'], a: 1, why: 'The request id ties the whole request together.' }
        ],
        iq: { q: 'How would you debug a slow request from a user complaint?', a: ['Ask for the request id shown in the error response.', 'Pull every log line for that id and read the timings between steps.', 'Check the query durations and any outbound calls in the same window.', 'Then add the missing instrumentation so the next report is faster.'], ar: 'requestId هو الخيط اللي بيوصل الشكوى باللوج.' }
      },
      { d: 32, tEn: 'Health checks and graceful shutdown', tAr: 'الـ health والـ shutdown',
        concept: [
          'liveness = العملية عايشة (لو ماتت، أعد تشغيلها). readiness = جاهزة تستقبل ترافيك (الداتابيز متصلة، الـ migrations خلصت). خلطهم بيخلي الـ orchestrator يعيد تشغيل خدمة شغالة أو يبعتلها ترافيك مش جاهزة.',
          'SIGTERM معناه: بطّل استقبال جديد، كمّل الـ requests الجارية، اقفل الـ pool، واخرج بـ 0. لو ما عملتش كده، كل deploy بيقطع ردود نص الطريق.'
        ],
        keys: ['liveness ≠ readiness.', 'SIGTERM: وقف الجديد وكمّل الجاري.', 'مهلة قصوى للـ shutdown وبعدها اخرج.' ],
        ref: { file: 'lifecycle.js', needs: '', out: 'draining, then exit 0', src: "process.on('SIGTERM', async () => {\n  server.close();\n  await drainInFlight(10000);\n  await pool.end();\n  process.exit(0);\n});" },
        task: {
          brief: 'اكتب <code>healthReport(checks)</code>: بتستقبل <code>{ db, migrations, queue }</code> كل واحد فيهم <code>"ok"</code> أو <code>"down"</code> أو <code>"pending"</code>. ترجّع <code>{ live, ready, reasons }</code>: <code>live</code> true دايماً (العملية بترد)، و<code>ready</code> true بس لو db ok وmigrations ok، و<code>reasons</code> فيها أسماء اللي مش ok أو pending مرتبة أبجدياً.',
          entry: 'healthReport',
          starter: "function healthReport(checks) {\n  return { live: true, ready: false, reasons: [] };\n}",
          solution: "function healthReport(checks) {\n  var reasons = [];\n  Object.keys(checks || {}).forEach(function (k) {\n    if (checks[k] !== 'ok') reasons.push(k);\n  });\n  var ready = checks && checks.db === 'ok' && checks.migrations === 'ok';\n  return { live: true, ready: !!ready, reasons: reasons.sort() };\n}",
          tests: [
            { name: 'all ok is ready', args: [{ db: 'ok', migrations: 'ok', queue: 'ok' }], expect: { live: true, ready: true, reasons: [] } },
            { name: 'db down blocks readiness', args: [{ db: 'down', migrations: 'ok' }], expect: { live: true, ready: false, reasons: ['db'] } },
            { name: 'pending migrations block readiness', args: [{ db: 'ok', migrations: 'pending' }], expect: { live: true, ready: false, reasons: ['migrations'] } },
            { name: 'queue trouble is reported but not fatal', args: [{ db: 'ok', migrations: 'ok', queue: 'down' }], expect: { live: true, ready: true, reasons: ['queue'] } }
          ],
          hint: 'ready من db وmigrations بس، وreasons لكل اللي مش ok.'
        },
        quiz: [
          { q: 'What is the difference between liveness and readiness?', o: ['Alive vs able to serve traffic', 'They are the same', 'Readiness is for the database'], a: 0, why: 'A live process may not be ready yet.' },
          { q: 'On SIGTERM a service should:', o: ['Exit immediately', 'Stop accepting, finish in-flight, then exit', 'Restart itself'], a: 1, why: 'Graceful shutdown avoids cutting responses mid-flight.' }
        ],
        iq: { q: 'What does your service do during a deploy?', a: ['Readiness goes false first so the load balancer stops sending new requests.', 'In-flight requests finish within a bounded drain window.', 'The database pool closes and the process exits 0.', 'A new instance becomes ready only after migrations and dependency checks.'], ar: 'drain، بعدها exit، والـ readiness هي البوابة.' }
      }
    ] }

  ]);
})(typeof window !== 'undefined' ? window : globalThis);

/* Units 9-10: Docker & deployment, performance & system design. */
(function (g) {
  g.COURSE_UNITS = (g.COURSE_UNITS || []).concat([

  { n: 9, en: 'Docker & deployment', ar: 'Docker والنشر',
    canEn: 'I can build a small image, wire compose, keep config out of the image, and deploy without downtime.',
    canAr: 'أبني image صغير، وأوصل compose، وأخرج الـ config من الـ image، وأنشر من غير downtime.',
    days: [
      { d: 33, tEn: 'Images, layers and caching', tAr: 'الـ images والـ layers والكاش',
        concept: [
          'كل سطر في الـ Dockerfile بيعمل layer. الـ layer بتتكاش لو السطر والملفات اللي بياخدها ما اتغيروش. عشان كده بننسخ <code>package*.json</code> وبنعمل <code>npm ci</code> قبل نسخ الكود: تعديل في الكود مش بيعيد تنصيب الحزم.',
          'multi-stage: مرحلة builder فيها أدوات البناء، ومرحلة نهائية فيها ملفات التشغيل بس. النتيجة image أصغر وأقل سطح هجوم. و<code>.dockerignore</code> بيمنع <code>node_modules</code> و<code>.env</code> من الدخول.'
        ],
        keys: ['ترتيب الـ layers من الأقل تغيراً للأكثر.', 'multi-stage للـ image النهائي.', '.dockerignore يمنع الأسرار والحجم الزايد.'],
        ref: { file: 'Dockerfile', needs: '', out: 'npm ci layer is cached on code changes', src: "FROM node:22-slim AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM node:22-slim\nWORKDIR /app\nENV NODE_ENV=production\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY --from=build /app/dist ./dist\nUSER node\nCMD [\"node\", \"dist/server.js\"]" },
        task: {
          brief: 'اكتب <code>buildPlan(files)</code>: بتستقبل array من أسماء ملفات اتغيرت وترجّع array من أسماء الـ layers اللي لازم تتعاد، من الأول للآخر. الطبقات: <code>deps</code> بتتعاد لو <code>package.json</code> أو <code>package-lock.json</code> اتغيروا؛ <code>source</code> بتتعاد لو أي ملف تاني اتغير أو لو deps اتعادت؛ <code>build</code> بتتعاد لو source اتعادت.',
          entry: 'buildPlan',
          starter: "function buildPlan(files) {\n  return [];\n}",
          solution: "function buildPlan(files) {\n  var plan = [];\n  var deps = files.some(function (f) { return f === 'package.json' || f === 'package-lock.json'; });\n  var source = deps || files.some(function (f) { return f !== 'package.json' && f !== 'package-lock.json'; });\n  if (deps) plan.push('deps');\n  if (source) plan.push('source');\n  if (source) plan.push('build');\n  return plan;\n}",
          tests: [
            { name: 'code change rebuilds source and build', args: [['src/server.js']], expect: ['source', 'build'] },
            { name: 'dependency change rebuilds everything', args: [['package.json']], expect: ['deps', 'source', 'build'] },
            { name: 'lockfile change is a dependency change', args: [['package-lock.json']], expect: ['deps', 'source', 'build'] },
            { name: 'no changes means nothing rebuilds', args: [[]], expect: [] }
          ],
          hint: 'حدد deps الأول، وبعدها source بيتبعها.'
        },
        quiz: [
          { q: 'Why copy package.json before the source?', o: ['npm requires it', 'It keeps the dependency layer cached', 'It shrinks the image'], a: 1, why: 'Dependencies change rarely, so they stay cached across code edits.' },
          { q: 'What does multi-stage buy you?', o: ['Automatic tests', 'A smaller runtime image without build tools', 'Better caching'], a: 1, why: 'Build dependencies stay in the builder stage.' }
        ],
        iq: { q: 'Walk me through your Dockerfile and why it is ordered that way.', a: ['Base image pinned to a slim version, workdir, then dependency manifests copied and installed first.', 'Source copied after, so code edits do not reinstall dependencies.', 'A builder stage compiles, and the final stage copies only runtime files and runs as non-root.', '.dockerignore keeps node_modules and .env out of the context.'], ar: 'الترتيب للكاش، والـ multi-stage للحجم، والـ non-root للأمان.' }
      },
      { d: 34, tEn: 'Compose, healthchecks, startup order', tAr: 'الـ compose والـ health والترتيب',
        concept: [
          'في التطوير المحلي بتحتاج app + postgres + redis. الـ compose بيوصّفهم بشبكة مشتركة، والـ service بتوصل للتاني باسمه (<code>postgres:5432</code>) مش localhost.',
          '<code>depends_on</code> لوحده بيبدأ الحاويات بالترتيب بس مش بيستنى الجاهزية. مع <code>condition: service_healthy</code> والـ healthcheck، الـ app بيستنى الداتابيز فعلاً. و<code>restart: unless-stopped</code> بيرجع الحاويات بعد ما الجهاز يقوم.'
        ],
        keys: ['الأسماء داخل الشبكة مش localhost.', 'healthcheck + condition = انتظار حقيقي.', 'restart policy للإنتاج المحلي.'],
        ref: { file: 'compose.yaml', needs: '', out: 'app waits for postgres to be healthy', src: "services:\n  postgres:\n    image: postgres:16\n    healthcheck:\n      test: ['CMD-SHELL', 'pg_isready -U app']\n      interval: 5s\n      retries: 5\n  app:\n    build: .\n    depends_on:\n      postgres:\n        condition: service_healthy\n    environment:\n      DATABASE_URL: postgres://app@postgres:5432/app" },
        task: {
          brief: 'اكتب <code>startOrder(services)</code>: بتستقبل object <code>{ name: [dependencies] }</code> وترجّع ترتيب بدء صحيح (كل خدمة بعد اعتمادياتها). لو فيه دورة (circular) ترجّع <code>["cycle"]</code>. عند التساوي رتّب أبجدياً.',
          entry: 'startOrder',
          starter: "function startOrder(services) {\n  return [];\n}",
          solution: "function startOrder(services) {\n  var names = Object.keys(services);\n  var out = [], seen = {}, temp = {};\n  function visit(n) {\n    if (seen[n]) return true;\n    if (temp[n]) return false;\n    temp[n] = true;\n    var deps = (services[n] || []).slice().sort();\n    for (var i = 0; i < deps.length; i++) if (!visit(deps[i])) return false;\n    temp[n] = false; seen[n] = true; out.push(n);\n    return true;\n  }\n  var sorted = names.slice().sort();\n  for (var i = 0; i < sorted.length; i++) if (!visit(sorted[i])) return ['cycle'];\n  return out;\n}",
          tests: [
            { name: 'dependency first', args: [{ app: ['postgres'], postgres: [] }], expect: ['postgres', 'app'] },
            { name: 'chain of three', args: [{ c: ['b'], b: ['a'], a: [] }], expect: ['a', 'b', 'c'] },
            { name: 'independent services sorted', args: [{ z: [], a: [] }], expect: ['a', 'z'] },
            { name: 'cycle is reported', args: [{ a: ['b'], b: ['a'] }], expect: ['cycle'] }
          ],
          hint: 'DFS مع علامة مؤقتة للكشف عن الدورة.'
        },
        quiz: [
          { q: 'How does one service reach another in compose?', o: ['localhost:port', 'The service name as host', 'The container IP'], a: 1, why: 'Compose provides DNS by service name on the shared network.' },
          { q: 'What does depends_on with service_healthy add?', o: ['Faster startup', 'Waits for the healthcheck to pass', 'Restarts on failure'], a: 1, why: 'It gates on health, not just container creation.' }
        ],
        iq: { q: 'How do you make sure your app does not start before its database is ready?', a: ['A healthcheck on the database and depends_on with condition service_healthy in compose.', 'In production, a readiness probe plus retry with backoff on the first connection.', 'The app does not accept traffic until readiness passes.', 'And it fails fast with a clear message if the dependency stays down.'], ar: 'healthcheck + readiness، مش sleep.' }
      },
      { d: 35, tEn: 'Config, secrets and 12-factor', tAr: 'الـ config والأسرار',
        concept: [
          'نفس الـ image يتنشر في أي بيئة: الاختلاف في الـ environment مش في الكود. ممنوع <code>.env</code> جوه الـ image، وممنوع أسرار في الـ git — تتحقن من الـ platform أو secret manager وقت التشغيل.',
          'الـ config بيتحقق عند الإقلاع، والأسرار مالهاش قيم افتراضية، والـ logs مابتطبعش القيم الحساسة. أي إعداد بيغيّر السلوك لازم يبان في اللوج عند الإقلاع (بدون القيمة).'
        ],
        keys: ['نفس الـ image لكل البيئات.', 'الأسرار من برّه الـ image.', 'التحقق عند الإقلاع + redaction في اللوج.'],
        ref: { file: 'config.js', needs: '', out: 'boot ok: port=3000 pool=10 secret=***', src: "const config = {\n  port: Number(process.env.PORT),\n  poolSize: Number(process.env.POOL_SIZE || 10),\n  jwtSecret: process.env.JWT_SECRET\n};\nif (!config.jwtSecret) { console.error('JWT_SECRET is required'); process.exit(1); }" },
        task: {
          brief: 'اكتب <code>redactConfig(config)</code>: ترجّع نسخة من الـ config كل مفتاح فيه اسمه (بأي حالة) فيه <code>secret</code> أو <code>password</code> أو <code>key</code> أو <code>token</code> بيتحول لـ <code>"***"</code>، وأي مفتاح تاني بيفضل زي ما هو. المفاتيح مرتبة أبجدياً.',
          entry: 'redactConfig',
          starter: "function redactConfig(config) {\n  return config;\n}",
          solution: "var HIDDEN = ['secret', 'password', 'key', 'token'];\nfunction redactConfig(config) {\n  var out = {};\n  Object.keys(config || {}).sort().forEach(function (k) {\n    var lower = k.toLowerCase();\n    var hide = HIDDEN.some(function (w) { return lower.indexOf(w) >= 0; });\n    out[k] = hide ? '***' : config[k];\n  });\n  return out;\n}",
          tests: [
            { name: 'hides secrets', args: [{ port: 3000, jwtSecret: 'abc' }], expect: { jwtSecret: '***', port: 3000 } },
            { name: 'hides tokens and keys', args: [{ apiToken: 't', signingKey: 'k', poolSize: 10 }], expect: { apiToken: '***', poolSize: 10, signingKey: '***' } },
            { name: 'leaves normal values alone', args: [{ dbHost: 'postgres' }], expect: { dbHost: 'postgres' } }
          ],
          hint: 'اختبر اسم المفتاح بحروف صغيرة، وارجع object جديد مرتب.'
        },
        quiz: [
          { q: 'Where do production secrets live?', o: ['In the repo', 'In the environment or a secret manager', 'In the Dockerfile'], a: 1, why: 'Anything committed is exposed forever in history.' },
          { q: 'Why validate config at startup?', o: ['Faster boot', 'A bad deploy fails visibly instead of half-working', 'Smaller image'], a: 1, why: 'Fail fast beats a runtime surprise.' }
        ],
        iq: { q: 'How is the same image promoted from staging to production?', a: ['The image is built once and promoted by tag, never rebuilt per environment.', 'Only environment configuration and secrets differ, injected at runtime.', 'Startup validates config and logs a redacted summary.', 'Migrations run as a separate step before the new version takes traffic.'], ar: 'image واحد، وبيئة تختلف في الـ config بس.' }
      },
      { d: 36, tEn: 'Migrations and zero-downtime deploys', tAr: 'الـ migrations والنشر بلا توقف',
        concept: [
          'أي تغيير في الـ schema لازم يشتغل مع النسخة القديمة والجديدة في نفس الوقت (لأن أثناء النشر الاتنين شغالين). القاعدة: expand ثم migrate البيانات ثم contract.',
          'مثال إعادة تسمية عمود: أضف الجديد، اكتب في الاتنين، املأ القديم، حوّل القراءة، وبعد ما تتأكد إن مفيش كود بيقرأ القديم — احذفه في نشر لاحق. حذف العمود في نفس النشر = لا رجعة.'
        ],
        keys: ['expand / migrate / contract.', 'كل خطوة متوافقة مع النسختين.', 'الحذف آخر خطوة وبعد تأكيد.'],
        ref: { file: 'steps.sql', needs: '', out: '1 add column  2 backfill  3 dual write  4 switch reads  5 drop old', src: "ALTER TABLE users ADD COLUMN full_name text;\nUPDATE users SET full_name = name WHERE full_name IS NULL;\n-- deploy code writing both\n-- deploy code reading full_name\nALTER TABLE users DROP COLUMN name;" },
        task: {
          brief: 'اكتب <code>migrationPlan(op)</code>: بتستقبل <code>{ type: "rename", from, to }</code> أو <code>{ type: "add", column }</code>. للـ rename ترجّع 5 خطوات: <code>"add " + to</code>، <code>"backfill " + to</code>، <code>"dual write"</code>، <code>"switch reads to " + to</code>، <code>"drop " + from</code>. للـ add ترجّع <code>["add " + column, "deploy"]</code>.',
          entry: 'migrationPlan',
          starter: "function migrationPlan(op) {\n  return [];\n}",
          solution: "function migrationPlan(op) {\n  if (op.type === 'add') return ['add ' + op.column, 'deploy'];\n  return ['add ' + op.to, 'backfill ' + op.to, 'dual write', 'switch reads to ' + op.to, 'drop ' + op.from];\n}",
          tests: [
            { name: 'rename expands before contracting', args: [{ type: 'rename', from: 'name', to: 'full_name' }], expect: ['add full_name', 'backfill full_name', 'dual write', 'switch reads to full_name', 'drop name'] },
            { name: 'adding a column is one step', args: [{ type: 'add', column: 'phone' }], expect: ['add phone', 'deploy'] },
            { name: 'rename keeps the old column until the end', args: [{ type: 'rename', from: 'email', to: 'email_address' }], expect: ['add email_address', 'backfill email_address', 'dual write', 'switch reads to email_address', 'drop email'] }
          ],
          hint: 'الخطوات الخمسة بالترتيب للـ rename.'
        },
        quiz: [
          { q: 'Why is dropping a column in the same deploy as the code change risky?', o: ['It is slow', 'The old instances still read it during rollout and rollback loses data', 'It breaks indexes'], a: 1, why: 'Both versions run at once, and a rollback cannot restore dropped data.' },
          { q: 'What does expand and contract mean?', o: ['Add the new shape, migrate, then remove the old', 'Delete then recreate', 'Copy the table'], a: 0, why: 'Every step stays compatible with both code versions.' }
        ],
        iq: { q: 'How do you deploy a schema change with zero downtime?', a: ['Add the new column or table first, with no reads depending on it.', 'Backfill in batches, then dual-write, then switch reads.', 'Drop the old shape in a later deploy once nothing reads it.', 'Every step is reversible until the drop, and migrations run before the new code takes traffic.'], ar: 'كل خطوة متوافقة مع النسختين، والحذف آخر حاجة.' }
      }
    ] },

  { n: 10, en: 'Performance & system design', ar: 'الأداء وتصميم الأنظمة',
    canEn: 'I can read a plan, add caching honestly, run async work safely, and answer a design question with numbers.',
    canAr: 'أقرأ خطة تنفيذ، وأضيف كاش بأمانة، وأشغّل شغل غير متزامن بأمان، وأجاوب سؤال تصميم بأرقام.',
    days: [
      { d: 37, tEn: 'Reading a plan and tuning queries', tAr: 'قراءة الخطة وتحسين الاستعلام',
        concept: [
          'الخطة بتقول إزاي الداتابيز بتنفّذ: Seq Scan معناه مسح كامل، Index Scan معناه استخدام فهرس. الـ <code>EXPLAIN ANALYZE</code> بيوري الوقت الفعلي وعدد الصفوف المتوقعة مقابل الفعلية — الفرق الكبير بينهم معناه إحصائيات قديمة (<code>ANALYZE</code>).',
          'الأسباب الشائعة للبطء: شرط على عمود مش مفهرس، دالة على العمود، <code>OFFSET</code> كبير، أو join بدون فهرس على المفتاح الأجنبي. التحسين بيبدأ بالقياس مش بالتخمين.'
        ],
        keys: ['Seq Scan على جدول كبير = إشارة.', 'دالة على العمود بتلغي الفهرس.', 'الإحصائيات القديمة بتخرب التقديرات.'],
        ref: { file: 'explain.txt', needs: '', out: 'Seq Scan on orders (rows=1200000)  ->  Index Scan using orders_user_created', src: "EXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = 42 ORDER BY created_at DESC LIMIT 20;\n-- before: Seq Scan, 480 ms\n-- after index: Index Scan, 1.2 ms" },
        task: {
          brief: 'اكتب <code>diagnose(plan)</code>: بتستقبل <code>{ node, rows, filterColumn, indexed, estimated, actual }</code> وترجّع array من المشاكل: <code>"seq_scan"</code> لو node اسمه Seq Scan وrows أكبر من 10000، <code>"missing_index"</code> لو indexed false، <code>"stale_stats"</code> لو الفرق بين estimated و actual أكتر من ضعف. رتّب: seq_scan، missing_index، stale_stats.',
          entry: 'diagnose',
          starter: "function diagnose(plan) {\n  return [];\n}",
          solution: "function diagnose(plan) {\n  var out = [];\n  if (plan.node === 'Seq Scan' && plan.rows > 10000) out.push('seq_scan');\n  if (plan.indexed === false) out.push('missing_index');\n  var e = plan.estimated, a = plan.actual;\n  if (e && a && (a > e * 2 || e > a * 2)) out.push('stale_stats');\n  return out;\n}",
          tests: [
            { name: 'big seq scan is flagged', args: [{ node: 'Seq Scan', rows: 500000, filterColumn: 'user_id', indexed: true, estimated: 100, actual: 100 }], expect: ['seq_scan'] },
            { name: 'missing index is flagged', args: [{ node: 'Index Scan', rows: 10, indexed: false, estimated: 10, actual: 10 }], expect: ['missing_index'] },
            { name: 'stale stats when estimates are far off', args: [{ node: 'Index Scan', rows: 10, indexed: true, estimated: 1, actual: 50 }], expect: ['stale_stats'] },
            { name: 'healthy plan reports nothing', args: [{ node: 'Index Scan', rows: 10, indexed: true, estimated: 10, actual: 12 }], expect: [] }
          ],
          hint: 'ثلاث قواعد مستقلة، كل واحدة بتضيف عنصر.'
        },
        quiz: [
          { q: 'Which shows actual timings?', o: ['EXPLAIN', 'EXPLAIN ANALYZE', 'VACUUM'], a: 1, why: 'It runs the query and reports real numbers.' },
          { q: 'Why does OFFSET 100000 get slow?', o: ['It locks rows', 'It scans and discards 100k rows', 'It ignores indexes'], a: 1, why: 'Deep offsets do the work of everything they skip; keyset pagination avoids it.' }
        ],
        iq: { q: 'A list endpoint got slow as data grew. How do you fix it?', a: ['Measure with EXPLAIN ANALYZE and find the scan and the sort.', 'Add the composite index that matches the filter and order, or rewrite the predicate to be sargable.', 'Replace deep offset with keyset pagination.', 'Confirm with the new plan and the p95 latency, not just a feeling.'], ar: 'قيس، بعدين فهرس مطابق، بعدين cursor.' }
      },
      { d: 38, tEn: 'Caching without lying', tAr: 'الكاش من غير تضليل',
        concept: [
          'الكاش بيقلل الحمل بس بيخلي البيانات ممكن تكون قديمة. لازم تقرر لكل مفتاح: مدة الصلاحية (TTL)، وهل بيتلغى عند الكتابة، وإيه أسوأ حاجة لو كان قديم؟',
          'cache-aside: اقرأ من الكاش، لو مفيش هات من المصدر واكتب في الكاش. عند الكتابة: إما تحذف المفتاح (أبسط وأأمن) أو تحدّثه. التحديث المباشر بيسيب نافذة تعارض — الحذف أأمن.'
        ],
        keys: ['TTL لكل مفتاح، مش كاش أبدي.', 'الحذف عند الكتابة أأمن من التحديث.', 'البيانات الحساسة مش في كاش مشترك.'],
        ref: { file: 'cache.js', needs: '', out: 'miss, set, hit, invalidated', src: "async function getUser(id) {\n  const key = 'user:' + id;\n  const cached = await cache.get(key);\n  if (cached) return cached;\n  const user = await db.findUser(id);\n  await cache.set(key, user, 60);\n  return user;\n}\n// on write: await cache.del('user:' + id);" },
        task: {
          brief: 'اكتب <code>cacheRun(ops)</code>: بتحاكي كاش بـ TTL. الـ ops array من <code>{ op: "get", key, at }</code> أو <code>{ op: "set", key, value, at, ttl }</code> أو <code>{ op: "del", key }</code>. ترجّع array من strings: <code>"hit"</code> أو <code>"miss"</code> أو <code>"set"</code> أو <code>"del"</code>. الـ get بيعد hit لو المفتاح موجود و<code>at &lt; expiresAt</code>.',
          entry: 'cacheRun',
          starter: "function cacheRun(ops) {\n  return [];\n}",
          solution: "function cacheRun(ops) {\n  var store = {}, out = [];\n  ops.forEach(function (o) {\n    if (o.op === 'set') { store[o.key] = { value: o.value, expiresAt: o.at + o.ttl }; out.push('set'); return; }\n    if (o.op === 'del') { delete store[o.key]; out.push('del'); return; }\n    var e = store[o.key];\n    out.push(e && o.at < e.expiresAt ? 'hit' : 'miss');\n  });\n  return out;\n}",
          tests: [
            { name: 'miss then set then hit', args: [[{ op: 'get', key: 'u1', at: 0 }, { op: 'set', key: 'u1', value: 'mona', at: 0, ttl: 60 }, { op: 'get', key: 'u1', at: 30 }]], expect: ['miss', 'set', 'hit'] },
            { name: 'expiry turns a hit into a miss', args: [[{ op: 'set', key: 'u1', value: 'x', at: 0, ttl: 10 }, { op: 'get', key: 'u1', at: 10 }]], expect: ['set', 'miss'] },
            { name: 'delete invalidates', args: [[{ op: 'set', key: 'u1', value: 'x', at: 0, ttl: 60 }, { op: 'del', key: 'u1' }, { op: 'get', key: 'u1', at: 5 }]], expect: ['set', 'del', 'miss'] }
          ],
          hint: 'خزّن expiresAt = at + ttl، وقارن بـ at وقت القراءة.'
        },
        quiz: [
          { q: 'What is the main risk of a 60 second cache?', o: ['Slower reads', 'Stale data after a write', 'Higher DB load'], a: 1, why: 'Writes are invisible until the entry expires unless you invalidate.' },
          { q: 'Delete or update the key on write?', o: ['Delete is safer', 'Update is safer', 'Neither'], a: 0, why: 'Delete avoids races between concurrent writers.' }
        ],
        iq: { q: 'Where would you add caching in this service, and what would you accept as stale?', a: ['Read-heavy, rarely changing data first: profiles, catalogue, config.', 'Each key gets a TTL and an invalidation on write.', 'Anything where stale data is a correctness problem (balances, permissions) is not cached, or cached for seconds.', 'I measure hit rate and staleness, and add a metric for cache errors so a cache outage degrades to the database.'], ar: 'الكاش قرار تجاري: إيه أسوأ حاجة لو قديم؟' }
      },
      { d: 39, tEn: 'Queues and idempotent consumers', tAr: 'الطوابير والمستهلك الآمن',
        concept: [
          'الشغل اللي مش لازم يحصل في الـ request (إيميل، تقرير، معالجة صورة) يروح طابور. الـ request بيرد بسرعة، والعامل بيعيد المحاولة لوحده.',
          'الطوابير بتضمن at-least-once، يعني الرسالة ممكن توصل مرتين. عشان كده المستهلك لازم يكون idempotent: يسجّل معرّف الرسالة أو يستخدم مفتاح طبيعي، ويتخطى المكرر. ولو الرسالة فشلت بشكل دائم، تروح dead-letter queue للمراجعة.'
        ],
        keys: ['at-least-once = تكرار ممكن.', 'dedupe بمعرّف الرسالة.', 'فشل دائم → dead letter، مش loop أبدي.'],
        ref: { file: 'worker.js', needs: '', out: 'processed job-1\nskipped job-1 (duplicate)', src: "async function handle(msg) {\n  if (await seen.has(msg.id)) return;\n  await doWork(msg);\n  await seen.add(msg.id);\n}" },
        task: {
          brief: 'اكتب <code>consume(messages, processed)</code>: بتستقبل array من الرسائل <code>{ id, attempts, fail }</code> وarray فيها الـ ids اللي اتعملت قبل كده. ترجّع array من strings: <code>"done " + id</code> للرسالة اللي بتنجح، <code>"skip " + id</code> لو متكررة، و<code>"dlq " + id</code> لو <code>fail</code> true و<code>attempts &gt;= 3</code>، و<code>"retry " + id</code> لو فشلت لكن المحاولات أقل من 3.',
          entry: 'consume',
          starter: "function consume(messages, processed) {\n  return [];\n}",
          solution: "function consume(messages, processed) {\n  var seen = {};\n  (processed || []).forEach(function (id) { seen[id] = true; });\n  return messages.map(function (m) {\n    if (seen[m.id]) return 'skip ' + m.id;\n    if (m.fail) {\n      if (m.attempts >= 3) return 'dlq ' + m.id;\n      return 'retry ' + m.id;\n    }\n    seen[m.id] = true;\n    return 'done ' + m.id;\n  });\n}",
          tests: [
            { name: 'processes a new message', args: [[{ id: 'a', attempts: 1, fail: false }], []], expect: ['done a'] },
            { name: 'skips a duplicate', args: [[{ id: 'a', attempts: 1, fail: false }], ['a']], expect: ['skip a'] },
            { name: 'retries a transient failure', args: [[{ id: 'b', attempts: 1, fail: true }], []], expect: ['retry b'] },
            { name: 'sends permanent failure to the dlq', args: [[{ id: 'c', attempts: 3, fail: true }], []], expect: ['dlq c'] },
            { name: 'duplicates inside the same batch are skipped', args: [[{ id: 'd', attempts: 1, fail: false }, { id: 'd', attempts: 1, fail: false }], []], expect: ['done d', 'skip d'] }
          ],
          hint: 'سجّل اللي اتعمل في object، وابدأ باللي جاي من قبل.'
        },
        quiz: [
          { q: 'Why must consumers be idempotent?', o: ['Queues deliver at least once', 'Messages are encrypted', 'Consumers are slow'], a: 0, why: 'Duplicates are normal, so the handler must deduplicate.' },
          { q: 'What is a dead-letter queue for?', o: ['Speed', 'Messages that keep failing, for review', 'Storing logs'], a: 1, why: 'It stops an endless retry loop and keeps the failure visible.' }
        ],
        iq: { q: 'A user is charged twice after a retry. How do you fix the design?', a: ['The payment call carries an idempotency key so a retry returns the first result.', 'The consumer records processed message ids and skips duplicates.', 'Writes and the event are committed together, or through an outbox, so nothing is half-done.', 'Permanent failures go to a dead-letter queue with an alert.'], ar: 'idempotency key + dedupe + outbox.' }
      },
      { d: 40, tEn: 'Design drill: capacity and scaling', tAr: 'تمرين تصميم: الأرقام والتوسّع',
        concept: [
          'في الانترفيو ابدأ بالمتطلبات: عدد المستخدمين، القراءة/الكتابة، حجم البيانات، وأهم 3 حالات استخدام. بعدها احسب: الطلبات في الثانية = (DAU × طلبات لكل مستخدم) / 86400، وذروة = المتوسط × معامل الذروة (2–5).',
          'بعد الأرقام: قاعدة بيانات واحدة مع فهارس صح بتكفي أغلب الأنظمة. النسخ القرائية بتوسّع القراءة، الكاش بيقلل الحمل، والطابور بيفصل الشغل البطيء. الـ sharding آخر حل لأنه بيصعّب الاستعلامات والـ transactions.'
        ],
        keys: ['ابدأ بالمتطلبات والأرقام.', 'قاعدة واحدة + فهارس + كاش بتكفي غالباً.', 'sharding آخر خطوة وبمفتاح واضح.'],
        ref: { file: 'capacity.js', needs: '', out: 'avg 23 rps, peak 115 rps, cache hit 0.9 -> 11.5 rps to the db', src: "const avgRps = (dau * reqPerUser) / 86400;\nconst peakRps = avgRps * peakFactor;\nconst dbRps = peakRps * (1 - cacheHitRatio);" },
        task: {
          brief: 'اكتب <code>capacity(input)</code>: الـ input فيه <code>dau</code> و<code>reqPerUser</code> و<code>peakFactor</code> و<code>cacheHitRatio</code>. ترجّع <code>{ avgRps, peakRps, dbRps }</code> مقرّبة لأقرب عدد صحيح (Math.round).',
          entry: 'capacity',
          starter: "function capacity(input) {\n  return { avgRps: 0, peakRps: 0, dbRps: 0 };\n}",
          solution: "function capacity(input) {\n  var avg = (input.dau * input.reqPerUser) / 86400;\n  var peak = avg * input.peakFactor;\n  var db = peak * (1 - input.cacheHitRatio);\n  return { avgRps: Math.round(avg), peakRps: Math.round(peak), dbRps: Math.round(db) };\n}",
          tests: [
            { name: '100k users, 20 requests each', args: [{ dau: 100000, reqPerUser: 20, peakFactor: 5, cacheHitRatio: 0.9 }], expect: { avgRps: 23, peakRps: 116, dbRps: 12 } },
            { name: 'no cache', args: [{ dau: 86400, reqPerUser: 1, peakFactor: 1, cacheHitRatio: 0 }], expect: { avgRps: 1, peakRps: 1, dbRps: 1 } },
            { name: 'a bigger system', args: [{ dau: 2000000, reqPerUser: 30, peakFactor: 3, cacheHitRatio: 0.8 }], expect: { avgRps: 694, peakRps: 2083, dbRps: 417 } }
          ],
          hint: 'الثواني في اليوم 86400، والذروة = المتوسط × المعامل.'
        },
        quiz: [
          { q: 'What is the first step in a design question?', o: ['Pick a database', 'Clarify requirements and scale', 'Draw the schema'], a: 1, why: 'Every decision follows from the numbers and the flows.' },
          { q: 'What do read replicas not fix?', o: ['Read load', 'Write load and replication lag', 'Reporting queries'], a: 1, why: 'Writes still hit the primary, and replicas lag.' }
        ],
        iq: { q: 'Design a URL shortener for 10 million links.', a: ['Clarify: read-heavy, short links must be unique, redirects under 50 ms, analytics optional.', 'Data: links(id, code unique, url, owner_id, created_at), index on code.', 'Create: base62 of a sequence or a hash with collision check; redirect: cache in front of the database.', 'Scale: read replicas and a CDN-friendly cache; shard by code only if writes outgrow one primary.'], ar: 'متطلبات، بيانات، مسار القراءة/الكتابة، بعدين التوسّع.' }
      }
    ] }

  ]);
})(typeof window !== 'undefined' ? window : globalThis);
