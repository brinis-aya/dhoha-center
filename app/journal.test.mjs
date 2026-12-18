// Run: node app/journal.test.mjs — checks the anti-theft guarantees of the journal.
import assert from "node:assert/strict";
import { createJournal, derive, alerts, cashExpected, dayOf } from "./journal.js";

const j = createJournal();
const t0 = Date.parse("2026-12-10T09:00:00+01:00"), day = dayOf(t0);
await j.append("service", { id: "hij", name: "حجامة", price: 2000 }, "owner", t0);
await j.append("service", { id: "bee", name: "Bee Elixir", price: 3000, product: true }, "owner", t0);
await j.append("stock", { service: "bee", qty: 10 }, "owner", t0);
await j.append("patient", { id: "p1", name: "أمينة" }, "staff", t0);
await j.append("appt", { id: "a1", patient: "p1", service: "hij", at: t0 }, "staff", t0);
await j.append("appt", { id: "a2", patient: "p1", service: "hij", at: t0 }, "staff", t0);
await j.append("status", { appt: "a1", status: "came" }, "staff", t0);
await j.append("status", { appt: "a2", status: "came" }, "staff", t0);
const pay = await j.append("pay", { patient: "p1", appt: "a1", service: "hij", amount: 2000, list: 2000, method: "cash" }, "staff", t0);
await j.append("pay", { service: "bee", amount: 3000, list: 3000, method: "cash", qty: 1 }, "staff", t0);
await j.append("pay", { service: "bee", amount: 1000, list: 3000, method: "cash", qty: 1, reason: "صديقة" }, "staff", t0);
await j.append("reverse", { ref: pay.n, reason: "خطأ" }, "staff", t0);
await j.append("expense", { label: "قفازات", amount: 500, method: "cash" }, "staff", t0);

let S = derive(j.entries);
assert.equal(cashExpected(S, day), 3000 + 1000 - 500, "reversed payment no longer counts as cash");
assert.deepEqual(S.pays.map((p) => p.receipt), [1, 2, 3], "receipts are numbered in sequence, reversed ones keep their number");
assert.equal(S.services.bee.stock, 8, "product sales take stock down");

await j.append("close", { day, expected: cashExpected(S, day), counted: 3000 }, "staff", t0 + 9 * 3600e3);
await j.append("count", { service: "bee", counted: 7 }, "owner", t0 + 9 * 3600e3);
S = derive(j.entries);
const A = alerts(S, "2026-12-11"), keys = A.map((a) => a.key.split(":")[0]).sort();
// a1 is unpaid again after the reversal, a2 never paid; 1 reversal; 1 discount of 67%; short close; stock short by 1.
assert.deepEqual(keys, ["close", "count", "disc", "nopay", "nopay", "rev"]);
assert.ok(A.find((a) => a.key.startsWith("close")).red, "a short till is a red alert");

assert.equal(await j.verify(), 0, "untouched journal verifies");
j.entries[8].d.amount = 200; // someone edits a past receipt by hand
assert.equal(await j.verify(), 9, "the edited entry is pinpointed");
console.log("journal: all checks passed");
