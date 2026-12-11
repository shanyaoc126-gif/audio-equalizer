const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function requestPath(request) {
  try { return new URL(request.url).pathname.slice(0, 300); } catch { return ""; }
}

function visitorKey(request) {
  const qaKey = request.headers.get("x-shipsite-qa-visit");
  return (qaKey || request.headers.get("cf-connecting-ip") || "local").slice(0, 160);
}

async function readJson(request, maxBytes) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > maxBytes) return { error: "too_large", status: 413 };
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) return { error: "too_large", status: 413 };
    return { value: JSON.parse(text || "{}") };
  } catch {
    return { error: "invalid_json", status: 400 };
  }
}

function cleanProps(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result = {};
  for (const [rawKey, rawValue] of Object.entries(value).slice(0, 24)) {
    const key = rawKey.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 64);
    if (!key) continue;
    if (typeof rawValue === "number" && Number.isFinite(rawValue)) result[key] = rawValue;
    else if (typeof rawValue === "boolean") result[key] = rawValue;
    else if (typeof rawValue === "string" && rawValue.length <= 160 && !EMAIL_RE.test(rawValue)) result[key] = rawValue;
  }
  return result;
}

// The API's own schema, identical to migrations/0001-0003. Migrations cover a
// database deployed by hand; a fresh one (a clean local environment, a new
// binding) reaches this route before any migration ran, so the route ensures
// its own tables rather than failing on the first visitor. The base shapes are
// 0001's, then 0002's path column is added only when it is missing, so a
// database migrated by the files and one ensured here end up the same.
const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    payload TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE INDEX IF NOT EXISTS shipsite_contact_messages_created_at
    ON shipsite_contact_messages(created_at)`,
  `CREATE TABLE IF NOT EXISTS shipsite_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    name TEXT NOT NULL,
    props TEXT NOT NULL DEFAULT '{}',
    path TEXT NOT NULL DEFAULT '',
    ua TEXT NOT NULL DEFAULT '',
    sid TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE INDEX IF NOT EXISTS shipsite_events_name_ts
    ON shipsite_events(name, ts)`,
  `CREATE TABLE IF NOT EXISTS shipsite_rate_limits (
    rate_key TEXT PRIMARY KEY,
    window_started_at INTEGER NOT NULL,
    request_count INTEGER NOT NULL
  )`,
];

const schemaReady = new WeakMap();

async function ensureSchema(env) {
  let ready = schemaReady.get(env.DB);
  if (!ready) {
    ready = (async () => {
      for (const statement of SCHEMA_STATEMENTS) {
        await env.DB.prepare(statement).run();
      }
      try {
        await env.DB.prepare(`ALTER TABLE shipsite_contact_messages ADD COLUMN path TEXT NOT NULL DEFAULT ''`).run();
      } catch {
        // Already there (0002 applied, or a previous ensure): that is the goal.
      }
    })();
    schemaReady.set(env.DB, ready);
  }
  await ready;
}

/** D1-backed fixed-window limiting; QA supplies its own key so runs stay isolated. */
async function withinLimit(env, request, scope, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSeconds);
  const key = `${scope}:${visitorKey(request)}:${windowStart}`;
  await env.DB.prepare(`INSERT INTO shipsite_rate_limits (rate_key, window_started_at, request_count)
    VALUES (?1, ?2, 1)
    ON CONFLICT(rate_key) DO UPDATE SET request_count = request_count + 1`).bind(key, windowStart).run();
  const row = await env.DB.prepare("SELECT request_count FROM shipsite_rate_limits WHERE rate_key = ?1").bind(key).first();
  if (Math.random() < 0.01) {
    await env.DB.prepare("DELETE FROM shipsite_rate_limits WHERE window_started_at < ?1").bind(now - 86400).run();
  }
  return Number(row?.request_count || 0) <= limit;
}

async function contact(request, env) {
  const body = await readJson(request, 20_000);
  if (body.error) return json({ ok: false, error: body.error }, body.status);
  const value = body.value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return json({ ok: false, error: "invalid_request" }, 400);
  const name = typeof value.name === "string" ? value.name.trim().slice(0, 200) : "";
  const email = typeof value.email === "string" ? value.email.trim().slice(0, 320) : "";
  const message = typeof value.message === "string" ? value.message.trim() : "";
  // A filled honeypot receives the normal answer but creates no stored message.
  if (typeof value.website === "string" && value.website.trim()) return json({ ok: true }, 201);
  if (message.length < 10 || message.length > 5000) return json({ ok: false, error: "message_length" }, 422);
  if (!EMAIL_RE.test(email) || email.length > 254) return json({ ok: false, error: "invalid_email" }, 422);
  if (!await withinLimit(env, request, "contact", 5, 3600)) return json({ ok: false, error: "rate_limited" }, 429);
  const randomBytes = crypto.getRandomValues(new Uint8Array(8));
  const id = `msg_${Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  const createdAt = new Date().toISOString();
  const path = typeof value.path === "string" ? value.path.slice(0, 300) : requestPath(request);
  const payload = JSON.stringify({ name, email, message });
  await env.DB.prepare(`INSERT INTO shipsite_contact_messages
    (id, name, email, message, path, payload, created_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`)
    .bind(id, name, email, message, path, payload, createdAt).run();
  return json({ ok: true }, 201);
}

async function event(request, env) {
  const body = await readJson(request, 16_000);
  if (body.error) return json({ ok: false, error: body.error }, body.status);
  const value = body.value;
  if (!value || typeof value !== "object" || Array.isArray(value) || typeof value.name !== "string") {
    return json({ ok: false, error: "invalid_event" }, 400);
  }
  const name = value.name.slice(0, 64);
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(name) || ["purchase", "refund", "checkout_started", "checkout_completed"].includes(name)) {
    return json({ ok: false, error: "invalid_event_name" }, 400);
  }
  if (!await withinLimit(env, request, "event", 120, 60)) return json({ ok: false, error: "rate_limited" }, 429);
  // This site's aggregate privacy mode deliberately drops session identifiers.
  const sid = "";
  await env.DB.prepare(`INSERT INTO shipsite_events (ts, name, props, path, ua, sid)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6)`).bind(
    new Date().toISOString(), name, JSON.stringify(cleanProps(value.props)),
    typeof value.path === "string" ? value.path.slice(0, 300) : requestPath(request),
    (request.headers.get("user-agent") || "").slice(0, 300), sid,
  ).run();
  return json({ ok: true }, 201);
}

export async function handleSiteApi(request, env) {
  const path = new URL(request.url).pathname;
  if (path !== "/api/_site/contact" && path !== "/api/_site/events") return null;
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { "Allow": "POST, OPTIONS", "Cache-Control": "no-store" } });
  }
  if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  if (!env.DB) return json({ ok: false, error: "storage_unavailable" }, 503);
  try {
    await ensureSchema(env);
    if (path === "/api/_site/contact") return await contact(request, env);
    return await event(request, env);
  } catch (error) {
    console.error("Site API error", path, error instanceof Error ? error.message : String(error));
    return json({ ok: false, error: "server_error" }, 500);
  }
}
