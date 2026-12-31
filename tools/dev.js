// Local-only server. Never connect development writes to a hosted Redis database.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
if (process.env.VERCEL) throw new Error("Run this server locally only.");
if (!process.env.WISHES_ADMIN_PASSWORD) throw new Error("Set WISHES_ADMIN_PASSWORD in .env.local");
process.env.PM_LOCAL_DEV = "1";
const wishes = require("../api/wishes");
const botAdmin = require("../api/bot-admin");
const port = Number(process.env.PORT || 3000);
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg"
};

http.createServer((req, res) => {
  const host = req.headers.host;
  if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(host) ||
      (req.headers.origin && req.headers.origin !== "http://" + host)) {
    return res.writeHead(403).end();
  }
  const url = new URL("http://" + host + req.url);
  if (url.pathname === "/api/wishes") {
    req.query = Object.fromEntries(url.searchParams);
    return wishes(req, res);
  }
  if (url.pathname === "/api/bot-admin") {
    req.query = Object.fromEntries(url.searchParams);
    return botAdmin(req, res);
  }
  // Serve only public site files, never environment files or backend source.
  const file = url.pathname.replace(/\/$/, "/index.html");
  const type = types[path.extname(file)];
  if (!type || !/^\/(index\.html|stats\.json|(?:admin|assets|birthday|wishes|listen|wrapped|_discord)\/[\w./-]+)$/.test(file)) {
    return res.writeHead(404).end();
  }
  fs.readFile(path.join(__dirname, "..", file), (err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": type }).end(data);
  });
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/admin/`));
