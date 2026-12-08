# Digest — Planning use case · Rounds 1-2 (lead, inline)

Accès: 2026-12-07. Surfaces: web_search + web_extract (docs officielles Miro = primaire).
Budgets: R1 ~3 sources, R2 ~4 sources — sous le cap de 8/tour.

## Sources nouvelles

- S5 — "Timeline", Miro Help Center (officiel, accès 2026-12-07): https://help.miro.com/hc/en-us/articles/20185235301650-Timeline
- S6 — "Miro apps and integrations overview", Miro Help Center (officiel, accès 2026-12-07): https://help.miro.com/hc/en-us/articles/4408910669714-Miro-apps-and-integrations-overview
- S7 — "Miro for Google Calendar", Miro Help Center (officiel, mise à jour ~2025, accès 2026-12-07): https://help.miro.com/hc/articles/360017150100
- S8 — miro.com/marketplace/category/all-apps + google-integration (officiel marketplace, accès 2026-12-07)

## Claims — planification dans Miro

20. {claim: "Timeline = widget de planning natif : échelles Jours/Semaines/Mois/Trimestres/Années ; enregistrements avec barres redimensionnables drag&drop ; champs personnalisés (Title, Description, Status, Estimation, Priority, Theme, Start, End) ; pièces jointes par champ ; filtres multi-champs ; groupement hiérarchique par champ ; focus mode plein écran ; autofit.", source: S5, publisher: Miro, pub_date: n/a (evergreen docs), accessed: 2026-12-07, confidence: high, class: capability-primary}
21. {claim: "Timelines synchronisées : copier-coller comme vue sync (records restent alignés entre vues/boards avec filtres/tris propres) ou comme template ; cartes synchronisées Timeline<->canvas bidirectionnelles.", source: S5, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
22. {claim: "Dépendances « Blocked by »/« Blocking » entre records : Business et Enterprise uniquement ; lignes de connexion visibles Timeline+Table ; limites beta: pas de Jira-synced records, pas d'indication sur synced cards, pas d'ajustement auto des dates.", source: S5, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
23. {claim: "Nesting (hiérarchie parent/enfant max 8 niveaux) : Enterprise licence « Accelerate » uniquement ; champs Parent/Child auto en Table view.", source: S5, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
24. {claim: "Jalons (milestones) sur Timeline : nom + couleur + date via calendar picker.", source: S5, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
25. {claim: "Sync Jira bidirectionnelle sur Timeline : Title, Description, Estimation, Start/End date, Assignee, Status ; tout le reste reste dans Miro.", source: S5, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
26. {claim: "Primitives d'allocation : widget People (avatars) lié aux champs Assignee ; widget Story points lié au champ Estimate ; stickies/canon cards portent assignees, tags et due dates natives.", source: S5+S4-templates-help, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
27. {claim: "Calendriers: Miro for Google Calendar = add-on Workspace qui attache/partage des boards aux événements (view/comment/edit selon plan) — PAS de sync planning bidirectionnelle ; Microsoft Teams couvre « space, calendar, meetings, tabs ». Le connecteur « Google Calendar Connector / Calendly Connector » (lire et planifier depuis le canvas) fait partie des Miro AI Connectors → exclusion IA.", source: S7+S8+S6, publisher: Miro, pub_date: 2023-2025 (pages), accessed: 2026-12-07, confidence: high, class: capability-primary}
28. {claim: "Apps natives « by Miro » orientées travail sur le board : Voting, Timer, Timeline Builder, User story mapping, Charts, Wireframe Library, Super Search, Powerpack, Easy Translator ; marketplace tierce : Planning Poker (78K installs), Calendar Generator, Zapier (import 1500+ apps).", source: S6+S8, publisher: Miro + Marketplace tiers, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
29. {claim: "Templates planning : catégories Sprint Planning (79+), Roadmap ; pattern officiel sprint roadmap = Tables (story points, assignees, critères) + Timeline (bornes de sprint, jalons) + dépendances ; « intelligent templates » embarquent IA/outils — la version non-IA existe en template classique.", source: miro.com/templates + S3-hc-templates, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}

## Lacunes / limites notées

- Pas de Gantt « ressources/chargement par personne » natif au sens PM tool (pas de heatmap capacité) — la capacité d'équipe reste au niveau template/diagramme. [analyst-judgment à confirmer en user-voice]
- Dépendances et nesting encore en beta avec limitations documentées — signal de maturité faible sur le cœur planning exact du produit cible.

## Stopping rule

D2 terminée par COUVERTURE (questions plan répondues : détail Timeline, dépendances/hiérarchie, sync Jira, intégration calendrier) ; R2 n'a ajouté aucune nouvelle lead bloquante.