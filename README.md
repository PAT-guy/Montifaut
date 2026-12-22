# Gîte des Communs de Montifaut : site de location

Adresse du site : https://gite-montifaut.fr (hébergé gratuitement par GitHub Pages ; les enregistrements DNS sont chez IONOS).

Site statique (HTML, CSS, JavaScript) sans serveur ni base de données. Hébergement gratuit possible sur GitHub Pages, Netlify ou Cloudflare Pages. Seul le nom de domaine est payant (environ 10 € par an).

Tous les textes, photos, prix et règlements sont des exemples à remplacer.

## Où modifier quoi

| Je veux changer | Fichier |
| --- | --- |
| Description, équipements, photos, activités, visites, règlement, coordonnées, adresse, **prix et saisons** | `js/config.js` |
| Photos | déposer les images dans `images/` puis les déclarer dans `js/config.js` |
| Couleurs et mise en page | `css/style.css` |
| Dates bloquées à la main (séjour hors plateformes) | `data/manual-blocks.json` |

Dans `data/manual-blocks.json`, la date de fin est le jour du départ : `{"start": "2026-08-01", "end": "2026-08-08"}` bloque les nuits du 1er au 7 août.

## Synchronisation avec Airbnb et Booking

Le calendrier se met à jour tout seul toutes les 3 heures grâce à `.github/workflows/sync-ical.yml`.

1. Sur Airbnb et Booking, copiez le lien d'export du calendrier (format iCal, finit souvent par `.ics`).
2. Dans le dépôt GitHub : Settings > Secrets and variables > Actions > New repository secret.
3. Nom : `ICAL_URLS`. Valeur : les liens, un par ligne.
4. Onglet Actions > « Synchronisation du calendrier » > Run workflow pour tester.

Les liens iCal donnent accès à votre planning : ne les écrivez jamais dans un fichier du dépôt.

Limite à connaître : une réservation faite sur ce site n'est pas bloquée automatiquement sur Airbnb et Booking. Après avoir accepté une demande, bloquez les dates à la main sur les plateformes (et dans `data/manual-blocks.json`).

## Recevoir les demandes de réservation

Sans réglage, le bouton ouvre la messagerie du visiteur avec un mail prérempli.

### Formulaire : envoi direct par votre compte Google

1. Ouvrez https://script.google.com, « Nouveau projet », effacez le contenu et collez `outils/formulaire-google.gs`. Enregistrez.
2. En haut, choisissez la fonction `installer`, cliquez sur « Exécuter » et acceptez les autorisations. Un mail d'essai arrive et l'agenda « Gîte Montifaut » est créé.
3. « Déployer », « Nouveau déploiement », type « Application Web ». Exécuter en tant que : vous. Accès : tout le monde.
4. Collez l'adresse obtenue (`https://script.google.com/macros/s/.../exec`) dans `contact.formEndpoint` de `js/config.js`, et mettez à jour `confidentialite.html` (Google devient destinataire des demandes).
5. Dans les paramètres de l'agenda « Gîte Montifaut », copiez l'adresse secrète iCal et ajoutez-la au secret GitHub `ICAL_URLS`.

Après une modification du script : « Déployer », « Gérer les déploiements », modifier, « Nouvelle version » (l'adresse ne change pas).

## Tester en local

```
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## Publier sur GitHub Pages

Settings > Pages > Source : branche principale, dossier `/ (root)`.

## Conformité légale et accessibilité (décembre 2026)

Pages : `mentions-legales.html`, `confidentialite.html`, `cookies.html`, `conditions-generales.html` (pied de page de toutes les pages).
Aucun cookie, aucune mesure d'audience, polices hébergées sur le site (`fonts/`, `css/fonts.css`), carte OpenStreetMap chargée au clic : pas de bandeau de consentement nécessaire.
Si vous ajoutez Formspree, une mesure d'audience ou une vidéo intégrée, mettez à jour `confidentialite.html` et `cookies.html` avant la mise en ligne.

Après chaque modification de `js/config.js`, une tâche GitHub relance seule `node scripts/generer-infos-agents.js` (met à jour `llms.txt`, `sitemap.xml` et les données structurées de `index.html`).

Informations à compléter (obligatoires, absentes du site faute de données) :
- mentions légales : capital social, adresse du siège, ville du RCS, numéro de TVA intracommunautaire s'il existe, téléphone de l'hébergeur ;
- conditions générales : nom, adresse et site du médiateur de la consommation (article L. 616-1 du Code de la consommation) ;
- numéro d'enregistrement du meublé de tourisme, à afficher sur le site et les annonces.
