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
            versionCode: 9,
            versionName: '1.8',
            downloadUrl:
              'https://github.com/shiblu17/RouteMe/releases/latest/download/RouteMe.apk',
            webHash: ota?.webHash || null,
            webBundleSize: ota?.size || null,
            webBundleUrl: ota?.webHash ? `${origin}/ota/bundle.zip?v=${ota.webHash}` : null,
            notes: {
              bn: 'সব বাগ ফিক্স (v1.8): নেটিভ অ্যালার্ম repeatDays/Gradual/BootReceiver, অ্যালার্ম এডিট, রুট স্টপ রিঅর্ডার, রিভিশন তারিখ, কুইজ হিন্ট মাস্কিং ও ফোকাস ডিস্ট্র্যাকশন সেভ।',
              en: 'Full bugfix release (v1.8): native repeatDays/Gradual/BootReceiver, Edit Alarm, date-scoped Route reorder, revision dueDates, masked quiz hints & focus distraction logging.',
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

        return json({ error: 'Not found' }, 404);
      } catch (err) {
        return json({ error: 'Server error', detail: String(err?.message ?? err) }, 500);
      }
    }

    // Serve static frontend assets
    return env.ASSETS.fetch(request);
  },
};
