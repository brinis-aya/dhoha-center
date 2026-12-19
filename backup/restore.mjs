// Rebuild a database from a copy: node backup/restore.mjs copy.json > restore.sql, then run restore.sql on a database where schema.sql was run.
// Works with the app's «نسخة احتياطية» file, the local-folder files and the nightly copy (all the same format).
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { createJournal } from "../app/journal.js";

export const verifyRows = (rows) => createJournal(rows.map((r) => ({ ...r, raw: r.d, d: JSON.parse(r.d) }))).verify();

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = JSON.parse(readFileSync(process.argv[2], "utf8")), bad = await verifyRows(rows);
  if (bad) throw new Error(`this copy was altered at entry ${bad}: not restoring it`);
  const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
  // The seal trigger is switched off only for the load, so the original numbers, times, authors and seals are kept as they were.
  console.log(`begin;
do $$ begin if exists (select 1 from journal) then raise exception 'journal is not empty'; end if; end $$;
alter table journal disable trigger journal_seal;
${rows.map((r) => `insert into journal (n, ts, "by", type, d, prev, h) values (${+r.n}, ${+r.ts}, ${q(r.by)}, ${q(r.type)}, ${q(r.d)}, ${q(r.prev)}, ${q(r.h)});`).join("\n")}
alter table journal enable trigger journal_seal;
commit;`);
}
