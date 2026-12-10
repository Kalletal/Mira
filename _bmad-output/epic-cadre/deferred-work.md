# Deferred work

- source_plan: `_bmad-output/backlog/story-multi-selection-canvas-plan.md`
  summary: Mettre à jour les spines design pour refléter la renégociation PAN-1 livrée (drag gauche fond = marquee ; pan par Espace+drag / bouton central) et la multi-sélection story-ée.
  evidence: Constat ADV-5 de la revue quick — EXPERIENCE.md L80 décrit encore « pan par drag du fond » comme capacité moteur, L83 présente la multi-sélection comme « renégociation à porter au ticketing », L60 annonce une barre d'actions groupe ; DESIGN.md selection-frame reste tel quel. Dérive documentaire confirmée à la lecture des fichiers ; le correctif édite des spines servant de contexte aux agents → différé plutôt que porté dans cette story.
- source_plan: `_bmad-output/backlog/story-multi-selection-canvas-plan.md`
  summary: Rendre les éléments canvas focusables au clavier et Tab-focus = sélection (cible Accessibility Floor d'EXPERIENCE.md, « Tab-y focus un élément revient à le sélectionner »).
  evidence: Constat ADV-9 de la revue quick — vérifié : aucun élément rendu avec tabIndex, seuls Ctrl+A/Échap existent pour la sélection clavier. Lacune antérieure à la story multi-sélection (éléments canvas non focusables depuis E01/E02), donc non causée par ce changement → ticketing dédié requis pour atteindre WCAG 2.2 AA visé par la spine.
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md`
  summary: Poser le focus clavier `{colors.primary}` (règles `:focus-visible`) sur tout le chrome re-charté — déjà possédé par la story 9 de epic-refonte-ux-mira (« focus {colors.primary} partout », « Tab met le focus visible partout »), à ne pas oublier au build de S9.
  evidence: Constat revue quick S1 (F4) — vérifié : aucun sélecteur `:focus` dans styles.css ni au baseline 92921a3 ; contour UA par défaut seul. Pré-existant, non causé par le rechartage S1 ; la propriété est explicitement dans tickets.toml entrée 9.
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md`
  summary: Trancher et charger une police définitive (Inter auto-hébergée ou substitut retenu, choix licence) — DESIGN.md laisse le choix « à l'implémentation », aucune story ne le porte.
  evidence: Constat revue quick S1 (F6) — vérifié : `--font-ui` déclare 'Inter' mais index.html ne charge aucune police (@font-face/link absents) ; toute la typo rend en system-ui. Charte conforme (« substitut libre » L42) mais décision non tracée alors que S2–S9 valideront l'apparence sur cette base.
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md`
  summary: Porter au build de S9 (états) la variante rouge plein `{colors.danger}` du toast pour les refus serveur nommés INV-2, aujourd'hui signalés par la seule couleur du texte sur pilule blanche.
  evidence: Constat revue quick S1 (F9) — vérifié : le baseline habillait .error en fond #fee2e2, retiré conformément à la charte (aucun jeton de fond rouge doux) ; DESIGN.md L166 réserve une variante danger aux refus et les notes d'implémentation renvoient à S9, mais aucune entrée de tickets.toml ne reprend l'habillage des refus → risque d'oubli.
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md`
  summary: Normaliser les littéraux px d'espacement de styles.css vers les jetons `--spacing-*`/`--gutter-page` au fil du rechartage des composants (S2–S9), pour que la « source de vérité unique » cesse d'être un vœu sur l'échelle d'espacements.
  evidence: Constat revue quick S1 (F10) — vérifié : dizaines de littéraux coexistent avec les jetons déclarés (padding 24 px, gap 14/6 px, top 54 px…), dont des valeurs hors échelle ; REQ-01 gelé ne contraint que couleurs+typos (satisfait), littéraux pré-existants → normalisation à porter aux rebuilds de composants, pas dans cette story.
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md`
  summary: Séparer au commit les artefacts de revue E02 (`_bmad-output/epic-cadre/walkthrough-e02*.md`, untracked, antérieurs à S1) du changeset de la story S1, ou ajouter les logs de walkthrough au gitignore.
  evidence: Constat revue quick S1 (F12) — vérifié : les deux fichiers walkthrough E02 descriptionnent un « styles.css +287 l. » périmé et sont embarqués par le staging « untracked inclus », mêlant la preuve d'acceptation S1 à de la documentation E02.
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-la-pilule-titre-du-board-porte-le-nom-editable-et-le-menu-sa-plan.md`
  summary: Focus visible `{colors.primary}` absent sur les contrôles de la pilule titre S3 (☰, nom, ⋮, entrées du menu) — l'outline UA subsiste mais n'est pas la charte.
  evidence: REQ-25 (« focus {colors.primary} partout ») appartient à la story S9 et aucun contrôle S1–S3 ne portait de règle :focus-visible (précédent F4/S1 defer) ; le change n'introduit aucune régression (pas d'outline:none posé).
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-la-pilule-titre-du-board-porte-le-nom-editable-et-le-menu-sa-plan.md`
  summary: Label « Zoom % » sans fond, illisible au-dessus d'éléments sombres — pré-existant E02, hors périmètre du header re-charté en S3.
  evidence: Le label vient de l'existant E02 (pas modifié par ce diff) ; le widget zoom bottom-right qui le remplace est la story S5 (REQ-13/REQ-14) — rechartage prévu là-bas.
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-la-barre-d-actions-s-ancre-pres-de-la-selection-et-agit-au-g-plan.md`
  summary: La barre d'actions contextuelle (z-index 40) passe sous le tool-rail et le widget zoom (z 45) — une sélection pannée sous un chrome flottant voit sa barre partiellement masquée.
  evidence: Revue quick S6 ADV-5 — l'AC gelé REQ-15 (« bornes latérales clampées dans le canvas », littéralement tenu par planActionBarPlacement) ne couvre pas l'occlusion par les surfaces flottantes siblings ; un fix propre tranche une hiérarchie z globale du chrome (story S9 états / DESIGN.md Elevation & Depth), pas un bump de z-index isolé.
- source_plan: `_bmad-output/epic-refonte-ux-mira/tickets/story-la-barre-d-actions-s-ancre-pres-de-la-selection-et-agit-au-g-plan.md`
  summary: Focus perdu sur body quand la barre d'actions se démonte après une action (suppression/désélection) — un Espace suivant arme alors le pan canvas sans contrôle focusé.
  evidence: Revue quick S6 ADV-3 — pré-existant : la barre mono E02 (baseline af1eef7) avait exactement le même démontage-focus-perdu après suppression ; S6 hérite du pattern sans le régresser. Aucun déclencheur naturel ne survit au démontage : où restituer le focus est une décision UX à trancher (story S9 états), pas un correctif direct.
