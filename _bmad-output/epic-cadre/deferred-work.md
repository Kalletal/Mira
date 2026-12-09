# Deferred work

- source_plan: `_bmad-output/backlog/story-multi-selection-canvas-plan.md`
  summary: Mettre à jour les spines design pour refléter la renégociation PAN-1 livrée (drag gauche fond = marquee ; pan par Espace+drag / bouton central) et la multi-sélection story-ée.
  evidence: Constat ADV-5 de la revue quick — EXPERIENCE.md L80 décrit encore « pan par drag du fond » comme capacité moteur, L83 présente la multi-sélection comme « renégociation à porter au ticketing », L60 annonce une barre d'actions groupe ; DESIGN.md selection-frame reste tel quel. Dérive documentaire confirmée à la lecture des fichiers ; le correctif édite des spines servant de contexte aux agents → différé plutôt que porté dans cette story.
- source_plan: `_bmad-output/backlog/story-multi-selection-canvas-plan.md`
  summary: Rendre les éléments canvas focusables au clavier et Tab-focus = sélection (cible Accessibility Floor d'EXPERIENCE.md, « Tab-y focus un élément revient à le sélectionner »).
  evidence: Constat ADV-9 de la revue quick — vérifié : aucun élément rendu avec tabIndex, seuls Ctrl+A/Échap existent pour la sélection clavier. Lacune antérieure à la story multi-sélection (éléments canvas non focusables depuis E01/E02), donc non causée par ce changement → ticketing dédié requis pour atteindre WCAG 2.2 AA visé par la spine.