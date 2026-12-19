// Nightly copy: node backup/pull.mjs out.json — downloads the whole journal with a read-only login, re-checks every seal, writes the file.
// Env: SUPABASE_URL, SUPABASE_KEY (publishable), BACKUP_EMAIL, BACKUP_PASSWORD. Exits 1 (so the job e-mails an alert) on any problem.
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { verifyRows } from "./restore.mjs";

const { SUPABASE_URL: url, SUPABASE_KEY: key, BACKUP_EMAIL: email, BACKUP_PASSWORD: password } = process.env, out = process.argv[2];
if (!url || !key || !email || !password || !out) throw new Error("missing env or output path");
const call = async (path, init) => { const r = await fetch(url + path, init); if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`); return r.json(); };
const { access_token } = await call("/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: key, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
const rows = [];
for (;;) {
  const page = await call(`/rest/v1/journal?select=*&order=n&n=gt.${rows.length}&limit=1000`, { headers: { apikey: key, authorization: `Bearer ${access_token}` } });
  rows.push(...page);
  if (page.length < 1000) break;
}
const bad = await verifyRows(rows);
if (bad) throw new Error(`journal altered at entry ${bad}`);
// A journal can only grow: refuse to replace a longer copy with a shorter one (rolled-back or emptied database).
const had = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")).length : 0;
if (rows.length < had) throw new Error(`journal shrank: ${had} -> ${rows.length} entries`);
writeFileSync(out, JSON.stringify(rows));
console.log(`${rows.length} entries saved, seals intact`);
