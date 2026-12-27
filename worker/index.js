const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
    },
  });
}

function bufToHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBuf(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBuf(saltHex),
      iterations: 100000,
      hash: 'SHA-256',
    },
    key,
    256,
  );
  return bufToHex(bits);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function generateToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bufToHex(bytes);
}

async function getSessionUser(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;

  const row = await env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.created_at, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
  )
    .bind(token)
    .first();

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return null;
  }

  return {
    token,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      createdAt: row.created_at,
    },
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname.startsWith('/api/')) {
      try {
        // Health check
        if (url.pathname === '/api/health' && request.method === 'GET') {
          return json({ ok: true, service: 'routeme-api' });
        }

        // App version metadata for daily in-app auto-update & silent OTA live sync
        if (url.pathname === '/api/app-version' && request.method === 'GET') {
          let ota = null;
          try {
            const manifestRes = await env.ASSETS.fetch(
              new Request(new URL('/ota/manifest.json', request.url)),
            );
            if (manifestRes.ok) {
              ota = await manifestRes.json();
            }
          } catch {
            ota = null;
          }

          const origin = url.origin;
          return json({
            versionCode: 11,
            versionName: '2.1',
            downloadUrl:
              'https://github.com/shiblu17/RouteMe/releases/latest/download/RouteMe.apk',
            webHash: ota?.webHash || null,
            webBundleSize: ota?.size || null,
            webBundleUrl: ota?.webHash ? `${origin}/ota/bundle.zip?v=${ota.webHash}` : null,
            notes: {
              bn: 'RouteMe v2.1: AI Daily Briefing, Voice → Direct Alarm অটো-সেট, নেটিভ রাত ১০টা রিমাইন্ডার এবং Monthly Goals (OKR) ট্র্যাকার!',
              en: 'RouteMe v2.1: AI Daily Briefing, Voice-to-Alarm auto-set, native 10 PM reflection notification & Monthly Goals (OKR) tracker!',
            },
            updatedAt: ota?.builtAt || '2026-12-27',
          });
        }

        // POST /api/auth/signup
        if (url.pathname === '/api/auth/signup' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const name = String(body?.name ?? '').trim();
          const email = String(body?.email ?? '').trim().toLowerCase();
          const password = String(body?.password ?? '');

          if (!name || name.length < 2) {
            return json({ error: 'Name must be at least 2 characters.' }, 400);
          }
          if (!email || !email.includes('@')) {
            return json({ error: 'Please enter a valid email address.' }, 400);
          }
          if (password.length < 6) {
            return json({ error: 'Password must be at least 6 characters.' }, 400);
          }

          const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?')
            .bind(email)
            .first();
          if (existing) {
            return json({ error: 'An account with this email already exists.' }, 409);
          }

          const userId = crypto.randomUUID();
          const saltBytes = new Uint8Array(16);
          crypto.getRandomValues(saltBytes);
          const saltHex = bufToHex(saltBytes);
          const passwordHash = await hashPassword(password, saltHex);
          const nowIso = new Date().toISOString();

          await env.DB.prepare(
            'INSERT INTO users (id, name, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
            .bind(userId, name, email, passwordHash, saltHex, nowIso)
            .run();

          const token = generateToken();
          const expiresIso = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
          await env.DB.prepare(
            'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
          )
            .bind(token, userId, expiresIso, nowIso)
            .run();

          return json(
            {
              token,
              user: { id: userId, name, email, createdAt: nowIso },
            },
            201,
          );
        }

        // POST /api/auth/login
        if (url.pathname === '/api/auth/login' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const email = String(body?.email ?? '').trim().toLowerCase();
          const password = String(body?.password ?? '');

          if (!email || !password) {
            return json({ error: 'Email and password are required.' }, 400);
          }

          const user = await env.DB.prepare(
            'SELECT id, name, email, password_hash, password_salt, created_at FROM users WHERE email = ?',
          )
            .bind(email)
            .first();

          if (!user) {
            return json({ error: 'Invalid email or password.' }, 401);
          }

          const candidateHash = await hashPassword(password, user.password_salt);
          if (!timingSafeEqual(candidateHash, user.password_hash)) {
            return json({ error: 'Invalid email or password.' }, 401);
          }

          const token = generateToken();
          const nowIso = new Date().toISOString();
          const expiresIso = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
          await env.DB.prepare(
            'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
          )
            .bind(token, user.id, expiresIso, nowIso)
            .run();

          return json({
            token,
            user: {
              id: user.id,
              name: user.name,
              email: user.email,
              createdAt: user.created_at,
            },
          });
        }

        // GET /api/auth/me
        if (url.pathname === '/api/auth/me' && request.method === 'GET') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          return json({ user: session.user });
        }

        // POST /api/auth/logout
        if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
          const session = await getSessionUser(request, env);
          if (session) {
            await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(session.token).run();
          }
          return json({ ok: true });
        }

        // GET /api/sync
        if (url.pathname === '/api/sync' && request.method === 'GET') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);

          const row = await env.DB.prepare(
            'SELECT data_json, updated_at FROM user_data WHERE user_id = ?',
          )
            .bind(session.user.id)
            .first();

          if (!row) return json({ data: null, updatedAt: null });

          return json({
            data: JSON.parse(row.data_json),
            updatedAt: row.updated_at,
          });
        }

        // PUT /api/sync
        if (url.pathname === '/api/sync' && request.method === 'PUT') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);

          const body = await request.json().catch(() => null);
          if (!body || typeof body.data !== 'object' || body.data === null) {
            return json({ error: 'Invalid sync payload.' }, 400);
          }

          const updatedAt = new Date().toISOString();
          const dataJson = JSON.stringify(body.data);

          await env.DB.prepare(
            `INSERT INTO user_data (user_id, data_json, updated_at)
             VALUES (?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
          )
            .bind(session.user.id, dataJson, updatedAt)
            .run();

          return json({ ok: true, updatedAt });
        }

        // POST /api/study/generate-quiz (Cloudflare Workers AI with optional Gemini fallback)
        if (url.pathname === '/api/study/generate-quiz' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const subject = String(body?.subject ?? '').trim();
          const chapter = String(body?.chapter ?? '').trim();
          const notes = String(body?.notes ?? '').trim();
          const locale = body?.locale === 'en' ? 'en' : 'bn';

          if (!subject && !chapter) {
            return json({ error: 'Subject or chapter is required.' }, 400);
          }

          const langName = locale === 'en' ? 'English' : 'Bengali (Bangla)';
          const prompt = `Generate exactly 5 concise multiple-choice quiz questions in ${langName} for studying:
Subject: ${subject}
Chapter/Topic: ${chapter}
Key terms/notes: ${notes || chapter}

Return ONLY valid JSON array with no markdown fences, matching:
[{"question":"...","options":["A","B","C","D"],"answerIndex":0,"explanation":"short 1-line reason"}]`;

          let questions = null;
          let provider = 'fallback';

          try {
            if (env.GEMINI_API_KEY) {
              const gRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
                  }),
                },
              );
              if (gRes.ok) {
                const gData = await gRes.json();
                const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const parsed = JSON.parse(rawText);
                if (Array.isArray(parsed) && parsed.length >= 3) {
                  questions = parsed.slice(0, 5);
                  provider = 'gemini';
                }
              }
            }
          } catch {
            // Fall through to Workers AI
          }

          if (!questions && env.AI) {
            try {
              const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content:
                      'You are a strict JSON quiz generator. Output ONLY a raw JSON array of 5 MCQ objects. No prose, no markdown.',
                  },
                  { role: 'user', content: prompt },
                ],
                max_tokens: 1200,
              });
              const text = String(aiRes?.response ?? aiRes ?? '').trim();
              const start = text.indexOf('[');
              const end = text.lastIndexOf(']');
              if (start !== -1 && end > start) {
                const parsed = JSON.parse(text.slice(start, end + 1));
                if (Array.isArray(parsed) && parsed.length >= 3) {
                  questions = parsed.slice(0, 5);
                  provider = 'workers-ai';
                }
              }
            } catch {
              // Fall through cleanly
            }
          }

          if (!questions) {
            return json({ error: 'AI quiz temporarily unavailable. Use recall quiz.' }, 503);
          }

          const sanitized = questions
            .map((q) => {
              const options = Array.isArray(q?.options) ? q.options.slice(0, 4).map(String) : [];
              const answerIndex = Number(q?.answerIndex);
              if (!q?.question || options.length < 2 || Number.isNaN(answerIndex)) return null;
              return {
                question: String(q.question),
                options,
                answerIndex: Math.max(0, Math.min(options.length - 1, answerIndex)),
                explanation: String(q.explanation || ''),
              };
            })
            .filter(Boolean);

          if (sanitized.length === 0) {
            return json({ error: 'Could not parse valid quiz questions.' }, 502);
          }

          return json({ questions: sanitized, provider });
        }

        // POST /api/voice/parse (parse spoken Bangla/English task/alarm text)
        if (url.pathname === '/api/voice/parse' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const transcript = String(body?.transcript ?? '').trim();
          const todayKey = String(body?.todayKey ?? new Date().toISOString().slice(0, 10));
          if (!transcript) {
            return json({ error: 'Transcript is required.' }, 400);
          }

          let parsed = null;
          if (env.AI) {
            try {
              const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content:
                      'Extract structured task JSON from Bangla or English speech. Return ONLY raw JSON object: {"title":"string","time":"HH:MM or empty","timeBlock":"morning|afternoon|evening|night","category":"personal|work|shopping|health|outside","dayOffset":0 or 1,"wantAlarm":boolean}.',
                  },
                  { role: 'user', content: `Today is ${todayKey}. Speech: "${transcript}"` },
                ],
                max_tokens: 200,
              });
              const text = String(aiRes?.response ?? aiRes ?? '').trim();
              const start = text.indexOf('{');
              const end = text.lastIndexOf('}');
              if (start !== -1 && end > start) {
                parsed = JSON.parse(text.slice(start, end + 1));
              }
            } catch {
              parsed = null;
            }
          }

          if (!parsed || typeof parsed.title !== 'string') {
            return json({
              title: transcript,
              time: '',
              timeBlock: 'morning',
              category: 'personal',
              dayOffset: 0,
              wantAlarm: false,
              provider: 'fallback',
            });
          }

          return json({
            title: String(parsed.title || transcript).trim(),
            time: typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time) ? parsed.time : '',
            timeBlock: ['morning', 'afternoon', 'evening', 'night'].includes(parsed.timeBlock)
              ? parsed.timeBlock
              : 'morning',
            category: ['personal', 'work', 'shopping', 'health', 'outside'].includes(parsed.category)
              ? parsed.category
              : 'personal',
            dayOffset: Number(parsed.dayOffset) === 1 ? 1 : 0,
            wantAlarm: Boolean(parsed.wantAlarm),
            provider: 'workers-ai',
          });
        }

        // POST /api/ai/briefing (smart morning plan & priority tip)
        if (url.pathname === '/api/ai/briefing' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const locale = body?.locale === 'en' ? 'en' : 'bn';
          const pendingTasks = Array.isArray(body?.tasks) ? body.tasks.slice(0, 8).map(String) : [];
          const focusMin = Number(body?.focusMin || 0);
          const habitCount = Number(body?.habitCount || 0);

          const fallback =
            locale === 'en'
              ? pendingTasks.length > 0
                ? `Start with "${pendingTasks[0]}" first. You have ${pendingTasks.length} pending task(s) and ${habitCount} habit(s) today — lock in a 25m focus session to build momentum!`
                : 'Your task list is clear! Set 1–3 Top Priorities and start a 25m focus sprint.'
              : pendingTasks.length > 0
                ? `আজকে প্রথমে "${pendingTasks[0]}" দিয়ে শুরু করুন। মোট ${pendingTasks.length}টি বাকি কাজ ও ${habitCount}টি অভ্যাস আছে — ২৫ মিনিটের একটা ফোকাস সেশন দিয়ে শুরু করলে গতি চলে আসবে!`
                : 'আজকের তালিকা পরিষ্কার! ১–৩টি জরুরি কাজ যোগ করে ২৫ মিনিটের একটা ফোকাস সেশন শুরু করুন।';

          if (!env.AI) {
            return json({ briefing: fallback, provider: 'fallback' });
          }

          try {
            const lang = locale === 'en' ? 'English' : 'Bengali (Bangla)';
            const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
              messages: [
                {
                  role: 'system',
                  content: `You are RouteMe, a concise, motivating daily planner assistant. Write ONLY 2 short crisp sentences in ${lang}. No bullet lists, no greetings.`,
                },
                {
                  role: 'user',
                  content: `Pending tasks: ${pendingTasks.join('; ') || 'none'}. Habits today: ${habitCount}. Focus done so far: ${focusMin}m.`,
                },
              ],
              max_tokens: 180,
            });
            const text = String(aiRes?.response ?? aiRes ?? '').trim();
            return json({ briefing: text || fallback, provider: text ? 'workers-ai' : 'fallback' });
          } catch {
            return json({ briefing: fallback, provider: 'fallback' });
          }
        }

        return json({ error: 'Not found' }, 404);
      } catch (err) {
        return json({ error: 'Server error', detail: String(err?.message ?? err) }, 500);
      }
    }

    // Serve static frontend assets
    return env.ASSETS.fetch(request);
  },
};
