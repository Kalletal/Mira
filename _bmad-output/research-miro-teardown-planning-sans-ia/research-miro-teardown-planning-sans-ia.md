---
title: 'Competitive research: Teardown Miro — whiteboard collaboratif pour planning, sans IA'
type: 'competitive'
topic: "Teardown des fonctionnalités de Miro (hors IA) au service d'un produit de planning collaboratif"
decision: "Définir le périmètre fonctionnel d'un produit = whiteboard collaboratif orienté gestion de planning, reprenant les capacités non-IA de Miro"
source: 'run natif BMad Deep Recon — web (docs officielles Miro en source primaire)'
status: complete
preset: standard
validation: normal
claims_verified: 12
claims_unverified: 2
created: 2026-12-07
updated: 2026-12-07
---

# Competitive research: Teardown Miro — whiteboard collaboratif pour planning, sans IA

**Decision this research serves:** définir le périmètre fonctionnel d'un produit = whiteboard collaboratif orienté gestion de planning, reprenant les capacités non-IA de Miro.

## Résumé exécutif

**Ce que la preuve dit : le projet est bien cadrable, et la fenêtre de différenciation est documentée.** L'inventaire du socle « Miro sans IA » tient en trois couches : (1) le canvas collaboratif temps réel + formats structurés natifs (Docs, Tables, Timelines/Gantt, Slides, Diagrams, Kanban) [1][2] ; (2) les outils d'atelier et d'asynchrone (voting, timer, TalkTrack, mode Privé) [1] ; (3) la plateforme (APIs dès le plan gratuit, intégrations PM/suites, socle admin enterprise) [1]. La couche IA à exclure est délimitée sans ambiguïté : Flows, Sidekicks, AI Workflows, crédits Miro AI, générateurs dédiés et Connectors/MCP [3][2] — aucune n'est structurelle au whiteboard.

**Les trois findings qui portent la réponse :**
1. **Miro gate précisément le cœur planning de votre cible.** Dépendances « Blocked by/Blocking » = Business/Enterprise seulement, hiérarchie parent/enfant = licence Enterprise « Accelerate », et les deux sont encore en beta [5]. Un produit dédié planning peut livrer ces fonctions dès l'entrée de gamme — différenciation directe sur le cas d'usage exact visé.
2. **La plainte n°1 des utilisateurs est la performance, pas l'IA.** « Lag sur grands tableaux » domine les contre (566 mentions G2), suivi de navigation et de courbe d'apprentissage [15][16]. La voix client ne réclame ni plus d'outils ni moins d'IA ; elle reproche des limites (crédits trop bas, plan Free restrictif à 3 boards) et un coût per-member à l'échelle [15].
3. **Miro pousse l'IA vers le bas de la gamme** : depuis juin 2026 il n'existe plus de plan Business sans IA pour les nouveaux clients, et Enterprise a été rebrandé autour de l'IA (Collaborate/Accelerate) [11][10]. Le positionnement « planning collaboratif à prix simple, sans crédits IA » occupe un espace que Miro vient de rendre vacante — avec un bémol : les utilisateurs n'expriment pas de rejet de l'IA elle-même, seulement de sa facturation.

**Plus gros avertissement :** cette recherche s'appuie sur la documentation officielle et les agrégats d'avis ; **aucun essai in-product d'une heure de Miro n'a été fait** (recommandé par la méthodologie competitive — voir Questions ouvertes), et le chiffre du catalogue d'intégrations est contradictoire chez Miro lui-même (160+ vs 250+) [2].

## 1. Offer & feature teardown — ce que Miro ship réellement (hors IA)

Miro se présente comme une plateforme de whiteboard visuel « innovation workspace » articulée autour d'un canvas infini (« Intelligent Canvas », branding marketing pour un auto-align/auto-organize non génératif [2]) et de **formats structurés natifs intégrés au board** : Docs, Tables, Timelines (vue Gantt), Slides, Diagrams, Kanban, plus des visualisations tree-view réservées aux plans Business/Enterprise [1][2].

### Collaboration & animation
- Temps réel complet : cursors follow-user (« Follow user », « Bring to me », « Bring everyone to me »), réactions, commentaires avec @tag positionnés sur le board, chat intégré, appels vidéo intégrés et partage d'écran (selon plan) [1][4].
- Animation d'ateliers : voting (polls), timer, mode Privé, présentation interactive ; le contrôle des outils de collaboration n'existe que Business/Enterprise [1].
- Asynchrone : TalkTrack — enregistrement vidéo interactif parcourant le board, avec commentaires à distance ; upload/lecture vidéo Starter+ [2][1].

### Organisation & gouvernance du travail
- Spaces et Blueprints (espaces préconfigurés par projet/équipe), templates premade + templates custom (Starter+), Brand Center [1].
- Apps natives orientées production : Estimation app / Planning Poker (Starter+), Dependencies app, Board statuses (Business+), Planner for Jira et Planner for Azure DevOps (Business+) [1][6].
- Apps « by Miro » dans le Marketplace : Voting, Timer, Timeline Builder, User story mapping, Charts, Wireframe Library, Super Search, Powerpack, Easy Translator [6].

### Intégrations & plateforme
- Catalogue officiel d'apps : **160+ ou « 250+ tools » selon les pages Miro — contradiction marketing interne non résolue** (les deux chiffres apparaissent jusqu'à sur la même page produit) [2]. Couverture observée : PM (Jira add-on + Jira Cards, Azure cards, Trello, Asana Cards, Rally en Enterprise), suites Microsoft/Google, stockage (Drive, OneDrive, Dropbox, Box), design (Figma plugin, Sketch, Adobe XD), visio (Zoom, Webex, Teams, Google Meet), data (Airtable, AWS Cloud View) [1][2].
- Workflow automation : exclusif Enterprise [1]. Zapier en apps tierces ouvre l'accès à 1500+ applications externes [8].
- Developer platform : REST APIs et WebSDKs **dès le plan Free**, Miro Live Embed (intégrer un board dans un produit tiers) tous plans ; Enterprise APIs Business/Enterprise uniquement [1][2].

### Admin / sécurité (socle enterprise)
Content Admin permissions, Admin Insights, gestion avancée des utilisateurs, request management, billing groups, audit logs + SIEM, classification de boards, timeout de session, contrôle de domaine, politique de partage avancée — tous Enterprise-only [1]. Certifications revendiquées : SOC 2 Type II, ISO 27001 (+ ISO/IEC 42001 côté IA) [2].

### Export & cycle de vie du contenu
Export haute résolution Starter+ ; sauvegarde manuelle et restauration de board tous plans ; versions du board Starter+ ; embed dans des sites web dès Free ; mot de passe sur boards publics Starter+ [1]. Apps desktop et mobile disponibles [2]. Récentes : export Slides→PowerPoint (oct. 2026) et diagrammes→Visio VSDX (août 2026) [17].

### Périmètre IA — à EXCLURE explicitement du produit cible
Le « Miro AI » est un parapluie : **Flows** (automatisation notes→plans d'action, brefs projet), **Sidekicks** (assistant contextuel board-aware, avec mémoire depuis oct. 2026 [17]), crédits mensuels par plan (Free 10-25 → Business 50/membre) [3][12], **AI Workflows** (Business/Enterprise en accès complet), générateurs dédiés (contenu, diagrammes/UML/ER depuis texte ou image, wireframes, mind maps, dashboards) et résumés/synthèse automatiques [3][2] ; plus les **Miro AI Connectors + serveur MCP** (Business+) — dont « Google Calendar Connector » et « Calendly Connector » qui lisent et planifient depuis le canvas [1][8]. Pour un produit « sans IA », cette couche disparaît entièrement : aucune infrastructure LLM ni système de crédits dans le périmètre.

## 2. Cas d'usage Planning — la brique critique du produit cible

**Timeline (widget natif de planification)** est l'épine dorsale planning de Miro [5] :
- Échelles Jours / Semaines / Mois / Trimestres / Années ; barres temps redimensionnables en drag & drop ; autofit ; focus mode plein écran.
- Champs personnalisés par record (Title, Description, Status, Estimation, Priority, Theme, Start, End) + pièces jointes par champ ; filtres multi-champs ; groupements hiérarchiques par champ ; tri/filtres préservés entre vues Timeline et Table.
- **Vues synchronisées cross-board** : coller une Timeline comme « vue sync » garde les records alignés (chaque copie peut avoir ses propres filtres/tris) ou comme template simple [5] — utile pour des roll-ups multi-équipes.
- **Milestones** nommés, colorés et datés ; cartes synchronisées Timeline↔canvas bidirectionnelles ; stickies/Cards injectables dans la Timeline.

**Dépendances et hiérarchie — limites importantes :** les dépendances « Blocked by / Blocking » avec lignes de connexion sont limitées aux plans **Business/Enterprise**, encore en beta (non supportées sur les records sync Jira, pas d'indication visuelle sur synced cards, pas d'ajustement automatique des dates) ; la hiérarchie parent/enfant (max 8 niveaux) est réservée à une **licence Enterprise « Accelerate »** [5]. Miro monétise justement le cœur Gantt-like : espace de différenciation direct pour un produit dédié planning.

**Allocation & effort :** widgets People (avatars→champs Assignee) et Story points (→champ Estimate) ; les stickies portent nativement assignees, tags et due dates [5].

**Connectivité PM :** sync bidirectionnelle Jira sur la Timeline mais seulement pour Title/Description/Estimation/dates/Assignee/Status — le reste vit dans Miro [5] ; Planner for Jira / Azure DevOps en apps Business+ [1]. Kanban synchronisable avec les outils de tâches (Smartsheet, Monday.com, Asana, ClickUp) via intégrations [2] ; champs Jira custom exposés comme colonnes de Tables depuis oct. 2026 [17].

**Calendriers :** « Miro for Google Calendar » est un add-on Workspace qui **attache des boards aux événements d'agenda** et les partage avec les invités (view/comment/edit selon plan) — ce n'est pas de la synchro planning bidirectionnelle [7] ; Microsoft Teams couvre space/calendrier/réunions via l'app officielle [9]. Les connecteurs qui plannifient réellement depuis le canvas sont des AI Connectors → exclus du périmètre cible [8][1]. **Aucun outil natif « gestion d'emplois du temps / capacité par personne » au sens PM tool** n'a été trouvé dans les sources officielles — la capacité d'équipe reste au stade de templates (app tierce « Calendar Generator », Planning Poker en marketplace) [8]. Lacune confirmée par absence de preuve, pas par preuve d'absence.

**Templates planning officiels :** 79+ templates Sprint Planning, catégorie Roadmap étendue ; le pattern officiel « sprint roadmap » combine Tables (story points, assignees, critères d'acceptation) + Timeline (bornes de sprint, jalons) + dépendances visuelles [18]. Les « intelligent templates » embarquent l'IA, mais leurs équivalents classiques couvrent le même flux sans elle.

## 3. Pricing & packaging — les ancres du marché

**Prix par siège/mois (USD, lus déc. 2026) :** Free 0 $ ; Starter 8 $/mois en facturation annuelle (10 $ mensuel) ; Business 20 $/annuel (25 $/mensuel) ; Enterprise sur devis à partir de 30 membres [12][13][14]. La facture annuelle offre ~20 % de remise. Seuls les *members* sont payants — guests et visiteurs sont gratuits, ce qui rend le nombre de « members » déclaré au workspace le vrai levier de coût [13].

**Gates de paliers (déc. 2026) :** Free = 3 boards éditables seulement (les plus récents), exports basse résolution ; Starter débloque boards illimités/privés, guests en lecture/commentaire limité, visio, Jira+Asana [12][14]. Business ajoute SSO SAML, workspaces/guests illimités, sync bidirectionnelle Jira/Asana/Linear/ClickUp/Azure, Engage ≤50 participants et la suite IA complète (AI Workflows, agents) [12][13]. Les crédits IA/MCP varient par plan : 10 crédits + 100 appels MCP/jour en essai Free ; 25/membre + 500 (Starter) ; 50/membre + 2 000 (Business) ; dès 2 500 + 10 000 (Enterprise) [13][14] — confiance medium-high : chiffres concordants de guides indépendants lisant la page pricing officielle, cette dernière non extraite directement.

**Direction du pricing 2026 — un virer structurel :**
- **Juin 2026 :** le plan Business legacy est sunset ; les nouveaux abonnés ne peuvent acheter que « Business + AI Workflows » [11]. L'IA devient la norme des paliers intermédiaires.
- **17 août 2026 :** Enterprise simplifié en Collaborate (ex-Standard) et Accelerate (ex-Advanced, inclut désormais AI Workflows + Prototypes + Engage ≤50 au lieu d'être vendus en add-ons) ; Prototypes intégré au Business ; prix inchangés pour les clients existants [10].

**Lecture pour la décision :** l'écart Starter→Business (+12 $/membre) est désormais majoritairement porté par la valeur IA et la synchronisation PM bidirectionnelle — un produit « planning sans IA » peut proposer le premier palier à un prix ancré sous ces 8-10 $ avec un périmètre perçu comparable sur le seul cas d'usage planning, sans système de crédits (confiance : high sur les prix, medium sur l'attribution exacte de la valeur à chaque gate).

## 4. Voix des clients & trajectoire — ce que les utilisateurs vivent vraiment

**Note et éloges :** Miro affiche 4,6/5 sur G2 (13 864 avis, déc. 2026) ; Capterra positionne la collaboration à 98 % d'avis positifs. Ce qui est salué : la collaboration temps réel, la facilité d'usage, la bibliothèque de templates et le canvas infini [15][16].

**Plaintes chiffrées (G2, tags générés sur avis réels — décomptes à confiance medium) :** lag/« Large Boards Lag » 566 mentions ; navigation difficile 451 ; courbe d'apprentissage 386 ; plan Free restrictif 373 ; intégrations limitées 272 [15]. Capterra confirme qualitativement le lag sur grands tableaux, la navigation peu intuitive et l'absence de mode hors-ligne [16]. Plusieurs avis enterprises pointent le modèle per-seat + plafonds de crédits IA « trop chers à l'échelle » et des fonctionnalités avancées gated trop bas dans la gamme [15].

**Rapport à l'IA — nuance importante :** ce n'est **pas** un rejet massif. Des utilisateurs citent Sidekicks et le MCP positivement ; d'autres regrettent au contraire un manque (voice/transcription). La plainte récurrente porte sur les quotas de crédits (« very few free AI credits »), pas sur l'existence de l'IA [15][16]. Confiance medium : échantillon, agrégé par des résumés automatiques.

**Trajectoire (signaux légers) :** cadence de release mensuelle régulière juillet→novembre 2026 ; le changelog mixe fonctions IA (Sidekick memory, TalkTrack génératif, Intelligent Canvas 2.0 multi-step) et fonctions canvas classiques très attendues de la communauté (couleurs custom des stickies, exports PowerPoint/Visio, champs Jira custom dans Tables) [17]. La déclaration stratégique officielle est sans ambiguïté : « from collaborative whiteboard to the Intelligent Canvas for the AI era » — l'investissement marginal de Miro converge vers l'IA [10].

## Insights inter-dimensions

1. **Le gating pricing valide la niche.** Ce que Miro vend au palier Business/Enterprise (dépendances, nesting) est exactement le cœur du produit cible ; un concurrent qui l'inclut d'entrée de gamme attaque Miro sur son propre levier de monétisation — et la voix client (« advanced features gated », plan Free restrictif) montre la demande [1][5][12][15].
2. **La performance est un actif défidental, pas une feature.** La plainte n°1 (lag grands tableaux) touche directement le cas d'usage planning : les boards de roadmap/planning sont précisément ceux qui grossissent. Un produit dont l'architecture vise les très grands canvas transforme la faiblesse publique du leader en positionnement [15][16].
3. **L'exclusion IA est viable mais ne doit pas devenir un anti-positionnement.** Les utilisateurs n'attaquent pas l'IA, sa facturation ; et Miro vient d'y attacher son pricing intermédiaire. « Sans IA » se vend mieux comme « sans crédits ni upsell IA — prix simple » que comme refus idéologique [10][11][15].
4. **Le vrai trou produit confirmé : la capacité/charge par personne.** Ni docs officielles ni templates officiels ne couvrent l'allocation de disponibilité ; c'est le différenciateur fonctionnel le plus défendable d'un produit « gestion de planning collaboratif » [5][8] (confiance medium — absence de preuve dans les sources officielles, non vérifiée en user-voice élargie).

## Recommandations

1. **Périmètre MVP** — répliquer la couche 1 + Timeline/Tables soignés : canvas temps réel (cursors, commentaires, réactions), formats Tables+Timeline avec groupes/filtres/vues synchronisées ; defer Docs/Slides/Diagrams avancés/Prototypes en V2. *Base de confiance : high ([1][2][5]).* Feed PRD : sections « périmètre fonctionnel » et « non-objectifs (IA) ».
2. **Différencier sur le gating** — dépendances et hiérarchie parent/enfant dès l'offre gratuite/entrée, sans beta-tag ; c'est la contrainte produit la mieux documentée du leader [5][10]. Feed PRD : exigences fonctionnelles Timeline.
3. **Poser un budget performance grands canvas dès l'architecture** (rendu, virtualisation, nombre d'objets) — la plainte n°1 du marché [15][16]. Feed architecture : contrainte non-fonctionnelle chiffrée à valider par benchmark.
4. **Modèle économique : siège simple, sans crédits**, ancré sous la fourchette Starter-Business (8-20 $/membre) avec guests gratuits comme Miro [12][13] — confiance high sur les ancres. Feed brief/battlecard pricing.
5. **Intégration PM en V2** : sync bidirectionnelle type Jira limitée aux mêmes 7 champs que Miro comme périmètre initial raisonnable [5]. 
6. **Compléter par un essai in-product d'une heure de Miro** avant figer le PRD (recommandation méthodologique du pack, non exécutée ici).

## Questions ouvertes

- **Essai in-product manqué** : la pratique (>1 h dans le produit) affine les frictions réelles au-delà des docs — route : session test guidée ou Deepen ciblé.
- **Catalogue d'intégrations 160+ vs 250+** [2] non résolu ; non bloquant pour le scope mais à vérifier si une battlecard en découle (route : extraction miro.com/integrations).
- **« Miro sans IA » comme positionnement utilisateur** non testé au-delà de l'échantillon d'avis — la voix des équipes planning spécifiques (PMO, chefs de projet) n'a pas été creusée ; route : run User-Voice complémentaire.
- **Détail Teams/calendrier Microsoft** côté fonctionnalités exactes non exploré [9].
- **Nombre réel d'utilisateurs des apps marketplace planning** (Planning Poker 78K installs est le seul repère) inconnu [8].

## Annexe — sources

| # | Ce qu'elle supporte | Publisher | Pub. | Accès | Confiance |
|---|---|---|---|---|---|
| [1] | Inventaire officiel fonctionnalités × plans (Free→Enterprise) | [Miro Help Center](https://help.miro.com/hc/en-us/articles/360017730233-Plans-and-features-available) | evergreen docs | 2026-12-07 | high (primaire) |
| [2] | Taxonomie capabilities, « Intelligent Canvas », chiffres intégrations contradictoires, certifications | [miro.com/what-is-miro](https://miro.com/what-is-miro) | evergreen marketing | 2026-12-07 | medium-high (marketing) |
| [3] | Périmètre fonctionnel Miro AI (génération, résumés, diagrammes IA) | [Miro Help Center](https://help.miro.com/hc/en-us/articles/28765406244498-Miro-AI-overview) | evergreen docs | 2026-12-07 | high (primaire) |
| [4] | Story produit : workshops, visio, integration pitch | [miro.com/product-overview](https://miro.com/product-overview) | evergreen marketing | 2026-12-07 | medium |
| [5] | Spécification Timeline : échelles, vues sync, milestones, dépendances Business+, nesting Accelerate, sync Jira 7 champs | [Miro Help Center](https://help.miro.com/hc/en-us/articles/20185235301650-Timeline) | evergreen docs | 2026-12-07 | high (primaire) |
| [6] | Catalogue apps « by Miro » et tierces, catégories d'intégrations | [Miro Help Center](https://help.miro.com/hc/en-us/articles/4408910669714-Miro-apps-and-integrations-overview) | evergreen docs | 2026-12-07 | high (primaire) |
| [7] | Add-on Google Calendar : attach boards aux événements, gating par plan | [Miro Help Center](https://help.miro.com/hc/articles/360017150100) | ~2025 | 2026-12-07 | high (primaire) |
| [8] | Marketplace : Planning Poker, Calendar Generator, Zapier, AI Connectors (Calendly/Google Calendar) | [Miro Marketplace](https://miro.com/marketplace/category/all-apps) | observé déc. 2026 | 2026-12-07 | high pour l'existence |
| [9] | Offre conjointe Google Workspace (Meet, Calendar « attach boards », Drive) et Teams | [miro.com/google-integration](https://miro.com/google-integration) | evergreen marketing | 2026-12-07 | medium-high |
| [10] | Rebranding Enterprise Collaborate/Accelerate (août 2026), « whiteboard → Intelligent Canvas » | [Miro Blog](https://miro.com/blog/enterprise-pricing-miro/) | 2026-08-17 | 2026-12-07 | high (officiel) |
| [11] | Sunset Business legacy ; Business+AI Workflows obligatoire pour nouveaux abonnés (juin 2026) | [Miro Help Center](https://help.miro.com/hc/en-us/articles/33274850111762-Introducing-the-Business-AI-Workflows-plan) | 2026-06-24 | 2026-12-07 | high (officiel) |
| [12] | Prix déc. 2026 (Starter 8/10, Business 20/25), gates de paliers, crédits IA/MCP par plan | [AI Stack Guides](https://aistackguides.com/blog/miro-pricing-2026) (cite miro.com/pricing lu le 2026-12-05) | 2026-12-05 | 2026-12-07 | medium-high (secondaire concordant) |
| [13] | Prix, totals multi-sièges, rules facturation, crédits Enterprise dès 2 500 | [Techpresso](http://techpresso.co/blog/miro-pricing) (pricing page lu 2026-10-18) | maj 2026-12-03 | 2026-12-07 | medium-high (secondaire concordant) |
| [14] | Grille comparée feature gates, changements juin 2026 | [SaaSCRMReview](https://saascrmreview.com/miro-pricing) | 2026-02 → 2026-11 | 2026-12-07 | medium (secondaire) |
| [15] | Sentiment utilisateurs chiffré : 4.6/5, tags pros/cons, verbatims crédits IA/performance | [G2](https://www.g2.com/products/miro/reviews) | déc. 2026 | 2026-12-07 | high (volume) / medium (tags agrégés) |
| [16] | Confirmation qualitative : lag, navigation, hors-ligne absent, templates salués | [Capterra](https://www.capterra.com/p/128955/Miro/reviews) | sept.–déc. 2026 | 2026-12-07 | medium-high |
| [17] | Cadence de releases et contenu du changelog jul.→nov. 2026 (exports PPT/Visio, champs Jira Tables, couleurs stickies ; Sidekick memory…) | [Miro What's New](https://miro.com/whats-new) | 2026-07 → 2026-11 | 2026-12-07 | high (officiel) |
| [18] | Pattern « sprint roadmap » officiel : Tables + Timeline + dépendances ; 79+ templates Sprint Planning | [Miro Templates](https://miro.com/templates/sprint-planning) | evergreen | 2026-12-07 | high (officiel) |

## Carte de fraîcheur (staleness map)

Fenêtres du pack : features & pricing ≤ 3 mois · trajectoire ≤ 6 mois · sentiment ≤ 12 mois. Calculée par `recon_kit.py staleness` le 2026-12-07 sur les 14 claims du registre : **1 claim périmé** — « sunset Business legacy (juin 2026) », recheck échu au 2026-09-01 (contenu depuis recoupé par sources déc. 2026, mais le registre garde la trace pour Refresh). Prochaines échéances de recheck : pricing/features **2027-03-01**, trajectoire **2027-02-01**, sentiment **2027-12-01**. Le dossier se met à jour via un run *Refresh* (ou *Deepen* pour étendre) après ces dates.