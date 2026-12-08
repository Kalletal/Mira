---
topic: Teardown Miro — whiteboard collaboratif pour planning, sans IA
type: competitive
decision: Définir le périmètre fonctionnel d'un produit = whiteboard collaboratif orienté gestion de planning, reprenant les capacités non-IA de Miro
preset: standard
created: 2026-12-07T22:22
---

- (decision) Plan approuvé par l'utilisateur (gate): 4 dimensions — teardown features, cas d'usage planning, pricing/packaging, voix clients + trajectoire légère; topologie breadth-first; preset standard (8 sources/tour max, profondeur 2, validation normal); sub-agents indisponibles pour le web → rounds séquentiels inline sous mêmes budgets; surfaces: web_search/web_extract, docs officielles Miro en source primaire.
- (decision) Périmètre concurrents limité à Miro uniquement (décision utilisateur). Finalité produit: gestion de planning collaboratif, sans aucune brique IA (décision utilisateur).
- (source) R1/D1: help.miro.com Plans-and-features (officiel, inventaire features x plans)
- (source) R1/D1: miro.com/what-is-miro (officiel, taxonomie capabilities + pricing resume)
- (source) R1/D1: help.miro.com Miro-AI-overview (officiel, perimetre IA a exclure)
- (source) R1/D1: miro.com/product-overview (officiel marketing)
- (question) L2 ouvert: existe-t-il une app agenda/calendrier native dans le catalogue Miro (Google Calendar / Outlook) ? 1re recherche non concluante.
- (claim) ref=[1] status=verified class=capability-primary pub=evergreen — Perimetre non-IA: canvas + formats structures natifs Docs/Tables/Timelines/Slides/Diagrams/Kanban (+tree-view Business+)
- (claim) ref=[2] status=verified class=capability-primary pub=evergreen — Collaboration temps reel: follow-user, reactions, commentaires, chat, visio integree, screen share, private mode
- (claim) ref=[7] status=unverified class=capability-primary pub=evergreen — Catalogue integrations: 160+ ou 250+ selon pages Miro (contradiction marketing interne)
- (claim) ref=[9] status=verified class=capability-primary pub=evergreen — Developer platform REST APIs/WebSDKs/Live Embed des Free
- (claim) ref=[15] status=verified class=capability-primary pub=evergreen — IA a exclure: Flows, Sidekicks, credits Miro AI, generateurs dedies, AI Workflows, MCP Server (Business+)
- (claim) ref=[20] status=verified class=capability-primary pub=evergreen — Planning: Timeline multi-echelles J/S/M/T/A, groupes, filtres, vues sync cross-board, milestones; dependances Blocked by/Blocking = Business+ only; nesting hierarchie = Enterprise Accelerate license
- (claim) ref=[21] status=verified class=capability-primary pub=evergreen — Planning: sync Jira bidirectionnel (title, description, estimation, dates, assignee, status); widgets People->Assignee et Story points->Estimate; cartes sync Timeline<->canvas
- (source) D2: help.miro.com Timeline (officiel, spec feature planning)
- (source) D2: help.miro.com apps-and-integrations-overview (officiel, catalogue apps by Miro + tierces)
- (source) D2: help.miro.com Miro-for-Google-Calendar (officiel, add-on attach board aux events; MAJ ~2025)
- (source) D2: miro.com/marketplace/category/all-apps + google-integration (marketplace officiel)
- (source) D3: miro.com/blog/enterprise-pricing-miro (officiel, 2026-08-17) rebranding Enterprise Collaborate/Accelerate
- (source) D3: help.miro.com Business+AI-Workflows plan (officiel, 2026-06-24) sunset Business legacy
- (source) D3: aistackguides.com pricing guide (2026-12-05) + techpresso.co (maj 2026-12-03) + saascrmreview.com — convergeants sur miro.com/pricing dec 2026
- (source) D4: g2.com/products/miro/reviews (avis verifies, 13864, 4.6/5, acces 2026-12-07)
- (source) D4: capterra.com/p/128955/Miro/reviews (avis sept-dec 2026)
- (source) D4: miro.com/whats-new changelog officiel juli-nov 2026
- (claim) ref=[30] status=verified class=pricing pub=2026-12 — Prix dec 2026: Free 0; Starter 8/10 USD (annuel/mensuel) par membre; Business 20/25; Enterprise devis des 30 membres; annuel ~-20%
- (claim) ref=[32] status=verified class=pricing pub=2026-06 — Sunset plan Business legacy (juin 2026): nouveaux clients uniquement Business+AI Workflows; IA devient standard des paliers payants
- (claim) ref=[33] status=verified class=trajectory pub=2026-08 — Enterprise simplifie (17 aout 2026): Standard->Collaborate, Advanced->Accelerate (inclut AI Workflows+Prototypes+Engage); Prototypes integre au Business
- (claim) ref=[35] status=verified class=sentiment pub=2026-12 — G2 4.6/5 (13864 avis); praise: collaboration temps reel, facilité, templates
- (claim) ref=[36] status=verified class=sentiment pub=2026-12 — Top complaints G2: lag grands tableaux (566), navigation (451), courbe apprentissage (386), plan Free restrictif (373)
- (claim) ref=[37] status=unverified class=sentiment pub=2026-12 — IA non rejetee massivement; plainte = quota credits trop bas + cout seats a l'echelle (echantillon medium)
- (claim) ref=[39] status=verified class=trajectory pub=2026-11 — Cadence release mensuelle reguliere jul-nov 2026; mix IA/non-IA (export PPT/Visio, Jira custom fields Tables = non-IA)
- (event) Run termine 2026-12-07: rapport complet (4 dimensions, 3 tours au total), citations OK [1]-[18], briefing HTML genere. Doc standards structure/prose appliques en passe inline (bmad-review non invite). Semantic spot-check citation: sources primaires officielles miro verifiees par extraction directe; 2 claims unverified restents flagges (contradiction 160+/250+, sentiment echantillon).
