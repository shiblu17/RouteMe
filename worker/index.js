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

function extractJsonValue(raw) {
  if (raw && typeof raw === 'object') return raw;
  const text = String(raw ?? '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    // Try extracting outermost object or array
  }
  const objStart = text.indexOf('{');
  const objEnd = text.lastIndexOf('}');
  if (objStart !== -1 && objEnd > objStart) {
    try {
      return JSON.parse(text.slice(objStart, objEnd + 1));
    } catch {
      // Ignore
    }
  }
  const arrStart = text.indexOf('[');
  const arrEnd = text.lastIndexOf(']');
  if (arrStart !== -1 && arrEnd > arrStart) {
    try {
      return JSON.parse(text.slice(arrStart, arrEnd + 1));
    } catch {
      // Ignore
    }
  }
  return null;
}

function bnToAsciiDigits(str) {
  const map = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  return String(str).replace(/[০-৯]/g, (ch) => map[ch] ?? ch);
}

function ruleParseVoice(transcript) {
  const raw = bnToAsciiDigits(transcript).trim();
  const lower = raw.toLowerCase();

  const wantAlarm = /\b(alarm|wake|remind)\b/.test(lower) || /অ্যালার্ম|এলার্ম|ডাক|জাগা/.test(raw);
  const dayOffset = /\b(tomorrow|tmr)\b/.test(lower) || /কাল|আগামীকাল/.test(raw) ? 1 : 0;

  let timeBlock = 'morning';
  if (/afternoon|দুপুর|বিকেল/.test(lower)) timeBlock = 'afternoon';
  else if (/evening|সন্ধ্যা/.test(lower)) timeBlock = 'evening';
  else if (/night|tonight|রাত/.test(lower)) timeBlock = 'night';

  let category = 'personal';
  if (/study|class|exam|math|physics|homework|পড়া|ক্লাস|পরীক্ষা|অঙ্ক|হোমওয়ার্ক|অফিস|কাজ|work|office|meeting/.test(lower)) {
    category = 'work';
  } else if (/buy|shop|market|grocery|বাজার|কেনা|দোকান/.test(lower)) {
    category = 'shopping';
  } else if (/walk|run|gym|medicine|doctor|health|হাঁটা|ব্যায়াম|ওষুধ|ডাক্তার/.test(lower)) {
    category = 'health';
  } else if (/bank|outside|visit|travel|ব্যাংক|বাইরে|যাওয়া/.test(lower)) {
    category = 'outside';
  }

  let time = '';
  // Match e.g. 6am, 6:30 pm, 18:00, 6টা, ৬:৩০
  const m1 = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  const m2 = lower.match(/\b(\d{1,2}):(\d{2})\b/);
  const m3 = raw.match(/(\d{1,2})\s*(?:টা|টায়|টায়)/);
  if (m1) {
    let h = parseInt(m1[1], 10);
    const min = m1[2] ? parseInt(m1[2], 10) : 0;
    if (m1[3] === 'pm' && h < 12) h += 12;
    if (m1[3] === 'am' && h === 12) h = 0;
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
      time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  } else if (m2) {
    const h = parseInt(m2[1], 10);
    const min = parseInt(m2[2], 10);
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
      time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  } else if (m3) {
    let h = parseInt(m3[1], 10);
    if ((timeBlock === 'afternoon' || timeBlock === 'evening' || timeBlock === 'night') && h < 12) {
      h += 12;
    }
    if (h >= 0 && h <= 23) {
      time = `${String(h).padStart(2, '0')}:00`;
    }
  }

  return { title: raw, time, timeBlock, category, dayOffset, wantAlarm };
}

const OPENROUTER_FREE_MODELS = [
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3.5-super-vl:free',
];

async function callOpenRouter(env, messages, { jsonMode = true, maxTokens = 1400, timeoutMs = 10000 } = {}) {
  if (!env.OPENROUTER_API_KEY) return null;
  for (const model of OPENROUTER_FREE_MODELS) {
    try {
      const body = {
        model,
        messages,
        max_tokens: maxTokens,
        temperature: 0.3,
      };
      if (jsonMode) {
        body.response_format = { type: 'json_object' };
      }
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          'HTTP-Referer': 'https://routeme.atiquzzaman116592.workers.dev',
          'X-Title': 'RouteMe',
        },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify(body),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === 'string' && content.trim()) {
        return { text: content, model };
      }
    } catch {
      // Try next free model
    }
  }
  return null;
}

function getClientLocalNow(body) {
  const tzOffsetMin = Number.isFinite(Number(body?.tzOffsetMinutes))
    ? Number(body.tzOffsetMinutes)
    : -360; // Default to Asia/Dhaka (UTC+6) instead of UTC
  const localMs = Date.now() - tzOffsetMin * 60 * 1000;
  const localDate = new Date(localMs);
  const todayKey =
    typeof body?.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayKey)
      ? body.todayKey
      : localDate.toISOString().slice(0, 10);
  const hour = Number.isFinite(Number(body?.currentHour))
    ? Math.max(0, Math.min(23, Number(body.currentHour)))
    : localDate.getUTCHours();
  const minute = localDate.getUTCMinutes();
  const currentTime =
    typeof body?.currentTime === 'string' && /^\d{2}:\d{2}$/.test(body.currentTime)
      ? body.currentTime
      : `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  return { todayKey, hour, currentTime };
}

function addDaysUtcKey(dateKey, days) {
  const dt = new Date(`${dateKey}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function generateToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bufToHex(bytes);
}

function generateShortCode(len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

async function ensureSocialTables(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS share_links (
      code TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      user_name TEXT NOT NULL,
      stats_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS study_groups (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
  ).run();
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS study_group_members (
      group_code TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      weekly_focus_min INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      weekly_score INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (group_code, user_id)
    )`,
  ).run();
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
        // Health check (includes authoritative serverTime for device clock drift detection)
        if (url.pathname === '/api/health' && request.method === 'GET') {
          const nowMs = Date.now();
          return json({
            ok: true,
            service: 'routeme-api',
            serverTime: nowMs,
            serverIso: new Date(nowMs).toISOString(),
          });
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
            versionCode: 15,
            versionName: '2.5',
            downloadUrl:
              'https://github.com/shiblu17/RouteMe/releases/latest/download/RouteMe.apk',
            webHash: ota?.webHash || null,
            webBundleSize: ota?.size || null,
            webBundleUrl: ota?.webHash ? `${origin}/ota/bundle.zip?v=${ota.webHash}` : null,
            notes: {
              bn: 'v2.5: কীবোর্ড ডাবল-প্যাডিং/স্ক্রিন ছোট হয়ে যাওয়ার সমস্যা ফিক্স + ক্লাউড সিঙ্ক ওভাররাইট গার্ড + PIN রিসেট + AI নিরাপত্তা।',
              en: 'v2.5: Fixed keyboard double-padding bug + cloud sync conflict guard + forgot PIN reset + AI endpoint auth.',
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

        // PUT /api/sync (with optimistic conflict protection via baseUpdatedAt)
        if (url.pathname === '/api/sync' && request.method === 'PUT') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);

          const body = await request.json().catch(() => null);
          if (!body || typeof body.data !== 'object' || body.data === null) {
            return json({ error: 'Invalid sync payload.' }, 400);
          }

          if (typeof body.baseUpdatedAt === 'string' && body.baseUpdatedAt) {
            const existing = await env.DB.prepare(
              'SELECT data_json, updated_at FROM user_data WHERE user_id = ?',
            )
              .bind(session.user.id)
              .first();
            if (
              existing &&
              existing.updated_at &&
              new Date(existing.updated_at).getTime() > new Date(body.baseUpdatedAt).getTime() + 500
            ) {
              return json(
                {
                  error: 'conflict',
                  data: JSON.parse(existing.data_json),
                  updatedAt: existing.updated_at,
                },
                409,
              );
            }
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

        // Auth guard for ALL AI endpoints (protects Gemini / OpenRouter / Workers AI quota)
        if (
          request.method === 'POST' &&
          (url.pathname.startsWith('/api/ai/') ||
            url.pathname.startsWith('/api/voice/') ||
            url.pathname.startsWith('/api/study/'))
        ) {
          const aiSession = await getSessionUser(request, env);
          if (!aiSession) {
            return json({ error: 'Unauthorized: Please sign in to use AI features.' }, 401);
          }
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

Return ONLY valid JSON object:
{"questions":[{"question":"...","options":["A","B","C","D"],"answerIndex":0,"explanation":"short 1-line reason"}]}`;

          let questions = null;
          let provider = 'fallback';

          try {
            if (env.GEMINI_API_KEY) {
              const gRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  signal: AbortSignal.timeout(8000),
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                      responseMimeType: 'application/json',
                      temperature: 0.4,
                      thinkingConfig: { thinkingBudget: 0 },
                    },
                  }),
                },
              );
              if (gRes.ok) {
                const gData = await gRes.json();
                const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const parsed = extractJsonValue(rawText);
                const arr = Array.isArray(parsed) ? parsed : parsed?.questions;
                if (Array.isArray(arr) && arr.length >= 2) {
                  questions = arr.slice(0, 5);
                  provider = 'gemini';
                }
              }
            }
          } catch {
            // Fall through to OpenRouter / Workers AI
          }

          if (!questions && env.OPENROUTER_API_KEY) {
            const orRes = await callOpenRouter(
              env,
              [
                {
                  role: 'system',
                  content:
                    'You are a strict JSON quiz generator. Output ONLY valid JSON object with key "questions" containing 5 MCQ items.',
                },
                { role: 'user', content: prompt },
              ],
              { jsonMode: true, maxTokens: 1400, timeoutMs: 9000 },
            );
            if (orRes) {
              const parsed = extractJsonValue(orRes.text);
              const arr = Array.isArray(parsed) ? parsed : parsed?.questions;
              if (Array.isArray(arr) && arr.length >= 2) {
                questions = arr.slice(0, 5);
                provider = `openrouter:${orRes.model.split('/').pop()?.replace(':free', '')}`;
              }
            }
          }

          if (!questions && env.AI) {
            try {
              const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content:
                      'You are a strict JSON quiz generator. Output ONLY valid JSON object with key "questions" containing 5 MCQ items.',
                  },
                  { role: 'user', content: prompt },
                ],
                response_format: { type: 'json_object' },
                max_tokens: 1400,
              });
              const payload = aiRes?.response ?? aiRes;
              const parsed = extractJsonValue(payload);
              const arr = Array.isArray(parsed) ? parsed : parsed?.questions;
              if (Array.isArray(arr) && arr.length >= 2) {
                questions = arr.slice(0, 5);
                provider = 'workers-ai';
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
          const { todayKey } = getClientLocalNow(body);
          if (!transcript) {
            return json({ error: 'Transcript is required.' }, 400);
          }

          const rule = ruleParseVoice(transcript);
          let parsed = null;
          if (env.AI) {
            try {
              const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content:
                      'Extract structured task JSON from Bangla or English speech. Return ONLY a JSON object: {"title":"string","time":"HH:MM or empty","timeBlock":"morning|afternoon|evening|night","category":"personal|work|shopping|health|outside","dayOffset":0,"wantAlarm":true}.',
                  },
                  { role: 'user', content: `Today is ${todayKey}. Speech: "${transcript}"` },
                ],
                response_format: { type: 'json_object' },
                max_tokens: 240,
              });
              parsed = extractJsonValue(aiRes?.response ?? aiRes);
            } catch {
              parsed = null;
            }
          }

          const finalTime =
            parsed && typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time)
              ? parsed.time
              : rule.time;
          const finalWantAlarm = Boolean(parsed?.wantAlarm) || rule.wantAlarm;
          const finalDayOffset =
            Number(parsed?.dayOffset) === 1 || rule.dayOffset === 1 ? 1 : 0;

          return json({
            title: String(parsed?.title || rule.title || transcript).trim(),
            time: finalTime,
            timeBlock: ['morning', 'afternoon', 'evening', 'night'].includes(parsed?.timeBlock)
              ? parsed.timeBlock
              : rule.timeBlock,
            category: ['personal', 'work', 'shopping', 'health', 'outside'].includes(parsed?.category)
              ? parsed.category
              : rule.category,
            dayOffset: finalDayOffset,
            wantAlarm: finalWantAlarm,
            provider: parsed && typeof parsed.title === 'string' ? 'workers-ai' : 'rule-parser',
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

        // POST /api/ai/chat (RouteMe AI v3: Natural Bengali Gemini-like general chat + permission-first app planning)
        if (url.pathname === '/api/ai/chat' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const message = String(body?.message ?? '').trim();
          const attachment =
            body?.attachment && typeof body.attachment === 'object' ? body.attachment : null;
          const locale = body?.locale === 'en' ? 'en' : 'bn';
          const { todayKey, currentTime } = getClientLocalNow(body);
          const selectedDate =
            typeof body?.selectedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.selectedDate)
              ? body.selectedDate
              : todayKey;
          const ctx = body?.context && typeof body.context === 'object' ? body.context : {};
          const history = Array.isArray(body?.history)
            ? body.history
                .slice(-10)
                .map((m) => ({
                  role: m?.role === 'assistant' ? 'assistant' : 'user',
                  content: String(m?.text ?? '').slice(0, 600),
                }))
                .filter((m) => m.content)
            : [];

          if (!message && !attachment) {
            return json({ error: 'Message or routine attachment is required.' }, 400);
          }

          const effectiveMessage =
            message ||
            (locale === 'en'
              ? 'Analyze this attached routine carefully and propose where each item belongs (Alarms, Tasks, Habits, Study Milestones).'
              : 'এই সংযুক্ত রুটিনটি ভালোভাবে বিশ্লেষণ করে কোনটি অ্যালার্ম, কোনটি টাস্ক, কোনটি হ্যাবিট এবং কোনটি স্টাডি মাইলস্টোনে যাবে তা ঠিক করে প্ল্যান প্রস্তাব করো।');

          const attachedText =
            attachment?.kind === 'text' && typeof attachment.data === 'string'
              ? `\n\n[Attached routine file: ${String(attachment.name || 'routine.txt')}]\n${attachment.data.slice(0, 4000)}`
              : '';
          const imageBase64 =
            attachment?.kind === 'image' && typeof attachment.data === 'string'
              ? attachment.data
              : null;
          const imageMime =
            typeof attachment?.mimeType === 'string' ? attachment.mimeType : 'image/jpeg';
          const pdfBase64 =
            attachment?.kind === 'pdf' && typeof attachment.data === 'string'
              ? attachment.data
              : null;

          if (pdfBase64 && pdfBase64.length > 2_900_000) {
            return json(
              {
                error: 'PDF file must be under 2 MB.',
              },
              400,
            );
          }

          const tomorrowKey = addDaysUtcKey(todayKey, 1);

          const hasBanglaChars = /[\u0980-\u09FF]/.test(message);
          const replyLang =
            hasBanglaChars || locale === 'bn'
              ? 'natural, warm, fluent Bengali (বাংলা ভাষা — সহজ, সাবলীল ও বন্ধুত্বপূর্ণ)'
              : 'natural, warm, helpful English';

          const sysPrompt = `You are RouteMe AI — an expert Bengali daily routine designer, study planner, and friendly general-purpose assistant (like Gemini) inside the RouteMe app.
Today is ${todayKey}. Tomorrow is ${tomorrowKey}. Current local time is ${currentTime}. Active calendar date selected by user is ${selectedDate}.
Current user items inside RouteMe:
- tasks: ${JSON.stringify((ctx.tasks || []).slice(0, 15))}
- alarms: ${JSON.stringify((ctx.alarms || []).slice(0, 12))}
- habits: ${JSON.stringify((ctx.habits || []).slice(0, 12))}
- focusMinToday: ${ctx.focusMin || 0}

Core Rules:
1. ALWAYS reply in ${replyLang}.
2. For general questions (study, science, career, health, ideas, coding, motivation), reply thoughtfully like Gemini with "proposedActions": [].
3. SPECIAL EXPERTISE — PLANS & ROUTINES:
   Whenever the user asks to plan a day, make a study routine, exam schedule, morning/night routine, fitness plan, or weekly schedule ("রুটিন", "প্লান", "শিডিউল", "সাজিয়ে দাও", "routine", "plan", "schedule"):
   - Write a realistic, balanced, time-blocked plan in ${replyLang} (include short breaks, meals, and focus blocks — never overload unreasonably!).
   - ALWAYS populate "proposedActions" with 4 to 8 concrete, ready-to-apply items mapped to the exact RouteMe sectors:
     * Wake-up / key time -> add_alarm (HH:MM 24-hour)
     * Scheduled work / study blocks -> add_task (morning/afternoon/evening/night, correct category & dueDate)
     * Repeated daily practices -> add_habit
     * Exam chapters / study topics -> add_milestone
   - End the reply politely asking permission: "আপনি অনুমতি দিলে নিচের প্ল্যানটি আমি অ্যাপের সঠিক সেক্টরে সেট করে দেবো — চাইলে কোনোটি বাদ দিয়েও সেট করতে পারবেন।"
4. FREE-SLOT / GAP-FILLING EXPERTISE (সকাল বা রাতে বাকি সময়ের প্ল্যান):
   Whenever the user tells you their FIXED commitments (e.g., "আজ ১০টা–২টা ক্লাস আর বিকাল ৫টা–৬টা টিউশন, বাকি সময়ে কী করবো?"):
   - NEVER move, conflict with, or overwrite their fixed commitments!
   - First list the fixed slots they mentioned, then explicitly identify the **empty free windows** between them (morning before, midday gap, evening/night after).
   - Smartly fill those free gaps with realistic, high-value activities matched to energy level (deep study/hard tasks in high-energy morning gaps, light errands/rest/route stops in midday gaps, revision/exercise/reflection in evening/night gaps) — AND always include short rest & meal buffers!
   - Include BOTH their fixed items AND the suggested gap-filling items in "proposedActions" so the user can uncheck any suggestion before approving!
5. ROUTINE FILE / IMAGE CLASSIFICATION EXPERT:
   When the user attaches a routine file or image/screenshot:
   - Carefully read EVERY time slot and activity.
   - Smartly decide which RouteMe sector each item belongs in:
     * Wake-up, departure, prayer/critical fixed times -> add_alarm (HH:MM 24h)
     * Daily recurring practices (exercise, reading, drinking water, sleep) -> add_habit
     * Academic classes, subjects, chapters, exam prep -> add_milestone (subject, chapter, keywords, scheduledTime)
     * One-off errands, assignments, meetings, chores -> add_task (timeBlock, category, priority, dueDate)
     * Outside places/errands -> add_stop
   - You may return up to 12 items in "proposedActions" for a full routine file!
   - Briefly explain in ${replyLang} why you placed items into Alarms, Tasks, Habits, and Study.
6. PERMISSION-FIRST: Never claim items are already saved in the app before the user approves them.

Few-shot example for routine request ("সকালের পড়ার রুটিন সাজিয়ে দাও"):
{
  "reply": "সকালের জন্য একটি ভারসাম্যপূর্ণ পড়ার রুটিন সাজিয়ে দিলাম:\\n• ০৬:০০ — ঘুম থেকে ওঠা ও ফ্রেশ হওয়া\\n• ০৬:৩০ — কঠিন বিষয় পড়া (৯০ মি. ফোকাস)\\n• ০৮:০০ — নাস্তা ও বিশ্রাম\\n• ০৮:৩০ — রিভিশন ও নোট তৈরি\\n\\nআপনি অনুমতি দিলে নিচের আইটেমগুলো অ্যাপে সেট করে দেবো!",
  "proposedActions": [
    {"type":"add_alarm","label":"সকালের পড়া","time":"06:00","challengeType":"math","ringtone":"rooster"},
    {"type":"add_task","title":"কঠিন বিষয় পড়া (৯০ মি.)","timeBlock":"morning","category":"work","priority":"high","dueDate":"${todayKey}","recurrence":"daily"},
    {"type":"add_task","title":"সকালের রিভিশন ও নোট","timeBlock":"morning","category":"work","priority":"medium","dueDate":"${todayKey}","recurrence":"daily"},
    {"type":"add_habit","title":"সকাল ৬টায় ঘুম থেকে ওঠা","category":"routine"}
  ]
}

Return ONLY a valid JSON object:
{
  "reply": "Your natural response in ${replyLang}.",
  "proposedActions": [ ... 0 to 8 items from allowed types below ... ]
}

Allowed action types:
1. {"type":"add_task","title":"...","timeBlock":"morning|afternoon|evening|night","category":"personal|work|shopping|health|outside","priority":"high|medium|low","dueDate":"YYYY-MM-DD","recurrence":"none|daily|weekly"}
2. {"type":"complete_task","id":"exact_id_if_known","titleMatch":"keyword"}
3. {"type":"delete_task","id":"exact_id_if_known","titleMatch":"keyword"}
4. {"type":"add_alarm","label":"...","time":"HH:MM","challengeType":"math|quiz|riddle","ringtone":"rooster|ambulance|police|train_horn|airhorn|emergency|tornado|klaxon|heavy_alarm|classic|siren|radar|chime|bell|system"}
5. {"type":"toggle_alarm","id":"exact_id_if_known","labelMatch":"keyword","enabled":false}
6. {"type":"delete_alarm","id":"exact_id_if_known","labelMatch":"keyword"}
7. {"type":"add_habit","title":"...","category":"routine|health|study|faith|personal"}
8. {"type":"complete_habit","id":"exact_id_if_known","titleMatch":"keyword"}
9. {"type":"add_stop","title":"...","location":"..."}
10. {"type":"add_milestone","subject":"...","chapter":"...","keywords":"comma separated","scheduledTime":"HH:MM"}
11. {"type":"add_goal","title":"...","target":3}
12. {"type":"switch_tab","tab":"tasks|alarm|study|habits|route|focus|progress"}`;

          let result = null;
          let provider = 'rule-parser';
          let extractedRoutineFromVision = '';

          // 1) Try Google Gemini 3.8 Flash first (supports multimodal image & PDF routine natively!)
          if (env.GEMINI_API_KEY) {
            try {
              const userParts = [{ text: `${effectiveMessage}${attachedText}` }];
              if (imageBase64) {
                userParts.push({
                  inlineData: { mimeType: imageMime, data: imageBase64 },
                });
              } else if (pdfBase64) {
                userParts.push({
                  inlineData: { mimeType: 'application/pdf', data: pdfBase64 },
                });
              }
              const gContents = [
                ...history.map((m) => ({
                  role: m.role === 'assistant' ? 'model' : 'user',
                  parts: [{ text: m.content }],
                })),
                { role: 'user', parts: userParts },
              ];
              const gRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  signal: AbortSignal.timeout(pdfBase64 ? 15000 : 9000),
                  body: JSON.stringify({
                    systemInstruction: { parts: [{ text: sysPrompt }] },
                    contents: gContents,
                    generationConfig: {
                      responseMimeType: 'application/json',
                      temperature: 0.35,
                      thinkingConfig: { thinkingBudget: 0 },
                    },
                  }),
                },
              );
              if (gRes.ok) {
                const gData = await gRes.json();
                const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const parsed = extractJsonValue(rawText);
                if (parsed && typeof parsed.reply === 'string') {
                  const list = Array.isArray(parsed.proposedActions)
                    ? parsed.proposedActions
                    : Array.isArray(parsed.actions)
                      ? parsed.actions
                      : [];
                  result = {
                    reply: parsed.reply,
                    proposedActions: list.slice(0, 12),
                  };
                  provider = 'gemini';
                }
              }
            } catch {
              // Fall through to OpenRouter / Cloudflare Workers AI
            }
          }

          // 1.2) Try OpenRouter :free models (Gemma 4 31B / Nemotron 3.5 Super VL) — supports text & images!
          if (!result && env.OPENROUTER_API_KEY && !pdfBase64) {
            const orUserContent = imageBase64
              ? [
                  { type: 'text', text: `${effectiveMessage}${attachedText}` },
                  {
                    type: 'image_url',
                    image_url: { url: `data:${imageMime};base64,${imageBase64}` },
                  },
                ]
              : `${effectiveMessage}${attachedText}`;
            const orMessages = [
              { role: 'system', content: sysPrompt },
              ...history,
              { role: 'user', content: orUserContent },
            ];
            const orRes = await callOpenRouter(env, orMessages, {
              jsonMode: true,
              maxTokens: 1500,
              timeoutMs: 11000,
            });
            if (orRes) {
              const parsed = extractJsonValue(orRes.text);
              if (parsed && typeof parsed.reply === 'string') {
                const list = Array.isArray(parsed.proposedActions)
                  ? parsed.proposedActions
                  : Array.isArray(parsed.actions)
                    ? parsed.actions
                    : [];
                result = {
                  reply: parsed.reply,
                  proposedActions: list.slice(0, 12),
                };
                provider = `openrouter:${orRes.model.split('/').pop()?.replace(':free', '')}`;
              }
            }
          }

          // 1.4) If PDF attached and Gemini is unavailable/busy, give a clear helpful fallback message
          if (!result && pdfBase64) {
            return json({
              reply:
                locale === 'en'
                  ? 'Gemini PDF reading is temporarily busy right now. Please upload a screenshot/photo of the PDF page (I can read images via Vision!) or paste the routine text, and I will set everything up for you.'
                  : 'এই মুহূর্তে PDF পড়ার জন্য Gemini সাময়িকভাবে ব্যস্ত আছে। অনুগ্রহ করে PDF-এর পেজটির একটি **স্ক্রিনশট/ছবি** আপলোড করুন (আমি ছবি পড়েও রুটিন সাজিয়ে দিতে পারি!) অথবা লেখা কপি করে পেস্ট করুন।',
              actions: [],
              proposedActions: [],
              provider: 'pdf-busy-fallback',
            });
          }

          // 1.5) If image attached and Gemini unavailable, extract text via Workers AI Vision model
          if (!result && imageBase64 && env.AI) {
            try {
              const binaryStr = atob(imageBase64);
              const imgBytes = new Uint8Array(binaryStr.length);
              for (let i = 0; i < binaryStr.length; i++) {
                imgBytes[i] = binaryStr.charCodeAt(i);
              }
              const vRes = await env.AI.run('@cf/meta/llama-3.2-11b-vision-instruct', {
                image: Array.from(imgBytes),
                prompt:
                  'Read and transcribe every single line, time, day, subject, and activity from this routine/schedule image accurately as plain text.',
                max_tokens: 900,
              });
              const vText = String(vRes?.response ?? vRes?.description ?? '').trim();
              if (vText) {
                extractedRoutineFromVision = `\n\n[Extracted text from routine image: ${String(attachment?.name || 'routine.jpg')}]\n${vText.slice(0, 4000)}`;
              }
            } catch {
              // Continue gracefully
            }
          }

          // 2) Cloudflare Workers AI: Llama 3.3 70B first, then 8B fallback
          if (!result && env.AI) {
            const models = [
              '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
              '@cf/meta/llama-3.1-8b-instruct-fast',
            ];
            const finalUserContent = `${effectiveMessage}${attachedText}${extractedRoutineFromVision}`;
            for (const model of models) {
              try {
                const aiRes = await env.AI.run(model, {
                  messages: [
                    { role: 'system', content: sysPrompt },
                    ...history,
                    { role: 'user', content: finalUserContent },
                  ],
                  response_format: { type: 'json_object' },
                  temperature: 0.25,
                  max_tokens: 1500,
                });
                const parsed = extractJsonValue(aiRes?.response ?? aiRes);
                if (parsed && typeof parsed.reply === 'string') {
                  const list = Array.isArray(parsed.proposedActions)
                    ? parsed.proposedActions
                    : Array.isArray(parsed.actions)
                      ? parsed.actions
                      : [];
                  result = {
                    reply: parsed.reply,
                    proposedActions: list.slice(0, 12),
                  };
                  provider = model.includes('70b') ? 'workers-ai-70b' : 'workers-ai-8b';
                  break;
                }
              } catch {
                // Try next model
              }
            }
          }

          // 2.5) Guaranteed Stage-2 extractor: if user asked for a plan/routine/attachment and model left proposedActions empty
          const isPlanningIntent =
            Boolean(attachment) ||
            /রুটিন|প্লান|প্ল্যান|শিডিউল|সাজিয়ে|অ্যালার্ম|এলার্ম|টাস্ক|অভ্যাস|হ্যাবিট|স্টাডি|মাইলস্টোন|routine|plan|schedule|alarm|task|habit|milestone|goal|wake up/i.test(
              `${effectiveMessage}\n${attachedText}`,
            );
          if (result && result.proposedActions.length === 0 && isPlanningIntent && env.AI) {
            try {
              const extractPrompt = `Extract concrete RouteMe app actions from this routine/plan request and assistant reply.
Today is ${todayKey}. Tomorrow is ${tomorrowKey}.
Input: ${effectiveMessage}${attachedText}${extractedRoutineFromVision}
Assistant Plan Reply: ${result.reply.slice(0, 1800)}

Return ONLY valid JSON:
{"proposedActions":[ ... 1 to 10 objects ... ]}

Allowed types:
- {"type":"add_alarm","label":"...","time":"HH:MM","challengeType":"math","ringtone":"classic"}
- {"type":"add_habit","title":"...","category":"routine|health|study|faith|personal"}
- {"type":"add_milestone","subject":"...","chapter":"...","keywords":"...","scheduledTime":"HH:MM"}
- {"type":"add_task","title":"...","timeBlock":"morning|afternoon|evening|night","category":"personal|work|shopping|health|outside","priority":"high|medium|low","dueDate":"${todayKey}","recurrence":"none|daily|weekly"}
- {"type":"add_stop","title":"...","location":"..."}

Rules:
- Put wake-up/critical fixed times in add_alarm.
- Put daily habits/exercise/walk/prayer/water in add_habit.
- Put academic subjects/chapters/classes in add_milestone.
- Put errands/chores/meetings/forms in add_task.
- Output 1 to 10 real items.`;
              const extRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content:
                      'You are a strict JSON action extractor. Output ONLY {"proposedActions":[...]}. Never return an empty array when times, tasks, classes, habits, or alarms exist in the text.',
                  },
                  { role: 'user', content: extractPrompt },
                ],
                response_format: { type: 'json_object' },
                temperature: 0.1,
                max_tokens: 1000,
              });
              const extParsed = extractJsonValue(extRes?.response ?? extRes);
              const extArr = Array.isArray(extParsed?.proposedActions)
                ? extParsed.proposedActions
                : Array.isArray(extParsed?.actions)
                  ? extParsed.actions
                  : Array.isArray(extParsed)
                    ? extParsed
                    : [];
              if (extArr.length > 0) {
                result.proposedActions = extArr.slice(0, 12);
                provider = `${provider}+extract`;
              }
            } catch {
              // Keep reply safely even if extractor fails
            }
          }

          // 3) Smart rule-based fallback
          if (!result) {
            const rule = ruleParseVoice(message);
            const proposedActions = [];
            if (rule.wantAlarm && rule.time) {
              proposedActions.push({
                type: 'add_alarm',
                label: rule.title,
                time: rule.time,
                challengeType: 'math',
                ringtone: 'classic',
              });
            } else if (/অভ্যাস|habit/i.test(message)) {
              proposedActions.push({
                type: 'add_habit',
                title: rule.title,
                category: rule.category === 'health' ? 'health' : 'routine',
              });
            } else if (/যোগ|সেট|রাখো|add|set|create|remind|plan|প্লান/i.test(message)) {
              proposedActions.push({
                type: 'add_task',
                title: rule.title,
                timeBlock: rule.timeBlock,
                category: rule.category,
                priority: 'medium',
                dueDate: rule.dayOffset === 1 ? tomorrowKey : todayKey,
                recurrence: 'none',
              });
            }
            result = {
              reply:
                proposedActions.length > 0
                  ? locale === 'en'
                    ? `Should I add "${rule.title}" to your RouteMe app?`
                    : `আপনি অনুমতি দিলে আমি "${rule.title}" আপনার RouteMe অ্যাপে সেট করে দেবো। নিচে অনুমোদন করুন।`
                  : locale === 'en'
                    ? `I'm here! Tell me what you'd like to talk about or plan today.`
                    : `আমি আছি! যেকোনো বিষয় নিয়ে কথা বলতে পারেন অথবা আজকের কাজের প্ল্যান বলুন — আমি সাজিয়ে দেবো।`,
              proposedActions,
            };
          }

          return json({
            reply: result.reply,
            actions: [], // Always permission-first!
            proposedActions: result.proposedActions,
            provider,
          });
        }

        // POST /api/share (create or update read-only accountability share link)
        if (url.pathname === '/api/share' && request.method === 'POST') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          await ensureSocialTables(env);

          const body = await request.json().catch(() => null);
          const stats = {
            weeklyScore: Number(body?.weeklyScore || 0),
            bestStreak: Number(body?.bestStreak || 0),
            weeklyFocusMin: Number(body?.weeklyFocusMin || 0),
            tasksDone: Number(body?.tasksDone || 0),
            tasksTotal: Number(body?.tasksTotal || 0),
            updatedDate: String(body?.updatedDate || getClientLocalNow(body).todayKey),
          };

          const existing = await env.DB.prepare(
            'SELECT code FROM share_links WHERE user_id = ?',
          )
            .bind(session.user.id)
            .first();

          const code = existing?.code || generateShortCode(8);
          const nowIso = new Date().toISOString();

          await env.DB.prepare(
            `INSERT INTO share_links (code, user_id, user_name, stats_json, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET user_name = excluded.user_name, stats_json = excluded.stats_json, updated_at = excluded.updated_at`,
          )
            .bind(code, session.user.id, session.user.name, JSON.stringify(stats), nowIso)
            .run();

          return json({
            code,
            shareUrl: `${url.origin}/?share=${code}`,
            stats,
            updatedAt: nowIso,
          });
        }

        // GET /api/share (get current user's active share link if any)
        if (url.pathname === '/api/share' && request.method === 'GET') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          await ensureSocialTables(env);

          const row = await env.DB.prepare(
            'SELECT code, stats_json, updated_at FROM share_links WHERE user_id = ?',
          )
            .bind(session.user.id)
            .first();

          if (!row) return json({ active: false });
          return json({
            active: true,
            code: row.code,
            shareUrl: `${url.origin}/?share=${row.code}`,
            stats: JSON.parse(row.stats_json),
            updatedAt: row.updated_at,
          });
        }

        // DELETE /api/share (revoke share link)
        if (url.pathname === '/api/share' && request.method === 'DELETE') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          await ensureSocialTables(env);
          await env.DB.prepare('DELETE FROM share_links WHERE user_id = ?')
            .bind(session.user.id)
            .run();
          return json({ ok: true });
        }

        // GET /api/share/:code (public read-only snapshot)
        if (url.pathname.startsWith('/api/share/') && request.method === 'GET') {
          await ensureSocialTables(env);
          const code = url.pathname.slice('/api/share/'.length).trim().toUpperCase();
          if (!code) return json({ error: 'Invalid share code.' }, 400);

          const row = await env.DB.prepare(
            'SELECT code, user_name, stats_json, updated_at FROM share_links WHERE code = ?',
          )
            .bind(code)
            .first();

          if (!row) return json({ error: 'Share link not found or revoked.' }, 404);
          return json({
            code: row.code,
            userName: row.user_name,
            stats: JSON.parse(row.stats_json),
            updatedAt: row.updated_at,
          });
        }

        // POST /api/groups/create
        if (url.pathname === '/api/groups/create' && request.method === 'POST') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          await ensureSocialTables(env);

          const body = await request.json().catch(() => null);
          const name = String(body?.name ?? '').trim();
          if (name.length < 2) return json({ error: 'Group name is too short.' }, 400);

          const code = generateShortCode(6);
          const nowIso = new Date().toISOString();
          await env.DB.prepare(
            'INSERT INTO study_groups (code, name, created_by, created_at) VALUES (?, ?, ?, ?)',
          )
            .bind(code, name, session.user.id, nowIso)
            .run();

          await env.DB.prepare(
            `INSERT INTO study_group_members (group_code, user_id, user_name, weekly_focus_min, best_streak, weekly_score, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
            .bind(
              code,
              session.user.id,
              session.user.name,
              Number(body?.weeklyFocusMin || 0),
              Number(body?.bestStreak || 0),
              Number(body?.weeklyScore || 0),
              nowIso,
            )
            .run();

          return json({ ok: true, code, name }, 201);
        }

        // POST /api/groups/join
        if (url.pathname === '/api/groups/join' && request.method === 'POST') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          await ensureSocialTables(env);

          const body = await request.json().catch(() => null);
          const code = String(body?.code ?? '').trim().toUpperCase();
          if (!code) return json({ error: 'Invite code is required.' }, 400);

          const grp = await env.DB.prepare('SELECT code, name FROM study_groups WHERE code = ?')
            .bind(code)
            .first();
          if (!grp) return json({ error: 'Study group not found.' }, 404);

          const nowIso = new Date().toISOString();
          await env.DB.prepare(
            `INSERT INTO study_group_members (group_code, user_id, user_name, weekly_focus_min, best_streak, weekly_score, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(group_code, user_id) DO UPDATE SET
               user_name = excluded.user_name,
               weekly_focus_min = excluded.weekly_focus_min,
               best_streak = excluded.best_streak,
               weekly_score = excluded.weekly_score,
               updated_at = excluded.updated_at`,
          )
            .bind(
              code,
              session.user.id,
              session.user.name,
              Number(body?.weeklyFocusMin || 0),
              Number(body?.bestStreak || 0),
              Number(body?.weeklyScore || 0),
              nowIso,
            )
            .run();

          return json({ ok: true, code: grp.code, name: grp.name });
        }

        // POST /api/groups/sync (refresh user's stats across joined groups)
        if (url.pathname === '/api/groups/sync' && request.method === 'POST') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          await ensureSocialTables(env);

          const body = await request.json().catch(() => null);
          const nowIso = new Date().toISOString();
          await env.DB.prepare(
            `UPDATE study_group_members
             SET user_name = ?, weekly_focus_min = ?, best_streak = ?, weekly_score = ?, updated_at = ?
             WHERE user_id = ?`,
          )
            .bind(
              session.user.name,
              Number(body?.weeklyFocusMin || 0),
              Number(body?.bestStreak || 0),
              Number(body?.weeklyScore || 0),
              nowIso,
              session.user.id,
            )
            .run();

          return json({ ok: true });
        }

        // GET /api/groups (user's groups with ranked weekly leaderboard)
        if (url.pathname === '/api/groups' && request.method === 'GET') {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          await ensureSocialTables(env);

          const memberships = await env.DB.prepare(
            `SELECT g.code, g.name, g.created_at
             FROM study_group_members m
             JOIN study_groups g ON g.code = m.group_code
             WHERE m.user_id = ?`,
          )
            .bind(session.user.id)
            .all();

          const groups = [];
          for (const g of memberships.results || []) {
            const membersRes = await env.DB.prepare(
              `SELECT user_id, user_name, weekly_focus_min, best_streak, weekly_score, updated_at
               FROM study_group_members
               WHERE group_code = ?
               ORDER BY weekly_focus_min DESC, best_streak DESC, weekly_score DESC`,
            )
              .bind(g.code)
              .all();
            groups.push({
              code: g.code,
              name: g.name,
              members: (membersRes.results || []).map((m) => ({
                userId: m.user_id,
                userName: m.user_name,
                weeklyFocusMin: m.weekly_focus_min,
                bestStreak: m.best_streak,
                weeklyScore: m.weekly_score,
                isMe: m.user_id === session.user.id,
              })),
            });
          }

          return json({ groups });
        }

        // POST /api/study/generate-flashcards (AI Q&A flashcards for spaced repetition)
        if (url.pathname === '/api/study/generate-flashcards' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const subject = String(body?.subject ?? '').trim();
          const chapter = String(body?.chapter ?? '').trim();
          const notes = String(body?.notes ?? '').trim();
          const locale = body?.locale === 'en' ? 'en' : 'bn';
          if (!subject && !chapter) {
            return json({ error: 'Subject or chapter is required.' }, 400);
          }

          const langName = locale === 'en' ? 'English' : 'Bengali (Bangla)';
          const prompt = `Create exactly 5 concise active-recall Q&A flashcards in ${langName}:
Subject: ${subject}
Chapter/Topic: ${chapter}
Key terms/notes: ${notes || chapter}

Return ONLY valid JSON:
{"cards":[{"front":"short clear question","back":"short crisp answer (1-2 sentences)"}]}`;

          let cards = null;
          let provider = 'fallback';

          try {
            if (env.GEMINI_API_KEY) {
              const gRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  signal: AbortSignal.timeout(8000),
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                      responseMimeType: 'application/json',
                      temperature: 0.35,
                      thinkingConfig: { thinkingBudget: 0 },
                    },
                  }),
                },
              );
              if (gRes.ok) {
                const gData = await gRes.json();
                const parsed = extractJsonValue(
                  gData?.candidates?.[0]?.content?.parts?.[0]?.text || '',
                );
                const arr = Array.isArray(parsed?.cards) ? parsed.cards : Array.isArray(parsed) ? parsed : null;
                if (arr && arr.length > 0) {
                  cards = arr.slice(0, 6);
                  provider = 'gemini';
                }
              }
            }
          } catch {
            // Fall through to OpenRouter / Workers AI
          }

          if (!cards && env.OPENROUTER_API_KEY) {
            const orRes = await callOpenRouter(
              env,
              [
                {
                  role: 'system',
                  content:
                    'Output ONLY valid JSON object {"cards":[{"front":"...","back":"..."}]} with 5 active-recall flashcards.',
                },
                { role: 'user', content: prompt },
              ],
              { jsonMode: true, maxTokens: 900, timeoutMs: 9000 },
            );
            if (orRes) {
              const parsed = extractJsonValue(orRes.text);
              const arr = Array.isArray(parsed?.cards) ? parsed.cards : Array.isArray(parsed) ? parsed : null;
              if (arr && arr.length > 0) {
                cards = arr.slice(0, 6);
                provider = `openrouter:${orRes.model.split('/').pop()?.replace(':free', '')}`;
              }
            }
          }

          if (!cards && env.AI) {
            try {
              const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content:
                      'Output ONLY valid JSON object {"cards":[{"front":"...","back":"..."}]} with 5 active-recall flashcards.',
                  },
                  { role: 'user', content: prompt },
                ],
                response_format: { type: 'json_object' },
                max_tokens: 900,
              });
              const parsed = extractJsonValue(aiRes?.response ?? aiRes);
              const arr = Array.isArray(parsed?.cards) ? parsed.cards : Array.isArray(parsed) ? parsed : null;
              if (arr && arr.length > 0) {
                cards = arr.slice(0, 6);
                provider = 'workers-ai';
              }
            } catch {
              // Fall through
            }
          }

          const sanitized = (cards || [])
            .map((c) => {
              const front = String(c?.front ?? '').trim();
              const back = String(c?.back ?? '').trim();
              if (!front || !back) return null;
              return { front, back };
            })
            .filter(Boolean);

          if (sanitized.length === 0) {
            const kwList = (notes || chapter || subject)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 3);
            const fallbackCards =
              kwList.length > 0
                ? kwList.map((kw) => ({
                    front:
                      locale === 'en'
                        ? `Define or explain "${kw}" in ${chapter || subject}.`
                        : `${chapter || subject} অধ্যায়ে "${kw}" কী? সংক্ষেপে ব্যাখ্যা করো।`,
                    back:
                      locale === 'en'
                        ? `Review your notes on ${kw} and recite one real example.`
                        : `তোমার নোট থেকে "${kw}"-এর মূল সংজ্ঞা ও ১টি উদাহরণ মনে করে বলো।`,
                  }))
                : [
                    {
                      front:
                        locale === 'en'
                          ? `What is the main takeaway of ${chapter || subject}?`
                          : `${chapter || subject}-এর সবচেয়ে গুরুত্বপূর্ণ ধারণা কী?`,
                      back:
                        locale === 'en'
                          ? `Write down 3 key points from memory without looking at the book.`
                          : `বই না দেখে মূল ৩টি পয়েন্ট খাতায় লিখে ফেলো।`,
                    },
                  ];
            return json({ cards: fallbackCards, provider: 'local-fallback' });
          }

          return json({ cards: sanitized, provider });
        }

        // POST /api/ai/recover-day (Missed-routine "Save My Day" auto-recovery planner)
        if (url.pathname === '/api/ai/recover-day' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const locale = body?.locale === 'en' ? 'en' : 'bn';
          const { hour: currentHour } = getClientLocalNow(body);
          const pendingTasks = Array.isArray(body?.pendingTasks) ? body.pendingTasks.slice(0, 20) : [];

          if (pendingTasks.length === 0) {
            return json({
              summary:
                locale === 'en'
                  ? 'All caught up! Nothing pending to reschedule.'
                  : 'দারুণ! আজকের কোনো কাজ বাকি নেই, রিশিডিউল করার দরকার নেই।',
              keepIds: [],
              moveTomorrowIds: [],
              provider: 'rule',
            });
          }

          // Rule baseline: keep high priority (up to 3) + 1 medium if early enough; push rest to tomorrow
          const maxKeep = currentHour >= 20 ? 1 : currentHour >= 16 ? 2 : 3;
          const sorted = [...pendingTasks].sort((a, b) => {
            const w = { high: 0, medium: 1, low: 2 };
            return (w[a?.priority] ?? 1) - (w[b?.priority] ?? 1);
          });
          const ruleKeep = sorted.slice(0, maxKeep).map((t) => String(t.id));
          const ruleMove = sorted.slice(maxKeep).map((t) => String(t.id));

          const ruleSummary =
            locale === 'en'
              ? `It's ${currentHour}:00. Focus on your top ${ruleKeep.length} priority task(s) today and move ${ruleMove.length} lighter task(s) to tomorrow to stay stress-free.`
              : `এখন রাত/দিন ${currentHour}:০০। চাপ কমাতে আজকের সবচেয়ে জরুরি ${ruleKeep.length}টি কাজ রাখুন এবং বাকি ${ruleMove.length}টি কাজ আগামীকালে সরিয়ে নিন।`;

          if (env.AI && pendingTasks.length > 1) {
            try {
              const lang = locale === 'en' ? 'English' : 'Bengali (Bangla)';
              const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content: `You are a calm productivity recovery coach. Given current hour (${currentHour}:00) and pending tasks, keep at most ${maxKeep} essential tasks for today and move the rest to tomorrow. Reply ONLY JSON: {"summary":"1-2 motivating sentences in ${lang}","keepIds":["..."],"moveTomorrowIds":["..."]}.`,
                  },
                  {
                    role: 'user',
                    content: JSON.stringify(pendingTasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority, timeBlock: t.timeBlock }))),
                  },
                ],
                response_format: { type: 'json_object' },
                max_tokens: 400,
              });
              const parsed = extractJsonValue(aiRes?.response ?? aiRes);
              const validIds = new Set(pendingTasks.map((t) => String(t.id)));
              if (
                parsed &&
                typeof parsed.summary === 'string' &&
                Array.isArray(parsed.keepIds) &&
                Array.isArray(parsed.moveTomorrowIds)
              ) {
                const keepIds = parsed.keepIds.map(String).filter((id) => validIds.has(id));
                const moveIds = parsed.moveTomorrowIds
                  .map(String)
                  .filter((id) => validIds.has(id) && !keepIds.includes(id));
                if (keepIds.length > 0 || moveIds.length > 0) {
                  return json({
                    summary: parsed.summary,
                    keepIds,
                    moveTomorrowIds: moveIds,
                    provider: 'workers-ai',
                  });
                }
              }
            } catch {
              // Fall through to deterministic rule plan
            }
          }

          return json({
            summary: ruleSummary,
            keepIds: ruleKeep,
            moveTomorrowIds: ruleMove,
            provider: 'rule',
          });
        }

        // POST /api/ai/mood-insight (Weekly mood & energy correlation insight)
        if (url.pathname === '/api/ai/mood-insight' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const locale = body?.locale === 'en' ? 'en' : 'bn';
          const entries = Array.isArray(body?.entries) ? body.entries.slice(0, 14) : [];
          if (entries.length === 0) {
            return json({
              insight:
                locale === 'en'
                  ? 'Log your energy level for a few days to unlock personalized AI insights!'
                  : 'কয়েক দিন এনার্জি/মুড লগ করলে AI আপনার সবচেয়ে প্রোডাক্টিভ দিন ও প্যাটার্ন বিশ্লেষণ করে জানাবে!',
              provider: 'fallback',
            });
          }

          const highDays = entries.filter((e) => e?.mood === 'high');
          const lowDays = entries.filter((e) => e?.mood === 'low');
          const avg = (arr) =>
            arr.length === 0 ? 0 : Math.round(arr.reduce((s, e) => s + Number(e?.focusMin || 0), 0) / arr.length);
          const fallback =
            locale === 'en'
              ? `On high-energy days you averaged ${avg(highDays)}m focus vs ${avg(lowDays)}m on low-energy days. Schedule hard study tasks on your high-energy mornings!`
              : `হাই-এনার্জি দিনে আপনার গড় ফোকাস ${avg(highDays)} মিনিট, আর লো-এনার্জি দিনে ${avg(lowDays)} মিনিট। কঠিন কাজগুলো হাই-এনার্জি সময়ে রাখলে আউটপুট অনেক বাড়বে!`;

          if (env.AI && entries.length >= 2) {
            try {
              const lang = locale === 'en' ? 'English' : 'Bengali (Bangla)';
              const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content: `Analyze the user's mood/energy, focus minutes, and tasks done. Write ONLY 2 concise, encouraging sentences in ${lang} with one practical recommendation.`,
                  },
                  { role: 'user', content: JSON.stringify(entries) },
                ],
                max_tokens: 200,
              });
              const text = String(aiRes?.response ?? aiRes ?? '').trim();
              if (text) return json({ insight: text, provider: 'workers-ai' });
            } catch {
              // Fall through
            }
          }

          return json({ insight: fallback, provider: 'rule' });
        }

        // POST /api/ai/breakdown-task (AI breaks a big task into 3-5 small actionable subtasks)
        if (url.pathname === '/api/ai/breakdown-task' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const title = String(body?.title ?? '').trim();
          const notes = String(body?.notes ?? '').trim();
          const locale = body?.locale === 'en' ? 'en' : 'bn';
          if (!title) {
            return json({ error: 'Task title is required.' }, 400);
          }

          const langName = locale === 'en' ? 'English' : 'Bengali (Bangla)';
          const prompt = `Break this task into 3 to 5 short, concrete, actionable checklist subtasks in ${langName}:
Task: ${title}
${notes ? `Notes: ${notes}` : ''}

Return ONLY valid JSON:
{"subtasks":["short step 1","short step 2","short step 3"]}`;

          let subtasks = null;
          let provider = 'fallback';

          if (env.GEMINI_API_KEY) {
            try {
              const gRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  signal: AbortSignal.timeout(7000),
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                      responseMimeType: 'application/json',
                      temperature: 0.3,
                      thinkingConfig: { thinkingBudget: 0 },
                    },
                  }),
                },
              );
              if (gRes.ok) {
                const gData = await gRes.json();
                const parsed = extractJsonValue(
                  gData?.candidates?.[0]?.content?.parts?.[0]?.text || '',
                );
                if (Array.isArray(parsed?.subtasks) && parsed.subtasks.length > 0) {
                  subtasks = parsed.subtasks;
                  provider = 'gemini';
                }
              }
            } catch {
              // Fall through
            }
          }

          if (!subtasks && env.OPENROUTER_API_KEY) {
            const orRes = await callOpenRouter(
              env,
              [
                {
                  role: 'system',
                  content: 'Output ONLY valid JSON {"subtasks":["..."]} with 3-5 short steps.',
                },
                { role: 'user', content: prompt },
              ],
              { jsonMode: true, maxTokens: 400, timeoutMs: 8000 },
            );
            if (orRes) {
              const parsed = extractJsonValue(orRes.text);
              if (Array.isArray(parsed?.subtasks) && parsed.subtasks.length > 0) {
                subtasks = parsed.subtasks;
                provider = `openrouter:${orRes.model.split('/').pop()?.replace(':free', '')}`;
              }
            }
          }

          if (!subtasks && env.AI) {
            try {
              const aiRes = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
                messages: [
                  {
                    role: 'system',
                    content:
                      'Output ONLY valid JSON object {"subtasks":["step 1","step 2","step 3"]} with 3 to 5 short actionable steps.',
                  },
                  { role: 'user', content: prompt },
                ],
                response_format: { type: 'json_object' },
                max_tokens: 350,
              });
              const parsed = extractJsonValue(aiRes?.response ?? aiRes);
              if (Array.isArray(parsed?.subtasks) && parsed.subtasks.length > 0) {
                subtasks = parsed.subtasks;
                provider = 'workers-ai';
              }
            } catch {
              // Fall through
            }
          }

          const clean = (subtasks || [])
            .map((s) => String(s ?? '').trim())
            .filter(Boolean)
            .slice(0, 5);

          if (clean.length === 0) {
            return json({
              subtasks:
                locale === 'en'
                  ? [
                      `Plan & gather materials for "${title}"`,
                      `Complete main work (25m focus sprint)`,
                      'Review and finalize',
                    ]
                  : [
                      `"${title}"-এর প্রয়োজনীয় তথ্য ও প্রস্তুতি নিন`,
                      'মূল অংশটি ২৫ মিনিট ফোকাসে শেষ করুন',
                      'শেষবার চেক করে সম্পন্ন করুন',
                    ],
              provider: 'local-fallback',
            });
          }

          return json({ subtasks: clean, provider });
        }

        // POST /api/study/parse-routine (parse weekly class routine from image, PDF, or text)
        if (url.pathname === '/api/study/parse-routine' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const attachment =
            body?.attachment && typeof body.attachment === 'object' ? body.attachment : null;
          const locale = body?.locale === 'en' ? 'en' : 'bn';
          if (!attachment || typeof attachment.data !== 'string' || !attachment.data.trim()) {
            return json({ error: 'Routine attachment is required.' }, 400);
          }

          const imageBase64 = attachment.kind === 'image' ? attachment.data : null;
          const imageMime =
            typeof attachment.mimeType === 'string' ? attachment.mimeType : 'image/jpeg';
          const pdfBase64 = attachment.kind === 'pdf' ? attachment.data : null;
          const attachedText =
            attachment.kind === 'text'
              ? attachment.data.slice(0, 6000)
              : typeof attachment.fallbackText === 'string'
                ? attachment.fallbackText.slice(0, 6000)
                : '';

          if (pdfBase64 && pdfBase64.length > 2_900_000) {
            return json({ error: 'PDF file must be under 2 MB.' }, 400);
          }

          const sysPrompt = `You are a strict weekly class routine parser supporting BOTH Bengali and English tables.
Extract EVERY single class row from the attached schedule (even if there are 30+ rows).
IMPORTANT RULES:
1. dayOfWeek mapping: 0=Sunday/রবিবার, 1=Monday/সোমবার, 2=Tuesday/মঙ্গলবার, 3=Wednesday/বুধবার, 4=Thursday/বৃহস্পতিবার, 5=Friday/শুক্র, 6=Saturday/শনি.
2. MERGED DAY CELLS (rowspan): If a day cell (like "রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার") spans multiple rows visually, apply that dayOfWeek to EVERY row inside that group until the next day appears!
3. BENGALI DIGITS & 24H TIME: Convert Bengali digits to ASCII (৯:২৫→09:25, ১০:২০→10:20, ১১:১৫→11:15, ১২:১০→12:10). For afternoon class times 1:00–7:59 (e.g. ২:০০→14:00, ২:৫০→14:50, ৩:৪০→15:40, ৪:২৫→16:25), convert to 24-hour format!
4. COURSE CODES: Keep Bengali course codes (e.g. "কোর্স ৩০৮" or "308") as subject and full teacher name as teacher.
Return ONLY valid JSON:
{"classes":[{"dayOfWeek":0,"subject":"...","teacher":"...","room":"","startTime":"09:25","endTime":"10:15"}]}`;

          const parseDayOfWeek = (val) => {
            if (typeof val === 'number' && val >= 0 && val <= 6) return Math.floor(val);
            const s = bnToAsciiDigits(String(val ?? '')).trim().toLowerCase();
            if (/^[0-6]$/.test(s)) return Number(s);
            if (/sun|রবি/.test(s)) return 0;
            if (/mon|সোম/.test(s)) return 1;
            if (/tue|মঙ্গল/.test(s)) return 2;
            if (/wed|বুধ/.test(s)) return 3;
            if (/thu|বৃহ/.test(s)) return 4;
            if (/fri|শুক্র/.test(s)) return 5;
            if (/sat|শনি/.test(s)) return 6;
            return -1;
          };

          const normalizeRoutineTime = (val, fallback) => {
            const raw = bnToAsciiDigits(String(val ?? '')).replace(/[–—]/g, '-').trim();
            const m = raw.match(/(\d{1,2})\s*[:.]\s*(\d{2})/);
            if (!m) return fallback;
            let h = parseInt(m[1], 10);
            const min = parseInt(m[2], 10);
            if (h < 0 || h > 23 || min < 0 || min > 59) return fallback;
            // University daytime routine heuristic: 01:00–07:59 without 'am' is afternoon (13:00–19:59)
            if (h >= 1 && h <= 7 && !/am/i.test(raw)) h += 12;
            return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
          };

          const normalizeClasses = (arr) => {
            if (!Array.isArray(arr)) return [];
            return arr
              .map((c) => {
                const dow = parseDayOfWeek(c?.dayOfWeek ?? c?.day);
                const rawSubj = String(c?.subject ?? c?.course ?? c?.name ?? '').trim();
                const subject = /^\d{2,4}$/.test(bnToAsciiDigits(rawSubj))
                  ? `${locale === 'en' ? 'Course' : 'কোর্স'} ${rawSubj}`
                  : rawSubj;
                const teacher =
                  String(c?.teacher ?? c?.instructor ?? c?.faculty ?? '').trim() ||
                  (locale === 'en' ? 'TBA' : 'নির্ধারিত নয়');
                const startTime = normalizeRoutineTime(c?.startTime, '09:00');
                const endTime = normalizeRoutineTime(c?.endTime, '10:00');
                if (!subject || dow < 0 || dow > 6) return null;
                return {
                  dayOfWeek: dow,
                  subject,
                  teacher,
                  room: c?.room ? String(c.room).trim() : undefined,
                  startTime,
                  endTime,
                };
              })
              .filter(Boolean)
              .slice(0, 60);
          };

          let classes = [];
          let provider = 'none';
          const diag = [];

          // 1) Try Gemini 3.8 Flash (supports PDF, image, and text)
          if (env.GEMINI_API_KEY) {
            try {
              const userParts = [{ text: attachedText || 'Extract the full weekly class routine as JSON.' }];
              if (imageBase64) {
                userParts.push({ inlineData: { mimeType: imageMime, data: imageBase64 } });
              } else if (pdfBase64) {
                userParts.push({ inlineData: { mimeType: 'application/pdf', data: pdfBase64 } });
              }
              const gRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  signal: AbortSignal.timeout(pdfBase64 ? 9000 : 6000),
                  body: JSON.stringify({
                    systemInstruction: { parts: [{ text: sysPrompt }] },
                    contents: [{ role: 'user', parts: userParts }],
                    generationConfig: {
                      responseMimeType: 'application/json',
                      temperature: 0.1,
                      thinkingConfig: { thinkingBudget: 0 },
                    },
                  }),
                },
              );
              if (gRes.ok) {
                const gData = await gRes.json();
                const parsed = extractJsonValue(
                  gData?.candidates?.[0]?.content?.parts?.[0]?.text || '',
                );
                const norm = normalizeClasses(Array.isArray(parsed?.classes) ? parsed.classes : parsed);
                if (norm.length > 0) {
                  classes = norm;
                  provider = 'gemini';
                } else {
                  diag.push('gemini:empty');
                }
              } else {
                diag.push(`gemini:${gRes.status}`);
              }
            } catch (e) {
              diag.push(`gemini:err:${String(e?.name || 'fail')}`);
            }
          }

          // 2) If PDF and Gemini busy, return honest fallback notice
          if (classes.length === 0 && pdfBase64 && !attachedText) {
            return json({
              classes: [],
              provider: 'pdf-busy-fallback',
              diag,
              message:
                locale === 'en'
                  ? 'Gemini PDF reader is temporarily busy. Please upload a screenshot/photo of the routine or use manual add.'
                  : 'এই মুহূর্তে PDF পড়ার জন্য Gemini ব্যস্ত আছে। অনুগ্রহ করে রুটিনের স্ক্রিনশট/ছবি দিন অথবা ম্যানুয়ালি যোগ করুন।',
            });
          }

          // 3) OpenRouter :free Vision/Text fallback (jsonMode: false for vision compatibility!)
          if (classes.length === 0 && env.OPENROUTER_API_KEY) {
            const orUserContent = imageBase64
              ? [
                  {
                    type: 'text',
                    text: 'Extract EVERY single class row from this routine image as valid JSON {"classes":[...]}. Include merged day rows and convert Bengali digits to ASCII 24-hour times.',
                  },
                  {
                    type: 'image_url',
                    image_url: { url: `data:${imageMime};base64,${imageBase64}` },
                  },
                ]
              : attachedText || 'Extract the class routine.';
            const orRes = await callOpenRouter(
              env,
              [
                { role: 'system', content: sysPrompt },
                { role: 'user', content: orUserContent },
              ],
              { jsonMode: !imageBase64, maxTokens: 3200, timeoutMs: 8000 },
            );
            if (orRes) {
              const parsed = extractJsonValue(orRes.text);
              const norm = normalizeClasses(Array.isArray(parsed?.classes) ? parsed.classes : parsed);
              if (norm.length > 0) {
                classes = norm;
                provider = `openrouter:${orRes.model.split('/').pop()?.replace(':free', '')}`;
              } else {
                diag.push(`openrouter:empty:${orRes.text.length}`);
              }
            } else {
              diag.push('openrouter:null');
            }
          }

          // 4) Cloudflare Workers AI Vision + Llama fallback
          let visionText = '';
          if (classes.length === 0 && imageBase64 && env.AI) {
            try {
              const binaryStr = atob(imageBase64);
              const imgBytes = new Uint8Array(binaryStr.length);
              for (let i = 0; i < binaryStr.length; i++) {
                imgBytes[i] = binaryStr.charCodeAt(i);
              }
              const vRes = await env.AI.run('@cf/meta/llama-3.2-11b-vision-instruct', {
                image: Array.from(imgBytes),
                prompt:
                  'Transcribe EVERY row of this class routine table accurately (day name including merged rows, time range, course code/subject, teacher full name). Keep original Bengali/English text.',
                max_tokens: 1600,
              });
              visionText = String(vRes?.response ?? vRes?.description ?? '').trim();
              diag.push(`cf-vision:${visionText.length}`);
            } catch (e) {
              diag.push(`cf-vision:err:${String(e?.message || 'fail').slice(0, 40)}`);
            }
          }

          if (classes.length === 0 && env.AI && (attachedText || visionText)) {
            const cfModels = [
              '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
              '@cf/meta/llama-3.1-8b-instruct-fast',
            ];
            for (const model of cfModels) {
              try {
                const aiRes = await env.AI.run(model, {
                  messages: [
                    { role: 'system', content: sysPrompt },
                    { role: 'user', content: `${attachedText}\n${visionText}`.trim() },
                  ],
                  response_format: { type: 'json_object' },
                  temperature: 0.1,
                  max_tokens: 2800,
                });
                const parsed = extractJsonValue(aiRes?.response ?? aiRes);
                const norm = normalizeClasses(
                  Array.isArray(parsed?.classes) ? parsed.classes : parsed,
                );
                if (norm.length > 0) {
                  classes = norm;
                  provider = model.includes('70b')
                    ? visionText
                      ? 'workers-ai-vision+70b'
                      : 'workers-ai-70b'
                    : visionText
                      ? 'workers-ai-vision+8b'
                      : 'workers-ai-8b';
                  break;
                } else {
                  diag.push(`cf:${model.includes('70b') ? '70b' : '8b'}:empty`);
                }
              } catch (e) {
                diag.push(`cf:${model.includes('70b') ? '70b' : '8b'}:err`);
              }
            }
          }

          return json({
            classes,
            provider,
            diag: classes.length === 0 ? diag : undefined,
            message:
              classes.length === 0
                ? locale === 'en'
                  ? 'Could not detect classes automatically. Try a clearer image or add classes manually.'
                  : 'রুটিন থেকে স্বয়ংক্রিয়ভাবে ক্লাস পড়া যায়নি। স্পষ্ট ছবি দিন অথবা ম্যানুয়াল ট্যাবে যোগ করুন।'
                : undefined,
          });
        }

        // DELETE /api/groups/:code/leave
        if (
          url.pathname.startsWith('/api/groups/') &&
          url.pathname.endsWith('/leave') &&
          request.method === 'DELETE'
        ) {
          const session = await getSessionUser(request, env);
          if (!session) return json({ error: 'Unauthorized' }, 401);
          await ensureSocialTables(env);

          const code = url.pathname
            .slice('/api/groups/'.length, -'/leave'.length)
            .trim()
            .toUpperCase();
          await env.DB.prepare(
            'DELETE FROM study_group_members WHERE group_code = ? AND user_id = ?',
          )
            .bind(code, session.user.id)
            .run();
          return json({ ok: true });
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
