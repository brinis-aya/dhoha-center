// Services as announced on the center's own Facebook/Instagram posts (no prices: past ones were time-limited offers).
const SERVICES = [
  ["الحجامة الرطبة", "Hijama humide", "في أيام السنّة وغيرها، بأدوات معقّمة تُستعمل مرة واحدة.", "Aux jours de la Sunna ou sur rendez-vous, outils stériles à usage unique."],
  ["الحجامة الجافة", "Hijama sèche (ventouses)", "كؤوس شفط بدون جرح، لتنشيط الدورة الدموية وإرخاء العضلات.", "Ventouses sans incision pour activer la circulation et détendre les muscles."],
  ["العلاج بسمّ النحل", "Apithérapie (venin d'abeille)", "تقنية طبيعية تُطبَّق حسب كل حالة وبعد التشخيص.", "Technique naturelle, appliquée au cas par cas après diagnostic."],
  ["العلاج بالأوزون", "Ozonothérapie", "يُستعمل وحده أو مع سمّ النحل ضمن برنامج علاجي.", "Seule ou associée au venin d'abeille dans un programme de soins."],
  ["الإبر الصينية", "Aiguilles chinoises", "تقنية تقليدية تُدمج في برامج آلام الظهر والمفاصل.", "Technique traditionnelle intégrée aux programmes dos et articulations."],
  ["باك عرق النسا", "Pack sciatique", "تشخيص دقيق، حجامة جافة ورطبة، إبر صينية وأجهزة متطورة.", "Diagnostic, hijama sèche et humide, aiguilles et appareils modernes."],
  ["التدليك", "Massage", "تدليك علاجي واسترخائي في فضاء هادئ.", "Massage thérapeutique et relaxant dans un cadre calme."],
  ["التصريف اللمفاوي", "Drainage lymphatique", "ضغط خفيف وإيقاعي لتخفيف الانتفاخ واحتباس السوائل.", "Pressions douces et rythmées contre gonflements et rétention d'eau."],
  ["الكافيتيشن", "Cavitation", "تقنية بالموجات لنحت الجسم.", "Technique par ultrasons pour le remodelage de la silhouette."],
  ["تنظيف البشرة العميق", "Nettoyage de peau en profondeur", "عناية كاملة بالوجه لبشرة نقية ومشرقة.", "Soin complet du visage pour une peau nette et lumineuse."],
  ["التحليل الإلكتروني", "Analyse électronique", "فحص بجهاز تحليل الجسم يساعد على توجيه البرنامج.", "Bilan par appareil d'analyse corporelle pour orienter le programme."],
  ["الطب بالأعشاب", "Phytothérapie", "وصفات ونصائح بالأعشاب من طبيبة أعشاب مختصة.", "Conseils et préparations à base de plantes par une herboriste."],
  ["جلسات النمو للأطفال", "Séances de croissance (enfants)", "برامج خاصة بالأطفال مع عروض مخصّصة لهم.", "Programmes dédiés aux enfants, avec des offres spéciales."],
  ["علاج الخلعة", "Prise en charge de la frayeur (khal'a)", "للصغار والكبار، بهدوء ولطف.", "Pour petits et grands, avec douceur."],
  ["العناية النفسية", "Soin psychologique", "إنصات ومرافقة، لأن الراحة النفسية جزء من العلاج.", "Écoute et accompagnement : le bien-être psychique fait partie du soin."],
];

let fr = localStorage.getItem("dhoha-lang") === "fr";
const $ = (s) => document.querySelector(s);

const TINTS = ["rgba(242,167,201,.6)", "rgba(201,168,240,.6)", "rgba(149,226,212,.5)", "rgba(241,207,143,.55)"];
function renderServices() {
  const step = 360 / SERVICES.length;
  $("#grid").innerHTML = SERVICES.map(([ar, f, dAr, dFr], i) =>
    `<article class="svc" style="--a:${i * step}deg;--c:${TINTS[i % 4]}"><span class="ico" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><h3>${fr ? f : ar}</h3><p>${fr ? dFr : dAr}</p></article>`).join("");
}

// Sunnah hijama days = 17, 19, 21 of the Hijri month (Umm al-Qura calendar; local moon sighting may shift by a day).
function hijamaDays(n = 6) {
  const hDay = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric" });
  const out = [], d = new Date(); d.setHours(12, 0, 0, 0);
  for (let i = 0; i < 120 && out.length < n; i++, d.setDate(d.getDate() + 1))
    if ([17, 19, 21].includes(+hDay.format(d))) out.push(new Date(d));
  return out;
}

function renderDays() {
  const loc = fr ? "fr-DZ" : "ar-DZ";
  const g = new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long" });
  const h = new Intl.DateTimeFormat(fr ? "fr-u-ca-islamic-umalqura" : "ar-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "long" });
  const days = hijamaDays();
  $("#days").innerHTML = days.map((d, i) => `<li><b>${g.format(d)}</b><span>${h.format(d)}</span><button class="ics" type="button" data-i="${i}" title="${fr ? "Ajouter au calendrier" : "أضيفيه إلى التقويم"}" aria-label="${fr ? "Ajouter au calendrier" : "أضيفيه إلى التقويم"}">+</button></li>`).join("");
  // Countdown to the next Sunnah day.
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const n = Math.round((days[0] - today) / 864e5);
  $("#countdown").textContent = fr ? (n === 0 ? "Aujourd'hui est un jour de Sunna" : `Prochain jour dans ${n} jour${n > 1 ? "s" : ""}`)
                                   : (n === 0 ? "اليوم يوم سنّة" : n === 1 ? "اليوم السنّي القادم غدًا" : `اليوم السنّي القادم بعد ${n} أيام`);
  $("#days").onclick = (e) => { const b = e.target.closest(".ics"); if (b) downloadIcs(days[+b.dataset.i]); };
}

// A one-day calendar event, so the visitor gets reminded on her phone.
function downloadIcs(d) {
  const ymd = (x) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, "0")}${String(x.getDate()).padStart(2, "0")}`;
  const next = new Date(d); next.setDate(d.getDate() + 1);
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dhoha//Hijama//AR", "BEGIN:VEVENT", `UID:${ymd(d)}@dhoha`, `DTSTAMP:${ymd(new Date())}T000000Z`,
    `DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(next)}`, `SUMMARY:${fr ? "Jour de hijama (Sunna) — Centre Dhoha" : "يوم حجامة سنّي — مركز ضحى"}`,
    "DESCRIPTION:wa.me/213797974241", "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:Hijama", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = `hijama-${ymd(d)}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- booking in a minute: the request arrives ready on WhatsApp ----------
const bk = { svc: null, day: null, time: null };
function renderBooking() {
  const sunna = hijamaDays(8).map((d) => d.toDateString());
  const dayFmt = new Intl.DateTimeFormat(fr ? "fr-DZ" : "ar-DZ", { weekday: "short" }), numFmt = new Intl.DateTimeFormat(fr ? "fr-DZ" : "ar-DZ", { day: "numeric", month: "short" });
  const days = [...Array(21)].map((_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i + 1); return d; });
  $("#bkSvc").innerHTML = SERVICES.map(([ar, f], i) => `<button type="button" class="chip" data-k="svc" data-v="${i}" aria-pressed="${bk.svc === i}">${fr ? f : ar}</button>`).join("");
  $("#bkDay").innerHTML = days.map((d) => `<button type="button" class="chip day${sunna.includes(d.toDateString()) ? " sunna" : ""}" data-k="day" data-v="${d.toDateString()}" aria-pressed="${bk.day === d.toDateString()}">${dayFmt.format(d)}<small>${numFmt.format(d)}</small></button>`).join("");
  const T = fr ? ["Matin", "Midi", "Après-midi"] : ["صباحًا", "منتصف النهار", "مساءً"];
  $("#bkTime").innerHTML = T.map((t, i) => `<button type="button" class="chip" data-k="time" data-v="${i}" aria-pressed="${bk.time === i}">${t}</button>`).join("");
  bookSummary();
}
function bookSummary() {
  const btn = $("#bookForm .btn");
  const T = fr ? ["le matin", "à midi", "l'après-midi"] : ["صباحًا", "منتصف النهار", "مساءً"];
  const ok = bk.svc !== null && bk.day && bk.time !== null;
  btn.disabled = !ok;
  if (!ok) { $("#bkSum").textContent = fr ? "Choisissez un soin, un jour et un moment." : "اختاري الخدمة واليوم والوقت."; return null; }
  const d = new Date(bk.day), name = $("#bkName").value.trim();
  const dateTxt = new Intl.DateTimeFormat(fr ? "fr-DZ" : "ar-DZ", { weekday: "long", day: "numeric", month: "long" }).format(d);
  const svc = SERVICES[bk.svc][fr ? 1 : 0];
  const msg = fr ? `Bonjour, ${name ? `je m'appelle ${name}. ` : ""}Je souhaite réserver : ${svc}, ${dateTxt}, ${T[bk.time]}. Merci de me confirmer l'heure.`
                 : `السلام عليكم، ${name ? `معك ${name}. ` : ""}أريد حجز موعد: ${svc}، يوم ${dateTxt}، ${T[bk.time]}. أرجو تأكيد الساعة.`;
  $("#bkSum").textContent = `${svc} · ${dateTxt} · ${T[bk.time]}`;
  return msg;
}
$("#bookForm").addEventListener("click", (e) => {
  const c = e.target.closest(".chip"); if (!c) return;
  const k = c.dataset.k; bk[k] = k === "day" ? c.dataset.v : +c.dataset.v;
  c.parentElement.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", x === c));
  bookSummary();
});
$("#bkName").addEventListener("input", bookSummary);
$("#bookForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const msg = bookSummary(); if (!msg) return;
  window.open(`https://wa.me/213797974241?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
});

// ---------- before / after tabs with a gliding pill ----------
function moveGlider() {
  const on = document.querySelector('.tabs [aria-selected="true"]'), gl = $(".tab-glider");
  if (!on) return;
  gl.style.left = `${on.offsetLeft}px`; gl.style.width = `${on.offsetWidth}px`;
}
document.querySelector(".tabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]"); if (!b) return;
  document.querySelectorAll(".tabs [data-tab]").forEach((x) => x.setAttribute("aria-selected", x === b));
  document.querySelectorAll(".tips").forEach((t) => t.classList.toggle("on", t.id === b.dataset.tab));
  moveGlider();
});
addEventListener("resize", moveGlider);
document.fonts?.ready.then(moveGlider);

function applyLang() {
  document.documentElement.lang = fr ? "fr" : "ar";
  document.documentElement.dir = fr ? "ltr" : "rtl";
  document.querySelectorAll("[data-fr]").forEach((el) => {
    el.dataset.ar ??= el.innerHTML;
    el.innerHTML = fr ? el.dataset.fr : el.dataset.ar;
  });
  $("#lang").textContent = fr ? "ع" : "FR";
  renderServices(); renderDays(); renderBooking(); moveGlider();
}

$("#lang").onclick = () => { fr = !fr; localStorage.setItem("dhoha-lang", fr ? "fr" : "ar"); applyLang(); };
applyLang();

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Staggered reveal: each block fades up out of a soft blur as it enters the screen.
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add("in"); io.unobserve(e.target);
  e.target.querySelectorAll("[data-count]").forEach(countUp);
}), { threshold: 0.15 });
function watch() {
  document.querySelectorAll("main > section:not(.hero):not(.services):not(.steps):not(.faq):not(.reviews) > *, .reviews > :not(.review-grid), .cards > *, .days > li, .step-list > li, .faq-list > details, .review-grid > .review, .steps > :not(ol), .faq > h2").forEach((el) => {
    if (el.classList.contains("reveal")) return;
    el.classList.add("reveal");
    el.style.setProperty("--d", `${Math.min([...el.parentElement.children].indexOf(el), 8) * 0.08}s`);
    io.observe(el);
  });
}
watch();
$("#lang").addEventListener("click", () => { watch(); document.querySelectorAll(".days li").forEach((el) => el.classList.add("in")); });

function countUp(el) {
  const end = +el.dataset.count, t0 = performance.now(), dur = reduce ? 1 : 1800;
  const step = (now) => { const k = Math.min((now - t0) / dur, 1); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// Scroll-driven scenes: the hero text dissolves as the lotus blooms, then the services wheel turns.
const nav = $(".nav"), hero = $("#hero"), ring = $("#services"), cyl = $("#grid");
if (reduce) ring.classList.add("flat");
const prog = (el) => { const r = el.getBoundingClientRect(); return Math.min(Math.max(-r.top / Math.max(r.height - innerHeight, 1), 0), 1); };
let rot = 0;
function onScroll() {
  nav.classList.toggle("scrolled", scrollY > innerHeight * 0.4);
  hero.style.setProperty("--p", prog(hero).toFixed(3));
}
addEventListener("scroll", onScroll, { passive: true }); onScroll();
(function spin() {
  requestAnimationFrame(spin);
  if (reduce) return;
  const r = ring.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const dir = document.documentElement.dir === "rtl" ? 1 : -1;
  const target = dir * prog(ring) * (360 - 360 / 15) * 1.0;
  rot += (target - rot) * 0.08;                                           // eased, so the wheel glides
  cyl.style.setProperty("--rot", `${rot}deg`);
  // Cards dim as they turn away from the viewer.
  cyl.querySelectorAll(".svc").forEach((c, i) => {
    const a = ((i * 24 + rot) % 360 + 540) % 360 - 180, k = Math.cos(a * Math.PI / 180);
    c.style.opacity = Math.max(0.12, k).toFixed(2);
    c.style.filter = k > 0.92 ? "none" : `blur(${((1 - k) * 3).toFixed(1)}px)`;
  });
})();

// Soft glow that trails the pointer.
const glow = $(".cursor");
if (!reduce && matchMedia("(hover: hover)").matches) {
  let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
  addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; glow.classList.add("on"); }, { passive: true });
  (function move() { x += (tx - x) * 0.12; y += (ty - y) * 0.12; glow.style.transform = `translate(${x}px,${y}px)`; requestAnimationFrame(move); })();

  // Magnetic buttons: they lean toward the pointer.
  document.querySelectorAll(".magnetic").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    });
    b.addEventListener("pointerleave", () => (b.style.transform = ""));
  });
}

// Seamless marquee: the strip is doubled so the loop never shows a gap.
const mq = $(".marquee div"); mq.innerHTML += mq.innerHTML;

// The WhatsApp button slides in once the hero is behind you.
const wa = $(".wa-float");
addEventListener("scroll", () => wa.classList.toggle("show", scrollY > innerHeight * 0.7), { passive: true });

// The meditating figure drifts a little with the pointer.
if (!reduce && matchMedia("(pointer: fine)").matches) {
  const stage = $(".hero-stage"); let tx = 0, ty = 0, x = 0, y = 0;
  addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  (function drift() { requestAnimationFrame(drift); x += (tx - x) * 0.04; y += (ty - y) * 0.04;
    stage.style.setProperty("--mx", x.toFixed(3)); stage.style.setProperty("--my", y.toFixed(3)); })();
}

