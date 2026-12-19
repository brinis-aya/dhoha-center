// Run: node app/schema.test.mjs (needs Docker) — proves schema.sql's guarantees on a throwaway Postgres.
import assert from "node:assert/strict";
import { execFileSync as x } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createJournal, dayOf } from "./journal.js";

const C = "dhoha-schema-test", OWNER = "00000000-0000-0000-0000-000000000001", STAFF = "00000000-0000-0000-0000-000000000002", NOBODY = "00000000-0000-0000-0000-000000000003";
const psql = (sql, as, db = "postgres") => x("docker", ["exec", "-i", C, "psql", "-h", "127.0.0.1", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-qAt"],
  { input: (as ? `set role authenticated; set request.jwt.claim.sub = '${as}';\n` : "") + sql, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
const fails = (fn, why) => assert.throws(fn, undefined, why);
const add = (type, d, as) => psql(`insert into journal (type, d) values ('${type}', '${JSON.stringify(d)}');`, as);

x("docker", ["run", "-d", "--rm", "--name", C, "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:17-alpine"]);
try {
  for (let i = 0; ; i++) { try { psql("select 1"); break; } catch (e) { if (i > 240) throw e; await new Promise((r) => setTimeout(r, 500)); } }
  // What Supabase provides out of the box.
  const supabase = `create schema auth; grant usage on schema auth to authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    insert into auth.users values ('${OWNER}','o'),('${STAFF}','s'),('${NOBODY}','n');`;
  psql("create role anon; create role authenticated;" + supabase);
  psql(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  psql(readFileSync(new URL("./schema.sql", import.meta.url), "utf8")); // safe to paste twice
  psql(`insert into staff values ('${OWNER}','Dr','owner'),('${STAFF}','Reception','staff');`);

  add("service", { id: "hij", name: "حجامة", price: 2000 }, OWNER);
  add("patient", { id: "p1", name: "أمينة" }, STAFF);
  add("pay", { patient: "p1", service: "hij", amount: 2000, method: "cash" }, STAFF);
  add("close", { day: dayOf(Date.now()), counted: 2000 }, STAFF);

  fails(() => add("service", { id: "hij", price: 1 }, STAFF), "staff cannot change a price");
  fails(() => add("ack", { key: "nopay:x" }, STAFF), "staff cannot hide an alert");
  fails(() => add("pay", { service: "hij", amount: -5, method: "cash" }, STAFF), "negative amount");
  fails(() => add("close", { day: "2099-01-01", counted: 0 }, STAFF), "cannot close another day");
  fails(() => add("patient", { id: "p2", name: "x" }, NOBODY), "an account that is not staff cannot write");
  assert.equal(psql("select count(*) from journal", NOBODY), "0", "an account that is not staff reads nothing");
  fails(() => psql("update journal set d = '{}' where n = 3", OWNER), "no update, even for the owner");
  fails(() => psql("delete from journal where n = 3", STAFF), "no delete");
  fails(() => psql("delete from journal where n = 3"), "no delete, even for the database admin");
  fails(() => psql("truncate journal"), "no truncate");
  // Forged number/time/author/seal are overwritten by the server.
  psql(`insert into journal (n, ts, "by", type, d, prev, h) values (99, 0, '${OWNER}', 'login', '{}', 'x', 'x')`, STAFF);

  const rows = JSON.parse(psql("select json_agg(j order by n) from journal j", OWNER));
  assert.deepEqual(rows.map((r) => [r.n, r.type, r.by]), [[1, "service", OWNER], [2, "patient", STAFF], [3, "pay", STAFF], [4, "close", STAFF], [5, "login", STAFF]]);
  assert.ok(Math.abs(rows[3].ts - Date.now()) < 60e3, "time comes from the server clock");
  const J = createJournal(rows.map((r) => ({ ...r, raw: r.d, d: JSON.parse(r.d) })));
  assert.equal(await J.verify(), 0, "the browser re-checks the server's seals");

  // Disaster drill: rebuild a brand-new database from a copy, exactly as it was.
  const file = join(mkdtempSync(join(tmpdir(), "dhoha-")), "copy.json");
  writeFileSync(file, JSON.stringify(rows));
  const sql = x("node", [new URL("../backup/restore.mjs", import.meta.url).pathname.replace(/^\/(\w:)/, "$1"), file], { encoding: "utf8", maxBuffer: 1e9 });
  psql("create database fresh");
  psql(supabase, null, "fresh");
  psql(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"), null, "fresh");
  psql(sql, null, "fresh");
  assert.deepEqual(JSON.parse(psql("select json_agg(j order by n) from journal j", null, "fresh")), rows, "the restored journal is identical, seals included");
  psql(`insert into staff values ('${STAFF}','Reception','staff');`, null, "fresh");
  psql(`insert into journal (type, d) values ('login', '{}');`, STAFF, "fresh");
  assert.equal(psql("select n from journal order by n desc limit 1", null, "fresh"), "6", "and it carries on from where the copy stopped");
  assert.throws(() => psql(sql, null, "fresh"), undefined, "a copy is never loaded over existing data");

  J.entries[2].raw = J.entries[2].raw.replace("2000", "200"); // what a database admin editing a receipt would leave behind
  assert.equal(await J.verify(), 3, "an edit made directly in the database is pinpointed");
  console.log("schema: all checks passed");
} finally { x("docker", ["rm", "-f", C]); }
