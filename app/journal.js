// The whole app state is one append-only journal. Nothing is ever edited or deleted:
// a mistake is fixed by a "reverse" entry with a reason, which the owner sees.
// Each entry carries the SHA-256 of the previous one, so a silent edit breaks the chain.

export const dayOf = (ts) => new Date(ts + 3600e3).toISOString().slice(0, 10); // Algeria = UTC+1, no DST

async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
// Same formula as journal_seal() in schema.sql. Online, `raw` is the exact text the server sealed.
const body = (e) => `${e.n}|${e.ts}|${e.by}|${e.type}|${e.raw ?? JSON.stringify(e.d)}`;

export function createJournal(entries = []) {
  const J = entries;
  let queue = Promise.resolve();
  return {
    entries: J,
    // Appends are serialised so two quick clicks can't share a number or a previous hash.
    append(type, d, by, ts = Date.now()) {
      return (queue = queue.then(async () => {
        const prev = J.length ? J[J.length - 1].h : "genesis";
        const e = { n: J.length + 1, ts, by, type, d, prev };
        e.h = await sha(prev + body(e));
        J.push(e);
        return e;
      }));
    },
    // Returns 0 when intact, else the number of the first entry that was altered.
    // shortcut: cutting entries off the END is not caught by the chain alone; the online version keeps the log on a server the staff can't write to.
    async verify() {
      let prev = "genesis";
      for (let i = 0; i < J.length; i++) {
        const e = J[i];
        if (e.n !== i + 1 || e.prev !== prev || e.h !== (await sha(prev + body(e)))) return e.n || i + 1;
        prev = e.h;
      }
      return 0;
    },
  };
}

export function derive(J) {
  const S = { services: {}, patients: {}, appts: {}, pays: [], exps: [], closes: {}, reversed: {}, counts: [], acks: new Set(), logins: [], bad: [] };
  const byN = {};
  for (const e of J) {
    const d = e.d;
    byN[e.n] = e;
    // One malformed entry must never lock everyone out of the app: skip it and tell the owner.
    try { switch (e.type) {
      case "service": S.services[d.id] = { ...S.services[d.id], ...d }; break;
      case "patient": S.patients[d.id] = { ...d, ts: e.ts, by: e.by }; break;
      case "appt": S.appts[d.id] = { ...d, status: "planned", by: e.by }; break;
      // First answer wins: a "came" can't be turned into "cancelled" later to hide a missing receipt.
      case "status": if (S.appts[d.appt].status === "planned") Object.assign(S.appts[d.appt], { status: d.status, statusBy: e.by, statusTs: e.ts }); break;
      case "pay": {
        const s = S.services[d.service];
        // The list price comes from the journal, not from what the cashier's browser sent.
        S.pays.push({ ...d, list: s?.price ?? d.list, n: e.n, ts: e.ts, by: e.by, receipt: S.pays.length + 1 });
        if (s?.product) s.stock = (s.stock || 0) - (d.qty || 1);
        break;
      }
      case "expense": S.exps.push({ ...d, n: e.n, ts: e.ts, by: e.by }); break;
      case "reverse": {
        S.reversed[d.ref] = { reason: d.reason, by: e.by, ts: e.ts, n: e.n };
        const r = byN[d.ref], s = r?.type === "pay" && S.services[r.d.service];
        if (s?.product) s.stock += r.d.qty || 1;
        break;
      }
      case "stock": S.services[d.service].stock = (S.services[d.service].stock || 0) + d.qty; break;
      case "count": {
        const s = S.services[d.service];
        S.counts.push({ ...d, expected: s.stock || 0, ts: e.ts, by: e.by, n: e.n });
        s.stock = d.counted;
        break;
      }
      // Expected cash is recomputed here, and the first close of a day stands (a second one can't paper over a gap).
      case "close": S.closes[d.day] ??= { ...d, expected: cashExpected(S, d.day), ts: e.ts, by: e.by, n: e.n }; break;
      case "ack": S.acks.add(d.key); break;
      case "login": S.logins.push({ ts: e.ts, by: e.by }); break;
    } } catch { S.bad.push(e); }
  }
  return S;
}

const live = (S, x) => !S.reversed[x.n];

// Cash that should physically be in the drawer for that day (drawer is emptied at each close).
export function cashExpected(S, day) {
  const inn = S.pays.filter((p) => live(S, p) && p.method === "cash" && dayOf(p.ts) === day).reduce((a, p) => a + p.amount, 0);
  const out = S.exps.filter((x) => live(S, x) && x.method === "cash" && dayOf(x.ts) === day).reduce((a, x) => a + x.amount, 0);
  return inn - out;
}

export function alerts(S, today, name = (id) => id) {
  const A = [], svc = (id) => S.services[id]?.name || "؟", pt = (id) => S.patients[id]?.name || "زبون عابر";
  const da = (n) => n.toLocaleString("fr-DZ") + " دج";
  for (const a of Object.values(S.appts)) {
    if (a.status !== "came") continue;
    if (!S.pays.some((p) => p.appt === a.id && live(S, p)))
      A.push({ key: "nopay:" + a.id, red: true, day: dayOf(a.statusTs), by: a.statusBy, text: `جلسة «${svc(a.service)}» لـ ${pt(a.patient)} سُجّلت «حضر» بدون أي وصل` });
  }
  for (const [ref, r] of Object.entries(S.reversed)) {
    const p = S.pays.find((x) => x.n === +ref), x = p || S.exps.find((y) => y.n === +ref);
    if (!x) continue;
    A.push({ key: "rev:" + ref, day: dayOf(r.ts), by: r.by, text: `${p ? "إلغاء الوصل رقم " + p.receipt : "إلغاء مصروف «" + x.label + "»"} (${da(x.amount)}) — السبب: ${r.reason}` });
  }
  for (const p of S.pays) {
    if (!live(S, p) || !p.list || p.amount >= p.list * 0.8) continue;
    A.push({ key: "disc:" + p.n, day: dayOf(p.ts), by: p.by, text: `تخفيض ${Math.round(100 - (p.amount / p.list) * 100)}% على الوصل رقم ${p.receipt} (${da(p.amount)} بدل ${da(p.list)}) — السبب: ${p.reason || "—"}` });
  }
  for (const c of Object.values(S.closes)) {
    const diff = c.counted - c.expected;
    if (diff) A.push({ key: "close:" + c.day, red: diff < 0, day: c.day, by: c.by, text: `${diff < 0 ? "نقص" : "زيادة"} ${da(Math.abs(diff))} في الصندوق عند الإغلاق (المتوقع ${da(c.expected)}، المعدود ${da(c.counted)})${c.note ? " — " + c.note : ""}` });
  }
  for (const e of S.bad) A.push({ key: "bad:" + e.n, red: true, day: dayOf(e.ts), by: e.by, text: `العملية رقم ${e.n} غير صالحة وتم تجاهلها` });
  const cashDays = new Set([...S.pays, ...S.exps].filter((x) => x.method === "cash").map((x) => dayOf(x.ts)));
  for (const d of cashDays) if (d < today && !S.closes[d]) A.push({ key: "open:" + d, red: true, day: d, text: `صندوق يوم ${d} لم يُغلق ولم يُعدّ` });
  for (const c of S.counts) {
    const diff = c.counted - c.expected;
    if (diff) A.push({ key: "count:" + c.n, red: diff < 0, day: dayOf(c.ts), by: c.by, text: `جرد «${svc(c.service)}»: ${diff < 0 ? "ناقص" : "زائد"} ${Math.abs(diff)} (المتوقع ${c.expected}، الموجود ${c.counted})` });
  }
  return A.map((a) => ({ ...a, seen: S.acks.has(a.key), who: a.by ? name(a.by) : "" })).sort((a, b) => b.day.localeCompare(a.day));
}
