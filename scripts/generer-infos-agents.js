// Génère, à partir de js/config.js, les fichiers lisibles par les moteurs de recherche et les agents IA :
// llms.txt (résumé texte), sitemap.xml, et le bloc de données structurées + le résumé sans JavaScript de index.html.
// Usage : node scripts/generer-infos-agents.js   (à relancer après chaque modification de js/config.js)
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const SITE = "https://gite-montifaut.fr/";

global.window = {};
eval(fs.readFileSync(path.join(ROOT, "js/config.js"), "utf8"));
const C = window.GITE_CONFIG;
const P = C.pricing, S = C.stay, L = C.location, K = C.contact;
const clean = (t) => String(t).replace(/ /g, " ");
const esc = (t) => clean(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------- llms.txt ----------
const lines = [];
lines.push(`# ${clean(C.name)}`, "");
lines.push(`> Gîte de vacances à Selles-Saint-Denis (Loir-et-Cher, Sologne, France) pour ${S.capacity} personnes : ${S.bedrooms} chambres, environ ${S.surface} m², terrasse couverte, tennis. Location à la nuit, réservation sur ${SITE}`, "");
lines.push("## Contact et réservation", "");
lines.push(`- Téléphone et WhatsApp : ${clean(K.phone)}`, `- Mail : ${K.email}`, `- Adresse : ${clean(L.address)}`, `- Coordonnées GPS : ${L.lat}, ${L.lng}`, `- Accès : ${clean(L.access)}`);
lines.push(`- Arrivée ${clean(S.checkIn)}, départ ${clean(S.checkOut)}`, `- Disponibilités et devis : ${SITE}#reservation`, "");
lines.push("## Tarifs", "");
lines.push(`- ${P.defaultNightly} € la nuit pour ${P.baseGuests} personnes, puis ${P.extraGuestPerNight} € par personne et par nuit en plus, jusqu'à ${S.capacity} personnes. Prix TTC, draps, serviettes et ménage compris.`);
lines.push(`- Taxe de séjour : ${P.touristTaxPerPersonNight.toFixed(2).replace(".", ",")} € par adulte et par nuit. Séjour minimum : ${P.minNights} nuits.`);
lines.push(`- Acompte de ${P.depositPercent} % à la réservation, solde ${clean(P.balanceDue)}, dépôt de garantie de ${P.securityDeposit} €. Annulation gratuite jusqu'à 14 jours avant l'arrivée.`);
lines.push(`- Conditions complètes : ${SITE}conditions-generales.html`, "");
lines.push("## Le logement", "");
C.description.forEach((d) => lines.push(clean(d), ""));
C.rooms.forEach((r) => lines.push(`- ${clean(r.title)} : ${clean(r.text)}`));
lines.push("", "## Équipements", "", clean(C.amenities.join(", ")) + ".", "");
lines.push("## Règlement intérieur", "");
C.rules.forEach((r) => lines.push(`- ${clean(r.title)} : ${clean(r.text)}`));
lines.push("", "## Questions fréquentes", "");
C.faq.forEach((f) => lines.push(`- ${clean(f.q)} ${clean(f.a)}`));
lines.push("", "## Autour du gîte", "");
[["Activités", C.activities], ["Lieux à visiter", C.visits], ["Commerces", C.shops], ["Restaurants", C.restaurants]].forEach(([t, list]) => {
  if (!list) return;
  lines.push(`### ${t}`, "");
  list.forEach((i) => lines.push(`- ${clean(i.title)} (${clean(i.distance)}) : ${clean(i.text)}`));
  lines.push("");
});
lines.push("## Pages", "", `- [Accueil](${SITE})`, `- [Conditions générales](${SITE}conditions-generales.html)`, `- [Politique de confidentialité](${SITE}confidentialite.html)`, `- [Mentions légales](${SITE}mentions-legales.html)`, "");
fs.writeFileSync(path.join(ROOT, "llms.txt"), lines.join("\n"));

// ---------- sitemap.xml ----------
const today = new Date().toISOString().slice(0, 10);
const urls = ["", "conditions-generales.html", "confidentialite.html", "cookies.html", "mentions-legales.html"];
fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join("\n") + "\n</urlset>\n");

// ---------- index.html : données structurées + résumé sans JavaScript ----------
const ld = {
  "@context": "https://schema.org",
  "@type": "LodgingBusiness",
  name: clean(C.name),
  url: SITE,
  description: clean(C.description[0]),
  telephone: "+33" + K.phone.replace(/\s/g, "").slice(1),
  email: K.email,
  image: [C.heroImage, ...C.photos.map((p) => p.src)].map((x) => SITE + x),
  address: { "@type": "PostalAddress", streetAddress: "1802 route de Mennetou", postalCode: "41300", addressLocality: "Selles-Saint-Denis", addressRegion: "Centre-Val de Loire", addressCountry: "FR" },
  geo: { "@type": "GeoCoordinates", latitude: L.lat, longitude: L.lng },
  numberOfRooms: S.bedrooms,
  petsAllowed: true,
  checkinTime: "17:00",
  checkoutTime: "11:00",
  priceRange: `À partir de ${P.defaultNightly} € la nuit`,
  amenityFeature: C.amenities.map((a) => ({ "@type": "LocationFeatureSpecification", name: clean(a), value: true }))
};
const noscript = [
  `<noscript><div class="wrap">`,
  `<p><strong>${esc(C.name)}</strong> : gîte pour ${S.capacity} personnes à Selles-Saint-Denis, en Sologne. ${S.bedrooms} chambres, environ ${S.surface} m², terrasse couverte, tennis.</p>`,
  `<p>Tarif : ${P.defaultNightly} € la nuit pour ${P.baseGuests} personnes, ${P.extraGuestPerNight} € par personne et par nuit en plus. Réservation : ${esc(K.phone)}, <a href="mailto:${K.email}">${K.email}</a>.</p>`,
  `<p>Activez JavaScript pour voir les photos, le calendrier et le devis. Résumé texte complet : <a href="llms.txt">llms.txt</a>.</p>`,
  `</div></noscript>`
].join("");
let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const block = `<!-- infos-agents:debut (généré par scripts/generer-infos-agents.js) -->\n  <script type="application/ld+json">${JSON.stringify(ld)}</script>\n  <!-- infos-agents:fin -->`;
html = /<!-- infos-agents:debut[\s\S]*?infos-agents:fin -->/.test(html)
  ? html.replace(/<!-- infos-agents:debut[\s\S]*?infos-agents:fin -->/, block)
  : html.replace("</head>", "  " + block + "\n</head>");
const nsRe = /<!-- noscript:debut -->[\s\S]*?<!-- noscript:fin -->/;
const ns = `<!-- noscript:debut -->${noscript}<!-- noscript:fin -->`;
html = nsRe.test(html) ? html.replace(nsRe, ns) : html.replace('<main id="contenu">', '<main id="contenu">\n    ' + ns);

// ---------- index.html : accueil écrit en dur (rien ne bouge au chargement, photo demandée tout de suite) ----------
const fill = (name, content) => {
  const re = new RegExp(`<!-- ${name}:debut -->[\\s\\S]*?<!-- ${name}:fin -->`);
  if (!re.test(html)) throw new Error("Repère absent d'index.html : " + name);
  html = html.replace(re, () => `<!-- ${name}:debut -->${content}<!-- ${name}:fin -->`);
};
const towns = (t) => t.replace(/(Selles-Saint-Denis|Romorantin-Lanthenay)/g, '<span class="nw">$1</span>');
const heroBase = "/" + C.heroImage.replace(/\.webp$/, "");
const variant = (suffix) => fs.existsSync(path.join(ROOT, heroBase + suffix)) ? heroBase + suffix : "/" + C.heroImage;
const heroes = [["(max-width: 600px)", variant("-mobile.webp")], ["(min-width: 601px)", variant("-1200.webp")]];
fill("accueil-css", [
  "",
  ...heroes.map(([m, u]) => `<link rel="preload" as="image" href="${u}" media="${m}" fetchpriority="high">`),
  ...["cinzel-latin-600-normal", "lora-latin-400-normal"].map((f) => `<link rel="preload" as="font" type="font/woff2" href="fonts/${f}.woff2" crossorigin>`),
  `<style id="hero-css" data-src="${C.heroImage}">${heroes.map(([m, u]) => `@media ${m}{.hero{--hero:url("${u}")}}`).join("")}</style>`,
  ""
].join("\n  "));
fill("marque", `<a class="brand" href="#top" id="brand" aria-label="${esc(C.name)}"><img src="images/logo/embleme-vert.svg" alt="" class="mark mark-vert"><img src="images/logo/embleme-or.svg" alt="" class="mark mark-or"><span>${esc(C.shortName || C.name)}</span></a>`);
const title = C.titleLight && C.titleStrong ? `${esc(C.titleLight)} <span class="hl">${esc(C.titleStrong)}</span>` : esc(C.name);
const facts = [`${S.capacity} personnes`, `${S.bedrooms} chambres`, `${S.bathrooms} salle${S.bathrooms > 1 ? "s" : ""} de bain`, `${S.surface} m²`];
fill("accueil", `
      <h1 id="hero-title">${title}</h1>
      <p id="hero-tagline">${towns(esc(C.tagline))}</p>
      <ul class="hero-facts" id="hero-facts">${facts.map((f) => `<li>${f}</li>`).join("")}</ul>
      `);
const steps = [
  ["Choisissez vos dates", "Le calendrier montre les nuits libres et le prix s'affiche aussitôt pour votre groupe."],
  ["Envoyez votre demande", "Quelques questions pour préparer votre séjour. Vous ne payez rien à cette étape."],
  ["Recevez la confirmation", `${esc(K.owner)} vous répond généralement sous ${esc(K.responseTime)}. Un acompte de ${P.depositPercent}&nbsp;% confirme la réservation.`]
];
fill("etapes", `
    <section class="steps" id="etapes" aria-labelledby="etapes-titre">
      <div class="steps-in">
        <div class="steps-price">
          <p class="amount"><strong>${P.defaultNightly}&nbsp;€</strong> la nuit</p>
          <p>pour ${P.baseGuests} personnes, dès 3 nuits, hors fêtes et ponts. ${P.extraGuestPerNight}&nbsp;€ par personne et par nuit en plus.</p>
          <a class="btn" href="#reservation">Calculer mon prix</a>
        </div>
        <div class="steps-list">
          <h2 id="etapes-titre">Réserver en 3 étapes</h2>
          <ol>${steps.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol>
        </div>
      </div>
    </section>
    `);
fs.writeFileSync(path.join(ROOT, "index.html"), html);
console.log("llms.txt, sitemap.xml et index.html mis à jour.");
