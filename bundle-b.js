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
