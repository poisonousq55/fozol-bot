// Run the Telegram Serverless handlers locally with long polling:  node run.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const tokenFile = path.join(root, 'token.txt');
const TOKEN = (process.env.BOT_TOKEN || (fs.existsSync(tokenFile) ? fs.readFileSync(tokenFile, 'utf8') : '')).replace(/^\uFEFF/, '').trim();
if (!/^\d+:[\w-]+$/.test(TOKEN)) {
  console.error('توکن HTTP API رو تو متغیر BOT_TOKEN یا فایل token.txt بذار. شکلش اینه: 123456:ABC...');
  process.exit(1);
}
const BASE = process.env.API_BASE || 'https://api.telegram.org';

async function call(method, params = {}) {
  const res = await fetch(`${BASE}/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(45000),
  });
  const data = await res.json();
  if (!data.ok) throw Object.assign(new Error(`${method}: ${data.description}`), { code: data.error_code });
  return data.result;
}

const dbFile = path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(root, '.tgcloud'), 'local-kv.json');
fs.mkdirSync(path.dirname(dbFile), { recursive: true });
const store = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile, 'utf8')) : {};
const save = () => fs.writeFileSync(dbFile, JSON.stringify(store));
const live = (k) => {
  if (store[k]?.exp && store[k].exp < Date.now()) delete store[k];
  return store[k];
};
const entry = (v, o) => ({ v, exp: o?.ttl ? Date.now() + o.ttl * 1000 : 0 });
globalThis.__sdk = {
  api: new Proxy({}, { get: (_, m) => (p) => call(m, p) }),
  kv: {
    get: async (k) => live(k)?.v ?? null,
    set: async (k, v, o) => { store[k] = entry(v, o); save(); },
    add: async (k, v, o) => { if (live(k)) return false; store[k] = entry(v, o); save(); return true; },
    delete: async (k) => { const had = !!live(k); delete store[k]; save(); return had; },
  },
};

async function load(type) {
  const src = fs.readFileSync([path.join(root, `${type}.js`), path.join(root, 'tgcloud', 'handlers', `${type}.js`)].find((f) => fs.existsSync(f)) ?? path.join(root, `${type}.js`), 'utf8')
    .replace(/import\s*\{[^}]*\}\s*from\s*['"]sdk['"];?/, 'const { api, kv } = globalThis.__sdk;');
  return (await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))).default;
}

const types = ['message', 'callback_query'];
const handlers = {};
for (const t of types) {
  try { handlers[t] = await load(t); } catch (e) {
    console.error(`مشکل تو ${t}.js :`, e.message);
    process.exit(1);
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false, offset = 0;
for (;;) {
  try {
    if (!ready) {
      const me = await call('getMe');
      await call('deleteWebhook');
      console.log(`✅ ربات روشنه: https://t.me/${me.username}   (خاموش کردن: Ctrl+C)`);
      ready = true;
    }
    const updates = await call('getUpdates', { offset, timeout: 30, allowed_updates: types });
    for (const u of updates) {
      offset = u.update_id + 1;
      const t = types.find((x) => u[x]);
      if (t) await handlers[t](u[t], { update: u }).catch((e) => console.error('ارور:', e.message));
    }
  } catch (e) {
    if (e.code === 401 || e.code === 404) { console.error('توکن اشتباهه. token.txt رو چک کن.'); process.exit(1); }
    if (e.code === 409) console.error('ربات یه جای دیگه هم روشنه. اونو ببند.');
    else console.error('وصل نشد، VPN رو چک کن (حالت TUN):', e.cause?.code || e.message);
    await wait(3000);
  }
}
