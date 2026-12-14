// Single-process implementation of the commands used by the wishes API.
const fs = require("node:fs");
const path = require("node:path");
const file = path.join(require("node:os").homedir(), ".pixelmusic-wishes-local.json");
const db = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};

module.exports = function pipeline(commands) {
  let changed = false;
  const results = commands.map(([op, key, ...args]) => {
    const [a, b] = args;
    const now = Date.now();
    if (db[key]?.expires <= now) delete db[key];
    const value = db[key]?.value;
    switch (op) {
      case "GET": return value ?? null;
      case "MGET": return [key, ...args].map(k => db[k]?.value ?? null);
      case "HGET": return value?.[a] ?? null;
      case "HVALS": return Object.values(value || {});
      case "ZCARD": return Object.keys(value || {}).length;
      case "ZREVRANGE":
        return Object.keys(value || {}).sort((x, y) => value[y] - value[x] || y.localeCompare(x))
          .slice(Number(a), Number(b) + 1);
    }
    changed = true;
    switch (op) {
      case "SET": db[key] = { value: a }; break;
      case "DEL": delete db[key]; break;
      case "INCR": return ++(db[key] ??= { value: 0 }).value;
      case "EXPIRE": db[key].expires ??= now + Number(a) * 1000; break;
      case "HSET": (db[key] ??= { value: {} }).value[a] = b; break;
      case "ZADD": (db[key] ??= { value: {} }).value[b] = Number(a); break;
      case "ZREM": if (value) delete value[a]; break;
      default: throw new Error("Unsupported local operation " + op);
    }
  });
  if (changed) {
    fs.writeFileSync(file + ".tmp", JSON.stringify(db), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
  }
  return results;
};
