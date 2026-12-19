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

// The fifteen services gathered into four calm groups: [ar, fr, tint, line icon, service indexes].
const WORLDS = [
  ["الحجامة وآلام الظهر", "Hijama & douleurs", "#EFD9D5", '<path d="M5 19h14M7 19v-7a5 5 0 0 1 10 0v7M12 7V4M10 4h4"/>', [0, 1, 4, 5]],
  ["علاجات من الطبيعة", "Soins naturels", "#BFC9B3", '<path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l8-8"/>', [2, 3, 11, 10]],
  ["الجسم والجمال", "Corps & beauté", "#E8DCCB", '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>', [6, 7, 8, 9]],
  ["الطفل وراحة النفس", "Enfant & sérénité", "#dcc6ba", '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>', [12, 13, 14]],
];
function renderServices() {
  // details[name] = only one service open at a time, with no script
  $("#grid").innerHTML = WORLDS.map(([ar, f, tint, icon, ids]) =>
    `<article class="world glass" style="--c:${tint}"><header><span class="w-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${icon}</svg></span><h3>${fr ? f : ar}</h3><small>${ids.length} ${fr ? "soins" : "خدمات"}</small></header>
      ${ids.map((i) => `<details name="svc"><summary>${SERVICES[i][fr ? 1 : 0]}</summary><p>${SERVICES[i][fr ? 3 : 2]}</p><button type="button" class="w-book" data-book="${i}">${fr ? "Réserver ce soin" : "احجزي هذه الخدمة"}</button></details>`).join("")}</article>`).join("");
}
// "Book this" carries the choice straight into the booking form.
$("#grid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-book]");
  if (!b) return;
  bk.svc = +b.dataset.book; renderBooking();
  $("#book").scrollIntoView({ behavior: "smooth" });
});

// Herbs in the jar: [ar, fr, shape, tint, traditional use ar, fr, common form ar, fr]. Traditional uses only, never a promise of cure.
// The list is a starting point: the practitioner confirms which herbs she really works with.
const HERBS = [
  ["الحبة السوداء", "Nigelle", "seed", "#6b574d", "من أشهر ما ورد في الطب النبوي. تُستعمل تقليديًا للنشاط العام وفي مواسم البرد.", "Très présente dans la médecine prophétique. Utilisée traditionnellement pour la vitalité et pendant la saison froide.", "حبوب، زيت أو مع العسل", "Graines, huile ou avec du miel"],
  ["الزنجبيل", "Gingembre", "root", "#d9b17a", "يُشرب تقليديًا للدفء، ولتهدئة الغثيان وتسهيل الهضم.", "Bu traditionnellement pour se réchauffer, calmer les nausées et faciliter la digestion.", "منقوع ساخن", "Infusion chaude"],
  ["مكوّن سرّي", "Ingrédient secret", "secret", "#c9a15a", "لكل عشّابة سرّها. هذا المكوّن يدخل في تركيبات المركز، وتخبرك به المختصة قبل أي استعمال.", "Chaque herboriste a son secret. Celui-ci entre dans les préparations du centre ; la praticienne vous le dévoile avant tout usage.", "يُكشف عند الاستشارة", "Révélé en consultation"],
  ["البابونج", "Camomille", "flower", "#ecd27c", "كوب المساء المعروف: للاسترخاء، النوم الهادئ وتهدئة المعدة.", "La tasse du soir : détente, sommeil paisible et estomac apaisé.", "شاي الأعشاب", "Tisane"],
  ["الخزامى", "Lavande", "flower", "#b9a7d1", "رائحتها تُستعمل تقليديًا للهدوء وتخفيف التوتر.", "Son parfum est utilisé traditionnellement pour le calme et contre le stress.", "زيت للتدليك أو منقوع", "Huile de massage ou infusion"],
  ["الزعتر", "Thym", "leaf", "#8f9d80", "رفيق الشتاء: يُستعمل تقليديًا للسعال ونزلات البرد.", "Le compagnon de l'hiver : utilisé traditionnellement contre la toux et le rhume.", "منقوع مع العسل", "Infusion au miel"],
  ["إكليل الجبل", "Romarin", "leaf", "#75866a", "يُستعمل تقليديًا لتنشيط فروة الرأس والتركيز.", "Utilisé traditionnellement pour tonifier le cuir chevelu et la concentration.", "زيت للشعر أو منقوع", "Huile capillaire ou infusion"],
  ["مكوّن سرّي", "Ingrédient secret", "secret", "#c9a15a", "لمسة لا تجدينها في الكتب، موروثة من سنوات الخبرة. تُكشف لكِ في المركز مع وصفتك.", "Une touche qu'on ne trouve pas dans les livres, héritée d'années de pratique. Révélée au centre avec votre préparation.", "يُكشف عند الاستشارة", "Révélé en consultation"],
  ["النعناع", "Menthe", "leaf", "#a3c79c", "للانتعاش وراحة المعدة بعد الأكل.", "Fraîcheur et confort digestif après le repas.", "شاي الأعشاب", "Tisane"],
  ["القرفة", "Cannelle", "stick", "#b07a55", "تُضاف للمشروبات للدفء والمذاق، وتُشرب تقليديًا مع العسل.", "Ajoutée aux boissons pour la chaleur et le goût, souvent bue avec du miel.", "أعواد أو مسحوق", "Bâtons ou poudre"],
  ["الكركم", "Curcuma", "root", "#e0a640", "البهار الذهبي: يُستعمل تقليديًا لراحة المفاصل، ويُشرب مع الحليب الدافئ.", "L'épice dorée : utilisée traditionnellement pour le confort des articulations, bue dans du lait chaud.", "مسحوق مع الحليب أو العسل", "Poudre dans du lait ou du miel"],
  ["الحلبة", "Fenugrec", "seed", "#c8a66a", "تُستعمل تقليديًا لفتح الشهية واستعادة النشاط.", "Utilisé traditionnellement pour ouvrir l'appétit et retrouver de l'énergie.", "حبوب منقوعة أو مطحونة", "Graines trempées ou moulues"],
  ["المريمية", "Sauge", "leaf", "#9aa98c", "تُستعمل تقليديًا كغرغرة للحلق وكمنقوع دافئ في المساء.", "Utilisée traditionnellement en gargarisme pour la gorge et en infusion tiède le soir.", "منقوع أو غرغرة", "Infusion ou gargarisme"],
  ["العسل", "Miel", "drop", "#e2b25c", "«فيه شفاء للناس». يُستعمل لتهدئة الحلق وكمحلٍّ طبيعي للوصفات.", "« Une guérison pour les gens ». Adoucit la gorge et sucre naturellement les préparations.", "ملعقة على الريق أو مع المنقوع", "Une cuillère à jeun ou dans l'infusion"],
  ["مكوّن سرّي", "Ingrédient secret", "secret", "#c9a15a", "آخر ما يُضاف إلى البرطمان، وأول ما يُسأل عنه. تعالي واكتشفيه بنفسك.", "Le dernier ajouté au bocal, le premier dont on demande le nom. Venez le découvrir.", "يُكشف عند الاستشارة", "Révélé en consultation"],
];
const SHAPES = {
  leaf: '<path d="M4 20C4 9 10 4 20 4c0 11-5 16-16 16z"/><path d="M5 19 15 9" fill="none" stroke="#fff" stroke-opacity=".6" stroke-linecap="round"/>',
  seed: '<ellipse cx="8" cy="9" rx="3" ry="4.5" transform="rotate(-25 8 9)"/><ellipse cx="16" cy="10" rx="3" ry="4.5" transform="rotate(20 16 10)"/><ellipse cx="12" cy="17" rx="3" ry="4.5" transform="rotate(80 12 17)"/>',
  flower: '<g><circle cx="12" cy="5.5" r="3.6"/><circle cx="18.2" cy="10" r="3.6"/><circle cx="15.8" cy="17.2" r="3.6"/><circle cx="8.2" cy="17.2" r="3.6"/><circle cx="5.8" cy="10" r="3.6"/></g><circle cx="12" cy="12" r="3" fill="#fff" fill-opacity=".75"/>',
  root: '<path d="M4 14c0-4 3-7 7-6 2-4 9-3 9 2 0 3-3 4-5 4-1 5-11 5-11 0z"/>',
  stick: '<rect x="3" y="9" width="18" height="4.5" rx="2.2" transform="rotate(-20 12 11)"/><rect x="3" y="12" width="18" height="4.5" rx="2.2" transform="rotate(12 12 14)" fill-opacity=".75"/>',
  secret: '<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="700" font-family="Outfit, sans-serif">?</text>',
  drop: '<path d="M12 3c4 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6.5 6-11z"/>',
};
// Three columns, the middle one lower, so fifteen names fit without touching: [left %, top %].
const spot = (i) => [[5, 37, 68][i % 3], 2 + Math.floor(i / 3) * 18 + (i % 3 === 1 ? 6 : 0)];
let herb = 0, herbAuto = true;
function renderHerbs() {
  $("#herbList").innerHTML = HERBS.map(([ar, f, shape, tint], i) =>
    `<button type="button" class="herb${shape === "secret" ? " secret" : ""}" data-herb="${i}" aria-pressed="${i === herb}" style="left:${spot(i)[0]}%;top:${spot(i)[1]}%;--c:${tint};--t:${5 + (i % 4)}s;--dl:${-i * 0.7}s"><svg viewBox="0 0 24 24" aria-hidden="true">${SHAPES[shape]}</svg><span>${fr ? f : ar}</span></button>`).join("");
  pickHerb(herb);
}
function pickHerb(i) {
  herb = i;
  const [ar, f, , tint, uAr, uFr, hAr, hFr] = HERBS[i];
  document.querySelectorAll(".herb").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.herb === i));
  $("#apo").style.setProperty("--tint", tint);
  $("#herbInfo").innerHTML = `<p class="herb-alt">${fr ? ar : f}</p><h3 style="--c:${tint}">${fr ? f : ar}</h3><p>${fr ? uFr : uAr}</p><p class="herb-how"><b>${fr ? "Forme courante" : "الاستعمال الشائع"}</b> ${fr ? hFr : hAr}</p>`;
}
$("#herbList").addEventListener("click", (e) => { const b = e.target.closest(".herb"); if (b) { herbAuto = false; pickHerb(+b.dataset.herb); } });
// The jar tells its own story until the visitor takes over.
setInterval(() => { if (herbAuto && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) pickHerb((herb + 1) % HERBS.length); }, 3800);

// Exact pin when known; until then the neighbourhood, zoomed out, with a line telling patients to ask for the exact entrance.
const map = $("#map"), ll = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, pin = ll.test(map.dataset.pin) && map.dataset.pin;
if (pin || ll.test(map.dataset.area)) {
  map.querySelector("iframe").src = pin ? `https://www.google.com/maps?q=${pin}&z=17&output=embed` : `https://www.google.com/maps?q=${map.dataset.area}&z=16&output=embed`;
  map.querySelector("a").href = `https://www.google.com/maps/dir/?api=1&destination=${pin || map.dataset.area}`;
  map.querySelector(".map-hint").hidden = !!pin;
  map.hidden = false;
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
  renderServices(); renderDays(); renderBooking(); renderHerbs(); moveGlider();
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
  document.querySelectorAll("main > section:not(.hero):not(.services):not(.steps):not(.faq):not(.reviews) > *, .reviews > :not(.review-grid), .services > :not(.worlds), .worlds > article, .cards > *, .days > li, .step-list > li, .faq-list > details, .review-grid > .review, .steps > :not(ol), .faq > h2").forEach((el) => {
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

// Scroll-driven scene: the hero text dissolves as the page moves on.
const nav = $(".nav"), hero = $("#hero");
const prog = (el) => { const r = el.getBoundingClientRect(); return Math.min(Math.max(-r.top / Math.max(r.height - innerHeight, 1), 0), 1); };
function onScroll() {
  nav.classList.toggle("scrolled", scrollY > innerHeight * 0.4);
  hero.style.setProperty("--p", prog(hero).toFixed(3));
}
addEventListener("scroll", onScroll, { passive: true }); onScroll();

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

