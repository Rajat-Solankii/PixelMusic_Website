// Server-side proxy for www.pixelmusic.me/admin/ -> PixelMusic Telegram Bot Cloudflare Worker.
// Keeps ADMIN_API_SECRET strictly on the server and reuses WISHES_ADMIN_PASSWORD + Upstash IP lockout.
//
// Env vars in Vercel:
//   WISHES_ADMIN_PASSWORD   (already set — same login for Wishes + Bot Admin)
//   ADMIN_API_SECRET        (same secret set on the Cloudflare Worker via `wrangler secret put ADMIN_API_SECRET`)
//   BOT_WORKER_URL          (optional — defaults to https://pixelmusic-telegram-bot.rajatsolanki1210.workers.dev)
//   KV_REST_API_URL / UPSTASH_REDIS_REST_URL       (already set for IP brute-force lockout)
//   KV_REST_API_TOKEN / UPSTASH_REDIS_REST_TOKEN   (already set)

const crypto = require("crypto");

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const ADMIN_KEY = process.env.WISHES_ADMIN_PASSWORD || process.env.WISHES_ADMIN_KEY || "";
const SALT = process.env.WISHES_SALT || REDIS_TOKEN || "pixelmusic";
const BOT_WORKER_URL = (
  process.env.BOT_WORKER_URL || "https://pixelmusic-telegram-bot.rajatsolanki1210.workers.dev"
)
  .trim()
  .replace(/\/+$/, "");
const BOT_ADMIN_SECRET = (
  process.env.ADMIN_API_SECRET || process.env.BOT_ADMIN_SECRET || ""
).trim();

const PREFIX = "bday:anshul:";
const SITE_ORIGIN = "https://www.pixelmusic.me";
const ADMIN_MAX_FAILS_PER_HOUR = 10;

const ALLOWED_ROUTES = new Set([
  "GET overview",
  "GET users",
  "GET feedback",
  "DELETE feedback",
  "POST feedback/reply",
  "POST feedback/status",
  "GET moderation",
  "POST beta/mode",
  "POST beta/approve",
  "POST beta/revoke",
  "POST beta/decline",
  "POST ban/beta",
  "POST unban/beta",
  "POST ban/bot",
  "POST unban/bot",
  "POST mute",
  "POST unmute",
  "POST strikes/reset",
  "POST user/dm",
  "GET builds",
  "DELETE builds",
  "PUT notes",
  "POST broadcast",
  "POST announce",
  "GET avatar",
]);

const localStore =
  process.env.PM_LOCAL_DEV === "1" && !process.env.VERCEL
    ? require("../tools/local-store")
    : null;

async function redis(commands) {
  if (localStore) return localStore(commands);
  const res = await fetch(REDIS_URL.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + REDIS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error("Redis HTTP " + res.status);
  const out = await res.json();
  return out.map((r) => {
    if (r.error) throw new Error("Redis: " + r.error);
    return r.result;
  });
}

function clientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || String(req.headers["x-real-ip"] || "") || "unknown";
}

function hashIp(ip) {
  return crypto.createHash("sha256").update(SALT + "|" + ip).digest("hex").slice(0, 32);
}

function isAdmin(req) {
  if (!ADMIN_KEY) return false;
  const given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given);
  const b = Buffer.from(ADMIN_KEY);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

async function readRawBody(req) {
  if (req.body && typeof req.body === "object") return JSON.stringify(req.body);
  if (typeof req.body === "string") return req.body;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32 * 1024) throw new Error("too_large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function requireAdmin(req, res) {
  if (!ADMIN_KEY) return send(res, 503, { ok: false, error: "admin_not_configured" });
  if (localStore || (REDIS_URL && REDIS_TOKEN)) {
    const failKey = PREFIX + "adminfail:" + hashIp(clientIp(req));
    const [fails] = await redis([["GET", failKey]]);
    if (Number(fails) >= ADMIN_MAX_FAILS_PER_HOUR) {
      return send(res, 429, { ok: false, error: "locked" });
    }
    if (isAdmin(req)) return null;
    await redis([["INCR", failKey], ["EXPIRE", failKey, "3600", "NX"]]);
    return send(res, 401, { ok: false, error: "unauthorized" });
  }
  if (isAdmin(req)) return null;
  return send(res, 401, { ok: false, error: "unauthorized" });
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", SITE_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  try {
    if ((await requireAdmin(req, res)) !== null) return;

    const q = req.query || {};
    const route = String(q.path || "").trim().replace(/^\/+|\/+$/g, "");
    const key = `${req.method} ${route}`;
    if (!ALLOWED_ROUTES.has(key)) {
      return send(res, 404, { ok: false, error: "invalid_route" });
    }

    if (!BOT_ADMIN_SECRET) {
      return send(res, 503, {
        ok: false,
        error: "bot_not_connected",
        workerUrl: BOT_WORKER_URL,
      });
    }

    const upstreamUrl = new URL(`${BOT_WORKER_URL}/api/admin/${route}`);
    for (const [k, v] of Object.entries(q)) {
      if (k === "path" || v === undefined || v === null) continue;
      upstreamUrl.searchParams.set(k, String(v));
    }

    const fetchOpts = {
      method: req.method,
      headers: {
        "X-Admin-Secret": BOT_ADMIN_SECRET,
        Accept: route === "avatar" ? "image/*" : "application/json",
      },
    };

    if (req.method === "POST" || req.method === "PUT" || req.method === "DELETE") {
      const raw = await readRawBody(req);
      if (raw) {
        fetchOpts.headers["Content-Type"] = "application/json";
        fetchOpts.body = raw;
      }
    }

    const upstream = await fetch(upstreamUrl.toString(), fetchOpts);
    if (route === "avatar") {
      if (upstream.status === 204) {
        res.statusCode = 204;
        res.setHeader("Cache-Control", "private, max-age=3600");
        return res.end();
      }
      if (upstream.ok) {
        const buf = Buffer.from(await upstream.arrayBuffer());
        const ct = upstream.headers.get("content-type") || "image/jpeg";
        res.statusCode = 200;
        res.setHeader("Content-Type", ct.startsWith("image/") ? ct : "image/jpeg");
        res.setHeader("Cache-Control", "private, max-age=86400");
        return res.end(buf);
      }
    }
    const data = await upstream.json().catch(() => ({ ok: false, error: "upstream_invalid" }));
    return send(res, upstream.status, data);
  } catch (err) {
    console.error("[bot-admin]", err);
    return send(res, 500, { ok: false, error: "server_error" });
  }
};
