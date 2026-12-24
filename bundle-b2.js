window.COURSE_DAYS = (window.COURSE_DAYS || []).concat([{"id":"tenant-scoping","unit":7,"spine":"repository مقصور على المقاول، مينفعش يتلف منه استعلام","tEn":"Tenant model and scoped data access","tAr":"موديل الـ tenant واستراتيجية العزل","concept":["العزل مش فلتر بتضيفه لما تفتكر — العزل هو إن السؤال نفسه ميصحّ إلا ومعاه المقاول. كل جدول تابع لمقاول شايل <code>contractor_id</code>: المباني، التعاقدات، الزيارات، صور الزيارة، سجل الزيارات. والاستعلام بيمر على repository بياخد المقاول من سياق الطلب (التوكن) مش من الـ body ولا من الـ query string.","قاعدة واحدة تحكم كله: لو الصف مش بتاع مقاولك، الرد 404 مش 403. الفرق مش شكليات — 403 بيقول \"موجود بس مش ليك\"، وده بيسرّب وجود مبنى عند مقاول تاني. والـ repository هو المكان الوحيد اللي بيتكلم SQL، فمفيش مسار تاني يفلت، وده اللي يخلي العزل حاجة تقدر تراجعها في سطر واحد."],"keys":["المقاول بتيجي من سياق الطلب، وأي <code>contractor_id</code> جاي من العميل بيترفض مش بيتصدّق.","مبنى مقاول تاني = 404، عشان وجوده نفسه معلومة.","SQL في مكان واحد (repository)، وده اللي بيخلي العزل قابل للمراجعة."],"ref":{"file":"scope.js","needs":"","out":"{\"where\":{\"status\":\"active\",\"contractor_id\":\"c_a\"}}\n{\"error\":\"TENANT_MISMATCH\"}","src":"function scopeFilter(ctx, filters) {\n  if (!ctx || !ctx.contractorId) return { error: 'NO_TENANT' };\n  if (filters && filters.contractor_id && filters.contractor_id !== ctx.contractorId) {\n    return { error: 'TENANT_MISMATCH' };\n  }\n  const where = Object.assign({}, filters, { contractor_id: ctx.contractorId });\n  return { where: where };\n}\nconsole.log(JSON.stringify(scopeFilter({ contractorId: 'c_a' }, { status: 'active' })));\nconsole.log(JSON.stringify(scopeFilter({ contractorId: 'c_a' }, { contractor_id: 'c_b' })));"},"task":{"brief":"اكتب <code>scopeFilter(ctx, filters)</code> اللي بيبني شرط الاستعلام لمباني المقاول. من غير <code>ctx.contractorId</code> بيرجّع <code>{ error: \"NO_TENANT\" }</code>. لو <code>filters.contractor_id</code> موجود ومختلف عن مقاول السياق بيرجّع <code>{ error: \"TENANT_MISMATCH\" }</code>. غير كده بيرجّع <code>{ where }</code> فيه كل الـ filters زائد <code>contractor_id</code> من السياق.","entry":"scopeFilter","starter":"function scopeFilter(ctx, filters) {\n  // رجّع { where } أو { error }\n  return { where: filters || {} };\n}","solution":"function scopeFilter(ctx, filters) {\n  if (!ctx || !ctx.contractorId) return { error: 'NO_TENANT' };\n  if (filters && filters.contractor_id && filters.contractor_id !== ctx.contractorId) {\n    return { error: 'TENANT_MISMATCH' };\n  }\n  var where = {};\n  for (var k in (filters || {})) where[k] = filters[k];\n  where.contractor_id = ctx.contractorId;\n  return { where: where };\n}","tests":[{"name":"the contractor is always added","args":[{"contractorId":"c_a"},{"status":"active"}],"expect":{"where":{"status":"active","contractor_id":"c_a"}}},{"name":"another contractor's id is refused","args":[{"contractorId":"c_a"},{"contractor_id":"c_b"}],"expect":{"error":"TENANT_MISMATCH"}},{"name":"no tenant in context","args":[{},{"status":"active"}],"expect":{"error":"NO_TENANT"}},{"name":"the same id passes through","args":[{"contractorId":"c_a"},{"contractor_id":"c_a"}],"expect":{"where":{"contractor_id":"c_a"}}},{"name":"no filters at all","args":[{"contractorId":"c_a"},null],"expect":{"where":{"contractor_id":"c_a"}}}],"hint":"شيك على السياق الأول، بعده على التعارض، وبعدين ابني object جديد — متعدّلش الـ filters اللي جاية من بره."},"quiz":[{"q":"A technician of contractor A asks for a building that belongs to contractor B. What should the API return?","o":["403 forbidden","404 not found","400 bad request"],"a":1,"why":"404 keeps the building's existence private; 403 confirms it exists."},{"q":"Where should the contractor id used in queries come from?","o":["The request body","The query string","The verified token or session context"],"a":2,"why":"Anything the client can type can be typed for another contractor."}],"iq":{"q":"How do you enforce contractor isolation so one missed filter cannot leak another company's buildings?","a":["Put contractor_id on every tenant-owned table and make it part of the keys you actually query by.","Route every query through a contractor-scoped repository that takes the id from the request context.","Back it with row-level security in the database, so a missed predicate still returns nothing.","Test it: a cross-contractor read is a test that must return 404, run in CI."],"ar":"الترتيب: عمود وحيد، repository واحد، RLS كشبكة أمان، واختبار عبور في الـ CI."}},{"id":"rls-policies","unit":7,"spine":"سياسات RLS واختبارات عبور بين المقاولين","tEn":"Row-level security in Postgres","tAr":"Row-level security في Postgres","concept":["الـ RLS بتنقل العزل جوه قاعدة البيانات: سياسة على جدول الزيارات بتقول \"الصف ده يتشاف بس لو <code>contractor_id</code> بيساوي اللي في الجلسة\". لو كود نسا يفلتر، الداتابيز نفسها بترجّع صفر صفوف — شبكة أمان تحت التطبيق مش بداله، وده اللي بيخلي ملف الامتثال بتاع مقاول ما يتلخبطش مع مقاول تاني.","التطبيق بيحط المقاول في الجلسة مرة واحدة لكل request: <code>SET LOCAL app.contractor_id = $1</code> جوه الـ transaction. ودور التطبيق مش owner الجدول، لأن الـ owner بيفلت من السياسات. الاختبار الحقيقي: افتح transaction بمقاول تاني وحاول تقرا زيارات مبنى، لازم تلاقي ولا حاجة — ومعاها اختبار في الـ CI بيحرس الحكاية دي."],"keys":["<code>SET LOCAL</code> جوه الـ transaction، عشان الجلسة مش تتسرّب لطلب تاني من الـ pool.","دور التطبيق مش owner — الـ owner بيتخطى السياسات.","اختبار عبور لكل جدول، مش جدول واحد وخلاص."],"ref":{"file":"visible.js","needs":"","out":"[\"v1\",\"v3\"]\n[\"v2\",\"v3\"]","src":"function visibleIds(visits, session) {\n  return visits.filter(function (v) {\n    if (v.contractor_id !== session.contractorId) return false;\n    if (v.deleted_at) return false;\n    if (session.role === 'technician' && v.technician_id !== session.userId) return false;\n    if (session.role === 'client' && session.buildingIds.indexOf(v.building_id) < 0) return false;\n    return true;\n  }).map(function (v) { return v.id; });\n}\nconst visits = [\n  { id: 'v1', contractor_id: 'c_a', technician_id: 't1', building_id: 'b1' },\n  { id: 'v2', contractor_id: 'c_a', technician_id: 't2', building_id: 'b2' },\n  { id: 'v3', contractor_id: 'c_a', technician_id: 't1', building_id: 'b2' },\n  { id: 'v4', contractor_id: 'c_b', technician_id: 't1', building_id: 'b1' },\n  { id: 'v5', contractor_id: 'c_a', technician_id: 't1', building_id: 'b1', deleted_at: '2026-12-01' }\n];\nconsole.log(JSON.stringify(visibleIds(visits, { contractorId: 'c_a', userId: 't1', role: 'technician', buildingIds: [] })));\nconsole.log(JSON.stringify(visibleIds(visits, { contractorId: 'c_a', userId: 'u9', role: 'client', buildingIds: ['b2'] })));"},"task":{"brief":"اكتب <code>visibleIds(visits, session)</code> اللي بيرجّع ids الزيارات اللي المفروض تتشاف، بالترتيب. القواعد: زيارة مقاول تاني مستحيلة، والزيارات الممسوحة (<code>deleted_at</code>) مستحيلة، والـ <code>technician</code> بيشوف بس زياراته هو، والـ <code>client</code> بيشوف بس زيارات المباني اللي في <code>session.buildingIds</code>، وأي دور تاني (owner/supervisor) بيشوف كل زيارات مقاوله.","entry":"visibleIds","starter":"function visibleIds(visits, session) {\n  // رجّع array بالـ ids المسموح بيها\n  return [];\n}","solution":"function visibleIds(visits, session) {\n  return visits.filter(function (v) {\n    if (v.contractor_id !== session.contractorId) return false;\n    if (v.deleted_at) return false;\n    if (session.role === 'technician' && v.technician_id !== session.userId) return false;\n    if (session.role === 'client' && session.buildingIds.indexOf(v.building_id) < 0) return false;\n    return true;\n  }).map(function (v) { return v.id; });\n}","tests":[{"name":"a technician sees only their own visits","args":[[{"id":"v1","contractor_id":"c_a","technician_id":"t1","building_id":"b1"},{"id":"v2","contractor_id":"c_a","technician_id":"t2","building_id":"b2"},{"id":"v4","contractor_id":"c_b","technician_id":"t1","building_id":"b1"},{"id":"v5","contractor_id":"c_a","technician_id":"t1","building_id":"b1","deleted_at":"2026-12-01"}],{"contractorId":"c_a","userId":"t1","role":"technician","buildingIds":[]}],"expect":["v1"]},{"name":"a client viewer sees only their buildings","args":[[{"id":"v1","contractor_id":"c_a","technician_id":"t1","building_id":"b1"},{"id":"v2","contractor_id":"c_a","technician_id":"t2","building_id":"b2"}],{"contractorId":"c_a","userId":"u9","role":"client","buildingIds":["b2"]}],"expect":["v2"]},{"name":"another contractor sees nothing","args":[[{"id":"v1","contractor_id":"c_a","technician_id":"t1","building_id":"b1"}],{"contractorId":"c_b","userId":"t1","role":"owner","buildingIds":[]}],"expect":[]},{"name":"deleted visits stay hidden for the owner too","args":[[{"id":"v1","contractor_id":"c_a","technician_id":"t1","building_id":"b1","deleted_at":"2026-12-01"}],{"contractorId":"c_a","userId":"u1","role":"owner","buildingIds":[]}],"expect":[]},{"name":"a supervisor sees the whole contractor","args":[[{"id":"v1","contractor_id":"c_a","technician_id":"t1","building_id":"b1"},{"id":"v2","contractor_id":"c_a","technician_id":"t2","building_id":"b2"}],{"contractorId":"c_a","userId":"u2","role":"supervisor","buildingIds":[]}],"expect":["v1","v2"]}],"hint":"أربع بوابات: المقاول، الحذف، ملكية الفني، ومباني العميل. أي واحدة تفشل يبقى الزيارة مش ظاهرة."},"quiz":[{"q":"Why must the application role not own the table?","o":["Ownership is slower","The owner bypasses row-level security policies","Owners cannot use indexes"],"a":1,"why":"RLS does not apply to the table owner unless FORCE ROW LEVEL SECURITY is set."},{"q":"A client viewer is bound to two buildings. What decides which visits they can read?","o":["Their role name alone","The role plus the building ids on their membership","The contractor's plan"],"a":1,"why":"The role says what kind of access; the membership says which buildings it covers."}],"iq":{"q":"How would you prove contractor isolation to a security reviewer?","a":["Show the schema: contractor_id on every tenant table, and the app role without ownership.","Show the policy and where the session variable is set, per transaction.","Show the tests: for each table, a cross-contractor read that returns nothing or 404.","Show the client viewer case separately, since that is the leak a buyer will ask about."],"ar":"المراجع عايز يشوف السياسة والاختبار، ومعه حالة العميل اللي بيشوف مبانيه بس."}},{"id":"roles-permissions","unit":7,"spine":"أدوار وصلاحيات متختبرة: owner وsupervisor وtechnician وclient viewer","tEn":"Roles, permissions and RBAC middleware","tAr":"الأدوار ومصفوفة الصلاحيات","concept":["الدور اسم، والصلاحية هي الحاجة اللي بتتفحص. مصفوفة واحدة (<code>role → actions</code>) بتحوّل السؤال من \"هو أدمن؟\" لـ \"ينفع يقفل زيارة؟\" — وده اللي يخلي إضافة دور أو تغيير حق بعد كده تعديل في جدول مش بحث في الكود كله.","في المنتج ده أربعة أدوار: <code>owner</code> بيدير كل حاجة، و<code>supervisor</code> بيجدول الزيارات ويقفلها ويقرا التقارير، و<code>technician</code> بيشوف زياراته ويقفلها ويرفع صور، و<code>client viewer</code> بيقرا تقرير مبانيه بس. الـ middleware بيقرا الدور من العضوية في المقاول الحالي (مش من توكن عام)، والرفض بيرجّع 403 ومعاه الكود الناقص."],"keys":["افحص الصلاحية مش اسم الدور: <code>visit:close</code> أوضح من \"فني\".","الدور من العضوية في المقاول الحالي، مش من توكن عام.","العميل مش دور ناقص — ده دور مقصود بصلاحيات قراءة بس، ومربوط بمبانيه."],"ref":{"file":"can.js","needs":"","out":"[true,false,true,false]","src":"const MATRIX = {\n  owner: ['*'],\n  supervisor: ['visit:schedule', 'visit:close', 'building:write', 'report:read', 'technician:invite'],\n  technician: ['visit:read', 'visit:close', 'photo:upload'],\n  client: ['report:read']\n};\nfunction can(role, action) {\n  const list = MATRIX[role];\n  if (!list) return false;\n  if (list.indexOf('*') >= 0) return true;\n  return list.indexOf(action) >= 0;\n}\nconsole.log(JSON.stringify([can('supervisor', 'visit:schedule'), can('technician', 'visit:schedule'), can('owner', 'billing:write'), can('client', 'visit:close')]));"},"task":{"brief":"اكتب <code>can(role, action)</code> بالمصفوفة دي: <code>owner</code> عنده <code>[\"*\"]</code>، و<code>supervisor</code> عندها <code>visit:schedule</code> و<code>visit:close</code> و<code>building:write</code> و<code>report:read</code> و<code>technician:invite</code>، و<code>technician</code> عندها <code>visit:read</code> و<code>visit:close</code> و<code>photo:upload</code>، و<code>client</code> عندها <code>report:read</code>. أي دور مش معروف أو صلاحية مش موجودة = <code>false</code>.","entry":"can","starter":"var MATRIX = {\n  owner: ['*'],\n  supervisor: ['visit:schedule', 'visit:close', 'building:write', 'report:read', 'technician:invite'],\n  technician: ['visit:read', 'visit:close', 'photo:upload'],\n  client: ['report:read']\n};\nfunction can(role, action) {\n  return false;\n}","solution":"var MATRIX = {\n  owner: ['*'],\n  supervisor: ['visit:schedule', 'visit:close', 'building:write', 'report:read', 'technician:invite'],\n  technician: ['visit:read', 'visit:close', 'photo:upload'],\n  client: ['report:read']\n};\nfunction can(role, action) {\n  var list = MATRIX[role];\n  if (!list) return false;\n  if (list.indexOf('*') >= 0) return true;\n  return list.indexOf(action) >= 0;\n}","tests":[{"name":"a supervisor schedules visits","args":["supervisor","visit:schedule"],"expect":true},{"name":"a technician does not schedule","args":["technician","visit:schedule"],"expect":false},{"name":"the owner can do anything","args":["owner","billing:write"],"expect":true},{"name":"an unknown role gets nothing","args":["ghost","visit:read"],"expect":false},{"name":"a technician closes and uploads","args":["technician","visit:close"],"expect":true},{"name":"a client viewer cannot close a visit","args":["client","visit:close"],"expect":false}],"hint":"خد القايمة بالدور، لو فيها * يبقى true، غير كده دوّر على الصلاحية جواها."},"quiz":[{"q":"Where does the role for an authorisation check come from?","o":["The JWT claims from login","The membership row for the current contractor","The user record"],"a":1,"why":"A user can be a supervisor in one contractor and a client viewer in another; the membership is the truth."},{"q":"Why is client viewer a real role rather than a missing one?","o":["It is cheaper to store","It expresses read-only access to specific buildings, which the product sells","Clients cannot be modelled otherwise"],"a":1,"why":"The buyer is the contractor; the client reading their building's file is a feature, scoped by membership."}],"iq":{"q":"Design authorisation for a product where a contractor's client must see their own building's file.","a":["Model membership as the join: user, contractor, role, plus the buildings a client viewer is bound to.","Check a permission derived from the role in that contractor, resolved per request from the membership.","Add resource-level checks on top: the role says what kind of access, the building binding says which rows.","Keep the matrix in one place, test each role against each action, and audit the denials that matter."],"ar":"العضوية هي مصدر الدور، والملكية فوقها، وحالة العميل بتتختبر لوحدها."}},{"tEn":"Ownership, IDOR, audit trail","tAr":"الملكية و IDOR والـ audit trail","concept":["المصادقة بتقول مين أنت، الصلاحيات بتقول تعمل إيه. أشهر ثغرة في تطبيقات الـ API: IDOR — المستخدم بيغيّر الـ id في المسار ويشوف بيانات غيره، لأن الكود جاب المورد من غير ما يتأكد إنه بتاعه.","الترتيب الصح: هل الطلب متصادق؟ هل الدور بيسمح بالفعل؟ هل المورد بتاعه؟ والأخير مش اختياري. الـ deny by default: أي endpoint جديد مقفول لحد ما تقرر مين يوصله."],"keys":["IDOR = فحص ملكية ناقص.","deny by default.","الصلاحية على السيرفر في كل request."],"ref":{"file":"authz.js","needs":"","out":"403 ownership","src":"class NotFound extends Error {}\nclass Forbidden extends Error {}\n\nasync function loadOrder(repo, req) {\n  const order = await repo.findById(req.params.id);\n  if (!order) throw new NotFound();\n  if (order.userId !== req.user.id && req.user.role !== 'admin') {\n    throw new Forbidden();\n  }\n  return order;\n}\n\nconst repo = { findById: async (id) => ({ id, userId: 'u1' }) };\nconst req = { params: { id: 'o-9' }, user: { id: 'u2', role: 'user' } };\n\nloadOrder(repo, req)\n  .then((order) => console.log('200', order.id))\n  .catch((err) => console.log(err instanceof Forbidden ? '403 ownership' : '500'));"},"task":{"brief":"اكتب <code>canAccess(user, resource)</code>: ترجّع <code>true</code> لو <code>user.role === \"admin\"</code>، أو لو المورد <code>public</code>، أو لو <code>resource.ownerId === user.id</code>، أو لو المستخدم عنده الصلاحية المطلوبة في <code>user.perms</code> والـ resource محدد <code>requiredPerm</code>. غير كده false.","entry":"canAccess","starter":"function canAccess(user, resource) {\n  return false;\n}","solution":"function canAccess(user, resource) {\n  if (!user || !resource) return false;\n  if (user.role === 'admin') return true;\n  if (resource.public === true) return true;\n  if (resource.ownerId !== undefined && resource.ownerId === user.id) return true;\n  if (resource.requiredPerm && Array.isArray(user.perms) && user.perms.indexOf(resource.requiredPerm) >= 0) return true;\n  return false;\n}","tests":[{"name":"admin passes","args":[{"id":1,"role":"admin","perms":[]},{"ownerId":99}],"expect":true},{"name":"owner passes","args":[{"id":5,"role":"user","perms":[]},{"ownerId":5}],"expect":true},{"name":"other user is denied","args":[{"id":5,"role":"user","perms":[]},{"ownerId":6}],"expect":false},{"name":"permission grant passes","args":[{"id":5,"role":"user","perms":["orders:read"]},{"ownerId":6,"requiredPerm":"orders:read"}],"expect":true},{"name":"public resource passes","args":[{"id":5,"role":"user","perms":[]},{"ownerId":6,"public":true}],"expect":true}],"hint":"admin ثم public ثم owner ثم perm."},"quiz":[{"q":"A user reads another user order by changing the id. What is missing?","o":["Authentication","An ownership check","Rate limiting"],"a":1,"why":"This is IDOR: the object is loaded without checking who owns it."},{"q":"Safest default for a new endpoint?","o":["Open to authenticated users","Deny until granted","Open to everyone"],"a":1,"why":"A forgotten check then fails closed."}],"iq":{"q":"How do you make sure every endpoint checks permissions?","a":["Authorisation lives in middleware plus an explicit ownership check in the service.","New routes start closed and are opened deliberately.","Tests include the negative case: another user must get 403 or 404.","Sensitive actions re-check the role from the database, not only the token claim."],"ar":"اختبار سلبي لكل endpoint: مستخدم تاني لازم يترفض."},"id":"ownership-idor-audit","unit":7,"spine":"العميل بيشوف مبانيه بس، وفحص ملكية لكل مورد، وسطر audit لكل عملية حساسة."},{"tEn":"Password storage, hashing","tAr":"تخزين الباسورد والـ hashing","concept":["الباسورد بيتخزن hash بطيء مع salt (bcrypt / scrypt / argon2). السرعة عدو هنا: كل زيادة في التكلفة بتخلي تخمين الجدول المسروق أغلى. المقارنة بتحصل بالدالة نفسها، مش بـ <code>===</code>.","الـ session معناها الحالة عندك (مفتاح عشوائي في الكوكيز + صف في الداتابيز) فتقدر تلغيها فوراً. الـ JWT معناه الحالة في الـ token نفسه، مفيش استعلام، لكن مفيش إلغاء من غير denylist. اختار حسب حاجتك للإلغاء الفوري."],"keys":["hash بطيء + salt، مش تشفير ولا SHA خام.","session تقدر تلغيها، JWT أسرع وأصعب في الإلغاء.","الـ token في cookie httpOnly مش في localStorage."],"ref":{"file":"auth.js","needs":"","out":"match: true / false","src":"const { scryptSync, randomBytes, timingSafeEqual } = require('node:crypto');\n\nfunction hashPassword(password) {\n  const salt = randomBytes(16);\n  return { salt, hash: scryptSync(password, salt, 64) };\n}\n\nfunction verifyPassword(attempt, stored) {\n  return timingSafeEqual(stored.hash, scryptSync(attempt, stored.salt, 64));\n}\n\nconst stored = hashPassword('correct horse');\nconsole.log('match:', verifyPassword('correct horse', stored), '/', verifyPassword('wrong', stored));"},"task":{"brief":"اكتب <code>decodeJwt(token, now)</code>: بتفك الـ payload من token شكل <code>header.payload.signature</code> (base64url) وترجّع <code>{ valid, payload, reason }</code>. الـ valid بتبقى true لو الـ payload فيه <code>sub</code> و<code>exp</code> والـ <code>exp * 1000 &gt; now</code>. سبب الفشل: <code>\"malformed\"</code> أو <code>\"expired\"</code> أو <code>\"missing_claims\"</code>. (التحقق من التوقيع مش هنا — ده بيحتاج المفتاح.)","entry":"decodeJwt","starter":"function decodeJwt(token, now) {\n  return { valid: false, payload: null, reason: 'malformed' };\n}","solution":"function decodeJwt(token, now) {\n  if (typeof token !== 'string') return { valid: false, payload: null, reason: 'malformed' };\n  var parts = token.split('.');\n  if (parts.length !== 3) return { valid: false, payload: null, reason: 'malformed' };\n  var payload;\n  try {\n    var json = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));\n    payload = JSON.parse(json);\n  } catch (e) { return { valid: false, payload: null, reason: 'malformed' } }\n  if (!payload || !payload.sub || !payload.exp) return { valid: false, payload: payload, reason: 'missing_claims' };\n  if (payload.exp * 1000 <= now) return { valid: false, payload: payload, reason: 'expired' };\n  return { valid: true, payload: payload, reason: null };\n}","tests":[{"name":"rejects a token without three parts","args":["abc.def",0],"expect":{"valid":false,"payload":null,"reason":"malformed"}},{"name":"rejects missing claims","args":["h.eyJzdWIiOiJ1MSJ9.s",0],"expect":{"valid":false,"payload":{"sub":"u1"},"reason":"missing_claims"}},{"name":"rejects an expired token","args":["h.eyJzdWIiOiJ1MSIsImV4cCI6MTAwfQ.s",200000],"expect":{"valid":false,"payload":{"sub":"u1","exp":100},"reason":"expired"}},{"name":"accepts a live token","args":["h.eyJzdWIiOiJ1MSIsImV4cCI6MTAwMH0.s",500000],"expect":{"valid":true,"payload":{"sub":"u1","exp":1000},"reason":null}}],"hint":"atob مع تحويل - و _ لـ + و /، وشيل = من النهاية لو محتاج."},"quiz":[{"q":"How should passwords be stored?","o":["Encrypted with a shared key","A salted slow hash","SHA-256"],"a":1,"why":"Slow salted hashing makes a stolen table expensive to crack."},{"q":"What does a JWT signature prove?","o":["The payload is secret","It was issued by the key holder and is unmodified","The user is active"],"a":1,"why":"Integrity and origin, not confidentiality."}],"iq":{"q":"Session cookie or JWT: how do you choose?","a":["If I need instant revocation and a single server or shared store, sessions are simpler.","JWTs help when many services must verify without a lookup per request.","Either way the token lives in an httpOnly, Secure cookie, short-lived, with rotation.","I add a denylist or short TTL when revocation matters with JWTs."],"ar":"الإلغاء الفوري هو اللي بيحسم الاختيار."},"id":"passwords-tokens","unit":8,"spine":"تسجيل ودخول بـ argon2 أو scrypt، ومفيش نص صريح في أي مكان."},{"tEn":"Sessions vs JWT, refresh rotation","tAr":"session مقابل JWT والـ refresh rotation","concept":["الـ access token قصير العمر (دقايق) والـ refresh طويل، ومخزّن بشكل آمن. لما الـ access يخلص، العميل بيطلب واحد جديد بالـ refresh. ده بيقلل ضرر تسريب access token.","الـ rotation: كل استخدام للـ refresh بيصدر واحد جديد ويلغي القديم. لو القديم استُخدم تاني، ده معناه إنه اتسرق — فالرد: ألغي العائلة كلها وسجّل الحادثة."],"keys":["access قصير + refresh طويل.","rotation = واحد جديد لكل استخدام.","إعادة استخدام قديم = سرقة → ألغي العائلة."],"ref":{"file":"rotate.js","needs":"","out":"reuse detected, family revoked","src":"class AppError extends Error {\n  constructor(code, message, status) { super(message); this.code = code; this.status = status; }\n}\n\nfunction revokeFamily(store, family) {\n  for (const key of Object.keys(store)) {\n    if (store[key].family === family) store[key].revoked = true;\n  }\n}\n\nfunction useRefresh(store, token) {\n  const row = store[token];\n  if (!row || row.used) {\n    if (row) revokeFamily(store, row.family);\n    throw new AppError('TOKEN_REUSE', 'refresh token reused', 401);\n  }\n  row.used = true;\n  return 'new-' + token;\n}\n\nconst store = {\n  'r-1': { family: 'f-1', used: false },\n  'r-2': { family: 'f-1', used: false }\n};\n\nuseRefresh(store, 'r-1');\n\ntry {\n  useRefresh(store, 'r-1');\n} catch (err) {\n  console.log('reuse detected,', store['r-2'].revoked ? 'family revoked' : 'family alive');\n}"},"task":{"brief":"اكتب <code>useRefresh(store, token)</code>: الـ store فيه <code>{ token: { family, used } }</code>. لو الـ token مش موجود ترجّع <code>{ ok: false, reason: \"unknown\" }</code>. لو مستخدم قبل كده، علّم كل عائلة الـ token إنها ملغية وارجع <code>{ ok: false, reason: \"reuse\" }</code>. غير كده علّمه مستخدم وارجع <code>{ ok: true, token: \"new-\" + token }</code>.","entry":"useRefresh","starter":"function useRefresh(store, token) {\n  return { ok: false, reason: 'unknown' };\n}","solution":"function useRefresh(store, token) {\n  var entry = store[token];\n  if (!entry) return { ok: false, reason: 'unknown' };\n  if (entry.used) {\n    Object.keys(store).forEach(function (k) { if (store[k].family === entry.family) store[k].revoked = true; });\n    return { ok: false, reason: 'reuse' };\n  }\n  entry.used = true;\n  return { ok: true, token: 'new-' + token };\n}","tests":[{"name":"fresh token rotates","args":[{"t1":{"family":"f1","used":false}},"t1"],"expect":{"ok":true,"token":"new-t1"}},{"name":"unknown token fails","args":[{},"nope"],"expect":{"ok":false,"reason":"unknown"}},{"name":"second use is reuse","args":[{"t1":{"family":"f1","used":true}},"t1"],"expect":{"ok":false,"reason":"reuse"}}],"hint":"شوف الـ entry، بعدين used."},"quiz":[{"q":"What does rotation detect?","o":["Expired tokens","Reuse of a stolen refresh token","Slow queries"],"a":1,"why":"Reuse means two parties hold the same token."},{"q":"Why keep access tokens short-lived?","o":["Less storage","Limits the damage of a leak","Avoids CORS"],"a":1,"why":"A short window limits misuse."}],"iq":{"q":"How does your refresh flow behave when a token is stolen?","a":["Access tokens expire in minutes, so a leaked one dies quickly.","Refresh tokens rotate, so the thief and the real user cannot both keep working.","Reuse revokes the whole family and is logged as a security event.","The user is asked to sign in again on that device."],"ar":"rotation + إلغاء العائلة + log."},"id":"refresh-rotation","unit":8,"spine":"access وrefresh بـ rotation وlogout من كل الأجهزة."},{"id":"invites-org-switching","unit":8,"spine":"دعوة فني ودعوة عميل مربوط بمبانيه، وتبديل بين المقاولين","tEn":"Multi-tenant identity: invites and contractor switching","tAr":"هوية متعددة المنظمات: الدعوات والتبديل","concept":["المستخدم واحد، والعضوية كتير. الدعوة هي الطريقة اللي بيدخل بيها حد على مقاول: صف دعوة فيه المقاول والإيميل والتوكن والانتهاء ونوع الدعوة. دعوة الفني بتعمل عضوية technician، ودعوة العميل بتعمل عضوية client viewer مربوطة بمباني محددة — من غير المباني الدعوة مش مكتملة.","التوكن اللي بيدخل بيه بعد كده مربوط بالمقاول: الـ access token بيقول \"أنا فلان، وعضو في المقاول ده بدور كذا\"، والسيرفر بيتحقق من العضوية في كل طلب. التبديل بين مقاولين (لمهندس شغال مع أكتر من شركة) = توكن جديد، مش فلاج في الـ body."],"keys":["الدعوة بتتقبل بالإيميل صاحبها والتوكن، وبعد الانتهاء بتبقى ميتة.","دعوة العميل لازم يكون معاها مبانٍ — عضوية عميل من غير مبانٍ مش معنى.","التبديل بين المقاولين بيصدر توكن جديد مربوط بالمقاول، مش باراميتر في الطلب."],"ref":{"file":"invite.js","needs":"","out":"{\"ok\":true,\"contractorId\":\"c_a\",\"kind\":\"technician\"}\n{\"ok\":false,\"code\":\"NO_BUILDINGS\"}\n{\"ok\":false,\"code\":\"EXPIRED\"}","src":"function acceptInvite(invite, user, now) {\n  if (!invite || !user || invite.token !== user.token) return { ok: false, code: 'BAD_TOKEN' };\n  if (invite.used) return { ok: false, code: 'USED' };\n  if (invite.expiresAt <= now) return { ok: false, code: 'EXPIRED' };\n  if (invite.email.toLowerCase() !== user.email.toLowerCase()) return { ok: false, code: 'WRONG_EMAIL' };\n  if (invite.kind === 'client' && (!invite.buildingIds || !invite.buildingIds.length)) {\n    return { ok: false, code: 'NO_BUILDINGS' };\n  }\n  return { ok: true, contractorId: invite.contractorId, kind: invite.kind };\n}\nconst tech = { token: 't1', contractorId: 'c_a', kind: 'technician', email: 'Sara@Corp.com', expiresAt: '2026-12-31T00:00:00Z', used: false };\nconsole.log(JSON.stringify(acceptInvite(tech, { token: 't1', email: 'sara@corp.com' }, '2026-12-24T00:00:00Z')));\nconsole.log(JSON.stringify(acceptInvite({ token: 't2', contractorId: 'c_a', kind: 'client', buildingIds: [], email: 'x@y.com', expiresAt: '2026-12-31T00:00:00Z', used: false }, { token: 't2', email: 'x@y.com' }, '2026-12-24T00:00:00Z')));\nconsole.log(JSON.stringify(acceptInvite({ token: 't3', contractorId: 'c_a', kind: 'technician', email: 'x@y.com', expiresAt: '2026-12-01T00:00:00Z', used: false }, { token: 't3', email: 'x@y.com' }, '2026-12-24T00:00:00Z')));"},"task":{"brief":"اكتب <code>acceptInvite(invite, user, now)</code> اللي بيرجّع <code>{ ok: true, contractorId, kind }</code> أو <code>{ ok: false, code }</code>. الترتيب: <code>BAD_TOKEN</code> لو التوكن مش مطابق، <code>USED</code> لو الدعوة اتستعملت، <code>EXPIRED</code> لو <code>expiresAt &lt;= now</code>، <code>WRONG_EMAIL</code> لو الإيميل مختلف (قارن بحروف صغيرة)، و<code>NO_BUILDINGS</code> لو <code>kind</code> هي <code>client</code> ومفيش <code>buildingIds</code> أو فاضية.","entry":"acceptInvite","starter":"function acceptInvite(invite, user, now) {\n  // رجّع { ok: true, contractorId, kind } أو { ok: false, code }\n  return { ok: false, code: 'BAD_TOKEN' };\n}","solution":"function acceptInvite(invite, user, now) {\n  if (!invite || !user || invite.token !== user.token) return { ok: false, code: 'BAD_TOKEN' };\n  if (invite.used) return { ok: false, code: 'USED' };\n  if (invite.expiresAt <= now) return { ok: false, code: 'EXPIRED' };\n  if (invite.email.toLowerCase() !== user.email.toLowerCase()) return { ok: false, code: 'WRONG_EMAIL' };\n  if (invite.kind === 'client' && (!invite.buildingIds || invite.buildingIds.length === 0)) {\n    return { ok: false, code: 'NO_BUILDINGS' };\n  }\n  return { ok: true, contractorId: invite.contractorId, kind: invite.kind };\n}","tests":[{"name":"a technician invite with the right person","args":[{"token":"t1","contractorId":"c_a","kind":"technician","email":"Sara@Corp.com","expiresAt":"2026-12-31T00:00:00Z","used":false},{"token":"t1","email":"sara@corp.com"},"2026-12-24T00:00:00Z"],"expect":{"ok":true,"contractorId":"c_a","kind":"technician"}},{"name":"a client invite must carry buildings","args":[{"token":"t2","contractorId":"c_a","kind":"client","buildingIds":[],"email":"x@y.com","expiresAt":"2026-12-31T00:00:00Z","used":false},{"token":"t2","email":"x@y.com"},"2026-12-24T00:00:00Z"],"expect":{"ok":false,"code":"NO_BUILDINGS"}},{"name":"a client invite with buildings passes","args":[{"token":"t2","contractorId":"c_a","kind":"client","buildingIds":["b1"],"email":"x@y.com","expiresAt":"2026-12-31T00:00:00Z","used":false},{"token":"t2","email":"x@y.com"},"2026-12-24T00:00:00Z"],"expect":{"ok":true,"contractorId":"c_a","kind":"client"}},{"name":"expired","args":[{"token":"t3","contractorId":"c_a","kind":"technician","email":"x@y.com","expiresAt":"2026-12-01T00:00:00Z","used":false},{"token":"t3","email":"x@y.com"},"2026-12-24T00:00:00Z"],"expect":{"ok":false,"code":"EXPIRED"}},{"name":"already used","args":[{"token":"t1","contractorId":"c_a","kind":"technician","email":"x@y.com","expiresAt":"2026-12-31T00:00:00Z","used":true},{"token":"t1","email":"x@y.com"},"2026-12-24T00:00:00Z"],"expect":{"ok":false,"code":"USED"}},{"name":"someone else cannot take it","args":[{"token":"t1","contractorId":"c_a","kind":"technician","email":"sara@corp.com","expiresAt":"2026-12-31T00:00:00Z","used":false},{"token":"t1","email":"omar@corp.com"},"2026-12-24T00:00:00Z"],"expect":{"ok":false,"code":"WRONG_EMAIL"}}],"hint":"شيك بالترتيب اللي مكتوب، وارجع من أول فشل. شرط المباني بيتطبق على دعوة العميل بس."},"quiz":[{"q":"A client invite has no buildings attached. What should happen?","o":["Accept it, buildings can be added later","Refuse it with a clear code","Accept it and show every building"],"a":1,"why":"An unbound client viewer is either useless or dangerous; the invite is incomplete."},{"q":"A supervisor works with two contractors. How should switching work?","o":["A query parameter on every request","A new access token scoped to the chosen contractor","A cookie per contractor"],"a":1,"why":"The token carries the membership, so the server never has to trust a parameter."}],"iq":{"q":"How do you model users, contractors and roles when a client of the contractor also logs in?","a":["Users are global; contractors are tenants; membership is the row tying them with a role and a state.","Client memberships also carry the buildings they may read, so scope is data, not a convention.","Invites are rows with a token, target email, kind, expiry and a used marker.","Tokens carry the active contractor and role, and the server re-checks the membership on each request."],"ar":"العضوية هي الجدول اللي بيفصل، والعميل عضوية بمبانٍ، والدعوة صف مؤقت قبلها."}},{"tEn":"Hardening: rate limits, CORS, headers, secrets","tAr":"التقوية: rate limit و CORS والـ headers","concept":["الحقن: أي قيمة من العميل بتروح في نص استعلام = ثغرة. الحل parameterised queries دايماً. الحقن مش بس SQL — NoSQL و ORM raw fragments و shell كمان.","Mass assignment: لو عملت <code>Object.assign(user, req.body)</code> العميل بيحدد <code>role</code>. الحل: قائمة حقول مسموحة. وكمان: rate limit على تسجيل الدخول، CORS مضبوط، CSP، وعدم تسريب تفاصيل في الأخطاء."],"keys":["parameterised queries دايماً.","قائمة حقول مسموحة للتحديث.","rate limit + CSP + CORS مضبوط."],"ref":{"file":"safe.js","needs":"","out":"SELECT * FROM users WHERE email = $1 [ 'a@x.com' ]","src":"async function findUser(db, email) {\n  // القيمة بتتبعت باراميتر، مش متلزّقة في نص الاستعلام\n  return db.query('SELECT * FROM users WHERE email = $1', [email]);\n}\n\nconst db = {\n  query: async (sql, params) => {\n    console.log(sql, params);\n    return { rows: [] };\n  }\n};\n\nfindUser(db, 'a@x.com');"},"task":{"brief":"اكتب <code>safeUpdate(input, allowed)</code>: بترجّع <code>{ fields }</code> فيه الحقول المسموحة بس اللي موجودة في الـ input (مع تجاهل <code>role</code> و<code>isAdmin</code> دايماً)، أو <code>{ error: \"no_fields\" }</code> لو مفيش حقل. و<code>redact(obj)</code> بترجّع نسخة بدون أي مفتاح اسمه <code>password</code> أو <code>token</code> أو <code>authorization</code> (بأي حالة أحرف).","entry":"safeUpdate","starter":"function safeUpdate(input, allowed) {\n  return { fields: {} };\n}","solution":"var BLOCKED = ['role', 'isadmin'];\nfunction safeUpdate(input, allowed) {\n  var fields = {};\n  allowed.forEach(function (k) {\n    if (BLOCKED.indexOf(k.toLowerCase()) >= 0) return;\n    if (input[k] !== undefined) fields[k] = input[k];\n  });\n  if (!Object.keys(fields).length) return { error: 'no_fields' };\n  return { fields: fields };\n}","tests":[{"name":"keeps allowed fields only","args":[{"name":"mona","email":"a@x.com","role":"admin"},["name","email","role"]],"expect":{"fields":{"name":"mona","email":"a@x.com"}}},{"name":"reports nothing to update","args":[{"role":"admin"},["role"]],"expect":{"error":"no_fields"}},{"name":"ignores blocked fields whatever the case","args":[{"isAdmin":true,"name":"x"},["isAdmin","name"]],"expect":{"fields":{"name":"x"}}}],"hint":"لف على allowed مش على input."},"quiz":[{"q":"How do you stop SQL injection?","o":["Escape quotes","Parameterised queries","Block the word SELECT"],"a":1,"why":"Binding keeps data out of the SQL text."},{"q":"What does CORS control?","o":["Who can log in","Which origins a browser may read","Server rate limits"],"a":1,"why":"It is a browser read policy, not auth."}],"iq":{"q":"What security checks do you run before shipping an endpoint?","a":["Input validated and parameterised everywhere, with a field allowlist for writes.","Auth and ownership checks, plus a negative test for another user.","Rate limiting on auth and expensive routes, no secrets in logs.","Errors generic, headers set (CSP, HSTS), dependencies scanned."],"ar":"قائمة قصيرة تتحقق قبل أي deploy."},"id":"common-holes","unit":8,"spine":"حدود على الدخول، security headers، وإدارة أسرار الواتساب والدفع."},{"id":"plans-entitlements","unit":9,"spine":"خطط بالمبنى أو بالفني، وحدود، وبوابة لملف الـ PDF","tEn":"Plans, entitlements and feature gating","tAr":"الخطط والاستحقاقات وبوابة الميزات","concept":["السعر في المنتج ده بالمبنى أو بالفني، فالخطة صف في الداتابيز ومعاه حدود: كام مبنى، كام فني، وملف الـ PDF مفتوح ولا لأ. الاستحقاق هو السؤال اللي بيتسأل في كل مكان: <code>can(contractor, \"pdf-pack\")</code> — والإجابة بتيجي من الاشتراك مش من الكود.","البوابة بتتحط عند الحدود: لما المقاول يضيف مبنى، ولما يضيف فني، ولما يفتح ملف PDF. الحالات كلها ليها معنى: <code>trialing</code> بتسمح لحد تاريخ، <code>active</code> بتسمح، <code>past_due</code> بتسمح بتحذير (سماحية صغيرة)، و<code>canceled</code> بترفض. والرفض بيقول السبب — عشان الواجهة تعرض \"وصلت لحد خطتك\" مش \"خطأ\"."],"keys":["الحدود في الداتا مش في الكود: خطة جديدة = صف، مش نشر.","التجربة ليها تاريخ انتهاء بيتحسب في كل فحص، مش job بيقفلها في وقتها.","الرفض بيرجّع سبب مفهوم للعميل، وده جزء من العقد."],"ref":{"file":"limit.js","needs":"","out":"{\"allow\":true}\n{\"allow\":false,\"code\":\"LIMIT_REACHED\"}\n{\"allow\":false,\"code\":\"TRIAL_EXPIRED\"}\n{\"allow\":true}","src":"const LIMITS = { starter: 10, pro: 50, business: null };\nfunction checkBuildingLimit(sub, buildingCount, now) {\n  if (!sub || !sub.plan) return { allow: false, code: 'NO_SUBSCRIPTION' };\n  if (sub.status === 'canceled') return { allow: false, code: 'CANCELED' };\n  if (sub.status === 'trialing' && sub.trialEndsAt <= now) return { allow: false, code: 'TRIAL_EXPIRED' };\n  const limit = LIMITS[sub.plan];\n  if (limit !== null && buildingCount >= limit) return { allow: false, code: 'LIMIT_REACHED' };\n  return { allow: true };\n}\nconsole.log(JSON.stringify(checkBuildingLimit({ plan: 'starter', status: 'active' }, 9, '2026-12-24')));\nconsole.log(JSON.stringify(checkBuildingLimit({ plan: 'starter', status: 'active' }, 10, '2026-12-24')));\nconsole.log(JSON.stringify(checkBuildingLimit({ plan: 'pro', status: 'trialing', trialEndsAt: '2026-12-01' }, 3, '2026-12-24')));\nconsole.log(JSON.stringify(checkBuildingLimit({ plan: 'business', status: 'active' }, 900, '2026-12-24')));"},"task":{"brief":"اكتب <code>checkBuildingLimit(sub, buildingCount, now)</code> اللي بيقول ينفع نضيف مبنى ولا لأ. الحدود: <code>starter</code> ١٠ مباني، <code>pro</code> ٥٠، <code>business</code> بلا حد. الترتيب: <code>NO_SUBSCRIPTION</code> لو مفيش اشتراك، <code>CANCELED</code> لو الحالة <code>canceled</code>، <code>TRIAL_EXPIRED</code> لو <code>trialing</code> و<code>trialEndsAt &lt;= now</code>، و<code>LIMIT_REACHED</code> لو <code>buildingCount &gt;= limit</code>. غير كده <code>{ allow: true }</code>.","entry":"checkBuildingLimit","starter":"var LIMITS = { starter: 10, pro: 50, business: null };\nfunction checkBuildingLimit(sub, buildingCount, now) {\n  return { allow: true };\n}","solution":"var LIMITS = { starter: 10, pro: 50, business: null };\nfunction checkBuildingLimit(sub, buildingCount, now) {\n  if (!sub || !sub.plan) return { allow: false, code: 'NO_SUBSCRIPTION' };\n  if (sub.status === 'canceled') return { allow: false, code: 'CANCELED' };\n  if (sub.status === 'trialing' && sub.trialEndsAt <= now) return { allow: false, code: 'TRIAL_EXPIRED' };\n  var limit = LIMITS[sub.plan];\n  if (limit !== null && buildingCount >= limit) return { allow: false, code: 'LIMIT_REACHED' };\n  return { allow: true };\n}","tests":[{"name":"room left on starter","args":[{"plan":"starter","status":"active"},9,"2026-12-24"],"expect":{"allow":true}},{"name":"starter is full at ten buildings","args":[{"plan":"starter","status":"active"},10,"2026-12-24"],"expect":{"allow":false,"code":"LIMIT_REACHED"}},{"name":"trial that ended","args":[{"plan":"pro","status":"trialing","trialEndsAt":"2026-12-01"},3,"2026-12-24"],"expect":{"allow":false,"code":"TRIAL_EXPIRED"}},{"name":"business has no cap","args":[{"plan":"business","status":"active"},900,"2026-12-24"],"expect":{"allow":true}},{"name":"no subscription at all","args":[null,0,"2026-12-24"],"expect":{"allow":false,"code":"NO_SUBSCRIPTION"}},{"name":"canceled blocks even with room","args":[{"plan":"pro","status":"canceled"},1,"2026-12-24"],"expect":{"allow":false,"code":"CANCELED"}}],"hint":"شيك بالترتيب المكتوب. لاحظ إن business حدها null، فالشرط لازم يفرّق بين null وصفر."},"quiz":[{"q":"A trial ends at midnight. What should the check do at 00:01?","o":["Wait for a nightly job to close it","Refuse and say the trial ended, computed from the date","Downgrade silently"],"a":1,"why":"Dates are checked at the boundary; a scheduled job can lag, the check cannot."},{"q":"Why price per building or per technician rather than a flat fee?","o":["It is easier to implement","It matches what the contractor's own business scales with","It avoids invoices"],"a":1,"why":"The buyer's cost grows with buildings and technicians, so the price can follow the same unit."}],"iq":{"q":"How do you gate a paid feature without scattering plan checks through the code?","a":["Model plans and limits as data, so adding a plan is a row, not a deploy.","Expose one entitlement function that answers per contractor, and call it at the boundary.","Return a reason code so the UI can show the upgrade path rather than a generic error.","Test each plan and each state against the gate, including trial expiry and cancellation."],"ar":"الخطة داتا، والفحص واحد، والسبب بيرجع للعميل."}},{"id":"payment-provider","unit":9,"spine":"checkout في وضع الاختبار، والمزود معزول ورا interface.","tEn":"Payment provider integration shape","tAr":"شكل التكامل مع مزود الدفع","concept":["المزود بيتعامل بالفكة الصغيرة (piastres/cents) وبأرقام صحيحة، إحنا كمان. أي <code>0.1 + 0.2</code> في مسار فلوس هو باج بيوم. السعر في الداتا، والضريبة بتتحسب مرة واحدة على السيرفر، والـ <code>total</code> اللي بيتعرض هو اللي بيتبعت للـ checkout — مفيش حساب تاني في الواجهة.","والتكامل نفسه بيتحط ورا interface: <code>createCheckout</code> و<code>refund</code> و<code>verifyWebhook</code>. النهارده نسخة اختبار، وبكرة المزود الحقيقي، والكود اللي بيستدعي مش عارف الفرق. الـ idempotency key بيتولّد من الطلب نفسه، فلو المستخدم داس مرتين مبيتعملش اشتراكين."],"keys":["كل المبالغ أعداد صحيحة بالفكة الصغيرة، والقسمة بتحصل عند التحويل للعرض بس.","الضريبة بتتحسب على السيرفر، والـ total المعروض هو اللي بيتدفع.","التكامل ورا interface، والـ idempotency key من الطلب مش عشوائي."],"ref":{"file":"price.js","needs":"","out":"{\"subtotal\":74700,\"tax\":10458,\"total\":85158,\"currency\":\"EGP\"}\n{\"error\":\"BAD_SEATS\"}","src":"const PRICES = { starter: 9900, team: 24900, business: 79900 };\nfunction priceCheckout(plan, seats, taxBps) {\n  const unit = PRICES[plan];\n  if (!unit) return { error: 'BAD_PLAN' };\n  if (!Number.isInteger(seats) || seats < 1) return { error: 'BAD_SEATS' };\n  const subtotal = unit * seats;\n  const tax = Math.round((subtotal * taxBps) / 10000);\n  return { subtotal: subtotal, tax: tax, total: subtotal + tax, currency: 'EGP' };\n}\nconsole.log(JSON.stringify(priceCheckout('team', 3, 1400)));\nconsole.log(JSON.stringify(priceCheckout('starter', 0, 1400)));"},"task":{"brief":"اكتب <code>priceCheckout(plan, seats, taxBps)</code> بالفكة الصغيرة. الأسعار: <code>starter</code> ٩٩٠٠، <code>team</code> ٢٤٩٠٠، <code>business</code> ٧٩٩٠٠. الـ <code>subtotal = price × seats</code>، والضريبة <code>Math.round(subtotal × taxBps / 10000)</code>، والـ <code>total</code> مجموعهما، والعملة <code>\"EGP\"</code>. خطة مش معروفة → <code>{ error: \"BAD_PLAN\" }</code>، و<code>seats</code> مش عدد صحيح أو أقل من ١ → <code>{ error: \"BAD_SEATS\" }</code>.","entry":"priceCheckout","starter":"var PRICES = { starter: 9900, team: 24900, business: 79900 };\nfunction priceCheckout(plan, seats, taxBps) {\n  return { subtotal: 0, tax: 0, total: 0, currency: 'EGP' };\n}","solution":"var PRICES = { starter: 9900, team: 24900, business: 79900 };\nfunction priceCheckout(plan, seats, taxBps) {\n  var unit = PRICES[plan];\n  if (!unit) return { error: 'BAD_PLAN' };\n  if (!Number.isInteger(seats) || seats < 1) return { error: 'BAD_SEATS' };\n  var subtotal = unit * seats;\n  var tax = Math.round((subtotal * taxBps) / 10000);\n  return { subtotal: subtotal, tax: tax, total: subtotal + tax, currency: 'EGP' };\n}","tests":[{"name":"team for three seats with 14% tax","args":["team",3,1400],"expect":{"subtotal":74700,"tax":10458,"total":85158,"currency":"EGP"}},{"name":"zero seats is refused","args":["starter",0,1400],"expect":{"error":"BAD_SEATS"}},{"name":"fractional seats are refused","args":["starter",1.5,1400],"expect":{"error":"BAD_SEATS"}},{"name":"unknown plan","args":["gold",1,1400],"expect":{"error":"BAD_PLAN"}},{"name":"no tax","args":["starter",1,0],"expect":{"subtotal":9900,"tax":0,"total":9900,"currency":"EGP"}}],"hint":"اختبر الخطة الأول بعدين الـ seats. كل حاجة بأعداد صحيحة، والـ Math.round على الضريبة بس."},"quiz":[{"q":"Why keep amounts in minor units as integers?","o":["The database prefers it","Floating point cannot represent money exactly, so rounding errors accumulate","It makes the JSON smaller"],"a":1,"why":"0.1 + 0.2 is not 0.3 in binary floating point; integers avoid the whole class."},{"q":"The client shows a total and the server computes another. Which one gets charged?","o":["The client number","The server number, always","Whichever is larger"],"a":1,"why":"The server is the only place a price can be trusted; the client displays it."}],"iq":{"q":"How would you integrate a payment provider so you can swap it later?","a":["Define the boundary you need: create checkout, refund, verify webhook, fetch subscription.","Keep provider types out of your domain: map their objects to yours at the edge.","Keep prices and entitlements in your own data, and treat the provider as the money mover only.","Run test mode end to end in CI where possible, and record the provider ids on your rows."],"ar":"حدود واضحة، وdomain نضيف، والمزود بيحرّك الفلوس بس."}},{"id":"webhooks-signature","unit":9,"spine":"endpoint متحقق ومنع تكرار ومخزن إعادة تشغيل، للدفع والواتساب بنفس الشكل.","tEn":"Webhooks: signature, raw body, idempotency, replay","tAr":"الـ webhooks: التوقيع والـ idempotency","concept":["الـ webhook طلب HTTP عادي جاي من برّه، ومحدش يضمن إنه من المزود غير التوقيع. بتتحقق من التوقيع على الـ <b>raw body</b> بالحرف — لو الـ framework عملك parse للـ JSON قبل كده، البايتات اتغيرت والتوقيع مش هيتطابق.","التوقيع مش كفاية لوحده: المزود بيعيد نفس الحدث لو مأخدش 200، فمحتاج مخزن idempotency بالمفتاح (event id) — أول مرة بتتنفّذ، والتانية بتترد 200 من غير تنفيذ. والـ timestamp قديم معناه إعادة تشغيل مسجّلة (replay)، فبتترفض لو أقدم من نافذة معقولة."],"keys":["التوقيع على الـ raw body قبل أي parsing.","نفس الحدث مرتين = تنفيذ مرة واحدة و200 في المرة التانية.","نافذة زمنية على الـ timestamp تمنع إعادة تشغيل مسجّلة."],"ref":{"file":"webhook.js","needs":"","out":"{\"ok\":true,\"id\":\"evt_1\"}\n{\"ok\":false,\"code\":\"DUPLICATE\"}\n{\"ok\":false,\"code\":\"STALE\"}","src":"const WINDOW_MS = 5 * 60 * 1000;\nfunction acceptEvent(evt, seen, now) {\n  if (evt.signature !== evt.expected) return { ok: false, code: 'BAD_SIGNATURE' };\n  if (Date.parse(now) - Date.parse(evt.ts) > WINDOW_MS) return { ok: false, code: 'STALE' };\n  if (seen.indexOf(evt.id) >= 0) return { ok: false, code: 'DUPLICATE' };\n  return { ok: true, id: evt.id };\n}\nconst base = { id: 'evt_1', ts: '2026-12-24T18:00:00Z', signature: 'abc', expected: 'abc' };\nconsole.log(JSON.stringify(acceptEvent(base, [], '2026-12-24T18:01:00Z')));\nconsole.log(JSON.stringify(acceptEvent(base, ['evt_1'], '2026-12-24T18:01:00Z')));\nconsole.log(JSON.stringify(acceptEvent(base, [], '2026-12-24T18:30:00Z')));"},"task":{"brief":"اكتب <code>acceptEvent(evt, seen, now)</code> لمستقبل الـ webhooks. <code>evt</code> فيه <code>id</code> و<code>ts</code> و<code>signature</code> و<code>expected</code>، و<code>seen</code> مصفوفة ids اتعالجت قبل كده. الترتيب: <code>BAD_SIGNATURE</code> لو التوقيع مش مطابق، <code>STALE</code> لو <code>now - ts</code> أكبر من ٥ دقايق، <code>DUPLICATE</code> لو الـ id في <code>seen</code>، غير كده <code>{ ok: true, id }</code>.","entry":"acceptEvent","starter":"function acceptEvent(evt, seen, now) {\n  return { ok: true, id: evt.id };\n}","solution":"var WINDOW_MS = 5 * 60 * 1000;\nfunction acceptEvent(evt, seen, now) {\n  if (evt.signature !== evt.expected) return { ok: false, code: 'BAD_SIGNATURE' };\n  if (Date.parse(now) - Date.parse(evt.ts) > WINDOW_MS) return { ok: false, code: 'STALE' };\n  if (seen.indexOf(evt.id) >= 0) return { ok: false, code: 'DUPLICATE' };\n  return { ok: true, id: evt.id };\n}","tests":[{"name":"a fresh signed event","args":[{"id":"evt_1","ts":"2026-12-24T18:00:00Z","signature":"abc","expected":"abc"},[],"2026-12-24T18:01:00Z"],"expect":{"ok":true,"id":"evt_1"}},{"name":"the same event twice","args":[{"id":"evt_1","ts":"2026-12-24T18:00:00Z","signature":"abc","expected":"abc"},["evt_1"],"2026-12-24T18:01:00Z"],"expect":{"ok":false,"code":"DUPLICATE"}},{"name":"thirty minutes late","args":[{"id":"evt_1","ts":"2026-12-24T18:00:00Z","signature":"abc","expected":"abc"},[],"2026-12-24T18:30:00Z"],"expect":{"ok":false,"code":"STALE"}},{"name":"a forged signature","args":[{"id":"evt_2","ts":"2026-12-24T18:00:00Z","signature":"abc","expected":"def"},[],"2026-12-24T18:01:00Z"],"expect":{"ok":false,"code":"BAD_SIGNATURE"}},{"name":"exactly at the window edge is still fresh","args":[{"id":"evt_3","ts":"2026-12-24T18:00:00Z","signature":"s","expected":"s"},[],"2026-12-24T18:05:00Z"],"expect":{"ok":true,"id":"evt_3"}}],"hint":"التوقيع الأول دايماً — متقولش لحد إن الحدث قديم قبل ما تتأكد إنه جاي من المزود."},"quiz":[{"q":"Why verify the signature against the raw body?","o":["Raw is faster","Any parsing and re-serialisation changes the bytes the signature covers","JSON parsing is optional"],"a":1,"why":"Key order and whitespace change, so the signature only matches the original bytes."},{"q":"The provider retries the same event three times. What should happen?","o":["Three subscription updates","One update, then 200 for the repeats","A 409 for the repeats"],"a":1,"why":"Returning 200 on the duplicate stops the retries; the idempotency store prevents the double effect."}],"iq":{"q":"What does a webhook handler need to be correct?","a":["Raw body plus signature verification before any parsing.","A timestamp check inside a short window to reject recorded replays.","An idempotency store keyed by event id, so a retry never applies twice.","A fast 200 after the effect is durably recorded, with the slow work pushed to a queue."],"ar":"التوقيع، النافذة، المخزن، وبعدها 200 بسرعة."}},{"id":"subscription-lifecycle","unit":9,"spine":"trialing وactive وpast_due وcanceled، وتخفيض لما المباني تزيد عن الخطة، وكلها متختبرة.","tEn":"Subscription lifecycle","tAr":"دورة حياة الاشتراك","concept":["الاشتراك آلة حالات: <code>trialing</code> ثم <code>active</code>، ومنها <code>past_due</code> لو الدفع فشل، ومنها <code>canceled</code> لو التحصيل خلص. كل حدث بيحرّك الحالة، والأحداث اللي مش معروفة في الحالة دي بتتجاهل — مش بترجّع خطأ ولا بتخمّن. ونهاية التجربة عادي تروح <code>active</code>، أو <code>canceled</code> لو مفيش طريقة دفع — الـ <code>past_due</code> هنا قرار المنتج ده، مش القاعدة الوحيدة.","لما الحالات تبقى جدول واحد، الاختبارات بتغطي كل خلية فيه، والسلوك في الإنتاج بيبقى متوقع. والـ webhook اللي بيوصل متأخر أو مكرر بيلاقي الحالة الصح، مش بيعيد كتابة تاريخ."],"keys":["كل انتقال مكتوب في جدول واحد، وأي انتقال مش موجود = مفيش تغيير.","past_due مش canceled: العميل لسه معاه وصول بحدود لحد ما التحصيل يخلص.","الحدث المتأخر بيتطبق على الحالة الحالية، مش على اللي كان عليها وقت الحدث."],"ref":{"file":"state.js","needs":"","out":"[\"active\",\"canceled\",\"canceled\"]","src":"const NEXT = {\n  trialing: { 'invoice.paid': 'active', 'trial.ended': 'past_due' },\n  active: { 'payment.failed': 'past_due', 'subscription.canceled': 'canceled' },\n  past_due: { 'payment.succeeded': 'active', 'dunning.exhausted': 'canceled' },\n  canceled: {}\n};\nfunction nextState(current, event) {\n  const row = NEXT[current];\n  if (!row || !row[event]) return current;\n  return row[event];\n}\nconsole.log(JSON.stringify([nextState('trialing', 'invoice.paid'), nextState('past_due', 'dunning.exhausted'), nextState('canceled', 'payment.succeeded')]));"},"task":{"brief":"اكتب <code>nextState(current, event)</code> بالجدول ده: <code>trialing</code> + <code>invoice.paid</code> → <code>active</code>، و<code>trialing</code> + <code>trial.ended</code> → <code>past_due</code>، و<code>active</code> + <code>payment.failed</code> → <code>past_due</code>، و<code>active</code> + <code>subscription.canceled</code> → <code>canceled</code>، و<code>past_due</code> + <code>payment.succeeded</code> → <code>active</code>، و<code>past_due</code> + <code>dunning.exhausted</code> → <code>canceled</code>. أي حدث تاني أو حالة مش معروفة → نفس الحالة زي ما هي.","entry":"nextState","starter":"var NEXT = {\n  trialing: { 'invoice.paid': 'active', 'trial.ended': 'past_due' },\n  active: { 'payment.failed': 'past_due', 'subscription.canceled': 'canceled' },\n  past_due: { 'payment.succeeded': 'active', 'dunning.exhausted': 'canceled' },\n  canceled: {}\n};\nfunction nextState(current, event) {\n  return current;\n}","solution":"var NEXT = {\n  trialing: { 'invoice.paid': 'active', 'trial.ended': 'past_due' },\n  active: { 'payment.failed': 'past_due', 'subscription.canceled': 'canceled' },\n  past_due: { 'payment.succeeded': 'active', 'dunning.exhausted': 'canceled' },\n  canceled: {}\n};\nfunction nextState(current, event) {\n  var row = NEXT[current];\n  if (!row || !row[event]) return current;\n  return row[event];\n}","tests":[{"name":"trial converts on payment","args":["trialing","invoice.paid"],"expect":"active"},{"name":"dunning exhausted cancels","args":["past_due","dunning.exhausted"],"expect":"canceled"},{"name":"a canceled subscription ignores payments","args":["canceled","payment.succeeded"],"expect":"canceled"},{"name":"an unknown event changes nothing","args":["active","customer.updated"],"expect":"active"},{"name":"recovery from past_due","args":["past_due","payment.succeeded"],"expect":"active"}],"hint":"جدول واحد من حالتين: الحالة والحدث. لو الخلية مش موجودة رجّع الحالة زي ما هي."},"quiz":[{"q":"A payment fails while the subscription is active. Which state comes next?","o":["canceled","past_due","trialing"],"a":1,"why":"Dunning comes first; cancellation is the end of that process."},{"q":"Why ignore unknown events instead of throwing?","o":["Throwing breaks the provider","Providers add events over time, and an unknown one should not break the handler","It hides bugs"],"a":1,"why":"A handler that throws on new event types fails the webhook and gets retried forever."}],"iq":{"q":"How do you keep billing state correct when webhooks arrive out of order?","a":["Treat the state machine as the truth, and apply events to the current state, not the state at send time.","Store the provider event id for idempotency, and the provider subscription id on your row.","Keep the states small and named: trialing, active, past_due, canceled.","Test every transition, and log transitions with the event that caused them."],"ar":"الآلة هي الحقيقة، والحدث بيتطبق على الحالة الحالية."}},{"tEn":"Queues, at-least-once, idempotent consumers","tAr":"الطوابير وat-least-once والمستهلك الآمن","concept":["الشغل اللي مش لازم يحصل في الـ request (إيميل، تقرير، معالجة صورة) يروح طابور. الـ request بيرد بسرعة، والعامل بيعيد المحاولة لوحده.","الطوابير بتضمن at-least-once، يعني الرسالة ممكن توصل مرتين. عشان كده المستهلك لازم يكون idempotent: يسجّل معرّف الرسالة أو يستخدم مفتاح طبيعي، ويتخطى المكرر. ولو الرسالة فشلت بشكل دائم، تروح dead-letter queue للمراجعة."],"keys":["at-least-once = تكرار ممكن.","dedupe بمعرّف الرسالة.","فشل دائم → dead letter، مش loop أبدي."],"ref":{"file":"worker.js","needs":"","out":"processed job-1\nskipped job-1 (duplicate)","src":"const seen = new Set();\n\nasync function handle(msg) {\n  if (seen.has(msg.id)) return console.log('skipped', msg.id, '(duplicate)');\n  await doWork(msg);\n  seen.add(msg.id);\n  console.log('processed', msg.id);\n}\n\nasync function doWork(msg) {\n  // الإرسال الفعلي بيحصل هنا\n  return msg.id;\n}\n\n(async () => {\n  await handle({ id: 'job-1' });\n  await handle({ id: 'job-1' });\n})();"},"task":{"brief":"اكتب <code>consume(messages, processed)</code>: بتستقبل array من الرسائل <code>{ id, attempts, fail }</code> وarray فيها الـ ids اللي اتعملت قبل كده. ترجّع array من strings: <code>\"done \" + id</code> للرسالة اللي بتنجح، <code>\"skip \" + id</code> لو متكررة، و<code>\"dlq \" + id</code> لو <code>fail</code> true و<code>attempts &gt;= 3</code>، و<code>\"retry \" + id</code> لو فشلت لكن المحاولات أقل من 3.","entry":"consume","starter":"function consume(messages, processed) {\n  return [];\n}","solution":"function consume(messages, processed) {\n  var seen = {};\n  (processed || []).forEach(function (id) { seen[id] = true; });\n  return messages.map(function (m) {\n    if (seen[m.id]) return 'skip ' + m.id;\n    if (m.fail) {\n      if (m.attempts >= 3) return 'dlq ' + m.id;\n      return 'retry ' + m.id;\n    }\n    seen[m.id] = true;\n    return 'done ' + m.id;\n  });\n}","tests":[{"name":"processes a new message","args":[[{"id":"a","attempts":1,"fail":false}],[]],"expect":["done a"]},{"name":"skips a duplicate","args":[[{"id":"a","attempts":1,"fail":false}],["a"]],"expect":["skip a"]},{"name":"retries a transient failure","args":[[{"id":"b","attempts":1,"fail":true}],[]],"expect":["retry b"]},{"name":"sends permanent failure to the dlq","args":[[{"id":"c","attempts":3,"fail":true}],[]],"expect":["dlq c"]},{"name":"duplicates inside the same batch are skipped","args":[[{"id":"d","attempts":1,"fail":false},{"id":"d","attempts":1,"fail":false}],[]],"expect":["done d","skip d"]}],"hint":"سجّل اللي اتعمل في object، وابدأ باللي جاي من قبل."},"quiz":[{"q":"Why must consumers be idempotent?","o":["Queues deliver at least once","Messages are encrypted","Consumers are slow"],"a":0,"why":"Duplicates are normal, so the handler must deduplicate."},{"q":"What is a dead-letter queue for?","o":["Speed","Messages that keep failing, for review","Storing logs"],"a":1,"why":"It stops an endless retry loop and keeps the failure visible."}],"iq":{"q":"A user is charged twice after a retry. How do you fix the design?","a":["The payment call carries an idempotency key so a retry returns the first result.","The consumer records processed message ids and skips duplicates.","Writes and the event are committed together, or through an outbox, so nothing is half-done.","Permanent failures go to a dead-letter queue with an alert."],"ar":"idempotency key + dedupe + outbox."},"id":"queues-consumers","unit":10,"spine":"طابور تذكيرات للزيارات المستحقة ومستهلك ما يبعتش تذكير مرتين."},{"id":"workers-retries-dlq","unit":10,"spine":"مسح يومي للزيارات المستحقة، سياسة إعادة، DLQ، ومتى worker threads ومتى طابور.","tEn":"Workers, retries, dead-letter, scheduled jobs","tAr":"الـ workers والـ retries والـ dead letter","concept":["الطابور بيدي أمان مش سرعة بس: الشغل اللي مش هيخلص في الطلب بيتنقل لمكان بيتعاد فيه من غير ما يعلّق المستخدم. لكن الإعادة من غير سقف بتتحول لضرب على خدمة تعبانة، فالإعادة بتتنفّذ بـ backoff مضاعف وحد أقصى، وبعد آخر محاولة الشغل بيروح dead-letter — مكان بتشوفه إنت، مش بيرجع تاني لوحده.","والمستهلك لازم يبقى idempotent: نفس الرسالة ممكن توصل مرتين. المفتاح (notification key) هو اللي يمنع الإرسال المزدوج، مش حسن النية."],"keys":["backoff مضاعف مع سقف — مش إعادة فورية في loop.","آخر محاولة بتروح dead-letter، ومحدش بيعيدها تلقائياً.","المستهلك idempotent لأن التسليم at-least-once، مش at-most-once."],"ref":{"file":"retry.js","needs":"","out":"[{\"action\":\"retry\",\"delayMs\":500},{\"action\":\"retry\",\"delayMs\":2000},{\"action\":\"dead-letter\"}]","src":"function nextAttempt(attempt, policy) {\n  const p = policy || { maxAttempts: 5, baseMs: 500, factor: 2, capMs: 30000 };\n  if (attempt >= p.maxAttempts) return { action: 'dead-letter' };\n  const delay = Math.min(p.baseMs * Math.pow(p.factor, attempt - 1), p.capMs);\n  return { action: 'retry', delayMs: delay };\n}\nconsole.log(JSON.stringify([nextAttempt(1), nextAttempt(3), nextAttempt(5)]));"},"task":{"brief":"اكتب <code>nextAttempt(attempt, policy)</code>. السياسة الافتراضية <code>{ maxAttempts: 5, baseMs: 500, factor: 2, capMs: 30000 }</code>. لو <code>attempt &gt;= maxAttempts</code> → <code>{ action: \"dead-letter\" }</code>. غير كده <code>{ action: \"retry\", delayMs }</code> حيث <code>delayMs = min(baseMs × factor^(attempt-1), capMs)</code>.","entry":"nextAttempt","starter":"function nextAttempt(attempt, policy) {\n  return { action: 'retry', delayMs: 0 };\n}","solution":"function nextAttempt(attempt, policy) {\n  var p = policy || { maxAttempts: 5, baseMs: 500, factor: 2, capMs: 30000 };\n  if (attempt >= p.maxAttempts) return { action: 'dead-letter' };\n  var delay = Math.min(p.baseMs * Math.pow(p.factor, attempt - 1), p.capMs);\n  return { action: 'retry', delayMs: delay };\n}","tests":[{"name":"first retry waits the base","args":[1],"expect":{"action":"retry","delayMs":500}},{"name":"third retry has doubled twice","args":[3],"expect":{"action":"retry","delayMs":2000}},{"name":"the last attempt is dead-lettered","args":[5],"expect":{"action":"dead-letter"}},{"name":"the cap holds","args":[4,{"maxAttempts":8,"baseMs":500,"factor":2,"capMs":5000}],"expect":{"action":"retry","delayMs":4000}},{"name":"a custom policy is respected","args":[2,{"maxAttempts":3,"baseMs":1000,"factor":3,"capMs":10000}],"expect":{"action":"retry","delayMs":3000}}],"hint":"خد السياسة أو الافتراضية، شيك على السقف الأول، وبعدها احسب delay بـ Math.pow وMath.min."},"quiz":[{"q":"Why not retry immediately in a loop?","o":["It is slower to write","It hammers a service that is already failing","Loops are blocked in Node"],"a":1,"why":"Backoff gives the dependency time to recover and spreads the load."},{"q":"What is a dead-letter queue for?","o":["Storing deleted messages","Holding messages that failed every attempt so a human can inspect them","A faster retry path"],"a":1,"why":"It stops infinite retries while keeping the payload for diagnosis."}],"iq":{"q":"A queue consumer keeps failing on one message. What should the system do?","a":["Retry with exponential backoff and jitter, up to a maximum number of attempts.","After the last attempt, move it to a dead-letter queue instead of retrying forever.","Make the consumer idempotent, because delivery is at least once and retries duplicate.","Alert on dead-letter depth, and give a way to replay after the bug is fixed."],"ar":"backoff، سقف، DLQ، وidempotency — وكل واحدة ليها سبب."}},{"id":"notification-delivery","unit":10,"spine":"تذكير واتساب وإيميل، تفضيلات لكل مقاول، وحدود إرسال بتحترم وقت اليوم.","tEn":"Notification delivery and preferences","tAr":"تسليم التذكيرات وتفضيلات المقاول","concept":["الإشعار مش \"ابعت إيميل\" — الإشعار قرار: هل المستخدم عايز النوع ده؟ على أي قناة؟ وابعتناه قبل كده؟ التفضيلات في الداتا (<code>email</code>، <code>inApp</code>، <code>digestOnly</code>)، والقرار بيتاخد في دالة واحدة قبل أي إرسال.","الـ <code>digestOnly</code> معناها: متزعجنيش بكل حدث، اجمعهم وابعتلي ملخص. والـ key بيمنع التكرار لو الرسالة اتكررت. وكل إرسال بيتسجل، فاللوج بيقولك بعتنا إيه وليه — مش بس إننا بعتنا."],"keys":["القرار قبل الإرسال: تفضيلات، قناة، وتكرار.","digestOnly بتغيّر التوقيت مش القناة — الحدث بيستنى الملخص.","كل إرسال بيتسجل بمفتاحه، والتكرار بيترفض من غير ما يزعج حد."],"ref":{"file":"decide.js","needs":"","out":"{\"send\":true,\"channel\":\"email\"}\n{\"send\":false,\"reason\":\"ALREADY_SENT\"}\n{\"send\":false,\"reason\":\"DIGEST_ONLY\"}","src":"function decide(n, user, sent) {\n  if (sent.indexOf(n.key) >= 0) return { send: false, reason: 'ALREADY_SENT' };\n  const prefs = user.prefs || {};\n  if (n.type !== 'digest' && prefs.digestOnly) return { send: false, reason: 'DIGEST_ONLY' };\n  if (prefs.email) return { send: true, channel: 'email' };\n  if (prefs.inApp) return { send: true, channel: 'inApp' };\n  return { send: false, reason: 'NO_CHANNEL' };\n}\nconsole.log(JSON.stringify(decide({ key: 'inv_9', type: 'invite' }, { prefs: { email: true, inApp: true } }, [])));\nconsole.log(JSON.stringify(decide({ key: 'inv_9', type: 'invite' }, { prefs: { email: true } }, ['inv_9'])));\nconsole.log(JSON.stringify(decide({ key: 'visit_2', type: 'visit' }, { prefs: { digestOnly: true, email: true } }, [])));"},"task":{"brief":"اكتب <code>decide(n, user, sent)</code> اللي بيرجّع <code>{ send: true, channel }</code> أو <code>{ send: false, reason }</code>. الترتيب: <code>ALREADY_SENT</code> لو <code>n.key</code> في <code>sent</code>؛ <code>DIGEST_ONLY</code> لو النوع مش <code>digest</code> و<code>prefs.digestOnly</code>؛ بعدها القناة: <code>email</code> لو <code>prefs.email</code>، وإلا <code>inApp</code> لو <code>prefs.inApp</code>، وإلا <code>NO_CHANNEL</code>.","entry":"decide","starter":"function decide(n, user, sent) {\n  return { send: false, reason: 'NO_CHANNEL' };\n}","solution":"function decide(n, user, sent) {\n  if (sent.indexOf(n.key) >= 0) return { send: false, reason: 'ALREADY_SENT' };\n  var prefs = user.prefs || {};\n  if (n.type !== 'digest' && prefs.digestOnly) return { send: false, reason: 'DIGEST_ONLY' };\n  if (prefs.email) return { send: true, channel: 'email' };\n  if (prefs.inApp) return { send: true, channel: 'inApp' };\n  return { send: false, reason: 'NO_CHANNEL' };\n}","tests":[{"name":"email is preferred when allowed","args":[{"key":"inv_9","type":"invite"},{"prefs":{"email":true,"inApp":true}},[]],"expect":{"send":true,"channel":"email"}},{"name":"already sent","args":[{"key":"inv_9","type":"invite"},{"prefs":{"email":true}},["inv_9"]],"expect":{"send":false,"reason":"ALREADY_SENT"}},{"name":"digest only holds the event","args":[{"key":"visit_2","type":"visit"},{"prefs":{"digestOnly":true,"email":true}},[]],"expect":{"send":false,"reason":"DIGEST_ONLY"}},{"name":"the digest itself still goes out","args":[{"key":"dig_1","type":"digest"},{"prefs":{"digestOnly":true,"email":true}},[]],"expect":{"send":true,"channel":"email"}},{"name":"in-app only","args":[{"key":"x1","type":"invite"},{"prefs":{"inApp":true}},[]],"expect":{"send":true,"channel":"inApp"}},{"name":"no channel at all","args":[{"key":"x2","type":"invite"},{"prefs":{}},[]],"expect":{"send":false,"reason":"NO_CHANNEL"}}],"hint":"التكرار الأول، بعده التفضيلات، وأخيراً القناة — والملخص نفسه مستثنى من شرط digestOnly."},"quiz":[{"q":"What does digestOnly change?","o":["The channel","The timing: events wait for the summary","Whether the event is stored"],"a":1,"why":"The event is still recorded; it is delivered in the digest instead of immediately."},{"q":"Why decide in one function instead of at each call site?","o":["Fewer lines","Preferences and dedupe stay consistent, and the decision is testable","It is faster"],"a":1,"why":"Scattered checks drift; one function has one behaviour to test."}],"iq":{"q":"How do you send notifications without spamming users?","a":["Record preferences per user and per notification type, and decide delivery in one place.","Deduplicate by a stable key, so a retried job never sends twice.","Batch low-priority events into a digest instead of one message each.","Log every send with the reason, and give users a way to mute a type without muting everything."],"ar":"تفضيلات، مفتاح، ملخص، ولوج بيقول السبب."}},{"id":"audit-reports","unit":10,"spine":"لوحة امتثال لكل مبنى، وتقرير بتجميع حقيقي، وملف PDF من نفس الداتا","tEn":"Compliance reports and the per-building PDF pack","tAr":"استعلامات الـ audit والتقارير وملف PDF","concept":["التقرير اللي المقاول بيبيعه للتفتيش هو: لكل مبنى، الزيارات اللي تمّت واللي فاتت واللي جاية، ونسبة الالتزام. ده تجميع في الداتابيز (<code>GROUP BY building</code>) مش قايمة صفوف في الواجهة — على ٢٠ مبنى و٩٠ يوم الزيارة هتفرق، وعلى ألف مبنى هي الفرق بين تقرير بيفتح وواحد بيعلّق.","وملف الـ PDF بيتولّد من نفس الاستعلام، مش من شاشة تانية: نفس الأرقام، نفس الترتيب، ونفس اللحظة. والـ audit سجل مش قابل للتغيير: مين قفل الزيارة وامتى وبأنهي صور، بيتكتب في نفس المعاملة — عشان الملف يبقى صالح قدام التفتيش، مش مجرد شاشة حلوة."],"keys":["التجميع في SQL، والصفحات في التطبيق — مش العكس.","الـ PDF واللوحة بيقروا نفس الاستعلام، فمفيش رقمين مختلفين لنفس المبنى.","الـ audit في نفس المعاملة، وإلا السجل بيكذب."],"ref":{"file":"report.js","needs":"","out":"[{\"buildingId\":\"b1\",\"done\":1,\"overdue\":1,\"upcoming\":0},{\"buildingId\":\"b2\",\"done\":1,\"overdue\":0,\"upcoming\":1}]","src":"function compliance(visits, now) {\n  const by = {};\n  for (const v of visits) {\n    const b = by[v.building_id] || (by[v.building_id] = { buildingId: v.building_id, done: 0, overdue: 0, upcoming: 0 });\n    if (v.completed_at) b.done += 1;\n    else if (v.scheduled_at < now) b.overdue += 1;\n    else b.upcoming += 1;\n  }\n  return Object.keys(by).map(function (k) { return by[k]; })\n    .sort(function (a, b) { return b.overdue - a.overdue || (a.buildingId < b.buildingId ? -1 : 1); });\n}\nconsole.log(JSON.stringify(compliance([\n  { building_id: 'b1', scheduled_at: '2026-12-01T09:00:00Z', completed_at: '2026-12-01T10:00:00Z' },\n  { building_id: 'b1', scheduled_at: '2026-12-10T09:00:00Z' },\n  { building_id: 'b2', scheduled_at: '2026-12-05T09:00:00Z', completed_at: '2026-12-05T09:40:00Z' },\n  { building_id: 'b2', scheduled_at: '2026-12-30T09:00:00Z' }\n], '2026-12-24T00:00:00Z')));"},"task":{"brief":"اكتب <code>compliance(visits, now)</code> اللي بيرجّع array فيه لكل مبنى <code>{ buildingId, done, overdue, upcoming }</code>. الزيارة <b>done</b> لو فيها <code>completed_at</code>، و<b>overdue</b> لو من غير <code>completed_at</code> و<code>scheduled_at &lt; now</code>، و<b>upcoming</b> غير كده. الترتيب: الـ overdue تنازلياً، وبعدها <code>buildingId</code> تصاعدياً.","entry":"compliance","starter":"function compliance(visits, now) {\n  return [];\n}","solution":"function compliance(visits, now) {\n  var by = {};\n  for (var i = 0; i < visits.length; i++) {\n    var v = visits[i];\n    if (!by[v.building_id]) by[v.building_id] = { buildingId: v.building_id, done: 0, overdue: 0, upcoming: 0 };\n    var b = by[v.building_id];\n    if (v.completed_at) b.done += 1;\n    else if (v.scheduled_at < now) b.overdue += 1;\n    else b.upcoming += 1;\n  }\n  var out = Object.keys(by).map(function (k) { return by[k]; });\n  out.sort(function (a, b) { return b.overdue - a.overdue || (a.buildingId < b.buildingId ? -1 : 1); });\n  return out;\n}","tests":[{"name":"two buildings, one overdue visit","args":[[{"building_id":"b1","scheduled_at":"2026-12-01T09:00:00Z","completed_at":"2026-12-01T10:00:00Z"},{"building_id":"b1","scheduled_at":"2026-12-10T09:00:00Z"},{"building_id":"b2","scheduled_at":"2026-12-05T09:00:00Z","completed_at":"2026-12-05T09:40:00Z"},{"building_id":"b2","scheduled_at":"2026-12-30T09:00:00Z"}],"2026-12-24T00:00:00Z"],"expect":[{"buildingId":"b1","done":1,"overdue":1,"upcoming":0},{"buildingId":"b2","done":1,"overdue":0,"upcoming":1}]},{"name":"a building with nothing scheduled is absent","args":[[{"building_id":"b1","scheduled_at":"2026-12-01T09:00:00Z","completed_at":"2026-12-01T10:00:00Z"}],"2026-12-24T00:00:00Z"],"expect":[{"buildingId":"b1","done":1,"overdue":0,"upcoming":0}]},{"name":"no visits is an empty report","args":[[],"2026-12-24T00:00:00Z"],"expect":[]},{"name":"ties break by building id","args":[[{"building_id":"b3","scheduled_at":"2026-12-10T09:00:00Z"},{"building_id":"b2","scheduled_at":"2026-12-10T09:00:00Z"}],"2026-12-24T00:00:00Z"],"expect":[{"buildingId":"b2","done":0,"overdue":1,"upcoming":0},{"buildingId":"b3","done":0,"overdue":1,"upcoming":0}]}],"hint":"جمّع في object بالمفتاح building_id، وصنّف كل زيارة لخانة واحدة بس، وبعدين رتّب بمقارنة مركّبة."},"quiz":[{"q":"Where should the monthly compliance numbers be computed?","o":["In the browser","In SQL with GROUP BY, scoped to the contractor","In the API by loading every visit"],"a":1,"why":"The database aggregates far more rows than the app can hold, and the index does the filtering."},{"q":"The PDF pack and the dashboard disagree by one visit. What is the likely cause?","o":["PDF rendering","Two different queries or a cache with no invalidation","Timezone in the browser"],"a":1,"why":"One query, one cache key: the pack and the screen must read the same source."}],"iq":{"q":"How would you build the compliance file a contractor hands to an inspector?","a":["One query per building and period, aggregating done, overdue and upcoming, scoped by contractor.","The PDF is generated from that same query result, so screen and file cannot disagree.","The visit log is append-only and written in the same transaction as the visit close.","Cache with an explicit invalidation on writes, and say how stale the number can be."],"ar":"استعلام واحد، ملف من نفس الاستعلام، وسجل ثابت في نفس المعاملة."}},{"tEn":"node:test, supertest, unit vs integration","tAr":"node:test و supertest: unit مقابل integration","concept":["Node فيه test runner مدمج: <code>node --test</code> بيلاقي ملفات <code>*.test.js</code>، و<code>node:assert/strict</code> بيديك <code>equal</code> و<code>deepEqual</code> و<code>throws</code>. مفيش حاجة تتنصّب.","الاختبار الجيد بيختبر سلوك: مدخل معروف → ناتج معروف. الأخطاء المتوقعة تتختبر بـ <code>assert.throws</code>، والحالات الحدّية (فاضي، صفر، null) جزء من المجموعة مش استثناء."],"keys":["node --test بيلاقي الملفات لوحده.","deepEqual للمصفوفات والكائنات.","الحالات الحدّية جزء من الاختبار."],"ref":{"file":"sum.test.js","needs":"","out":"ok 1 - adds two numbers\nok 2 - throws on a string","src":"const test = require('node:test');\nconst assert = require('node:assert/strict');\n\nfunction add(a, b) {\n  if (typeof a !== 'number' || typeof b !== 'number') throw new TypeError('numbers only');\n  return a + b;\n}\n\ntest('adds two numbers', () => {\n  assert.equal(add(2, 3), 5);\n});\n\ntest('throws on a string', () => {\n  assert.throws(() => add('2', 3));\n});"},"task":{"brief":"اكتب <code>deepEqual(actual, expected)</code>: مقارنة عميقة ترجّع <code>{ pass, path }</code>. لو متساويين <code>pass: true</code> و<code>path: null</code>. لو مختلفين <code>pass: false</code> و<code>path</code> = المسار لأول اختلاف زي <code>\"a[1].b\"</code> أو <code>\"[0]\"</code>. المصفوفات والكائنات والأرقام والـ null كلها مدعومة.","entry":"deepEqual","starter":"function deepEqual(actual, expected) {\n  return { pass: false, path: '' };\n}","solution":"function same(a, b, path) {\n  if (a === b) return null;\n  if (typeof a !== typeof b) return path || 'value';\n  if (a === null || b === null) return path || 'value';\n  if (typeof a !== 'object') return path || 'value';\n  var aArr = Array.isArray(a), bArr = Array.isArray(b);\n  if (aArr !== bArr) return path || 'value';\n  if (aArr) {\n    if (a.length !== b.length) return path || 'length';\n    for (var i = 0; i < a.length; i++) {\n      var r = same(a[i], b[i], (path ? path : '') + '[' + i + ']');\n      if (r) return r;\n    }\n    return null;\n  }\n  var keys = Object.keys(a).concat(Object.keys(b).filter(function (k) { return !(k in a); }));\n  for (var j = 0; j < keys.length; j++) {\n    var k = keys[j];\n    var p = path ? path + '.' + k : k;\n    var res = same(a[k], b[k], p);\n    if (res) return res;\n  }\n  return null;\n}\nfunction deepEqual(actual, expected) {\n  var diff = same(actual, expected, '');\n  return diff === null ? { pass: true, path: null } : { pass: false, path: diff };\n}","tests":[{"name":"equal scalars pass","args":[5,5],"expect":{"pass":true,"path":null}},{"name":"different scalars fail","args":[5,6],"expect":{"pass":false,"path":"value"}},{"name":"nested array path","args":[[{"a":1},{"b":2}],[{"a":1},{"b":3}]],"expect":{"pass":false,"path":"[1].b"}},{"name":"objects with the same keys pass","args":[{"a":[1,2]},{"a":[1,2]}],"expect":{"pass":true,"path":null}}],"hint":"دالة مساعدة بترجع مسار أول اختلاف أو null."},"quiz":[{"q":"Which assert compares arrays and objects by value?","o":["equal","deepEqual","ok"],"a":1,"why":"equal compares references for objects; deepEqual compares structure."},{"q":"Where do edge cases belong?","o":["In the same suite as the happy path","In production","Nowhere"],"a":0,"why":"Edge cases are the tests most likely to catch real bugs."}],"iq":{"q":"What do you test in a backend service, and at which level?","a":["Unit tests for pure logic: validation, calculations, mappers.","Integration tests for the HTTP layer against a real test database.","Contract tests for the response shape clients depend on.","A few end-to-end checks for critical flows only, since they are slow."],"ar":"أغلب الاختبارات unit و integration، و e2e للحرج بس."},"id":"node-test","unit":11,"spine":"منظومة اختبار على قاعدة اختبار حقيقية، ومنها اختبارات العزل."},{"tEn":"Fixtures, isolation, determinism","tAr":"بيانات الاختبار والعزل والثبات","concept":["اختبار التكامل بيعدّي على الـ HTTP والـ middleware والـ database الحقيقية — ده اللي بيكشف مشاكل حقيقية: تحويل الأنواع، الـ transaction، شكل الخطأ. الـ mocks بتحمي من التغيير مش من الواقع.","العزل: كل اختبار يبدأ من حالة معروفة. الأسرع: transaction بتترجع في الآخر. الأبطأ: truncate أو قاعدة جديدة. والمهم إن الاختبارات متعتمدش على ترتيب بعضها أو على وقت حقيقي."],"keys":["integration للعقد مع الداتابيز.","transaction rollback للعزل.","مفيش اعتماد على الترتيب أو الساعة."],"ref":{"file":"api.test.js","needs":"supertest, express@4","out":"201 and a persisted row","src":"const express = require('express');\nconst request = require('supertest');\nconst assert = require('node:assert/strict');\n\nconst rows = [];\nconst app = express();\napp.use(express.json());\napp.post('/orders', (req, res) => {\n  const order = { id: rows.length + 1, total: req.body.total };\n  rows.push(order);\n  res.status(201).json(order);\n});\n\n(async () => {\n  const res = await request(app).post('/orders').send({ total: 10 });\n  assert.equal(res.status, 201);\n  assert.equal(rows.length, 1);\n  console.log(res.status, 'and a persisted row');\n})();"},"task":{"brief":"اكتب <code>parseTap(lines)</code>: بتستقبل array من سطور TAP من <code>node --test</code> وترجّع <code>{ pass, fail, names }</code>. السطور اللي بتبدأ بـ <code>\"ok N - name\"</code> نجاح، و<code>\"not ok N - name\"</code> فشل. تجاهل أي سطر تاني.","entry":"parseTap","starter":"function parseTap(lines) {\n  return { pass: 0, fail: 0, names: [] };\n}","solution":"function parseTap(lines) {\n  var out = { pass: 0, fail: 0, names: [] };\n  lines.forEach(function (line) {\n    var fail = /^not ok \\d+ - (.+)$/.exec(line);\n    if (fail) { out.fail++; out.names.push(fail[1].trim()); return; }\n    var ok = /^ok \\d+ - (.+)$/.exec(line);\n    if (ok) { out.pass++; out.names.push(ok[1].trim()); }\n  });\n  return out;\n}","tests":[{"name":"counts a passing test","args":[["ok 1 - adds two numbers"]],"expect":{"pass":1,"fail":0,"names":["adds two numbers"]}},{"name":"counts a failing test","args":[["not ok 2 - rejects empty"]],"expect":{"pass":0,"fail":1,"names":["rejects empty"]}},{"name":"ignores noise lines","args":[["TAP version 13","ok 1 - a","# tests 1","1..1"]],"expect":{"pass":1,"fail":0,"names":["a"]}}],"hint":"regex للاتنين، وابدأ بـ not ok عشان مايتلخبطش مع ok."},"quiz":[{"q":"Which is an integration test?","o":["A pure function with fixed input","HTTP through the app to a test database","A lint check"],"a":1,"why":"It exercises the real layers together."},{"q":"How do you keep tests isolated and fast?","o":["Run them in random order","Roll back a transaction per test","Use production data"],"a":1,"why":"A rollback gives a clean state without cross-test interference."}],"iq":{"q":"How do you test a POST endpoint properly?","a":["Assert the status, the response shape and the row actually persisted.","Cover the validation failure and the conflict path, not just success.","Run against a real test database with a transaction rollback per test.","Assert the query count for list endpoints so N+1 does not creep in."],"ar":"الرد + الحالة في الداتابيز + المسار السلبي."},"id":"integration-tests","unit":11,"spine":"factories لمقاول ومبنى وزيارة، rollback لكل اختبار، واختبار عدد الاستعلامات للقوايم."},{"tEn":"Structured logging, request ids, redaction","tAr":"اللوج المنظّم وrequest ids والـ redaction","concept":["اللوج في الإنتاج بيتقرأ بآلة: JSON بسطر واحد لكل حدث، فيه <code>level</code> و<code>time</code> و<code>msg</code> و<code>requestId</code>. النص الحر بيبقى غير قابل للبحث، والـ console.log المتفرق بيدفن المعلومة المهمة.","الـ requestId بيتولد عند أول middleware وبيتنقل في كل اللوج والرد. أي شكوى من العميل بمعرّف = سطر واحد تعرفه. وممنوع تسجيل باسورد أو token أو Authorization."],"keys":["JSON سطر واحد لكل حدث.","requestId في كل سطر وفي رد الخطأ.","redact للأسرار قبل الكتابة."],"ref":{"file":"log.js","needs":"","out":"{\"level\":\"info\",\"time\":\"2026-12-25T00:00:00.000Z\",\"msg\":\"order created\",\"requestId\":\"r-1\",\"orderId\":42}","src":"function log(level, msg, fields, now) {\n  const line = { level, time: now || new Date().toISOString(), msg, ...fields };\n  process.stdout.write(JSON.stringify(line) + '\\n');\n}\n\n// الساعة بتتبعت من برّه عشان الاختبار يبقى ثابت\nlog('info', 'order created', { requestId: 'r-1', orderId: 42 }, '2026-12-25T00:00:00.000Z');"},"task":{"brief":"اكتب <code>logLine(level, msg, fields)</code>: ترجّع string JSON فيه <code>level</code> و<code>msg</code> وكل الـ fields، مع حذف أي مفتاح اسمه <code>password</code> أو <code>token</code> أو <code>authorization</code> (بأي حالة)، وحذف أي قيمة <code>undefined</code>. المفاتيح مرتبة أبجدياً داخل الـ object.","entry":"logLine","starter":"function logLine(level, msg, fields) {\n  return '';\n}","solution":"var HIDE = ['password', 'token', 'authorization'];\nfunction logLine(level, msg, fields) {\n  var out = { level: level, msg: msg };\n  Object.keys(fields || {}).forEach(function (k) {\n    if (HIDE.indexOf(k.toLowerCase()) >= 0) return;\n    if (fields[k] === undefined) return;\n    out[k] = fields[k];\n  });\n  var sorted = {};\n  Object.keys(out).sort().forEach(function (k) { sorted[k] = out[k]; });\n  return JSON.stringify(sorted);\n}","tests":[{"name":"keeps safe fields","args":["info","order created",{"orderId":42}],"expect":"{\"level\":\"info\",\"msg\":\"order created\",\"orderId\":42}"},{"name":"drops secrets","args":["info","login",{"password":"x","userId":7}],"expect":"{\"level\":\"info\",\"msg\":\"login\",\"userId\":7}"},{"name":"drops undefined","args":["warn","slow",{"ms":900}],"expect":"{\"level\":\"warn\",\"ms\":900,\"msg\":\"slow\"}"},{"name":"sorts keys","args":["error","boom",{"z":1,"a":2}],"expect":"{\"a\":2,\"level\":\"error\",\"msg\":\"boom\",\"z\":1}"}],"hint":"ابنِ object جديد، بعدين رتّب مفاتيحه قبل JSON.stringify."},"quiz":[{"q":"Why structured logs instead of text?","o":["They are shorter","They can be filtered and aggregated by field","They look better"],"a":1,"why":"Machines need fields to search and count."},{"q":"What belongs in every log line for a request?","o":["The user password","The request id","The full body"],"a":1,"why":"The request id ties the whole request together."}],"iq":{"q":"How would you debug a slow request from a user complaint?","a":["Ask for the request id shown in the error response.","Pull every log line for that id and read the timings between steps.","Check the query durations and any outbound calls in the same window.","Then add the missing instrumentation so the next report is faster."],"ar":"requestId هو الخيط اللي بيوصل الشكوى باللوج."},"id":"structured-logging","unit":11,"spine":"لوج JSON في كل التطبيق، ومفيش سر ولا رقم عميل بيتكتب."},{"tEn":"Metrics, health vs readiness, graceful shutdown","tAr":"المقاييس والـ health والـ graceful shutdown","concept":["liveness = العملية عايشة (لو ماتت، أعد تشغيلها). readiness = جاهزة تستقبل ترافيك (الداتابيز متصلة، الـ migrations خلصت). خلطهم بيخلي الـ orchestrator يعيد تشغيل خدمة شغالة أو يبعتلها ترافيك مش جاهزة.","SIGTERM معناه: بطّل استقبال جديد، كمّل الـ requests الجارية، اقفل الـ pool، واخرج بـ 0. لو ما عملتش كده، كل deploy بيقطع ردود نص الطريق."],"keys":["liveness ≠ readiness.","SIGTERM: وقف الجديد وكمّل الجاري.","مهلة قصوى للـ shutdown وبعدها اخرج."],"ref":{"file":"lifecycle.js","needs":"","out":"draining\npool closed\nexit 0","src":"const server = {\n  close(cb) { console.log('draining'); setImmediate(cb); }\n};\nconst pool = {\n  async end() { console.log('pool closed'); }\n};\n\nasync function shutdown() {\n  await new Promise((resolve) => server.close(resolve));\n  await pool.end();\n  console.log('exit 0');\n}\n\nprocess.on('SIGTERM', shutdown);\nshutdown();"},"task":{"brief":"اكتب <code>healthReport(checks)</code>: بتستقبل <code>{ db, migrations, queue }</code> كل واحد فيهم <code>\"ok\"</code> أو <code>\"down\"</code> أو <code>\"pending\"</code>. ترجّع <code>{ live, ready, reasons }</code>: <code>live</code> true دايماً (العملية بترد)، و<code>ready</code> true بس لو db ok وmigrations ok، و<code>reasons</code> فيها أسماء اللي مش ok أو pending مرتبة أبجدياً.","entry":"healthReport","starter":"function healthReport(checks) {\n  return { live: true, ready: false, reasons: [] };\n}","solution":"function healthReport(checks) {\n  var reasons = [];\n  Object.keys(checks || {}).forEach(function (k) {\n    if (checks[k] !== 'ok') reasons.push(k);\n  });\n  var ready = checks && checks.db === 'ok' && checks.migrations === 'ok';\n  return { live: true, ready: !!ready, reasons: reasons.sort() };\n}","tests":[{"name":"all ok is ready","args":[{"db":"ok","migrations":"ok","queue":"ok"}],"expect":{"live":true,"ready":true,"reasons":[]}},{"name":"db down blocks readiness","args":[{"db":"down","migrations":"ok"}],"expect":{"live":true,"ready":false,"reasons":["db"]}},{"name":"pending migrations block readiness","args":[{"db":"ok","migrations":"pending"}],"expect":{"live":true,"ready":false,"reasons":["migrations"]}},{"name":"queue trouble is reported but not fatal","args":[{"db":"ok","migrations":"ok","queue":"down"}],"expect":{"live":true,"ready":true,"reasons":["queue"]}}],"hint":"ready من db وmigrations بس، وreasons لكل اللي مش ok."},"quiz":[{"q":"What is the difference between liveness and readiness?","o":["Alive vs able to serve traffic","They are the same","Readiness is for the database"],"a":0,"why":"A live process may not be ready yet."},{"q":"On SIGTERM a service should:","o":["Exit immediately","Stop accepting, finish in-flight, then exit","Restart itself"],"a":1,"why":"Graceful shutdown avoids cutting responses mid-flight."}],"iq":{"q":"What does your service do during a deploy?","a":["Readiness goes false first so the load balancer stops sending new requests.","In-flight requests finish within a bounded drain window.","The database pool closes and the process exits 0.","A new instance becomes ready only after migrations and dependency checks."],"ar":"drain، بعدها exit، والـ readiness هي البوابة."},"id":"health-shutdown","unit":11,"spine":"/metrics و/ready وdrain عند SIGTERM."},{"tEn":"Dockerfile layers, multi-stage, non-root","tAr":"طبقات الـ Dockerfile والـ multi-stage","concept":["كل سطر في الـ Dockerfile بيعمل layer. الـ layer بتتكاش لو السطر والملفات اللي بياخدها ما اتغيروش. عشان كده بننسخ <code>package*.json</code> وبنعمل <code>npm ci</code> قبل نسخ الكود: تعديل في الكود مش بيعيد تنصيب الحزم.","multi-stage: مرحلة builder فيها أدوات البناء، ومرحلة نهائية فيها ملفات التشغيل بس. النتيجة image أصغر وأقل سطح هجوم. و<code>.dockerignore</code> بيمنع <code>node_modules</code> و<code>.env</code> من الدخول."],"keys":["ترتيب الـ layers من الأقل تغيراً للأكثر.","multi-stage للـ image النهائي.",".dockerignore يمنع الأسرار والحجم الزايد."],"ref":{"file":"Dockerfile","needs":"Docker","out":"npm ci layer is cached on code changes","src":"FROM node:22-slim AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM node:22-slim\nWORKDIR /app\nENV NODE_ENV=production\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY --from=build /app/dist ./dist\nUSER node\nCMD [\"node\", \"dist/server.js\"]"},"task":{"brief":"اكتب <code>buildPlan(files)</code>: بتستقبل array من أسماء ملفات اتغيرت وترجّع array من أسماء الـ layers اللي لازم تتعاد، من الأول للآخر. الطبقات: <code>deps</code> بتتعاد لو <code>package.json</code> أو <code>package-lock.json</code> اتغيروا؛ <code>source</code> بتتعاد لو أي ملف تاني اتغير أو لو deps اتعادت؛ <code>build</code> بتتعاد لو source اتعادت.","entry":"buildPlan","starter":"function buildPlan(files) {\n  return [];\n}","solution":"function buildPlan(files) {\n  var plan = [];\n  var deps = files.some(function (f) { return f === 'package.json' || f === 'package-lock.json'; });\n  var source = deps || files.some(function (f) { return f !== 'package.json' && f !== 'package-lock.json'; });\n  if (deps) plan.push('deps');\n  if (source) plan.push('source');\n  if (source) plan.push('build');\n  return plan;\n}","tests":[{"name":"code change rebuilds source and build","args":[["src/server.js"]],"expect":["source","build"]},{"name":"dependency change rebuilds everything","args":[["package.json"]],"expect":["deps","source","build"]},{"name":"lockfile change is a dependency change","args":[["package-lock.json"]],"expect":["deps","source","build"]},{"name":"no changes means nothing rebuilds","args":[[]],"expect":[]}],"hint":"حدد deps الأول، وبعدها source بيتبعها."},"quiz":[{"q":"Why copy package.json before the source?","o":["npm requires it","It keeps the dependency layer cached","It shrinks the image"],"a":1,"why":"Dependencies change rarely, so they stay cached across code edits."},{"q":"What does multi-stage buy you?","o":["Automatic tests","A smaller runtime image without build tools","Better caching"],"a":1,"why":"Build dependencies stay in the builder stage."}],"iq":{"q":"Walk me through your Dockerfile and why it is ordered that way.","a":["Base image pinned to a slim version, workdir, then dependency manifests copied and installed first.","Source copied after, so code edits do not reinstall dependencies.","A builder stage compiles, and the final stage copies only runtime files and runs as non-root.",".dockerignore keeps node_modules and .env out of the context."],"ar":"الترتيب للكاش، والـ multi-stage للحجم، والـ non-root للأمان."},"id":"images-layers","unit":12,"spine":"image للـ API مبني وشغال، وفيه مكان للصور."},{"tEn":"Compose, secrets, migrations on deploy","tAr":"compose والأسرار والـ migrations","concept":["في التطوير المحلي بتحتاج app + postgres + redis. الـ compose بيوصّفهم بشبكة مشتركة، والـ service بتوصل للتاني باسمه (<code>postgres:5432</code>) مش localhost.","<code>depends_on</code> لوحده بيبدأ الحاويات بالترتيب بس مش بيستنى الجاهزية. مع <code>condition: service_healthy</code> والـ healthcheck، الـ app بيستنى الداتابيز فعلاً. و<code>restart: unless-stopped</code> بيرجع الحاويات بعد ما الجهاز يقوم."],"keys":["الأسماء داخل الشبكة مش localhost.","healthcheck + condition = انتظار حقيقي.","restart policy للإنتاج المحلي."],"ref":{"file":"compose.yaml","needs":"Docker Compose","out":"app waits for postgres to be healthy","src":"services:\n  postgres:\n    image: postgres:16\n    environment:\n      POSTGRES_USER: app\n      POSTGRES_PASSWORD: app\n      POSTGRES_DB: app\n    healthcheck:\n      test: ['CMD-SHELL', 'pg_isready -U app -d app']\n      interval: 5s\n      retries: 5\n  app:\n    build: .\n    depends_on:\n      postgres:\n        condition: service_healthy\n    environment:\n      DATABASE_URL: postgres://app:app@postgres:5432/app"},"task":{"brief":"اكتب <code>startOrder(services)</code>: بتستقبل object <code>{ name: [dependencies] }</code> وترجّع ترتيب بدء صحيح (كل خدمة بعد اعتمادياتها). لو فيه دورة (circular) ترجّع <code>[\"cycle\"]</code>. عند التساوي رتّب أبجدياً.","entry":"startOrder","starter":"function startOrder(services) {\n  return [];\n}","solution":"function startOrder(services) {\n  var names = Object.keys(services);\n  var out = [], seen = {}, temp = {};\n  function visit(n) {\n    if (seen[n]) return true;\n    if (temp[n]) return false;\n    temp[n] = true;\n    var deps = (services[n] || []).slice().sort();\n    for (var i = 0; i < deps.length; i++) if (!visit(deps[i])) return false;\n    temp[n] = false; seen[n] = true; out.push(n);\n    return true;\n  }\n  var sorted = names.slice().sort();\n  for (var i = 0; i < sorted.length; i++) if (!visit(sorted[i])) return ['cycle'];\n  return out;\n}","tests":[{"name":"dependency first","args":[{"app":["postgres"],"postgres":[]}],"expect":["postgres","app"]},{"name":"chain of three","args":[{"c":["b"],"b":["a"],"a":[]}],"expect":["a","b","c"]},{"name":"independent services sorted","args":[{"z":[],"a":[]}],"expect":["a","z"]},{"name":"cycle is reported","args":[{"a":["b"],"b":["a"]}],"expect":["cycle"]}],"hint":"DFS مع علامة مؤقتة للكشف عن الدورة."},"quiz":[{"q":"How does one service reach another in compose?","o":["localhost:port","The service name as host","The container IP"],"a":1,"why":"Compose provides DNS by service name on the shared network."},{"q":"What does depends_on with service_healthy add?","o":["Faster startup","Waits for the healthcheck to pass","Restarts on failure"],"a":1,"why":"It gates on health, not just container creation."}],"iq":{"q":"How do you make sure your app does not start before its database is ready?","a":["A healthcheck on the database and depends_on with condition service_healthy in compose.","In production, a readiness probe plus retry with backoff on the first connection.","The app does not accept traffic until readiness passes.","And it fails fast with a clear message if the dependency stays down."],"ar":"healthcheck + readiness، مش sleep."},"id":"compose","unit":12,"spine":"المنظومة كلها بأمر واحد مع Postgres، والـ seed بينشئ مقاولين ومباني و٩٠ يوم زيارات."},{"id":"ci-pipeline","unit":12,"spine":"lint وtypecheck واختبارات وmigration dry-run وبناء image، وكلها خضراء.","tEn":"CI pipeline","tAr":"خط CI على GitHub Actions","concept":["الـ CI مش رفاهية: هو المكان اللي القاعدة بتتطبق فيه بدل الذاكرة. خط واحد بيمشي بالترتيب: <code>lint</code>، <code>typecheck</code>، <code>test</code>، <code>migrate-dry-run</code>، <code>build</code> — وأول خطوة تفشل بتوقف اللي بعدها.","والمهم اللي بيتنسى: <code>skipped</code> مش <code>success</code>. خطوة اتخطّت (لأن شرطها مش متحقق أو لأن نسخة أقدم من الإعداد) مش دليل على نجاحها. البوابة بتعتبر أي حاجة غير <code>success</code> فشل، والـ deploy بيقف."],"keys":["أول فشل بيوقف الباقي، والترتيب مقصود: الرخيص الأول.","skipped وmissing مش نجاح — البوابة بتقرأ success بس.","الـ migration dry-run خطوة إجبارية، مش اختيارية، قبل أي نشر."],"ref":{"file":"gate.js","needs":"","out":"{\"deploy\":true}\n{\"deploy\":false,\"blockedBy\":\"test\",\"reason\":\"failed\"}\n{\"deploy\":false,\"blockedBy\":\"typecheck\",\"reason\":\"skipped\"}","src":"const REQUIRED = ['lint', 'typecheck', 'test', 'migrate-dry-run', 'build'];\nfunction gate(steps) {\n  const by = {};\n  for (const s of steps) by[s.name] = s.status;\n  for (const name of REQUIRED) {\n    const st = by[name];\n    if (st === 'failure') return { deploy: false, blockedBy: name, reason: 'failed' };\n    if (st !== 'success') return { deploy: false, blockedBy: name, reason: st || 'missing' };\n  }\n  return { deploy: true };\n}\nconsole.log(JSON.stringify(gate([{ name: 'lint', status: 'success' }, { name: 'typecheck', status: 'success' }, { name: 'test', status: 'success' }, { name: 'migrate-dry-run', status: 'success' }, { name: 'build', status: 'success' }])));\nconsole.log(JSON.stringify(gate([{ name: 'lint', status: 'success' }, { name: 'typecheck', status: 'success' }, { name: 'test', status: 'failure' }])));\nconsole.log(JSON.stringify(gate([{ name: 'lint', status: 'success' }, { name: 'typecheck', status: 'skipped' }, { name: 'test', status: 'success' }, { name: 'migrate-dry-run', status: 'success' }, { name: 'build', status: 'success' }])));"},"task":{"brief":"اكتب <code>gate(steps)</code> اللي بيقول ينفع ننشر ولا لأ. الخطوات المطلوبة بالترتيب: <code>lint</code>، <code>typecheck</code>، <code>test</code>، <code>migrate-dry-run</code>، <code>build</code>. أول خطوة مش <code>success</code> بترجّع <code>{ deploy: false, blockedBy: name, reason }</code> حيث reason هي <code>\"failed\"</code> لو الحالة <code>failure</code>، وغير كده الحالة نفسها، و<code>\"missing\"</code> لو الخطوة مش موجودة. لو كلهم success → <code>{ deploy: true }</code>.","entry":"gate","starter":"var REQUIRED = ['lint', 'typecheck', 'test', 'migrate-dry-run', 'build'];\nfunction gate(steps) {\n  return { deploy: true };\n}","solution":"var REQUIRED = ['lint', 'typecheck', 'test', 'migrate-dry-run', 'build'];\nfunction gate(steps) {\n  var by = {};\n  for (var i = 0; i < steps.length; i++) by[steps[i].name] = steps[i].status;\n  for (var j = 0; j < REQUIRED.length; j++) {\n    var name = REQUIRED[j];\n    var st = by[name];\n    if (st === 'failure') return { deploy: false, blockedBy: name, reason: 'failed' };\n    if (st !== 'success') return { deploy: false, blockedBy: name, reason: st || 'missing' };\n  }\n  return { deploy: true };\n}","tests":[{"name":"all green deploys","args":[[{"name":"lint","status":"success"},{"name":"typecheck","status":"success"},{"name":"test","status":"success"},{"name":"migrate-dry-run","status":"success"},{"name":"build","status":"success"}]],"expect":{"deploy":true}},{"name":"a failing test blocks","args":[[{"name":"lint","status":"success"},{"name":"typecheck","status":"success"},{"name":"test","status":"failure"}]],"expect":{"deploy":false,"blockedBy":"test","reason":"failed"}},{"name":"a skipped typecheck is not a pass","args":[[{"name":"lint","status":"success"},{"name":"typecheck","status":"skipped"},{"name":"test","status":"success"},{"name":"migrate-dry-run","status":"success"},{"name":"build","status":"success"}]],"expect":{"deploy":false,"blockedBy":"typecheck","reason":"skipped"}},{"name":"a missing step blocks","args":[[{"name":"lint","status":"success"},{"name":"typecheck","status":"success"},{"name":"test","status":"success"}]],"expect":{"deploy":false,"blockedBy":"migrate-dry-run","reason":"missing"}},{"name":"the first failure in order wins","args":[[{"name":"lint","status":"failure"},{"name":"typecheck","status":"failure"}]],"expect":{"deploy":false,"blockedBy":"lint","reason":"failed"}}],"hint":"اعمل map بالاسم للحالة، وبعدها لف على القايمة المطلوبة بالترتيب — مش على اللي جالك."},"quiz":[{"q":"A required CI step was skipped. Is the build safe to deploy?","o":["Yes, nothing failed","No, skipped is not success","Only if it was skipped manually"],"a":1,"why":"A skipped check proves nothing; the gate must read success only."},{"q":"Why run the migration dry-run before build?","o":["It is faster","A broken migration fails the deploy before you ship an image that cannot run","Docker requires it"],"a":1,"why":"Cheap, fast checks come first and stop the pipeline early."}],"iq":{"q":"What does a good CI pipeline check before a deploy?","a":["Lint and typecheck first, then tests against a real database, then a migration dry-run.","Build the image once and deploy that exact artifact, not a rebuild.","Fail closed: a skipped or missing required step blocks the deploy.","Keep it fast enough that people run it, and make the failure message point at the fix."],"ar":"الترتيب من الرخيص للغالي، والبوابة بتقرأ success بس."}},{"tEn":"Performance & system design","tAr":"الأداء وتصميم الأنظمة","concept":["في الانترفيو ابدأ بالمتطلبات: عدد المستخدمين، القراءة/الكتابة، حجم البيانات، وأهم 3 حالات استخدام. بعدها احسب: الطلبات في الثانية = (DAU × طلبات لكل مستخدم) / 86400، وذروة = المتوسط × معامل الذروة (2–5).","بعد الأرقام: قاعدة بيانات واحدة مع فهارس صح بتكفي أغلب الأنظمة. النسخ القرائية بتوسّع القراءة، الكاش بيقلل الحمل، والطابور بيفصل الشغل البطيء. الـ sharding آخر حل لأنه بيصعّب الاستعلامات والـ transactions."],"keys":["ابدأ بالمتطلبات والأرقام.","قاعدة واحدة + فهارس + كاش بتكفي غالباً.","sharding آخر خطوة وبمفتاح واضح."],"ref":{"file":"capacity.js","needs":"","out":"avg 23 rps, peak 115 rps, cache hit 0.9 -> 11.5 rps to the db","src":"const input = { dau: 10000, reqPerUser: 200, peakFactor: 5, cacheHitRatio: 0.9 };\n\nconst avgRps = Math.round((input.dau * input.reqPerUser) / 86400);\nconst peakRps = Math.round(avgRps * input.peakFactor);\nconst dbRps = Math.round(peakRps * (1 - input.cacheHitRatio) * 10) / 10;\n\nconsole.log('avg', avgRps, 'rps, peak', peakRps, 'rps, cache hit', input.cacheHitRatio, '->', dbRps, 'rps to the db');"},"task":{"brief":"اكتب <code>capacity(input)</code>: الـ input فيه <code>dau</code> و<code>reqPerUser</code> و<code>peakFactor</code> و<code>cacheHitRatio</code>. ترجّع <code>{ avgRps, peakRps, dbRps }</code> مقرّبة لأقرب عدد صحيح (Math.round).","entry":"capacity","starter":"function capacity(input) {\n  return { avgRps: 0, peakRps: 0, dbRps: 0 };\n}","solution":"function capacity(input) {\n  var avg = (input.dau * input.reqPerUser) / 86400;\n  var peak = avg * input.peakFactor;\n  var db = peak * (1 - input.cacheHitRatio);\n  return { avgRps: Math.round(avg), peakRps: Math.round(peak), dbRps: Math.round(db) };\n}","tests":[{"name":"100k users, 20 requests each","args":[{"dau":100000,"reqPerUser":20,"peakFactor":5,"cacheHitRatio":0.9}],"expect":{"avgRps":23,"peakRps":116,"dbRps":12}},{"name":"no cache","args":[{"dau":86400,"reqPerUser":1,"peakFactor":1,"cacheHitRatio":0}],"expect":{"avgRps":1,"peakRps":1,"dbRps":1}},{"name":"a bigger system","args":[{"dau":2000000,"reqPerUser":30,"peakFactor":3,"cacheHitRatio":0.8}],"expect":{"avgRps":694,"peakRps":2083,"dbRps":417}}],"hint":"الثواني في اليوم 86400، والذروة = المتوسط × المعامل."},"quiz":[{"q":"What is the first step in a design question?","o":["Pick a database","Clarify requirements and scale","Draw the schema"],"a":1,"why":"Every decision follows from the numbers and the flows."},{"q":"What do read replicas not fix?","o":["Read load","Write load and replication lag","Reporting queries"],"a":1,"why":"Writes still hit the primary, and replicas lag."}],"iq":{"q":"Design a URL shortener for 10 million links.","a":["Clarify: read-heavy, short links must be unique, redirects under 50 ms, analytics optional.","Data: links(id, code unique, url, owner_id, created_at), index on code.","Create: base62 of a sequence or a hash with collision check; redirect: cache in front of the database.","Scale: read replicas and a CDN-friendly cache; shard by code only if writes outgrow one primary."],"ar":"متطلبات، بيانات، مسار القراءة/الكتابة، بعدين التوسّع."},"id":"design-drill","unit":12,"spine":"اختبار حمل على تقرير الامتثال، كاش، حسابات سعة، replicas مقابل sharding، وسكربت العرض."}]);

/* The course, in order. Array position is the day number: move an object and the
   day moves, keeping its exercise, tests and saved progress (keyed by id).
   unit: which unit the day belongs to. optional: shown as extra depth, not counted in the course. */
window.COURSE_EXTRAS = [
 {
  "tEn": "Modelling relations",
  "tAr": "تصميم العلاقات",
  "concept": [
   "واحد لكثير: المفتاح الأجنبي على جهة الكتير (<code>books.author_id</code>). كثير لكثير: جدول وصل بمفتاح مركب (<code>book_id, tag_id</code>). واحد لواحد: نفس المفتاح بس unique على الجهتين.",
   "القرار المهم: هل البيانات دي كيان بيتسأل عنه لوحده ولا مجرد وصف جوه كيان؟ سطور الأوردر كيان (بتتجمع وبتتفلتر)، وعنوان الشحن ممكن يكون أعمدة في الأوردر لو مش بيتسأل عنه لوحده."
  ],
  "keys": [
   "FK على جهة الكتير في واحد لكثير.",
   "join table في كثير لكثير.",
   "كيان مستقل لو بيتسأل عنه لوحده."
  ],
  "ref": {
   "file": "model.sql",
   "needs": "",
   "out": "books.author_id -> authors.id\nbook_tags(book_id, tag_id)",
   "src": "CREATE TABLE books (\n  id bigserial PRIMARY KEY,\n  author_id bigint NOT NULL REFERENCES authors(id)\n);\nCREATE TABLE book_tags (\n  book_id bigint NOT NULL REFERENCES books(id),\n  tag_id bigint NOT NULL REFERENCES tags(id),\n  PRIMARY KEY (book_id, tag_id)\n);"
  },
  "task": {
   "brief": "اكتب <code>modelRelations(relations)</code>: بتستقبل array من <code>{ from, to, type }</code> حيث type واحد من <code>many-to-one</code> أو <code>many-to-many</code>. ترجّع array من strings: لـ many-to-one <code>\"from.column -> to.id\"</code> (مثال: <code>\"books.author_id -&gt; authors.id\"</code> — العمود = اسم to من غير s + _id)، ولـ many-to-many اسم جدول الوصل <code>\"a_b\"</code> بالحروف مرتبة أبجدياً.",
   "entry": "modelRelations",
   "starter": "function modelRelations(relations) {\n  return [];\n}",
   "solution": "function singular(name) { return name.replace(/s$/, ''); }\nfunction modelRelations(relations) {\n  return relations.map(function (r) {\n    if (r.type === 'many-to-one') return r.from + '.' + singular(r.to) + '_id -> ' + r.to + '.id';\n    var pair = [singular(r.from), singular(r.to)].sort();\n    return pair[0] + '_' + pair[1] + 's';\n  });\n}",
   "tests": [
    {
     "name": "many-to-one puts the key on the many side",
     "args": [
      [
       {
        "from": "books",
        "to": "authors",
        "type": "many-to-one"
       }
      ]
     ],
     "expect": [
      "books.author_id -> authors.id"
     ]
    },
    {
     "name": "many-to-many makes a join table",
     "args": [
      [
       {
        "from": "books",
        "to": "tags",
        "type": "many-to-many"
       }
      ]
     ],
     "expect": [
      "book_tags"
     ]
    },
    {
     "name": "join table name is order independent",
     "args": [
      [
       {
        "from": "tags",
        "to": "books",
        "type": "many-to-many"
       }
      ]
     ],
     "expect": [
      "book_tags"
     ]
    }
   ],
   "hint": "شيل الـ s من آخر الاسم، وفي many-to-many رتّب الاسمين."
  },
  "quiz": [
   {
    "q": "Where does the foreign key go in one-to-many?",
    "o": [
     "On the many side",
     "On the one side",
     "In a join table"
    ],
    "a": 0,
    "why": "Each row on the many side points at its parent."
   },
   {
    "q": "When should a nested list become its own table?",
    "o": [
     "Always",
     "When it is queried or aggregated on its own",
     "When it is short"
    ],
    "a": 1,
    "why": "Separate rows can be indexed, joined and constrained."
   }
  ],
  "iq": {
   "q": "How do you decide between columns, a child table, or a JSON column?",
   "a": [
    "Child table when the items are queried, aggregated or constrained independently.",
    "Columns when the fields are fixed and always read with the parent.",
    "JSON when the payload is opaque to the database and never filtered on.",
    "Whatever I choose, the shape is enforced by constraints or a schema."
   ],
   "ar": "السؤال: هل هتتسأل عنه لوحده؟"
  },
  "id": "modelling-relations",
  "unit": 0,
  "optional": true
 },
 {
  "tEn": "Resources, pagination, versioning",
  "tAr": "الـ resources والـ pagination والـ versioning",
  "concept": [
   "الـ REST بيمثل الموارد بمسارات أسماء جمع (<code>/orders/42/items</code>) والأفعال من الـ method. الفلترة والترتيب في الـ query string، والـ pagination بـ cursor أفضل من offset لأنه مش بيتزحلق مع الإدخال.",
   "التغيير اللي بيكسر العقد: حذف حقل، تغيير نوعه، تغيير معنى status. الإضافة متوافقة. لو لازم تكسر، اعمل <code>/v2</code> أو field جديد مع فترة انتقال."
  ],
  "keys": [
   "أسماء جمع + method = فعل.",
   "cursor pagination للبيانات المتغيرة.",
   "الإضافة متوافقة، الحذف كسر."
  ],
  "ref": {
   "file": "list.js",
   "needs": "",
   "out": "{ data: [...], nextCursor: \"42\" }",
   "src": "GET /orders?limit=20&cursor=eyJpZCI6NDJ9\n\n{\n  \"data\": [ { \"id\": 43 } ],\n  \"nextCursor\": \"43\"\n}"
  },
  "task": {
   "brief": "اكتب <code>paginate(items, cursor, limit)</code>: العناصر مرتبة بالـ id تصاعدياً. الـ cursor هو آخر id اترجع (أو null للبداية)، و<code>limit</code> بحد أقصى 3 في الاختبار ده. ترجّع <code>{ data, nextCursor }</code> — الـ nextCursor آخر id في الصفحة لو فيه عناصر بعدها، وإلا <code>null</code>.",
   "entry": "paginate",
   "starter": "function paginate(items, cursor, limit) {\n  return { data: [], nextCursor: null };\n}",
   "solution": "function paginate(items, cursor, limit) {\n  var sorted = items.slice().sort(function (a, b) { return a.id - b.id; });\n  var start = 0;\n  if (cursor !== null && cursor !== undefined) {\n    for (var i = 0; i < sorted.length; i++) if (sorted[i].id > cursor) { start = i; break; }\n    if (start === 0) start = sorted.filter(function (x) { return x.id <= cursor; }).length;\n  }\n  var page = sorted.slice(start, start + limit);\n  var more = start + limit < sorted.length;\n  return { data: page, nextCursor: more && page.length ? page[page.length - 1].id : null };\n}",
   "tests": [
    {
     "name": "first page",
     "args": [
      [
       {
        "id": 1
       },
       {
        "id": 2
       },
       {
        "id": 3
       },
       {
        "id": 4
       }
      ],
      null,
      2
     ],
     "expect": {
      "data": [
       {
        "id": 1
       },
       {
        "id": 2
       }
      ],
      "nextCursor": 2
     }
    },
    {
     "name": "second page",
     "args": [
      [
       {
        "id": 1
       },
       {
        "id": 2
       },
       {
        "id": 3
       },
       {
        "id": 4
       }
      ],
      2,
      2
     ],
     "expect": {
      "data": [
       {
        "id": 3
       },
       {
        "id": 4
       }
      ],
      "nextCursor": null
     }
    },
    {
     "name": "last page has no cursor",
     "args": [
      [
       {
        "id": 1
       },
       {
        "id": 2
       }
      ],
      1,
      2
     ],
     "expect": {
      "data": [
       {
        "id": 2
       }
      ],
      "nextCursor": null
     }
    },
    {
     "name": "sorts before slicing",
     "args": [
      [
       {
        "id": 3
       },
       {
        "id": 1
       }
      ],
      null,
      1
     ],
     "expect": {
      "data": [
       {
        "id": 1
       }
      ],
      "nextCursor": 1
     }
    }
   ],
   "hint": "رتّب الأول، وبعدين ابدأ من أول id أكبر من الـ cursor."
  },
  "quiz": [
   {
    "q": "Main advantage of cursor pagination?",
    "o": [
     "Simpler",
     "Stable when rows change",
     "Fewer columns"
    ],
    "a": 1,
    "why": "Offset shifts when data is inserted or deleted."
   },
   {
    "q": "Which is a breaking change?",
    "o": [
     "Adding an optional field",
     "Removing a field clients read",
     "Adding an endpoint"
    ],
    "a": 1,
    "why": "Clients that read the removed field break."
   }
  ],
  "iq": {
   "q": "Design the list endpoint for orders.",
   "a": [
    "GET /orders with limit and cursor, capped limit, stable ordering by (created_at, id).",
    "Filters as query params with a whitelist, never raw column names from the client.",
    "Response includes data and nextCursor, no total count unless asked (it is expensive).",
    "Errors keep the same shape as every other endpoint."
   ],
   "ar": "limit بسقف، cursor، وترتيب ثابت."
  },
  "id": "resources-pagination",
  "unit": 0,
  "optional": true
 },
 {
  "tEn": "The N+1 problem",
  "tAr": "مشكلة N+1",
  "concept": [
   "لو جبت 20 أوردر وبعدين لكل أوردر استعلام للعميل، ده 21 استعلام. الـ latency بيتضاعف مع عدد الصفوف، والـ database بتتعب من round trips مش من الشغل نفسه.",
   "الحل: join واحد، أو استعلامين (الأوردرز + العملاء بـ <code>WHERE id IN (...)</code>) وبعدها تجميع في الذاكرة. الحل التاني أنضف لو العلاقة كبيرة أو متداخلة."
  ],
  "keys": [
   "N+1 = استعلام لكل صف.",
   "join أو IN batch.",
   "قيس عدد الاستعلامات في الاختبار."
  ],
  "ref": {
   "file": "batch.js",
   "needs": "",
   "out": "queries: 2",
   "src": "const orders = await db.query('SELECT * FROM orders LIMIT 20');\nconst ids = orders.rows.map(o => o.customer_id);\nconst customers = await db.query('SELECT * FROM customers WHERE id = ANY($1)', [ids]);"
  },
  "task": {
   "brief": "اكتب <code>attachCustomers(orders, customers)</code>: بترجّع array من <code>{ id, total, customer: { id, name } }</code> بترتيب الأوردرز، من غير ما تعمل استعلام لكل صف. لو العميل مش موجود، <code>customer: null</code>.",
   "entry": "attachCustomers",
   "starter": "function attachCustomers(orders, customers) {\n  return orders.map(function (o) { return { id: o.id, total: o.total, customer: null }; });\n}",
   "solution": "function attachCustomers(orders, customers) {\n  var byId = {};\n  customers.forEach(function (c) { byId[c.id] = { id: c.id, name: c.name }; });\n  return orders.map(function (o) {\n    return { id: o.id, total: o.total, customer: byId[o.customer_id] || null };\n  });\n}",
   "tests": [
    {
     "name": "attaches the customer",
     "args": [
      [
       {
        "id": 1,
        "total": 50,
        "customer_id": 7
       }
      ],
      [
       {
        "id": 7,
        "name": "mona"
       }
      ]
     ],
     "expect": [
      {
       "id": 1,
       "total": 50,
       "customer": {
        "id": 7,
        "name": "mona"
       }
      }
     ]
    },
    {
     "name": "missing customer is null",
     "args": [
      [
       {
        "id": 2,
        "total": 10,
        "customer_id": 9
       }
      ],
      []
     ],
     "expect": [
      {
       "id": 2,
       "total": 10,
       "customer": null
      }
     ]
    },
    {
     "name": "keeps order and shares lookups",
     "args": [
      [
       {
        "id": 1,
        "total": 5,
        "customer_id": 1
       },
       {
        "id": 2,
        "total": 6,
        "customer_id": 1
       }
      ],
      [
       {
        "id": 1,
        "name": "ali"
       }
      ]
     ],
     "expect": [
      {
       "id": 1,
       "total": 5,
       "customer": {
        "id": 1,
        "name": "ali"
       }
      },
      {
       "id": 2,
       "total": 6,
       "customer": {
        "id": 1,
        "name": "ali"
       }
      }
     ]
    }
   ],
   "hint": "ابني خريطة بالـ id مرة واحدة."
  },
  "quiz": [
   {
    "q": "What is the N+1 problem?",
    "o": [
     "One query per row",
     "A slow join",
     "Too many indexes"
    ],
    "a": 0,
    "why": "Each row triggers another round trip."
   },
   {
    "q": "Which fix scales best for large child sets?",
    "o": [
     "A join with all columns",
     "Two queries with IN and in-memory grouping",
     "Caching forever"
    ],
    "a": 1,
    "why": "Batching keeps queries constant as rows grow."
   }
  ],
  "iq": {
   "q": "How do you find and fix N+1 queries?",
   "a": [
    "Log the query count per request and watch it grow with page size.",
    "Replace per-row lookups with a join or one IN query and group in memory.",
    "Add an index on the foreign key used by the batch.",
    "Keep a test that asserts the query count for a list endpoint."
   ],
   "ar": "عدّ الاستعلامات، بعدين batch."
  },
  "id": "n-plus-one",
  "unit": 0,
  "optional": true
 },
 {
  "tEn": "API contracts and change",
  "tAr": "عقد الـ API والتغيير",
  "concept": [
   "العقد هو اللي العميل بيعتمد عليه: المسارات، الحقول، الأنواع، معاني الـ status. وثّقه (OpenAPI أو على الأقل مثال لكل endpoint) واختبره، عشان التغيير غير المقصود يبان في CI مش عند العميل.",
   "قبل أي تغيير اسأل: هل بيضيف ولا بيشيل؟ الإضافة (حقل اختياري، endpoint جديد) آمنة. الحذف أو تغيير النوع أو تغيير المعنى كسر — محتاج version أو فترة انتقال بحقلين."
  ],
  "keys": [
   "العقد مكتوب ومختبر.",
   "الإضافة آمنة والحذف كسر.",
   "التغيير الكاسر محتاج version."
  ],
  "ref": {
   "file": "contract.json",
   "needs": "",
   "out": "breaking: removed field \"total\"",
   "src": "{\n  \"GET /orders\": {\n    \"response\": { \"id\": \"number\", \"total\": \"number\", \"status\": \"string\" }\n  }\n}"
  },
  "task": {
   "brief": "اكتب <code>breakingChanges(oldShape, newShape)</code>: بتستقبل خريطة حقول لنوعها. ترجّع array من strings: <code>\"removed: X\"</code> لكل حقل اختفى، و<code>\"type changed: X\"</code> لكل حقل نوعه اتغير. الإضافات مش كسر. رتّب النتيجة: المحذوف الأول بعدين النوع، وكل واحد أبجدياً.",
   "entry": "breakingChanges",
   "starter": "function breakingChanges(oldShape, newShape) {\n  return [];\n}",
   "solution": "function breakingChanges(oldShape, newShape) {\n  var removed = [], changed = [];\n  Object.keys(oldShape).forEach(function (k) {\n    if (!(k in newShape)) removed.push('removed: ' + k);\n    else if (oldShape[k] !== newShape[k]) changed.push('type changed: ' + k);\n  });\n  return removed.sort().concat(changed.sort());\n}",
   "tests": [
    {
     "name": "detects a removed field",
     "args": [
      {
       "id": "number",
       "total": "number"
      },
      {
       "id": "number"
      }
     ],
     "expect": [
      "removed: total"
     ]
    },
    {
     "name": "detects a type change",
     "args": [
      {
       "id": "number"
      },
      {
       "id": "string"
      }
     ],
     "expect": [
      "type changed: id"
     ]
    },
    {
     "name": "additions are compatible",
     "args": [
      {
       "id": "number"
      },
      {
       "id": "number",
       "note": "string"
      }
     ],
     "expect": []
    },
    {
     "name": "removed before changed",
     "args": [
      {
       "a": "number",
       "b": "number",
       "c": "string"
      },
      {
       "b": "string"
      }
     ],
     "expect": [
      "removed: a",
      "removed: c",
      "type changed: b"
     ]
    }
   ],
   "hint": "لف على مفاتيح القديم، وصنّف في مصفوفتين."
  },
  "quiz": [
   {
    "q": "Which change needs a new API version?",
    "o": [
     "Adding a field",
     "Changing a field type",
     "Adding an endpoint"
    ],
    "a": 1,
    "why": "Existing clients parse the old type."
   },
   {
    "q": "What makes a contract test useful?",
    "o": [
     "It runs in CI on every change",
     "It runs once at launch",
     "It replaces integration tests"
    ],
    "a": 0,
    "why": "It catches accidental contract breaks before deploy."
   }
  ],
  "iq": {
   "q": "How do you roll out a breaking API change?",
   "a": [
    "Add the new field or endpoint alongside the old one.",
    "Migrate clients and monitor usage of the old shape.",
    "Deprecate with a date and a clear error message.",
    "Remove only when the old shape is unused."
   ],
   "ar": "إضافة، ترحيل، إعلان إيقاف، بعدين حذف."
  },
  "id": "api-contracts",
  "unit": 0,
  "optional": true
 },
 {
  "tEn": "Config, secrets and 12-factor",
  "tAr": "الـ config والأسرار",
  "concept": [
   "نفس الـ image يتنشر في أي بيئة: الاختلاف في الـ environment مش في الكود. ممنوع <code>.env</code> جوه الـ image، وممنوع أسرار في الـ git — تتحقن من الـ platform أو secret manager وقت التشغيل.",
   "الـ config بيتحقق عند الإقلاع، والأسرار مالهاش قيم افتراضية، والـ logs مابتطبعش القيم الحساسة. أي إعداد بيغيّر السلوك لازم يبان في اللوج عند الإقلاع (بدون القيمة)."
  ],
  "keys": [
   "نفس الـ image لكل البيئات.",
   "الأسرار من برّه الـ image.",
   "التحقق عند الإقلاع + redaction في اللوج."
  ],
  "ref": {
   "file": "config.js",
   "needs": "",
   "out": "boot ok: port=3000 pool=10 secret=***",
   "src": "const config = {\n  port: Number(process.env.PORT),\n  poolSize: Number(process.env.POOL_SIZE || 10),\n  jwtSecret: process.env.JWT_SECRET\n};\nif (!config.jwtSecret) { console.error('JWT_SECRET is required'); process.exit(1); }"
  },
  "task": {
   "brief": "اكتب <code>redactConfig(config)</code>: ترجّع نسخة من الـ config كل مفتاح فيه اسمه (بأي حالة) فيه <code>secret</code> أو <code>password</code> أو <code>key</code> أو <code>token</code> بيتحول لـ <code>\"***\"</code>، وأي مفتاح تاني بيفضل زي ما هو. المفاتيح مرتبة أبجدياً.",
   "entry": "redactConfig",
   "starter": "function redactConfig(config) {\n  return config;\n}",
   "solution": "var HIDDEN = ['secret', 'password', 'key', 'token'];\nfunction redactConfig(config) {\n  var out = {};\n  Object.keys(config || {}).sort().forEach(function (k) {\n    var lower = k.toLowerCase();\n    var hide = HIDDEN.some(function (w) { return lower.indexOf(w) >= 0; });\n    out[k] = hide ? '***' : config[k];\n  });\n  return out;\n}",
   "tests": [
    {
     "name": "hides secrets",
     "args": [
      {
       "port": 3000,
       "jwtSecret": "abc"
      }
     ],
     "expect": {
      "jwtSecret": "***",
      "port": 3000
     }
    },
    {
     "name": "hides tokens and keys",
     "args": [
      {
       "apiToken": "t",
       "signingKey": "k",
       "poolSize": 10
      }
     ],
     "expect": {
      "apiToken": "***",
      "poolSize": 10,
      "signingKey": "***"
     }
    },
    {
     "name": "leaves normal values alone",
     "args": [
      {
       "dbHost": "postgres"
      }
     ],
     "expect": {
      "dbHost": "postgres"
     }
    }
   ],
   "hint": "اختبر اسم المفتاح بحروف صغيرة، وارجع object جديد مرتب."
  },
  "quiz": [
   {
    "q": "Where do production secrets live?",
    "o": [
     "In the repo",
     "In the environment or a secret manager",
     "In the Dockerfile"
    ],
    "a": 1,
    "why": "Anything committed is exposed forever in history."
   },
   {
    "q": "Why validate config at startup?",
    "o": [
     "Faster boot",
     "A bad deploy fails visibly instead of half-working",
     "Smaller image"
    ],
    "a": 1,
    "why": "Fail fast beats a runtime surprise."
   }
  ],
  "iq": {
   "q": "How is the same image promoted from staging to production?",
   "a": [
    "The image is built once and promoted by tag, never rebuilt per environment.",
    "Only environment configuration and secrets differ, injected at runtime.",
    "Startup validates config and logs a redacted summary.",
    "Migrations run as a separate step before the new version takes traffic."
   ],
   "ar": "image واحد، وبيئة تختلف في الـ config بس."
  },
  "id": "config-secrets",
  "unit": 0,
  "optional": true
 },
 {
  "tEn": "Migrations and zero-downtime deploys",
  "tAr": "الـ migrations والنشر بلا توقف",
  "concept": [
   "أي تغيير في الـ schema لازم يشتغل مع النسخة القديمة والجديدة في نفس الوقت (لأن أثناء النشر الاتنين شغالين). القاعدة: expand ثم migrate البيانات ثم contract.",
   "مثال إعادة تسمية عمود: أضف الجديد، اكتب في الاتنين، املأ القديم، حوّل القراءة، وبعد ما تتأكد إن مفيش كود بيقرأ القديم — احذفه في نشر لاحق. حذف العمود في نفس النشر = لا رجعة."
  ],
  "keys": [
   "expand / migrate / contract.",
   "كل خطوة متوافقة مع النسختين.",
   "الحذف آخر خطوة وبعد تأكيد."
  ],
  "ref": {
   "file": "steps.sql",
   "needs": "",
   "out": "1 add column  2 backfill  3 dual write  4 switch reads  5 drop old",
   "src": "ALTER TABLE users ADD COLUMN full_name text;\nUPDATE users SET full_name = name WHERE full_name IS NULL;\n-- deploy code writing both\n-- deploy code reading full_name\nALTER TABLE users DROP COLUMN name;"
  },
  "task": {
   "brief": "اكتب <code>migrationPlan(op)</code>: بتستقبل <code>{ type: \"rename\", from, to }</code> أو <code>{ type: \"add\", column }</code>. للـ rename ترجّع 5 خطوات: <code>\"add \" + to</code>، <code>\"backfill \" + to</code>، <code>\"dual write\"</code>، <code>\"switch reads to \" + to</code>، <code>\"drop \" + from</code>. للـ add ترجّع <code>[\"add \" + column, \"deploy\"]</code>.",
   "entry": "migrationPlan",
   "starter": "function migrationPlan(op) {\n  return [];\n}",
   "solution": "function migrationPlan(op) {\n  if (op.type === 'add') return ['add ' + op.column, 'deploy'];\n  return ['add ' + op.to, 'backfill ' + op.to, 'dual write', 'switch reads to ' + op.to, 'drop ' + op.from];\n}",
   "tests": [
    {
     "name": "rename expands before contracting",
     "args": [
      {
       "type": "rename",
       "from": "name",
       "to": "full_name"
      }
     ],
     "expect": [
      "add full_name",
      "backfill full_name",
      "dual write",
      "switch reads to full_name",
      "drop name"
     ]
    },
    {
     "name": "adding a column is one step",
     "args": [
      {
       "type": "add",
       "column": "phone"
      }
     ],
     "expect": [
      "add phone",
      "deploy"
     ]
    },
    {
     "name": "rename keeps the old column until the end",
     "args": [
      {
       "type": "rename",
       "from": "email",
       "to": "email_address"
      }
     ],
     "expect": [
      "add email_address",
      "backfill email_address",
      "dual write",
      "switch reads to email_address",
      "drop email"
     ]
    }
   ],
   "hint": "الخطوات الخمسة بالترتيب للـ rename."
  },
  "quiz": [
   {
    "q": "Why is dropping a column in the same deploy as the code change risky?",
    "o": [
     "It is slow",
     "The old instances still read it during rollout and rollback loses data",
     "It breaks indexes"
    ],
    "a": 1,
    "why": "Both versions run at once, and a rollback cannot restore dropped data."
   },
   {
    "q": "What does expand and contract mean?",
    "o": [
     "Add the new shape, migrate, then remove the old",
     "Delete then recreate",
     "Copy the table"
    ],
    "a": 0,
    "why": "Every step stays compatible with both code versions."
   }
  ],
  "iq": {
   "q": "How do you deploy a schema change with zero downtime?",
   "a": [
    "Add the new column or table first, with no reads depending on it.",
    "Backfill in batches, then dual-write, then switch reads.",
    "Drop the old shape in a later deploy once nothing reads it.",
    "Every step is reversible until the drop, and migrations run before the new code takes traffic."
   ],
   "ar": "كل خطوة متوافقة مع النسختين، والحذف آخر حاجة."
  },
  "id": "migrations-deploys",
  "unit": 0,
  "optional": true
 },
 {
  "tEn": "Reading a plan and tuning queries",
  "tAr": "قراءة الخطة وتحسين الاستعلام",
  "concept": [
   "الخطة بتقول إزاي الداتابيز بتنفّذ: Seq Scan معناه مسح كامل، Index Scan معناه استخدام فهرس. الـ <code>EXPLAIN ANALYZE</code> بيوري الوقت الفعلي وعدد الصفوف المتوقعة مقابل الفعلية — الفرق الكبير بينهم معناه إحصائيات قديمة (<code>ANALYZE</code>).",
   "الأسباب الشائعة للبطء: شرط على عمود مش مفهرس، دالة على العمود، <code>OFFSET</code> كبير، أو join بدون فهرس على المفتاح الأجنبي. التحسين بيبدأ بالقياس مش بالتخمين."
  ],
  "keys": [
   "Seq Scan على جدول كبير = إشارة.",
   "دالة على العمود بتلغي الفهرس.",
   "الإحصائيات القديمة بتخرب التقديرات."
  ],
  "ref": {
   "file": "explain.txt",
   "needs": "",
   "out": "Seq Scan on orders (rows=1200000)  ->  Index Scan using orders_user_created",
   "src": "EXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = 42 ORDER BY created_at DESC LIMIT 20;\n-- before: Seq Scan, 480 ms\n-- after index: Index Scan, 1.2 ms"
  },
  "task": {
   "brief": "اكتب <code>diagnose(plan)</code>: بتستقبل <code>{ node, rows, filterColumn, indexed, estimated, actual }</code> وترجّع array من المشاكل: <code>\"seq_scan\"</code> لو node اسمه Seq Scan وrows أكبر من 10000، <code>\"missing_index\"</code> لو indexed false، <code>\"stale_stats\"</code> لو الفرق بين estimated و actual أكتر من ضعف. رتّب: seq_scan، missing_index، stale_stats.",
   "entry": "diagnose",
   "starter": "function diagnose(plan) {\n  return [];\n}",
   "solution": "function diagnose(plan) {\n  var out = [];\n  if (plan.node === 'Seq Scan' && plan.rows > 10000) out.push('seq_scan');\n  if (plan.indexed === false) out.push('missing_index');\n  var e = plan.estimated, a = plan.actual;\n  if (e && a && (a > e * 2 || e > a * 2)) out.push('stale_stats');\n  return out;\n}",
   "tests": [
    {
     "name": "big seq scan is flagged",
     "args": [
      {
       "node": "Seq Scan",
       "rows": 500000,
       "filterColumn": "user_id",
       "indexed": true,
       "estimated": 100,
       "actual": 100
      }
     ],
     "expect": [
      "seq_scan"
     ]
    },
    {
     "name": "missing index is flagged",
     "args": [
      {
       "node": "Index Scan",
       "rows": 10,
       "indexed": false,
       "estimated": 10,
       "actual": 10
      }
     ],
     "expect": [
      "missing_index"
     ]
    },
    {
     "name": "stale stats when estimates are far off",
     "args": [
      {
       "node": "Index Scan",
       "rows": 10,
       "indexed": true,
       "estimated": 1,
       "actual": 50
      }
     ],
     "expect": [
      "stale_stats"
     ]
    },
    {
     "name": "healthy plan reports nothing",
     "args": [
      {
       "node": "Index Scan",
       "rows": 10,
       "indexed": true,
       "estimated": 10,
       "actual": 12
      }
     ],
     "expect": []
    }
   ],
   "hint": "ثلاث قواعد مستقلة، كل واحدة بتضيف عنصر."
  },
  "quiz": [
   {
    "q": "Which shows actual timings?",
    "o": [
     "EXPLAIN",
     "EXPLAIN ANALYZE",
     "VACUUM"
    ],
    "a": 1,
    "why": "It runs the query and reports real numbers."
   },
   {
    "q": "Why does OFFSET 100000 get slow?",
    "o": [
     "It locks rows",
     "It scans and discards 100k rows",
     "It ignores indexes"
    ],
    "a": 1,
    "why": "Deep offsets do the work of everything they skip; keyset pagination avoids it."
   }
  ],
  "iq": {
   "q": "A list endpoint got slow as data grew. How do you fix it?",
   "a": [
    "Measure with EXPLAIN ANALYZE and find the scan and the sort.",
    "Add the composite index that matches the filter and order, or rewrite the predicate to be sargable.",
    "Replace deep offset with keyset pagination.",
    "Confirm with the new plan and the p95 latency, not just a feeling."
   ],
   "ar": "قيس، بعدين فهرس مطابق، بعدين cursor."
  },
  "id": "reading-plan",
  "unit": 0,
  "optional": true
 },
 {
  "tEn": "Caching without lying",
  "tAr": "الكاش من غير تضليل",
  "concept": [
   "الكاش بيقلل الحمل بس بيخلي البيانات ممكن تكون قديمة. لازم تقرر لكل مفتاح: مدة الصلاحية (TTL)، وهل بيتلغى عند الكتابة، وإيه أسوأ حاجة لو كان قديم؟",
   "cache-aside: اقرأ من الكاش، لو مفيش هات من المصدر واكتب في الكاش. عند الكتابة: إما تحذف المفتاح (أبسط وأأمن) أو تحدّثه. التحديث المباشر بيسيب نافذة تعارض — الحذف أأمن."
  ],
  "keys": [
   "TTL لكل مفتاح، مش كاش أبدي.",
   "الحذف عند الكتابة أأمن من التحديث.",
   "البيانات الحساسة مش في كاش مشترك."
  ],
  "ref": {
   "file": "cache.js",
   "needs": "",
   "out": "miss, set, hit, invalidated",
   "src": "async function getUser(id) {\n  const key = 'user:' + id;\n  const cached = await cache.get(key);\n  if (cached) return cached;\n  const user = await db.findUser(id);\n  await cache.set(key, user, 60);\n  return user;\n}\n// on write: await cache.del('user:' + id);"
  },
  "task": {
   "brief": "اكتب <code>cacheRun(ops)</code>: بتحاكي كاش بـ TTL. الـ ops array من <code>{ op: \"get\", key, at }</code> أو <code>{ op: \"set\", key, value, at, ttl }</code> أو <code>{ op: \"del\", key }</code>. ترجّع array من strings: <code>\"hit\"</code> أو <code>\"miss\"</code> أو <code>\"set\"</code> أو <code>\"del\"</code>. الـ get بيعد hit لو المفتاح موجود و<code>at &lt; expiresAt</code>.",
   "entry": "cacheRun",
   "starter": "function cacheRun(ops) {\n  return [];\n}",
   "solution": "function cacheRun(ops) {\n  var store = {}, out = [];\n  ops.forEach(function (o) {\n    if (o.op === 'set') { store[o.key] = { value: o.value, expiresAt: o.at + o.ttl }; out.push('set'); return; }\n    if (o.op === 'del') { delete store[o.key]; out.push('del'); return; }\n    var e = store[o.key];\n    out.push(e && o.at < e.expiresAt ? 'hit' : 'miss');\n  });\n  return out;\n}",
   "tests": [
    {
     "name": "miss then set then hit",
     "args": [
      [
       {
        "op": "get",
        "key": "u1",
        "at": 0
       },
       {
        "op": "set",
        "key": "u1",
        "value": "mona",
        "at": 0,
        "ttl": 60
       },
       {
        "op": "get",
        "key": "u1",
        "at": 30
       }
      ]
     ],
     "expect": [
      "miss",
      "set",
      "hit"
     ]
    },
    {
     "name": "expiry turns a hit into a miss",
     "args": [
      [
       {
        "op": "set",
        "key": "u1",
        "value": "x",
        "at": 0,
        "ttl": 10
       },
       {
        "op": "get",
        "key": "u1",
        "at": 10
       }
      ]
     ],
     "expect": [
      "set",
      "miss"
     ]
    },
    {
     "name": "delete invalidates",
     "args": [
      [
       {
        "op": "set",
        "key": "u1",
        "value": "x",
        "at": 0,
        "ttl": 60
       },
       {
        "op": "del",
        "key": "u1"
       },
       {
        "op": "get",
        "key": "u1",
        "at": 5
       }
      ]
     ],
     "expect": [
      "set",
      "del",
      "miss"
     ]
    }
   ],
   "hint": "خزّن expiresAt = at + ttl، وقارن بـ at وقت القراءة."
  },
  "quiz": [
   {
    "q": "What is the main risk of a 60 second cache?",
    "o": [
     "Slower reads",
     "Stale data after a write",
     "Higher DB load"
    ],
    "a": 1,
    "why": "Writes are invisible until the entry expires unless you invalidate."
   },
   {
    "q": "Delete or update the key on write?",
    "o": [
     "Delete is safer",
     "Update is safer",
     "Neither"
    ],
    "a": 0,
    "why": "Delete avoids races between concurrent writers."
   }
  ],
  "iq": {
   "q": "Where would you add caching in this service, and what would you accept as stale?",
   "a": [
    "Read-heavy, rarely changing data first: profiles, catalogue, config.",
    "Each key gets a TTL and an invalidation on write.",
    "Anything where stale data is a correctness problem (balances, permissions) is not cached, or cached for seconds.",
    "I measure hit rate and staleness, and add a metric for cache errors so a cache outage degrades to the database."
   ],
   "ar": "الكاش قرار تجاري: إيه أسوأ حاجة لو قديم؟"
  },
  "id": "caching-without-lying",
  "unit": 0,
  "optional": true
 }
];
