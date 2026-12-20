(() => {
  const C = window.GITE_CONFIG;
  const $ = (s) => document.querySelector(s);

  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v);
    }
    kids.flat().forEach((c) => n.append(c));
    return n;
  };

  const { iso, parse, addDays, today, longDate, money, P, holidayMap, periodFor, nightlyFor, minNightsFor, nightsBetween, pct, quote, quoteRows, availabilityIsRecent } = window.GitePricing;

  /* ---------- Disponibilités ---------- */
  let availabilityConfirmed = false;
  const blocked = new Set(); // nuits occupées (date de la nuit)

  async function loadAvailability() {
    const notice = $("#avail-notice");
    try {
      const res = await fetch("data/availability.json", { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      (data.blocked || []).forEach((b) => nightsBetween(b.start, b.end).forEach((n) => blocked.add(n)));
      availabilityConfirmed = availabilityIsRecent(data);
      $("#availability-label").textContent = availabilityConfirmed ? "Disponible" : "À confirmer";
      if (!availabilityConfirmed) {
        notice.textContent = "Les disponibilités sont à confirmer. Vous pouvez calculer votre devis et nous demander de vérifier vos dates.";
        notice.hidden = false;
      }
    } catch (e) {
      notice.textContent = "Le calendrier n'a pas pu être chargé : les dates affichées comme libres ne sont pas garanties. Contactez-nous pour confirmer.";
      notice.hidden = false;
    }
  }

  (function ctaOnScroll() {
    const bar = $("#mobile-cta"), hero = $("#hero");
    if (!bar || !hero) return;
    const booking = $("#reservation");
    const upd = () => {
      const area = booking.getBoundingClientRect();
      const show = hero.getBoundingClientRect().bottom < 0 && (area.bottom <= 0 || area.top >= innerHeight);
      bar.classList.toggle("show", show);
      bar.inert = !show;
    };
    window.addEventListener("scroll", upd, { passive: true });
    window.addEventListener("resize", upd);
    upd();
  })();

  const rangeFree = (a, b) => nightsBetween(a, b).every((n) => !blocked.has(n));

  /* ---------- Contenu statique ---------- */
  function renderStatic() {
    window.GiteBrand.fill($("#brand"));
    const h1 = $("#hero-title");
    h1.replaceChildren();
    if (C.titleLight && C.titleStrong) h1.append(C.titleLight + " ", el("span", { class: "hl" }, C.titleStrong));
    else h1.textContent = C.name;
    $("#hero-tagline").textContent = C.tagline;
    $("#hero").style.setProperty("--hero-full", `url("${new URL(C.heroImage, location.href).href}")`);

    if (C.heroImageMobile) {
      $("#hero").style.setProperty("--hero-mobile", `url("${new URL(C.heroImageMobile, location.href).href}")`);
    }

    const s = C.stay;
    [`${s.capacity} personnes`, `${s.bedrooms} chambres`, `${s.bathrooms} salle${s.bathrooms > 1 ? "s" : ""} de bain`, `${s.surface} m²`]
      .forEach((t) => $("#hero-facts").append(el("li", {}, t)));

    C.description.forEach((p) => $("#description").append(el("p", {}, p)));
    const amList = $("#amenities");
    C.amenities.forEach((a, i) => amList.append(el("li", i >= 10 ? { class: "more", hidden: "" } : {}, a)));
    if (C.amenities.length > 10) {
      const btn = el("button", { type: "button", class: "btn ghost am-toggle", "aria-expanded": "false" }, `Voir tous les équipements (${C.amenities.length})`);
      btn.addEventListener("click", () => {
        const open = btn.getAttribute("aria-expanded") !== "true";
        amList.querySelectorAll(".more").forEach((li) => { li.hidden = !open; });
        btn.setAttribute("aria-expanded", String(open));
        btn.textContent = open ? "Réduire la liste" : `Voir tous les équipements (${C.amenities.length})`;
      });
      amList.after(btn);
    }
    C.rooms.forEach((r) => $("#rooms").append(el("div", { class: "card" }, el("h4", {}, r.title), el("p", {}, r.text))));

    const info = (item) => el("div", { class: "card" },
      el("span", { class: "dist" }, item.distance), el("h4", {}, item.title), el("p", {}, item.text));
    C.activities.forEach((a) => $("#activities").append(info(a)));
    C.visits.forEach((v) => $("#visits").append(info(v)));
    (C.shops || []).forEach((v) => $("#shops").append(info(v)));
    (C.restaurants || []).forEach((v) => $("#restos").append(info(v)));

    C.rules.forEach((r) => $("#rules").append(el("div", {}, el("dt", {}, r.title), el("dd", {}, r.text))));

    const L = C.location, K = C.contact;
    $("#address").textContent = L.address;
    $("#access").textContent = L.access;
    $("#route").href = `https://www.openstreetmap.org/directions?to=${L.lat}%2C${L.lng}`;
    $("#route").textContent = "Calculer l'itinéraire";
    const dLat = 0.012, dLng = 0.02;
    const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${L.lng - dLng}%2C${L.lat - dLat}%2C${L.lng + dLng}%2C${L.lat + dLat}&layer=mapnik&marker=${L.lat}%2C${L.lng}`;
    const loadMap = () => $("#map").replaceChildren(el("iframe", { src: mapSrc, title: "Carte de localisation du gîte (OpenStreetMap)", loading: "lazy" }));
    $("#map").replaceChildren(el("div", { class: "map-consent" },
      el("button", { type: "button", class: "btn ghost", onclick: loadMap }, "Afficher la carte"),
      el("p", { class: "fine" }, "La carte est fournie par OpenStreetMap. Elle se charge seulement si vous cliquez : votre adresse IP est alors transmise à ce service.")));

    $("#contact-lead").textContent = `${K.owner} vous répond généralement sous ${K.responseTime}. Nous parlons ${K.languages}.`;
    const phone = $("#c-phone"); phone.href = "tel:" + K.phone.replace(/\s/g, "");
    phone.append(el("small", {}, "Téléphone"), K.phone);
    const mail = $("#c-mail"); mail.href = "mailto:" + K.email;
    mail.append(el("small", {}, "Courriel"), K.email);
    const wa = $("#c-wa");
    if (K.whatsapp) { wa.href = "https://wa.me/" + K.whatsapp; wa.append(el("small", {}, "WhatsApp"), "Écrire un message"); } else wa.hidden = true;
    $("#footer-text").textContent = `© ${new Date().getFullYear()} ${C.name}${K.company ? ", exploité par " + K.company : ""}. Arrivée ${s.checkIn}, départ ${s.checkOut}.`;

    // Galerie et visionneuse
    const lb = $("#lightbox"), lbImg = lb.querySelector("img");
    let cur = 0;
    const show = (i) => {
      cur = (i + C.photos.length) % C.photos.length;
      lbImg.src = C.photos[cur].src; lbImg.alt = C.photos[cur].alt;
      $("#lb-cap").textContent = `${C.photos[cur].alt} (${cur + 1} sur ${C.photos.length})`;
    };
    let x0 = null;
    lb.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); x0 = null; });
    C.photos.forEach((p, i) => $("#gallery").append(
      el("button", { type: "button", "data-caption": p.alt, "aria-label": "Agrandir : " + p.alt, onclick: () => { show(i); lb.showModal(); } },
        el("img", { src: p.src, alt: p.alt, loading: "lazy", decoding: "async", srcset: p.srcset,
          sizes: "(max-width: 420px) calc(100vw - 32px), (max-width: 720px) calc(100vw - 32px), 540px" }))));
    const n = C.photos.length;   // 3 colonnes si possible, sinon 2 : jamais de photo seule sur la dernière ligne
    $("#gallery").style.setProperty("--cols", n % 3 === 0 ? 3 : n % 2 === 0 ? 2 : 3);
    lb.querySelector(".lb-close").onclick = () => lb.close();
    $("#lb-prev").onclick = () => show(cur - 1);
    $("#lb-next").onclick = () => show(cur + 1);
    lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(cur - 1); if (e.key === "ArrowRight") show(cur + 1); });

    // Menu mobile
    const nav = $("#nav"), toggle = document.querySelector(".menu-toggle");
    function setMenu(open) {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    }
    toggle.onclick = () => setMenu(!nav.classList.contains("open"));
    nav.addEventListener("click", () => setMenu(false));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("open") && !lb.open) {
        setMenu(false);
        toggle.focus();
      }
    });

    let lastGroup = null;
    (C.faq || []).forEach((f) => {
      if (f.group && f.group !== lastGroup) { $("#faq-list").append(el("h3", { class: "faq-group" }, f.group)); lastGroup = f.group; }
      $("#faq-list").append(el("details", {}, el("summary", {}, f.q), el("p", {}, f.a)));
    });
    (function foldFaq() {
      const list = $("#faq-list"), heads = list.querySelectorAll(".faq-group");
      if (heads.length < 2) return;
      const rest = []; let n = heads[1];
      while (n) { rest.push(n); n = n.nextElementSibling; }
      rest.forEach((x) => { x.hidden = true; });
      const btn = el("button", { type: "button", class: "btn ghost faq-more", "aria-expanded": "false" }, "Voir toutes les questions");
      btn.addEventListener("click", () => { rest.forEach((x) => { x.hidden = false; }); btn.remove(); });
      list.after(btn);
    })();

    // Éléments propres au thème Domaine (masqués par les autres thèmes)
    $("#u-addr").textContent = L.address;
    $("#u-tel").textContent = K.phone; $("#u-tel").href = "tel:" + K.phone.replace(/\s/g, "");
    const ICONS = {
      tree: '<circle cx="24" cy="18" r="11"/><path d="M24 29v13M24 36l-6-5M24 34l6-5"/>',
      house: '<path d="M6 24 24 8l18 16M11 21v20h26V21"/><path d="M20 41V30h8v11"/>',
      compass: '<circle cx="24" cy="24" r="16"/><path d="M31 17l-5 10-10 5 5-10z"/>',
      key: '<circle cx="16" cy="24" r="8"/><path d="M24 24h18M36 24v7M42 24v5"/>'
    };
    (C.highlights || []).forEach((h) => {
      const icon = el("span", { class: "ico" });
      icon.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[h.icon] || ""}</svg>`;
      $("#features-grid").append(el("div", { class: "feat" }, icon,
        el("div", { class: "ft" }, h.light, el("b", {}, h.strong)), el("hr"), el("p", {}, h.text)));
    });
    const facts = [`${s.capacity} personnes`, `${s.bedrooms} chambres, ${s.beds} lits`, `${s.bathrooms} salle${s.bathrooms > 1 ? "s" : ""} de bain, ${s.toilets} WC`, `${s.surface} m²`, `Arrivée ${s.checkIn}`, `Départ ${s.checkOut}`];
    $("#keyfacts").append(el("ul", {}, facts.map((t) => el("li", {}, t))),
      el("div", { class: "btns" }, el("a", { class: "btn", href: "#reservation" }, "Voir les disponibilités"), el("a", { class: "btn ghost", href: "#contact" }, "Nous contacter")));
    [C.photos[0], C.photos[1]].filter(Boolean).forEach((ph) => $("#gite-banner").append(el("img", { src: ph.src, alt: ph.alt, loading: "lazy", decoding: "async", srcset: ph.srcset,
      sizes: "(max-width: 720px) calc(100vw - 32px), 540px" })));
    $("#m-tel").href = "tel:" + K.phone.replace(/\s/g, "");

    renderRates();
  }

  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  function span(a, b, withYear) {
    const d1 = parse(a), d2 = parse(b);
    const f = (d, mois = true) => `${d.getDate() === 1 ? "1er" : d.getDate()}${mois ? " " + MOIS[d.getMonth()] : ""}`;
    const y = withYear ? ` ${d2.getFullYear()}` : "";
    if (a === b) return `${f(d1)}${y}`;
    const sameMonth = d1.getMonth() === d2.getMonth() && d1.getFullYear() === d2.getFullYear();
    return `${f(d1, !sameMonth)} au ${f(d2)}${y}`;
  }

  function durationText() {
    const list = (P().durationCoefficients || []).filter((c) => c.coef <= 1);
    if (!list.length) return "";
    const lab = (c) => c.to == null ? `${c.from} nuits et +` : c.from === c.to ? `${c.from} nuits` : `${c.from}-${c.to} nuits`;
    return "Durée du séjour : " + list.map((c) => `${lab(c)} ${c.coef === 1 ? "tarif normal" : pct(c.coef)}`).join(", ") + ".";
  }

  function renderRates() {
    const md = (x) => new Date(2000, +x.slice(0, 2) - 1, +x.slice(3)).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    const t = $("#rates");
    t.append(el("thead", {}, el("tr", {}, ["Période", "Nuits concernées", "Prix par nuit"].map((h) => el("th", {}, h)))));
    const body = el("tbody");
    const line = (label, dates, price) => body.append(el("tr", {}, el("td", {}, label), el("td", {}, dates), el("td", {}, money(price))));
    line(P().defaultName || "Tarif de base", "Toute l'année", P().defaultNightly);
    P().seasons.forEach((x) => line(x.name, `${md(x.from)} au ${md(x.to)}`, x.nightly));
    const rows = (P().specialDates || []).filter((x) => x.to >= today).map((x) => ({ name: x.name, from: x.from, to: x.to, nightly: x.nightly }));
    const limit = iso(addDays(new Date(), 365));
    const groups = new Map();
    [...holidayMap().entries()].sort().forEach(([d, h]) => {
      if (d < today || d > limit) return;
      if (!groups.has(h.name)) groups.set(h.name, { name: h.name, from: d, to: d, nightly: h.nightly });
      groups.get(h.name).to = d;
    });
    rows.push(...groups.values());
    rows.sort((a, b) => (a.from < b.from ? -1 : 1)).forEach((x) => line(x.name, span(x.from, x.to, !/20\d\d/.test(x.name)), x.nightly));
    t.append(body);
    $("#rates-notes").textContent =
      `Prix par nuit pour ${P().baseGuests} personnes, puis ${money(P().extraGuestPerNight)} par personne et par nuit en plus (${C.stay.capacity} au maximum). ` +
      `Prix TTC, draps, serviettes${P().cleaningFee ? "" : " et ménage"} compris. Taxe de séjour : ${money(P().touristTaxPerPersonNight)} par adulte et par nuit. Séjour minimum : ${P().minNights} nuits. ` + durationText();
  }

  /* ---------- Calendrier ---------- */
  const state = { start: null, end: null, offset: 0 };
  const MAX_OFFSET = 18;

  function renderCalendar() {
    const wrap = $("#months");
    wrap.replaceChildren();
    const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + state.offset);
    for (let m = 0; m < 4; m++) {
      const first = new Date(base.getFullYear(), base.getMonth() + m, 1);
      const grid = el("div", { class: "grid" });
      ["L", "M", "M", "J", "V", "S", "D"].forEach((w) => grid.append(el("div", { class: "wd" }, w)));
      const lead = (first.getDay() + 6) % 7;
      for (let i = 0; i < lead; i++) grid.append(el("div", { class: "day empty" }));
      const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      for (let d = 1; d <= days; d++) {
        const day = iso(new Date(first.getFullYear(), first.getMonth(), d));
        const cls = ["day"];
        const isStart = day === state.start, isEnd = day === state.end;
        if (day >= today && !blocked.has(day) && nightlyFor(day) > P().defaultNightly) cls.push("special");
        if (day < today) cls.push("past");
        else if (isStart) cls.push("start");
        else if (isEnd) cls.push("end");
        else if (state.start && state.end && day > state.start && day < state.end) cls.push("range");
        else if (blocked.has(day)) cls.push("booked");
        const btn = el("button", { type: "button", class: cls.join(" "), "aria-label": longDate(day) + (blocked.has(day) ? ", occupé" : cls.includes("special") ? ", tarif majoré " + periodFor(day).name : ""), title: cls.includes("special") ? periodFor(day).name + " : " + money(nightlyFor(day)) + " la nuit" : null, "data-day": day, onclick: () => pick(day) }, String(d));
        if (day < today) btn.disabled = true;
        grid.append(btn);
      }
      wrap.append(el("div", { class: "month" }, el("h3", {}, first.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })), grid));
    }
    $("#prev").disabled = state.offset <= 0;
    $("#next").disabled = state.offset >= MAX_OFFSET;
  }

  function pick(day) {
    const hint = $("#hint");
    hint.textContent = "";
    const fresh = !state.start || state.end;
    if (fresh) {
      if (blocked.has(day)) return;
      state.start = day; state.end = null;
    } else if (day <= state.start) {
      if (blocked.has(day)) return;
      state.start = day;
    } else if (rangeFree(state.start, day)) {
      state.end = day;
    } else if (!blocked.has(day)) {
      state.start = day;
      hint.textContent = "Des nuits sont déjà réservées sur cette période. Nouvelle arrivée choisie.";
    } else {
      hint.textContent = "Des nuits sont déjà réservées sur cette période.";
      return;
    }
    const keepFocus = document.activeElement?.dataset.day === day;
    update();
    if (keepFocus) $('#months [data-day="' + day + '"]')?.focus({ preventScroll: true });
    if (state.start && state.end && !validity() && matchMedia("(max-width: 900px)").matches) {
      $("#booking-form").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    }
  }

  function validity() {
    if (!state.start || !state.end) return "";
    const n = nightsBetween(state.start, state.end).length;
    const min = minNightsFor(state.start);
    if (n < min) return `Séjour minimum de ${min} nuits pour cette période.`;
    return "";
  }

  function update() {
    renderCalendar();
    $("#sum-in").textContent = state.start ? longDate(state.start) : "à choisir";
    $("#sum-out").textContent = state.end ? longDate(state.end) : "à choisir";
    if (state.start && !state.end && !$("#hint").textContent) {
      $("#hint").textContent = `Choisissez maintenant la date de départ (minimum ${minNightsFor(state.start)} nuits).`;
      $("#hint").style.color = "var(--muted)";
    } else $("#hint").style.color = "";
    const problem = validity();
    if (problem) $("#hint").textContent = problem;
    renderPrice(problem);
  }

  function chosenExtras() {
    const out = {};
    (P().extras || []).forEach((x) => { const n = document.querySelector(`[data-extra="${x.id}"]`); if (n) out[x.id] = n.type === "checkbox" ? (n.checked ? 1 : 0) : +n.value; });
    return out;
  }

  function renderPrice(problem) {
    const box = $("#price-lines");
    box.replaceChildren();
    $("#quote-actions").hidden = true;
    $("#share-status").textContent = "";
    if (!state.start || !state.end || problem) return;
    const guests = +$("#guests").value;
    const q = quote(state.start, state.end, guests, +$("#minors").value || 0, chosenExtras());
    const row = (label, value, cls = "") => box.append(el("div", { class: "row " + cls }, el("span", {}, label), el("span", {}, value)));
    quoteRows(q).forEach(([l, v]) => row(l, v));
    row("Total estimé TTC", money(q.total), "total");
    row("Moyenne par personne et par nuit", money(q.total / guests / q.nights.length), "sub");
    $("#quote-actions").hidden = false;
    $("#share-quote").onclick = async () => {
      const url = new URL(location.pathname, location.origin);
      url.hash = "reservation";
      const text = `${C.name} — du ${longDate(state.start)} au ${longDate(state.end)} · ${guests} voyageur(s) · ${money(q.total)} TTC estimés. Disponibilité à confirmer.`;
      try {
        if (navigator.share) await navigator.share({ title: C.name, text, url: url.href });
        else {
          await navigator.clipboard.writeText(text + "\n" + url.href);
          $("#share-status").textContent = "Devis copié.";
        }
      } catch (error) {
        if (error.name !== "AbortError") $("#share-status").textContent = "Le partage est indisponible sur cet appareil.";
      }
    };
    if (q.deposit) {
      row(`Acompte à la réservation (${P().depositPercent} %)`, money(q.deposit), "sub");
      row(`Solde ${P().balanceDue || "avant l'arrivée"}`, money(q.total - q.deposit), "sub");
    }
  }

  /* ---------- Formulaire ---------- */
  const S_CAP = () => C.stay.capacity;
  function setupForm() {
    const sel = $("#guests"), minors = $("#minors");
    for (let i = 1; i <= C.stay.capacity; i++) sel.append(el("option", { value: i }, i + (i > 1 ? " personnes" : " personne")));
    sel.value = String(Math.min(P().baseGuests, C.stay.capacity));
    // Le nombre d'enfants n'est plus limité par le nombre de voyageurs choisi : le total s'ajuste tout seul.
    for (let i = 0; i < S_CAP(); i++) minors.append(el("option", { value: i }, String(i)));
    minors.value = "0";
    sel.addEventListener("change", () => { if (+minors.value > +sel.value - 1) minors.value = String(Math.max(0, +sel.value - 1)); update(); });
    minors.addEventListener("change", () => { if (+sel.value < +minors.value + 1) sel.value = String(+minors.value + 1); update(); });
    $("#guest-note").textContent = `Tarif de base pour ${P().baseGuests} personnes minimum, facturées même si le groupe est plus petit.`;
    (P().extras || []).forEach((x) => {
      const input = x.max > 1
        ? el("select", { "data-extra": x.id }, Array.from({ length: x.max + 1 }, (_, i) => el("option", { value: i }, String(i))))
        : el("input", { type: "checkbox", "data-extra": x.id });
      input.addEventListener("change", update);
      $("#extras").append(el("label", { class: "opt" }, el("span", {}, `${x.label} `, el("small", {}, x.price ? `${money(x.price)} ${x.unit}` : x.unit)), input));
    });
    if (!(P().extras || []).length) $("#extras").hidden = true;
    $("#prev").onclick = () => { state.offset = Math.max(0, state.offset - 1); renderCalendar(); };
    $("#next").onclick = () => { state.offset = Math.min(MAX_OFFSET, state.offset + 1); renderCalendar(); };

    $("#booking-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const status = $("#form-status");
      const say = (t) => { status.textContent = t; status.className = "status err"; };
      if (!state.start || !state.end) return say("Choisissez vos dates sur le calendrier.");
      const problem = validity();
      if (problem) return say(problem);
      const extras = Object.entries(chosenExtras()).filter(([, n]) => n).map(([k, n]) => `${k}:${n}`).join(",");
      const q = new URLSearchParams({ in: state.start, out: state.end, g: $("#guests").value, m: $("#minors").value || "0" });
      if (extras) q.set("x", extras);
      const theme = new URLSearchParams(location.search).get("theme");
      if (theme) q.set("theme", theme);
      location.href = "reservation.html?" + q.toString();
    });
  }

  /* ---------- Aperçu des thèmes (visible avec ?themes dans l'adresse) ---------- */
  function themeSwitcher() {
    const q = new URLSearchParams(location.search);
    if (!q.has("themes") && !q.has("theme") && !q.has("police")) return;
    const names = { domaine: "Domaine", sologne: "Sologne", chasse: "Chasse", tradition: "Tradition", champetre: "Champêtre" };
    const cur = document.documentElement.dataset.theme, font = document.documentElement.dataset.font || "";
    const link = (label, key, val, on) => { const n = new URLSearchParams(location.search); n.delete("themes"); n.set(key, val); if (key === "police" && !val) n.delete("police"); return el("a", { href: "?" + n.toString(), class: on ? "on" : "" }, label); };
    const bar = el("div", { class: "theme-bar" },
      el("span", {}, "Thème :"), Object.entries(names).map(([k, v]) => link(v, "theme", k, k === cur)),
      el("span", {}, "Police :"), link("Actuelle", "police", "", font !== "charte"), link("Charte", "police", "charte", font === "charte"));
    document.body.append(bar);
  }

  /* ---------- Transitions au défilement ---------- */
  function scrollReveal() {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.documentElement.classList.add("motion");
    document.querySelectorAll(".hero-text > *").forEach((n, i) => n.style.setProperty("--h", i));
    const groups = [".wrap > h2", ".wrap > h3", ".wrap > .lead", ".two-col > *", ".feat", ".cards .card",
      ".booking > *", ".faq-list > details", ".rules > div", ".table-wrap", "#map", ".contact-cards > *"];
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const n = e.target;
        io.unobserve(n);
        n.classList.add("rv-in");
        setTimeout(() => n.classList.remove("rv", "rv-in", "rv-img"), 1500); // rend la main aux effets de survol du thème
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    groups.forEach((sel) => document.querySelectorAll(sel).forEach((n) => {
      if (seen.has(n)) return;
      seen.add(n);
      const sibs = n.parentElement ? [...n.parentElement.children].filter((c) => c.matches(sel)) : [n];
      n.style.setProperty("--i", Math.min(sibs.indexOf(n), 5));
      n.classList.add("rv");
      if (n.matches(".gallery button, .gite-banner")) n.classList.add("rv-img");
      io.observe(n);
    }));
  }

  /* ---------- Menu : met en avant la section affichée ---------- */
  function navSpy() {
    if (!("IntersectionObserver" in window)) return;
    const links = [...document.querySelectorAll("#nav a[href^='#']")];
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.remove("active"));
        const a = map.get(e.target.id); if (a) a.classList.add("active");
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    map.forEach((_, id) => { const sec = document.getElementById(id); if (sec) io.observe(sec); });
  }

  /* ---------- Démarrage ---------- */
  themeSwitcher();
  renderStatic();
  $("#brand").addEventListener("click", (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    history.replaceState(null, "", location.pathname + location.search);
  });
  setupForm();
  renderCalendar();
  loadAvailability().then(update);
  scrollReveal();
  navSpy();
})();
