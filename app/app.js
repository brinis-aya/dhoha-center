import { createJournal, derive, alerts, cashExpected, dayOf } from "./journal.js";

// Two modes. Online (config.js filled): the journal lives on Supabase, the server seals every entry, people log in with their own account.
// Demo (config.js empty): sample data and PINs in this browser only — for showing the app, never for real money.
const cfg = window.DHOHA_CONFIG || {};
const online = !!(cfg.url && cfg.key);
const sb = online && window.supabase.createClient(cfg.url, cfg.key);
const KEY = "dhoha-journal-v2";
let USERS = online ? [] : [
  { id: "owner", name: "الدكتورة شريفة", role: "owner", pin: "1111" },
  { id: "staff", name: "موظفة الاستقبال", role: "staff", pin: "2222" },
];
const OFFLINE = "تعذّر الحفظ — لم تُسجَّل العملية. تحققي من الإنترنت ثم أعيدي المحاولة.";
const METHODS = { cash: "نقدًا", ccp: "CCP", bm: "بريدي موب" };
const STATUS = { planned: "مبرمج", came: "حضر", noshow: "لم يحضر", cancel: "ألغى" };

const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const da = (n) => (+n || 0).toLocaleString("fr-DZ") + " دج";
const uid = () => crypto.randomUUID();
const who = (id) => USERS.find((u) => u.id === id)?.name || id;
const time = (ts) => new Date(ts).toLocaleTimeString("ar-DZ-u-nu-latn", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" });
const today = () => dayOf(Date.now());

let J, S, me = null, tab = "today", broken = 0, q = "", loadErr = false;

async function boot() {
  if (online) {
    J = createJournal([]);
    try { if ((await sb.auth.getSession()).data.session) await enter(); } catch { loadErr = true; }
    return render();
  }
  const saved = JSON.parse(localStorage.getItem(KEY) || "null");
  J = createJournal(saved || []);
  if (!saved) await seed();
  broken = await J.verify();
  me = USERS.find((u) => u.id === sessionStorage.getItem("dhoha-user")) || null;
  render();
}
// Online: who am I (the staff table decides the role, not the browser), then load and re-check the whole journal.
async function enter() {
  const { data: { user } } = await sb.auth.getUser();
  const { data, error } = await sb.from("staff").select("user_id,name,role");
  if (error) throw error;
  USERS = data.map((u) => ({ id: u.user_id, name: u.name, role: u.role }));
  me = USERS.find((u) => u.id === user?.id) || null;
  if (!me) { await sb.auth.signOut(); return "هذا الحساب غير مسجَّل ضمن طاقم المركز"; }
  await sync();
  broken = await J.verify();
  if (canDir) { dir = await kv("readonly", (st) => st.get("dir")).catch(() => null); localCopy(); }
  tab = me.role === "owner" ? "dash" : "today";
}
// Fetch the entries we don't hold yet (ours and those typed on other devices). Returns true if something new arrived.
// shortcut: the whole journal is re-downloaded at each login; cache it in IndexedDB once it passes ~50,000 entries.
async function sync() {
  const before = J.entries.length;
  for (;;) {
    const { data, error } = await sb.from("journal").select("*").gt("n", J.entries.length).order("n").limit(1000);
    if (error) throw error;
    J.entries.push(...data.map((r) => ({ ...r, raw: r.d, d: JSON.parse(r.d) })));
    if (data.length < 1000) return J.entries.length > before;
  }
}
const persist = () => localStorage.setItem(KEY, JSON.stringify(J.entries));

/* ---------- local copy: a full, sealed copy of the journal in a folder of this computer (hard disk, USB) ---------- */
// Same shape as the database rows (d = the exact sealed text), so backup/restore.mjs can rebuild a database from it.
const backupJson = () => JSON.stringify(J.entries.map((e) => ({ n: e.n, ts: e.ts, by: e.by, type: e.type, d: e.raw ?? JSON.stringify(e.d), prev: e.prev, h: e.h })));
const canDir = online && "showDirectoryPicker" in window; // Chrome / Edge on a computer
let dir = null, dirOk = false;
// The folder handle survives restarts in IndexedDB (localStorage can't hold it).
const kv = (mode, fn) => new Promise((ok, ko) => {
  const r = indexedDB.open("dhoha", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("kv");
  r.onerror = () => ko(r.error);
  r.onsuccess = () => { const q = fn(r.result.transaction("kv", mode).objectStore("kv")); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); };
});
// One file per day, so an older day's copy is never overwritten by a later (possibly damaged) state.
// shortcut: rewrites the whole file after each operation, fine up to ~50,000 entries; append or throttle beyond that.
async function localCopy() {
  if (!dir || !J.entries.length) return;
  try {
    if ((await dir.queryPermission({ mode: "readwrite" })) !== "granted") throw 0;
    const f = await (await dir.getFileHandle(`dhoha-${today()}.json`, { create: true })).createWritable();
    await f.write(backupJson()); await f.close();
    localStorage.setItem("dhoha-backup", today());
    if (!dirOk) { dirOk = true; render(); }
  } catch { if (dirOk) { dirOk = false; render(); } }
}
// Writes one entry and returns its number; throws if it could not be stored (so nothing is ever "saved" only on screen).
async function save(type, d) {
  if (!online) { const e = await J.append(type, d, me.id); persist(); return e.n; }
  const { data, error } = await sb.from("journal").insert({ type, d: JSON.stringify(d) }).select("n").single();
  if (error) throw error;
  await sync();
  localCopy(); // not awaited: a slow disk must not delay the receipt
  return data.n;
}
// For forms: returns an error message to show, or nothing when saved.
async function add(type, d) {
  try { await save(type, d); } catch (e) { console.error(e); return OFFLINE; }
  render();
}

/* ---------- views ---------- */
function render() {
  S = derive(J.entries);
  const root = $("#root");
  if (!me) return (root.innerHTML = loginView());
  const owner = me.role === "owner";
  const A = owner ? alerts(S, today(), who).filter((a) => !a.seen) : [];
  const tabs = [["today", "اليوم"], ["till", "الصندوق"], ["patients", "المرضى"]];
  if (owner) tabs.push(["dash", `لوحتي${A.length ? ` <i>${A.length}</i>` : ""}`], ["log", "السجل"], ["settings", "الإعدادات"]);
  root.innerHTML = `
    <header class="bar">
      <img src="../img/line-lotus.webp" alt=""><b>مركز ضحى</b>
      <span class="seal ${broken ? "bad" : ""}" title="${broken ? "" : "كل العمليات مسلسلة ومختومة"}">${broken ? `⚠ تلاعب بالسجل عند العملية رقم ${broken}` : "✓ السجل سليم"}</span>
      ${!canDir ? "" : dirOk ? `<span class="seal" title="نسخة كاملة تُحفظ تلقائيًا في مجلد على هذا الحاسوب">✓ نسخة محلية</span>`
        : dir || owner ? `<button class="seal bad" data-act="localdir">${dir ? "تفعيل النسخة المحلية" : "اختيار مجلد النسخة المحلية"}</button>` : ""}
      <span class="me">${esc(me.name)} · <button class="link" data-act="logout">خروج</button></span>
    </header>
    <nav class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-tab="${k}">${l}</button>`).join("")}</nav>
    <main>${({ today: todayView, till: tillView, patients: patientsView, dash: dashView, log: logView, settings: settingsView })[tab]()}</main>
    ${online ? "" : `<p class="demo">نسخة تجريبية: البيانات محفوظة في هذا المتصفح فقط.</p>`}`;
}

function loginView() {
  return `<div class="login">
    <img src="../img/line-lotus.webp" alt=""><h1>مركز ضحى · التسيير</h1>
    <form data-form="login">${online ? `
      <label>البريد الإلكتروني<input name="email" type="email" dir="ltr" autocomplete="username" required></label>
      <label>كلمة السر<input name="password" type="password" dir="ltr" autocomplete="current-password" required></label>
      <button class="btn">دخول</button>
      <p class="err" ${loadErr ? "" : "hidden"}>تعذّر الاتصال بقاعدة البيانات. تحققي من الإنترنت ثم أعيدي فتح الصفحة.</p>` : `
      <label>من أنتِ؟<select name="user">${USERS.map((u) => `<option value="${u.id}">${u.name}</option>`).join("")}</select></label>
      <label>الرمز السري<input name="pin" type="password" inputmode="numeric" autocomplete="off" required></label>
      <button class="btn">دخول</button>
      <p class="hint">للتجربة: الدكتورة 1111 · الموظفة 2222</p>`}
    </form></div>`;
}

const svcOpts = (sel) => Object.values(S.services).map((s) => `<option value="${esc(s.id)}" ${s.id === sel ? "selected" : ""}>${esc(s.name)} — ${da(s.price)}</option>`).join("");
const ptOpts = (sel) => `<option value="">زبون عابر</option>` + Object.values(S.patients).map((p) => `<option value="${esc(p.id)}" ${p.id === sel ? "selected" : ""}>${esc(p.name)}</option>`).join("");
const livePay = (a) => S.pays.find((p) => p.appt === a.id && !S.reversed[p.n]);

function todayView() {
  const d = today(), list = Object.values(S.appts).filter((a) => dayOf(a.at) === d).sort((a, b) => a.at - b.at);
  const rows = list.map((a) => {
    const p = livePay(a), s = S.services[a.service];
    const act = a.status === "planned"
      ? `<button data-status="came" data-id="${esc(a.id)}">حضر</button><button class="soft" data-status="noshow" data-id="${esc(a.id)}">لم يحضر</button><button class="soft" data-status="cancel" data-id="${esc(a.id)}">ألغى</button>`
      : a.status === "came" ? (p ? `<button class="soft" data-receipt="${p.n}">وصل #${p.receipt}</button>` : `<button class="warn" data-pay="${esc(a.id)}">تحصيل ${da(s?.price)}</button>`) : "";
    return `<tr><td>${time(a.at)}</td><td>${esc(S.patients[a.patient]?.name)}</td><td>${esc(s?.name)}</td><td><span class="st ${esc(a.status)}">${STATUS[a.status]}</span></td><td class="acts">${act}</td></tr>`;
  }).join("");
  return `<div class="head"><h2>مواعيد اليوم</h2><button class="btn" data-act="appt">+ موعد</button></div>
    ${kpis(d)}
    <table><thead><tr><th>الساعة</th><th>المريض</th><th>الخدمة</th><th>الحالة</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="5" class="empty">لا مواعيد اليوم</td></tr>`}</tbody></table>`;
}

function kpis(d) {
  const pays = S.pays.filter((p) => dayOf(p.ts) === d && !S.reversed[p.n]);
  const exps = S.exps.filter((x) => dayOf(x.ts) === d && !S.reversed[x.n]);
  // Staff never see the expected cash, so they count the drawer blind at closing.
  return `<div class="kpis">
    <div><span>مداخيل اليوم</span><b>${da(pays.reduce((a, p) => a + p.amount, 0))}</b></div>
    <div><span>مصاريف اليوم</span><b>${da(exps.reduce((a, x) => a + x.amount, 0))}</b></div>
    ${me.role === "owner" ? `<div><span>النقود المفروض تكون في الصندوق</span><b>${da(cashExpected(S, d))}</b></div>` : ""}
    <div><span>عدد الوصولات</span><b>${pays.length}</b></div></div>`;
}

function tillView() {
  const d = today(), closed = S.closes[d];
  const items = [...S.pays.map((p) => ({ ...p, kind: "pay" })), ...S.exps.map((x) => ({ ...x, kind: "exp" }))]
    .filter((x) => dayOf(x.ts) === d).sort((a, b) => b.n - a.n);
  const rows = items.map((x) => {
    const r = S.reversed[x.n];
    return `<tr class="${r ? "rev" : ""}"><td>${time(x.ts)}</td>
      <td>${x.kind === "pay" ? `وصل #${x.receipt}` : "مصروف"}</td>
      <td>${x.kind === "pay" ? `${esc(S.services[x.service]?.name)} · ${esc(S.patients[x.patient]?.name || "زبون عابر")}` : esc(x.label)}${x.reason ? `<small>${esc(x.reason)}</small>` : ""}${r ? `<small>مُلغى: ${esc(r.reason)} (${esc(who(r.by))})</small>` : ""}</td>
      <td class="${x.kind === "exp" ? "out" : "in"}">${x.kind === "exp" ? "−" : "+"}${da(x.amount)}</td><td>${METHODS[x.method]}</td><td>${esc(who(x.by))}</td>
      <td class="acts">${x.kind === "pay" ? `<button class="soft" data-receipt="${x.n}">وصل</button>` : ""}${r ? "" : `<button class="soft" data-reverse="${x.n}">إلغاء…</button>`}</td></tr>`;
  }).join("");
  return `<div class="head"><h2>الصندوق — ${d}</h2><div><button class="btn" data-act="pay">+ تحصيل</button> <button class="btn ghost" data-act="expense">+ مصروف</button></div></div>
    ${kpis(d)}
    <p class="rule">لا يمكن حذف أو تعديل أي عملية. الخطأ يُصحَّح بـ«إلغاء» مع ذكر السبب، ويظهر للدكتورة.</p>
    <table><thead><tr><th>الساعة</th><th>الرقم</th><th>التفاصيل</th><th>المبلغ</th><th>الطريقة</th><th>بواسطة</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="7" class="empty">لا عمليات اليوم</td></tr>`}</tbody></table>
    <div class="close">${closed
      ? `<b>أُغلق الصندوق</b> على ${time(closed.ts)} بواسطة ${esc(who(closed.by))}: المتوقع ${da(closed.expected)} · المعدود ${da(closed.counted)}`
      : `<b>إغلاق اليوم:</b> عدّي النقود الموجودة في الصندوق واكتبي المبلغ. <button class="btn" data-act="close">إغلاق الصندوق</button>`}</div>`;
}

function patientsView() {
  const list = Object.values(S.patients).filter((p) => !q || p.name.includes(q) || (p.phone || "").includes(q));
  return `<div class="head"><h2>المرضى (${Object.keys(S.patients).length})</h2><button class="btn" data-act="patient">+ مريض</button></div>
    <input class="search" placeholder="بحث بالاسم أو الهاتف" value="${esc(q)}" data-search>
    <div class="plist">${list.map((p) => {
      const pays = S.pays.filter((x) => x.patient === p.id && !S.reversed[x.n]);
      const visits = Object.values(S.appts).filter((a) => a.patient === p.id && a.status === "came").length;
      return `<button class="pcard" data-patient="${esc(p.id)}"><b>${esc(p.name)}</b><span dir="ltr">${esc(p.phone)}</span><small>${visits} زيارة · ${da(pays.reduce((a, x) => a + x.amount, 0))}</small></button>`;
    }).join("") || `<p class="empty">لا نتائج</p>`}</div>`;
}

function patientFile(id) {
  const p = S.patients[id];
  const appts = Object.values(S.appts).filter((a) => a.patient === id).sort((a, b) => b.at - a.at);
  const pays = S.pays.filter((x) => x.patient === id);
  open(`<h3>${esc(p.name)}</h3><p dir="ltr" class="muted">${esc(p.phone)}</p>${p.notes ? `<p>${esc(p.notes)}</p>` : ""}
    <h4>الزيارات</h4><ul class="hist">${appts.map((a) => `<li>${dayOf(a.at)} · ${esc(S.services[a.service]?.name)} · ${STATUS[a.status]}</li>`).join("") || "<li>—</li>"}</ul>
    <h4>المدفوعات</h4><ul class="hist">${pays.map((x) => `<li class="${S.reversed[x.n] ? "rev" : ""}">وصل #${x.receipt} · ${dayOf(x.ts)} · ${da(x.amount)}</li>`).join("") || "<li>—</li>"}</ul>
    <div class="row"><button class="btn" data-act="appt" data-for="${esc(id)}">+ موعد</button><button class="btn ghost" data-close>إغلاق</button></div>`);
}

function dashView() {
  const A = alerts(S, today(), who), unseen = A.filter((a) => !a.seen);
  const days = [...Array(14)].map((_, i) => dayOf(Date.now() - (13 - i) * 864e5));
  const inc = days.map((d) => S.pays.filter((p) => dayOf(p.ts) === d && !S.reversed[p.n]).reduce((a, p) => a + p.amount, 0));
  const max = Math.max(1, ...inc);
  const month = today().slice(0, 7), live = S.pays.filter((p) => !S.reversed[p.n] && dayOf(p.ts).startsWith(month));
  const sum = (arr, key) => Object.entries(arr.reduce((m, p) => ((m[key(p)] = (m[key(p)] || 0) + p.amount), m), {})).sort((a, b) => b[1] - a[1]);
  const exps = S.exps.filter((x) => !S.reversed[x.n] && dayOf(x.ts).startsWith(month)).reduce((a, x) => a + x.amount, 0);
  const inM = live.reduce((a, p) => a + p.amount, 0);
  const lastBackup = localStorage.getItem("dhoha-backup"), stale = online && (!lastBackup || lastBackup < dayOf(Date.now() - 7 * 864e5));
  return `<div class="head"><h2>لوحة الدكتورة</h2><div><button class="btn ${stale ? "warn" : "ghost"}" data-act="backup">نسخة احتياطية</button> <button class="btn ghost" data-act="csv">تصدير السجل (Excel)</button></div></div>
    ${stale ? `<p class="rule">مرّ أكثر من أسبوع على آخر نسخة احتياطية على هذا الجهاز. اضغطي «نسخة احتياطية» واحفظي الملف في مكان آمن (Google Drive مثلًا).</p>` : ""}
    <div class="kpis">
      <div><span>مداخيل الشهر</span><b>${da(inM)}</b></div><div><span>مصاريف الشهر</span><b>${da(exps)}</b></div>
      <div><span>الصافي</span><b>${da(inM - exps)}</b></div><div><span>تنبيهات جديدة</span><b class="${unseen.length ? "red" : ""}">${unseen.length}</b></div></div>
    <section class="card"><h3>التنبيهات</h3>
      ${A.length ? `<ul class="alerts">${A.map((a) => `<li class="${a.red ? "red" : ""} ${a.seen ? "seen" : ""}"><span>${esc(a.day)}</span><p>${esc(a.text)}${a.who ? ` <em>— ${esc(a.who)}</em>` : ""}</p>${a.seen ? "" : `<button class="soft" data-ack="${esc(a.key)}">اطّلعت</button>`}</li>`).join("")}</ul>` : `<p class="empty">لا شيء يستدعي الانتباه ✓</p>`}</section>
    <section class="card"><h3>المداخيل — آخر 14 يومًا</h3><div class="bars">${inc.map((v, i) => `<div title="${days[i]}: ${da(v)}"><i style="height:${(v / max) * 100}%"></i><span>${days[i].slice(8)}</span></div>`).join("")}</div></section>
    <div class="two">
      <section class="card"><h3>حسب الخدمة (هذا الشهر)</h3>${sum(live, (p) => S.services[p.service]?.name || "؟").map(([k, v]) => `<p class="line"><span>${esc(k)}</span><b>${da(v)}</b></p>`).join("") || "—"}</section>
      <section class="card"><h3>حسب الموظفة (هذا الشهر)</h3>${sum(live, (p) => who(p.by)).map(([k, v]) => `<p class="line"><span>${esc(k)}</span><b>${da(v)}</b></p>`).join("") || "—"}
        <h3>آخر الدخول</h3>${S.logins.slice(-5).reverse().map((l) => `<p class="line"><span>${esc(who(l.by))}</span><b>${dayOf(l.ts)} ${time(l.ts)}</b></p>`).join("")}</section>
    </div>`;
}

const LABEL = { service: "خدمة", patient: "مريض جديد", appt: "موعد", status: "حالة موعد", pay: "تحصيل", expense: "مصروف", reverse: "إلغاء", stock: "دخول سلعة", count: "جرد", close: "إغلاق صندوق", ack: "اطّلاع", login: "دخول" };
function logView() {
  return `<div class="head"><h2>السجل الكامل (${J.entries.length} عملية)</h2></div>
    <p class="rule">كل عملية مرقمة ومختومة ببصمة العملية التي قبلها. أي تعديل خفي يكسر السلسلة ويظهر في الأعلى باللون الأحمر.</p>
    <table class="log"><thead><tr><th>#</th><th>الوقت</th><th>بواسطة</th><th>العملية</th><th>التفاصيل</th><th>البصمة</th></tr></thead><tbody>
    ${J.entries.slice().reverse().slice(0, 300).map((e) => `<tr class="${e.type === "reverse" ? "rev" : ""}"><td>${e.n}</td><td>${dayOf(e.ts)} ${time(e.ts)}</td><td>${esc(who(e.by))}</td><td>${LABEL[e.type] || esc(e.type)}</td><td class="mono">${esc(describe(e))}</td><td class="mono">${e.h.slice(0, 10)}</td></tr>`).join("")}
    </tbody></table>`;
}
function describe(e) {
  const d = e.d, s = (id) => S.services[id]?.name || "";
  switch (e.type) {
    case "pay": return `${s(d.service)} · ${da(d.amount)} · ${METHODS[d.method]}${d.reason ? " · " + d.reason : ""}`;
    case "expense": return `${d.label} · ${da(d.amount)}`;
    case "reverse": return `العملية #${d.ref} · ${d.reason}`;
    case "close": return `المتوقع ${da(d.expected)} · المعدود ${da(d.counted)}`;
    case "patient": return d.name;
    case "appt": return `${S.patients[d.patient]?.name || ""} · ${s(d.service)}`;
    case "status": return STATUS[d.status];
    case "service": return `${d.name} · ${da(d.price)}`;
    case "stock": return `${s(d.service)} +${d.qty}`;
    case "count": return `${s(d.service)} = ${d.counted}`;
    default: return "";
  }
}

function settingsView() {
  return `<div class="head"><h2>الخدمات والأسعار</h2><button class="btn" data-act="service">+ خدمة / منتج</button></div>
    <p class="rule">الأسعار هنا تجريبية — تُعدّل حسب أسعار المركز. كل تعديل يبقى مسجلًا في السجل.</p>
    <table><thead><tr><th>الخدمة</th><th>السعر</th><th>المخزون</th><th></th></tr></thead><tbody>
    ${Object.values(S.services).map((s) => `<tr><td>${esc(s.name)}</td><td>${da(s.price)}</td><td>${s.product ? s.stock ?? 0 : "—"}</td><td class="acts"><button class="soft" data-edit-svc="${esc(s.id)}">تعديل السعر</button>${s.product ? `<button class="soft" data-stock="${esc(s.id)}">+ مخزون</button><button class="soft" data-count="${esc(s.id)}">جرد</button>` : ""}</td></tr>`).join("")}
    </tbody></table>
    ${online ? "" : `<section class="card demo-tools"><h3>للتجربة فقط</h3>
      <p>اضغطي «محاكاة سرقة» لتري ما يحدث لو غيّر أحدهم مبلغ وصل قديم مباشرة في البيانات.</p>
      <button class="btn warn" data-act="tamper">محاكاة سرقة: تعديل وصل قديم خفية</button>
      <button class="btn ghost" data-act="reset">إعادة البيانات التجريبية</button></section>`}`;
}

/* ---------- dialogs ---------- */
const dlg = $("#dlg");
function open(html) { dlg.innerHTML = html; dlg.showModal(); }
function form(title, fields, onOk, extra = "") {
  open(`<form method="dialog" data-dlg><h3>${title}</h3>${extra}${fields.map((f) => `<label>${f.label}${
    f.options ? `<select name="${f.name}">${f.options}</select>`
    : f.type === "textarea" ? `<textarea name="${f.name}" ${f.required ? "required" : ""}></textarea>`
    : `<input name="${f.name}" type="${f.type || "text"}" value="${esc(f.value ?? "")}" ${f.required ? "required" : ""} ${f.type === "number" ? 'min="0" step="1" inputmode="numeric"' : ""}>`}</label>`).join("")}
    <p class="err" hidden></p><div class="row"><button class="btn">حفظ</button><button class="btn ghost" type="button" data-close>إلغاء</button></div></form>`);
  $("form", dlg).onsubmit = async (ev) => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(ev.target));
    const btn = $(".btn", ev.target);
    btn.disabled = true; // a slow connection must not turn two taps into two receipts
    const err = await onOk(v);
    btn.disabled = false;
    if (err) { const p = $(".err", dlg); p.textContent = err; p.hidden = false; return; }
    dlg.close();
  };
}

function payForm(appt) {
  if (!Object.keys(S.services).length) return alert("لا توجد خدمات بعد. تضيفها الدكتورة من «الإعدادات».");
  const a = appt && S.appts[appt], svc0 = a?.service || Object.keys(S.services)[0];
  form("تحصيل — وصل جديد", [
    { name: "patient", label: "المريض", options: ptOpts(a?.patient) },
    { name: "service", label: "الخدمة / المنتج", options: svcOpts(svc0) },
    { name: "amount", label: "المبلغ المقبوض (دج)", type: "number", value: S.services[svc0]?.price, required: true },
    { name: "method", label: "طريقة الدفع", options: Object.entries(METHODS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("") },
    { name: "reason", label: "سبب التخفيض (إجباري إذا كان المبلغ أقل من السعر)" },
  ], async (v) => {
    const list = S.services[v.service].price, amount = +v.amount;
    if (!(amount >= 0)) return "المبلغ غير صحيح";
    if (amount < list && !v.reason.trim()) return `المبلغ أقل من السعر (${da(list)}): اكتبي سبب التخفيض`;
    let n;
    try { n = await save("pay", { patient: v.patient || null, appt: a && a.service === v.service ? a.id : null, service: v.service, amount, list, method: v.method, qty: 1, reason: v.reason.trim() || undefined }); } catch (e) { console.error(e); return OFFLINE; }
    render(); setTimeout(() => showReceipt(n)); // after the form's own close()
  });
  $("[name=service]", dlg).onchange = (e) => ($("[name=amount]", dlg).value = S.services[e.target.value].price);
}

function showReceipt(n) {
  S = derive(J.entries);
  const p = S.pays.find((x) => x.n === n), pt = S.patients[p.patient], r = S.reversed[n];
  const txt = `مركز ضحى للطب التكميلي\nوصل رقم ${p.receipt}\n${dayOf(p.ts)} ${time(p.ts)}\n${S.services[p.service]?.name}\nالمبلغ: ${da(p.amount)}\nشكرًا لثقتكم`;
  const wa = pt?.phone ? `https://wa.me/213${pt.phone.replace(/\D/g, "").replace(/^0/, "")}?text=${encodeURIComponent(txt)}` : null;
  open(`<div class="receipt"><img src="../img/line-lotus.webp" alt=""><h3>مركز ضحى للطب التكميلي</h3>
    <p class="big">وصل رقم ${String(p.receipt).padStart(4, "0")}</p>${r ? `<p class="red">مُلغى: ${esc(r.reason)}</p>` : ""}
    <p class="line"><span>التاريخ</span><b>${dayOf(p.ts)} ${time(p.ts)}</b></p>
    <p class="line"><span>المريض</span><b>${esc(pt?.name || "زبون عابر")}</b></p>
    <p class="line"><span>الخدمة</span><b>${esc(S.services[p.service]?.name)}</b></p>
    <p class="line"><span>المبلغ</span><b>${da(p.amount)}</b></p>
    <p class="line"><span>الطريقة</span><b>${METHODS[p.method]}</b></p>
    <p class="line"><span>استلمته</span><b>${esc(who(p.by))}</b></p></div>
    <p class="muted">إرسال الوصل للمريض يجعله شاهدًا على كل دينار.</p>
    <div class="row">${wa ? `<a class="btn" href="${wa}" target="_blank" rel="noopener">إرسال عبر واتساب</a>` : ""}<button class="btn ghost" data-act="print">طباعة</button><button class="btn ghost" data-close>إغلاق</button></div>`);
}

/* ---------- events ---------- */
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button, [data-close]");
  if (!b) return;
  const ds = b.dataset;
  if ("close" in ds) return dlg.close();
  if (ds.tab) { tab = ds.tab; return render(); }
  if (ds.status) return add("status", { appt: ds.id, status: ds.status }).then((err) => (err ? alert(err) : ds.status === "came" && payForm(ds.id)));
  if (ds.pay) return payForm(ds.pay);
  if (ds.receipt) return showReceipt(+ds.receipt);
  if (ds.patient) return patientFile(ds.patient);
  if (ds.ack) return add("ack", { key: ds.ack }).then((err) => err && alert(err));
  if (ds.reverse) return form(`إلغاء العملية #${ds.reverse}`, [{ name: "reason", label: "السبب (سيظهر للدكتورة)", type: "textarea", required: true }],
    (v) => (v.reason.trim().length < 3 ? "اكتبي السبب بوضوح" : add("reverse", { ref: +ds.reverse, reason: v.reason.trim() })),
    `<p class="rule">العملية لن تُحذف: ستبقى ظاهرة مشطوبة مع اسمك والسبب.</p>`);
  if (ds.editSvc) { const s = S.services[ds.editSvc]; return form(`سعر «${esc(s.name)}»`, [{ name: "price", label: "السعر (دج)", type: "number", value: s.price, required: true }], (v) => add("service", { id: s.id, price: +v.price })); }
  if (ds.stock) return form("دخول سلعة", [{ name: "qty", label: "الكمية", type: "number", required: true }], (v) => add("stock", { service: ds.stock, qty: +v.qty }));
  if (ds.count) return form("جرد المنتج", [{ name: "counted", label: "العدد الموجود فعلًا", type: "number", required: true }], (v) => add("count", { service: ds.count, counted: +v.counted }));
  switch (ds.act) {
    case "logout": sessionStorage.removeItem("dhoha-user"); if (online) await sb.auth.signOut(); me = null; tab = "today"; return render();
    case "print": return print();
    case "localdir": {
      // Needs a click: the browser only grants folder access on a user gesture.
      try {
        if (dir) await dir.requestPermission({ mode: "readwrite" });
        else { dir = await showDirectoryPicker({ mode: "readwrite" }); await kv("readwrite", (st) => st.put(dir, "dir")); }
      } catch { return; } // she closed the picker
      return localCopy();
    }
    case "backup": {
      // The complete journal with its seals: enough to rebuild everything and to prove nothing was altered.
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([backupJson()], { type: "application/json" })), download: `dhoha-backup-${today()}.json` });
      a.click(); localStorage.setItem("dhoha-backup", today()); return render();
    }
    case "pay": return payForm();
    case "service": return form("خدمة أو منتج جديد", [
      { name: "name", label: "الاسم", required: true }, { name: "price", label: "السعر (دج)", type: "number", required: true },
      { name: "product", label: "النوع", options: `<option value="">خدمة (جلسة)</option><option value="1">منتج يُباع وله مخزون</option>` },
    ], (v) => add("service", { id: uid(), name: v.name.trim(), price: +v.price, ...(v.product && { product: true }) }));
    case "expense": return form("مصروف جديد", [
      { name: "label", label: "الوصف", required: true }, { name: "amount", label: "المبلغ (دج)", type: "number", required: true },
      { name: "method", label: "من", options: `<option value="cash">من الصندوق (نقدًا)</option><option value="ccp">CCP / بنك</option>` },
    ], (v) => add("expense", { label: v.label.trim(), amount: +v.amount, method: v.method }));
    case "patient": return form("مريض جديد", [
      { name: "name", label: "الاسم الكامل", required: true }, { name: "phone", label: "الهاتف", type: "tel" }, { name: "notes", label: "ملاحظات", type: "textarea" },
    ], (v) => add("patient", { id: uid(), name: v.name.trim(), phone: v.phone.trim(), notes: v.notes.trim() }));
    case "appt": {
      const d = today();
      return form("موعد جديد", [
        { name: "patient", label: "المريض", options: Object.values(S.patients).map((p) => `<option value="${esc(p.id)}" ${p.id === ds.for ? "selected" : ""}>${esc(p.name)}</option>`).join("") },
        { name: "service", label: "الخدمة", options: svcOpts() },
        { name: "day", label: "اليوم", type: "date", value: d, required: true }, { name: "hour", label: "الساعة", type: "time", value: "10:00", required: true },
      ], (v) => (v.patient ? add("appt", { id: uid(), patient: v.patient, service: v.service, at: Date.parse(`${v.day}T${v.hour}:00+01:00`) }) : "أضيفي المريض أولًا من صفحة المرضى"));
    }
    case "close": {
      const d = today(), exp = cashExpected(S, d);
      return form("إغلاق صندوق اليوم", [{ name: "counted", label: "النقود الموجودة فعلًا في الصندوق (دج)", type: "number", required: true }, { name: "note", label: "ملاحظة (إن وُجد فرق)" }],
        (v) => add("close", { day: d, expected: exp, counted: +v.counted, note: v.note.trim() || undefined }),
        `<p class="rule">عدّي النقود أولًا. المبلغ المتوقع يُحسب تلقائيًا ويُقارن بما كتبتِه.</p>`);
    }
    case "csv": {
      const rows = [["#", "التاريخ", "الساعة", "بواسطة", "العملية", "التفاصيل", "البصمة"], ...J.entries.map((e) => [e.n, dayOf(e.ts), time(e.ts), who(e.by), LABEL[e.type], describe(e), e.h])];
      const csv = "\ufeff" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: `dhoha-journal-${today()}.csv` });
      return a.click();
    }
    case "tamper": {
      if (online) return;
      const e = J.entries.find((x) => x.type === "pay");
      e.d.amount = Math.max(0, e.d.amount - 1000); // what a thief would do: lower an old receipt and pocket the difference
      persist(); broken = await J.verify(); return render();
    }
    case "reset": if (online) return; localStorage.removeItem(KEY); return boot();
  }
});

document.addEventListener("submit", async (e) => {
  if (e.target.dataset.form !== "login") return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target));
  if (online) {
    const btn = $(".btn", e.target), fail = (m) => { btn.disabled = false; alert(m); };
    btn.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: v.email.trim(), password: v.password });
    if (error) return fail(error.status === 400 ? "البريد أو كلمة السر غير صحيحة" : "تعذّر الاتصال. تحققي من الإنترنت.");
    try { const denied = await enter(); if (denied) return fail(denied); } catch (err) { console.error(err); return fail("تعذّر تحميل البيانات. تحققي من الإنترنت."); }
    loadErr = false;
  } else {
    const u = USERS.find((x) => x.id === v.user);
    if (u.pin !== v.pin) return alert("رمز خاطئ");
    me = u; sessionStorage.setItem("dhoha-user", u.id);
    tab = u.role === "owner" ? "dash" : "today";
  }
  render();
  await add("login", {});
});
document.addEventListener("input", (e) => {
  if (!("search" in e.target.dataset)) return;
  q = e.target.value.trim(); render();
  const s = $("[data-search]"); s.focus(); s.setSelectionRange(q.length, q.length);
});

// Pick up what the other device typed: when coming back to the tab, and every minute. Never while a form is open.
if (online) {
  const refresh = async () => { if (!me || dlg.open || document.hidden) return; try { if (await sync()) render(); } catch {} };
  document.addEventListener("visibilitychange", refresh);
  setInterval(refresh, 60e3);
}

/* ---------- demo data ---------- */
async function seed() {
  const day = (back, h) => Date.parse(`${dayOf(Date.now() - back * 864e5)}T${h}:00+01:00`);
  const A = (type, d, by, ts) => J.append(type, d, by, ts);
  const t0 = day(6, "08:30");
  // Demo prices: only the sciatica pack (2500 DA) was ever published by the center.
  const svcs = [["hij", "حجامة رطبة", 2000], ["dry", "حجامة جافة", 1500], ["bee", "جلسة سمّ النحل", 2500], ["ozo", "جلسة أوزون", 3000],
    ["sci", "باك عرق النسا", 2500], ["mas", "تدليك", 2500], ["lym", "تصريف لمفاوي", 3000], ["cav", "كافيتيشن", 3000],
    ["skin", "تنظيف البشرة العميق", 2500], ["ana", "التحليل الإلكتروني", 1500], ["kid", "جلسة نمو للأطفال", 1500], ["kh", "علاج الخلعة", 1000]];
  for (const [id, name, price] of svcs) await A("service", { id, name, price }, "owner", t0);
  await A("service", { id: "elx", name: "كريم Bee Elixir", price: 3500, product: true }, "owner", t0);
  await A("stock", { service: "elx", qty: 20 }, "owner", t0);
  const names = [["أمينة ب.", "0550112233"], ["فاطمة ز.", "0661223344"], ["خديجة م.", "0770334455"], ["سارة ك.", "0551445566"], ["مريم ع.", "0662556677"], ["نور الهدى س.", "0773667788"]];
  const P = names.map(([name, phone]) => ({ id: uid(), name, phone }));
  for (const p of P) await A("patient", p, "staff", t0);
  const visit = async (back, h, p, svc, { pay = true, amount, reason, method = "cash" } = {}) => {
    const id = uid(), ts = day(back, h), price = svcs.find((s) => s[0] === svc)[2];
    await A("appt", { id, patient: p.id, service: svc, at: ts }, "staff", ts - 864e5);
    if (back === 0) return;
    await A("status", { appt: id, status: "came" }, "staff", ts + 40 * 6e4);
    if (pay) await A("pay", { patient: p.id, appt: id, service: svc, amount: amount ?? price, list: price, method, qty: 1, reason }, "staff", ts + 45 * 6e4);
  };
  const closeDay = async (back, short = 0, note) => {
    const S0 = derive(J.entries), d = dayOf(day(back, "12:00")), exp = cashExpected(S0, d);
    await A("close", { day: d, expected: exp, counted: exp - short, note }, "staff", day(back, "18:30"));
  };
  await visit(5, "09:00", P[0], "hij"); await visit(5, "10:30", P[1], "mas"); await visit(5, "14:00", P[2], "bee", { method: "bm" });
  await A("expense", { label: "كؤوس ومشارط معقّمة", amount: 4000, method: "cash" }, "staff", day(5, "16:00"));
  await closeDay(5);
  await visit(4, "09:30", P[3], "sci"); await visit(4, "11:00", P[4], "lym"); await visit(4, "15:00", P[5], "kid", { amount: 750, reason: "عرض الأطفال 50%" });
  await A("pay", { service: "elx", amount: 3500, list: 3500, method: "cash", qty: 1 }, "staff", day(4, "16:10"));
  await closeDay(4);
  await visit(3, "10:00", P[1], "ozo"); await visit(3, "11:30", P[0], "dry", { pay: false }); await visit(3, "14:30", P[2], "skin");
  const bad = await A("pay", { patient: P[2].id, service: "cav", amount: 3000, list: 3000, method: "cash", qty: 1 }, "staff", day(3, "15:10"));
  await A("reverse", { ref: bad.n, reason: "خطأ في الخدمة" }, "staff", day(3, "17:50"));
  await closeDay(3, 1500, "لا أعرف من أين جاء الفرق");
  await visit(2, "09:00", P[4], "ana"); await visit(2, "10:00", P[3], "hij");
  await A("pay", { service: "elx", amount: 2000, list: 3500, method: "cash", qty: 1, reason: "صديقة" }, "staff", day(2, "12:00"));
  await A("pay", { service: "elx", amount: 3500, list: 3500, method: "cash", qty: 1 }, "staff", day(2, "13:00"));
  await closeDay(2);
  await visit(1, "09:30", P[5], "kh"); await visit(1, "11:00", P[1], "cav"); await visit(1, "15:00", P[0], "mas");
  await A("expense", { label: "زيوت تدليك", amount: 2500, method: "cash" }, "staff", day(1, "16:00"));
  await A("count", { service: "elx", counted: 16 }, "owner", day(1, "18:00"));
  await closeDay(1);
  await visit(0, "09:00", P[2], "bee"); await visit(0, "11:00", P[3], "mas"); await visit(0, "15:30", P[4], "hij");
  persist();
}

boot();
