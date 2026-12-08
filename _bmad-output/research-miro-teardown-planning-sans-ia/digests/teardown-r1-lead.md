# Digest — Teardown features · Round 1 (lead, inline)

Accès: 2026-12-07. Surfaces: web_search harness + web_extract (docs officielles Miro = source primaire).
Budget round: ~5 sources lues/consultées sur 8 autorisées.

## Sources

- S1 — "Plans and features available", Miro Help Center (officiel, evergreen, accès 2026-12-07): https://help.miro.com/hc/en-us/articles/360017730233-Plans-and-features-available
- S2 — "What is Miro?", miro.com (officiel marketing/docs produit, evergreen, accès 2026-12-07): https://miro.com/what-is-miro
- S3 — "Miro AI overview", Miro Help Center (officiel, accès 2026-12-07, via snippet recherche): https://help.miro.com/hc/en-us/articles/28765406244498-Miro-AI-overview
- S4 — "Miro | First Idea to Final Innovation", miro.com/product-overview (officiel marketing, accès 2026-12-07, via snippet): https://miro.com/product-overview

## Claims — périmètre non-IA à répliquer

1. {claim: "Canvas infini non structuré + formats structurés natifs intégrés au board : Docs, Tables, Timelines (Gantt), Slides, Diagrams, Kanban ; Tree-view réservé Business/Enterprise.", source: S1+S2, publisher: Miro, pub_date: n/a (evergreen), accessed: 2026-12-07, confidence: high, class: capability-primary}
2. {claim: "Collaboration temps réel et ateliers : follow-user / bring-to-me, réactions, commentaires @tag, chat, appels vidéo intégrés, partage d'écran, mode Privé, présentation interactive, timer.", source: S1+S4, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
3. {claim: "Animation/vote : Voting (polls), Timer — Starter+ ; reactions dès Free.", source: S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
4. {claim: "Asynchrone : TalkTrack (vidéos interactives enregistrées sur le board), commentaires à distance ; video upload & playback Starter+.", source: S2+S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
5. {claim: "Organisation du travail : Spaces, Blueprints (templates préconfigurés), templates premade/custom, Brand Center, synced copies (Business+).", source: S1+S2, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
6. {claim: "Apps natives : Estimation app (Starter+, type poker), Dependencies app (Business+), Board statuses (Business+), Planner for Jira et Planner for Azure DevOps (Business+).", source: S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
7. {claim: "Intégrations : catalogue officiel ~160 apps (S2) / « 250+ tools » (tableau S2 aussi — contradiction interne marketing à signaler). Catégories observées : PM (Jira, Azure DevOps, Trello, Asana Cards, Rally Enterprise-only), suites MS/Google, stockage (Drive, OneDrive, Dropbox, Box), design (Figma plugin, Sketch, Adobe XD), visio (Zoom, Webex), data (Airtable), Slack/Teams.", source: S2+S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: medium (nombreApps incertain : 160 vs 250+), class: capability-primary}
8. {claim: "Workflow automation : uniquement Enterprise.", source: S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
9. {claim: "Developer platform : REST APIs et WebSDKs dès Free ; Miro Live Embed (intégration du board dans un produit tiers) tous plans ; Enterprise APIs Business/Enterprise-only.", source: S1+S2, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
10. {claim: "Admin/sécurité (socle enterprise) : Content Admin permissions, Admin Insights, advanced user management, request management, billing groups, audit logs + SIEM, board classification, session idle timeout, domain control, advanced sharing policy, integration/app management — tous Enterprise.", source: S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
11. {claim: "Export/partage : export haute résolution (Starter+), sauvegarde manuelle de board, restauration contenu, versions du board (Starter+), embed boards dans sites web (Free+), mot de passe sur boards publics (Starter+).", source: S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
12. {claim: "Diagrammes avancés : bibliothèque de formes avancées Business/Enterprise+, 300+ templates diagramming avec auto-extension ; Mermaid Diagrams disponible.", source: S2+S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
13. {claim: "Prototypage : Prototyping Library tous plans ; Miro Prototypes Business+.", source: S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
14. {claim: "Apps desktop et mobile disponibles (Download Apps).", source: S2, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}

## Claims — périmètre IA à EXCLURE

15. {claim: "Miro AI = parapluie : Flows (automatisation : notes→plan d'action, brefs projet), Sidekicks (assistant contextuel board-aware), Miro AI credits mensuels par plan (Free 25/team, Starter 25/licence, Business 50/licence, Enterprise custom).", source: S3+S2, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
16. {claim: "Fonctions IA listées : génération de contenu depuis prompt ; résumés/synthèse (notes, commentaires→themes, next steps) ; génération de diagrammes/UML/ER depuis texte ou image ; générateurs dédiés (wireframe, diagramme, flowchart, design, mind map, dashboard).", source: S3+S2, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
17. {claim: "AI Workflows : produit à part, accès complet Business/Enterprise, limité ailleurs.", source: S1+S2, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
18. {claim: "Connecteurs IA (Miro AI connectors) et serveur MCP : MCP Server Business/Enterprise (S1).", source: S2+S1, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: high, class: capability-primary}
19. {claim: "Attention : « Intelligent Canvas » est un branding marketing — les capacités décrites (auto-align/auto-organize) restent des fonctionnalités canvas non génératives ; à évaluer séparément si répliquer l'auto-layout.", source: S2+S4, publisher: Miro, pub_date: n/a, accessed: 2026-12-07, confidence: medium (jugement analyste), class: analyst-judgment}

## Leads pour le round suivant / autres dimensions

- L1 — Timelines/Gantt : détails de la feature (dépendances ? jalons ? ressources ?) → dimension Planning.
- L2 — Intégrations agenda/calendrier (Google Calendar, Outlook ?) dans le catalogue apps → dimension Planning.
- L3 — Contradiction 160+ vs 250+ intégrations sur la même page : non bloquant pour le scope produit ; noté.
- L4 — Changelog officiel détecté: https://miro.com/changelog/ (cadence releases → trajectoire, dimension 4).
- L5 — Product Acceleration (Goals, Portfolios, Roadmaps, Miro Insights) : module PM avancé ; vérifier ce qui est natif board vs produit séparé.