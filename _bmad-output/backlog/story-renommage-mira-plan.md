---
title: 'L''app s''appelle Mira partout où l''utilisateur la voit'
type: chore
ticket: story-renommage-mira
created: 2026-12-10
status: built
baseline_revision: b8f57f87b0206fdf1c02d7d6619ccc5ba99e601d
route: oneshot
route_source: auto
risk: low # story risk = low ; investigation confirme : texte pur, aucune donnée ni route touchée
review: quick
review_source: pinned
lenses_ran: [quick-reviewer]
review_loop_iteration: 0
context:
  - _bmad-output/backlog/story-renommage-mira.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md # section Brand & Style : nom Mira confirmé 2026-12-08
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md # section Foundation : hash-routes gelées
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02

**Problem:** L'app affiche encore « Whiteboard planning » (onglet navigateur, écran d'auth, marque du drawer de navigation, log de démarrage serveur) alors que le nom **Mira** est confirmé par le demandeur le 2026-12-08 (DESIGN.md, Brand & Style). Le README nomme aussi le produit avec l'ancien libellé.

**Approach:** Remplacer le libellé « Whiteboard planning » par « Mira » sur chaque surface visible et dans la documentation du dépôt ; aucun changement de données, d'identifiants techniques ni de routes.

- REQ-01 — Nom affiché : WHEN l'utilisateur ouvre n'importe quelle surface (onglet navigateur, auth, accueil, chrome du board), THEN l'app shall afficher « Mira » au lieu de l'ancien nom produit.
- REQ-02 — Documentation à jour : WHEN on lit la documentation du dépôt (README inclus), THEN elle shall nommer le produit « Mira » sans mention résiduelle de l'ancien nom comme identité.

</frozen-after-approval>

## Tasks & Acceptance

**Execution:**
- [x] `app/web/index.html` -- `<title>` → `Mira` (ligne 6) — REQ-01, onglet navigateur
- [x] `app/web/src/views/AuthView.tsx` -- `<h1>Mira</h1>` au lieu de `<h1>Whiteboard planning</h1>` (ligne 34) — REQ-01, écran d'auth
- [x] `app/web/src/components/NavDrawer.tsx` -- marque du drawer → `Mira` (ligne 235) ; supprimer le commentaire « en attendant story-renommage-mira » devenu caduc (ligne 234) — REQ-01, chrome drawer partagés par accueil et board
- [x] `app/server/index.ts` -- log de démarrage : `Mira démarré sur http://localhost:${PORT}` (ligne 19) — cohérence nommage visible au lancement ; pas d'identifiant technique touché
- [x] `app/README.md` -- titre H1 → `# Mira — E01 comptes & navigation · E02 édition riche` (ligne 1) — REQ-02

**Acceptance Criteria:**
- REQ-01: WHEN l'on grep le code de l'app (`app/web/src`, `app/web/index.html`, `app/server`) THEN il shall rester zéro occurrence de « Whiteboard planning » comme libellé produit affiché (les préfixes techniques de dossiers temporaires `whiteboard-*` dans tests/app.ts ne sont pas des surfaces visibles et restent inchangés).
- REQ-01 invariant: WHEN l'on relit le diff THEN les hash-routes (`#/`, `#/board/{id}`) et les identifiants techniques (boards, comptes, clés de stockage `mira.*`) shall être inchangés.
- REQ-02: WHEN l'on lit `app/README.md` THEN il shall nommer le produit « Mira » sans mention résiduelle de « Whiteboard planning » comme identité ; WHEN on lance `npm run build` et `npm test` depuis `app/` THEN tout shall passer (aucune régression).

## Implementation Notes

Route oneshot : changement purement mécanique (~6 lignes, 5 fichiers, texte seulement), sans décision de design ni logique métier. Vérification par grep + build/tests + lecture manuelle des surfaces nommées dans la story.

Décisions pendant l'implémentation :
- `app/package.json` (`name: whiteboard-planning`, description fonctionnelle) : inchangé — identifiant technique d'un paquet privé, pas une surface visible ni de la documentation produit (invariant « identifiants techniques inchangés »).
- Préfixes `mkdtemp` `whiteboard-*` dans `server/tests/helpers.ts`, `elements.test.ts`, `app.ts` : inchangés — chemin technique interne.

## Plan Change Log

## Review Triage Log

Passe quick-reviewer (relecteur unique, sans contexte) — 3 constatations :
- Plan non finalisé (cases décochées, status in-progress) — **false** : état de workflow, corrigé à la finalisation.
- Mentions résiduelles « whiteboard planning » dans les artefacts historiques `_bmad-output/` (PRD, plan E02) — **false** : instantanés datés de décisions passées, hors périmètre REQ-02 (documentation du dépôt = README/docs ; `app/docs/manual-tests.md` vérifié sans occurrence).
- Pas de newline final au fichier de plan — **low/cosmétique**, corrigé.

Vérifications exécutées : greps produit vides (exit 1), `npm run build` SUCCESS, `npm test` 167/167 pass.

## Verification

**Commands:**
- `grep -rn "Whiteboard planning" app/web/src app/web/index.html app/server --include='*.ts' --include='*.tsx' --include='*.html'` -- expected: aucune sortie (exit non-zéro ou vide)
- `grep -rni "whiteboard planning" app/README.md` -- expected: aucune sortie
- `cd app && npm run build` -- expected: SUCCESS (typecheck + bundle)
- `cd app && npm test` -- expected: tous les tests passent

**Manual checks (if no CLI):**
- Ouvrir l'app : onglet navigateur = « Mira », écran d'auth = h1 « Mira », drawer de navigation = marque « Mira » ; recharger un board existant via son lien `#/board/{id}` — tout s'ouvre, rien n'a bougé côté routes.
