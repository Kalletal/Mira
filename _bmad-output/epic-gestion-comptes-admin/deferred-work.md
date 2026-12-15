# Travaux différés — epic-gestion-comptes-admin

- source_plan: `_bmad-output/epic-gestion-comptes-admin/tickets/story-suppression-unitaire-d-un-compte-popup-de-confirmation-et-pu-plan.md`
  summary: Déclarer le jeton `--font-size-ui-sm` (12px, DESIGN.md {typography.ui-sm}) dans styles.css — aujourd'hui utilisé ~49 fois sans déclaration, tout rendu tombe en taille héritée (14px).
  evidence: Aucune déclaration du jeton dans app/web/src/styles.css ni sur la baseline fc6d103, qui compte déjà 48 usages `var(--font-size-ui-sm)` ; constaté via la revue visuelle MCP de la story S2 (sous-texte du popup de confirmation en 14px au lieu des 12px de la maquette key-settings-accounts.html). Défaut global pré-existant, hors périmètre de cette story.