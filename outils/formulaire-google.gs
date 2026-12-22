/*
 * Réception des demandes de réservation du site gite-montifaut.fr.
 * À coller dans un projet https://script.google.com (voir README.md, partie « Formulaire »).
 *
 * 1. Chaque demande arrive par mail, avec un bouton pour bloquer les dates dans l'agenda.
 * 2. Le visiteur reçoit un accusé de réception.
 * 3. Le site lit l'agenda et affiche les dates comme réservées.
 */
const MAIL = "ipconseils@orange.fr";
const AGENDA = "Gîte Montifaut";
const NOM = "Gîte des Communs de Montifaut";
const TEL = "06 48 48 11 13";
const FUSEAU = "Europe/Paris";
const MAX_PAR_HEURE = 15;      // au-delà, le site propose l'envoi par messagerie
const CONSERVATION_JOURS = 90; // durée de vie du bouton « Bloquer les dates »

/** À lancer une seule fois, à la main : autorise le script, crée l'agenda et envoie un mail d'essai. */
function installer() {
  const agenda = agenda_();
  MailApp.sendEmail({ to: MAIL, name: NOM, subject: "Essai du formulaire du site", body: "Le script est autorisé et l'agenda « " + agenda.getName() + " » est prêt." });
}

/** Demande envoyée par le site. */
function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return json_({ ok: true }); // piège anti-robot
    const erreur = verifier_(d);
    if (erreur) return json_({ ok: false, erreur: erreur });
    if (!quota_()) return json_({ ok: false, erreur: "quota" });

    purger_();
    const jeton = Utilities.getUuid();
    PropertiesService.getScriptProperties().setProperty("d_" + jeton, JSON.stringify({ start: d.start, end: d.end, name: d.name, phone: d.phone, cree: Date.now() }));
    const lien = ScriptApp.getService().getUrl() + "?d=" + jeton;

    MailApp.sendEmail({
      to: MAIL, name: "Site du gîte", replyTo: d.email, subject: d._subject.replace(/[\r\n]+/g, " "),
      body: d.message + "\n\n" + "-".repeat(46) + "\nBloquer ces dates dans l'agenda : " + lien,
      htmlBody: '<p><a href="' + lien + '" style="display:inline-block;background:#3e4a2e;color:#fff;padding:12px 20px;text-decoration:none;border-radius:4px;font-family:sans-serif">Bloquer ces dates dans l\'agenda</a></p>' +
        '<p style="font-family:sans-serif">Pour répondre au client, répondez simplement à ce mail.</p>' +
        '<pre style="font-family:monospace;font-size:14px;white-space:pre-wrap">' + html_(d.message) + "</pre>"
    });
    // L'accusé de réception ne reprend aucun texte libre : le formulaire ne peut pas servir à envoyer du courrier indésirable.
    try {
      MailApp.sendEmail({
        to: d.email, name: NOM, replyTo: MAIL, subject: "Votre demande de réservation est bien arrivée",
        body: "Bonjour,\n\nNous avons bien reçu votre demande pour le " + NOM + ", du " + jour_(d.start) + " au " + jour_(d.end) + ".\n\n" +
          "Nous vérifions les dates et vous répondons généralement sous 48 heures. La réservation n'est pas encore confirmée et vous n'avez rien à payer pour le moment.\n\n" +
          "Une question ? Répondez à ce mail ou appelez le " + TEL + ".\n\nÀ bientôt,\n" + NOM + "\nhttps://gite-montifaut.fr\n\n" +
          "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message."
      });
    } catch (err) { console.error("Accusé de réception non envoyé : " + err); }
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, erreur: "technique" });
  }
}

/** Page ouverte par le bouton du mail. Rien n'est bloqué tant qu'on ne clique pas sur cette page. */
function doGet(e) {
  const jeton = (e && e.parameter && e.parameter.d) || "";
  const d = lire_(jeton);
  const page = (contenu) => HtmlService.createHtmlOutput(
    '<div style="font-family:sans-serif;max-width:480px;margin:40px auto;padding:0 16px;color:#26332a;font-size:17px;line-height:1.5">' + contenu + "</div>")
    .setTitle(NOM).addMetaTag("viewport", "width=device-width, initial-scale=1");
  if (!d) return page("<h2>Demande introuvable</h2><p>Ce lien est expiré ou incomplet. Ajoutez le séjour directement dans l'agenda « " + AGENDA + " ».</p>");
  return page("<h2>Bloquer ces dates ?</h2><p><b>" + html_(d.name) + "</b><br>du " + jour_(d.start) + " au " + jour_(d.end) + "</p>" +
    '<p><button id="b" style="background:#3e4a2e;color:#fff;border:0;border-radius:4px;padding:14px 22px;font-size:17px">Bloquer les dates</button></p><p id="m" role="status"></p>' +
    "<script>var b=document.getElementById('b'),m=document.getElementById('m');b.onclick=function(){b.disabled=true;m.textContent='Un instant...';" +
    "google.script.run.withSuccessHandler(function(t){m.textContent=t;}).withFailureHandler(function(){b.disabled=false;m.textContent=\"Échec. Réessayez ou ajoutez le séjour dans l'agenda.\";}).bloquer('" + jeton + "');};</" + "script>");
}

/** Appelée par le bouton de la page. */
function bloquer(jeton) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(10000);
  try {
    const d = lire_(jeton);
    if (!d) return "Demande introuvable ou expirée.";
    const debut = Utilities.parseDate(d.start + " 17:00", FUSEAU, "yyyy-MM-dd HH:mm");
    const fin = Utilities.parseDate(d.end + " 11:00", FUSEAU, "yyyy-MM-dd HH:mm");
    const agenda = agenda_();
    const deja = agenda.getEvents(debut, fin);
    if (deja.length) return "Ces dates sont déjà prises dans l'agenda : « " + deja[0].getTitle() + " ». Rien n'a été ajouté.";
    agenda.createEvent(d.name, debut, fin, { description: "Tél. " + d.phone + "\nDemande reçue par le site." });
    return "C'est fait. Le site affichera ces dates comme réservées d'ici quelques heures.";
  } finally { verrou.releaseLock(); }
}

/* ---------- Outils ---------- */
function agenda_() {
  return CalendarApp.getOwnedCalendarsByName(AGENDA)[0] || CalendarApp.createCalendar(AGENDA, { timeZone: FUSEAU });
}
function verifier_(d) {
  const texte = (v, max) => typeof v === "string" && v.trim() !== "" && v.length <= max;
  const date = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v + "T12:00:00Z"));
  if (!texte(d.name, 120)) return "nom";
  if (!texte(d.email, 160) || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(d.email)) return "mail";
  if (!texte(d.phone, 40)) return "téléphone";
  if (!texte(d._subject, 250) || !texte(d.message, 12000)) return "message";
  if (!date(d.start) || !date(d.end) || d.end <= d.start) return "dates";
  return "";
}
function quota_() {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(10000);
  try {
    const cache = CacheService.getScriptCache();
    const cle = "h_" + Math.floor(Date.now() / 3600000);
    const n = Number(cache.get(cle) || 0);
    if (n >= MAX_PAR_HEURE) return false;
    cache.put(cle, String(n + 1), 3700);
    return true;
  } finally { verrou.releaseLock(); }
}
function lire_(jeton) {
  if (!/^[0-9a-f-]{36}$/.test(jeton || "")) return null;
  const v = PropertiesService.getScriptProperties().getProperty("d_" + jeton);
  const d = v && JSON.parse(v);
  return d && Date.now() - d.cree < CONSERVATION_JOURS * 864e5 ? d : null;
}
function purger_() {
  const p = PropertiesService.getScriptProperties(), tout = p.getProperties();
  Object.keys(tout).forEach((k) => {
    if (k.indexOf("d_") === 0 && Date.now() - JSON.parse(tout[k]).cree > CONSERVATION_JOURS * 864e5) p.deleteProperty(k);
  });
}
function jour_(iso) { return iso.split("-").reverse().join("/"); }
function html_(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
