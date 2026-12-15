---
title: "Design UX d'epic — Gestion et suppression des comptes dans les paramètres administrateur"
template: ux-epic
label: "Epic UX Design"
version: 1.1.0
status: final
created: "2026-12-15"
updated: "2026-12-15"
sources:
  - _bmad-output/epic-gestion-comptes-admin/epic-gestion-comptes-admin.md
  - _bmad-output/epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md
  - _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - app/web/src/components/SettingsDialog.tsx
  - app/web/src/components/BoardsTable.tsx
  - app/web/src/styles.css
---

# Design UX d'epic — Gestion et suppression des comptes dans les paramètres administrateur

## Table of Contents

- [Context and inherited system](#context-and-inherited-system) — périmètre, documents sources et héritage pur du `DESIGN.md` Mira
- [Screens and IA](#screens-and-ia) — surfaces modifiées, couverture des 23 exigences et répartition UI / non-UI
- [Flows and journeys](#flows-and-journeys) — parcours administrateur et branches d'annulation / erreur
- [States and edge cases](#states-and-edge-cases) — storyboard clé et couverture complète des états limites
- [Component and visual deltas](#component-and-visual-deltas) — onglets, hauteur fixe, ligne de compte, popup empilé et gardes CSS
- [Microcopy and accessibility](#microcopy-and-accessibility) — formulations retenues, plancher WCAG AA et contraste sombre
- [Mockups and visual references](#mockups-and-visual-references) — maquette HTML interactive promue (clair & sombre)
- [System impact and deferred](#system-impact-and-deferred) — impact nul sur le système parent et points laissés au build
- [Open questions](#open-questions) — clôture des décisions UX validées

## Context and inherited system

- **Epic :** [epic-gestion-comptes-admin.md](../epic-gestion-comptes-admin.md) (risque `high`, 2 stories `S1` et `S2`, cible `OKR-1 -> Good`, `REQ-01` à `REQ-23`).
- **PRD et architecture :** [prd-epic-gestion-comptes-admin.md](../prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md) et [arch-epic-gestion-comptes-admin.md](../arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md) (`AD-12` pour la coque à onglets, le confinement clavier et le verrouillage en vol).
- **Système UX parent hérité en lecture seule :** [DESIGN.md](../../ux-designs/ux-miro-2026-12-08/DESIGN.md) et [EXPERIENCE.md](../../ux-designs/ux-miro-2026-12-08/EXPERIENCE.md).
- **`DESIGN.md` local omis :** Cet epic ne crée aucun nouveau jeton global ; tous les composants réutilisent exclusivement les jetons `:root` et `[data-theme='dark']` existants dans [styles.css](../../../app/web/src/styles.css).
- **Contrat UX complet :** [EXPERIENCE.md](EXPERIENCE.md) (spine autoritaire ; en cas de conflit, `EXPERIENCE.md` et le `DESIGN.md` parent priment sur les maquettes).

## Screens and IA

Inventaire complet et correspondance exigences détaillés dans [EXPERIENCE.md — Information Architecture](EXPERIENCE.md#information-architecture) :

- **`Paramètres` (coque à onglets) :** `Comptes` (actif par défaut) et `Redémarrage`, hauteur compacte constante (`REQ-01`, `REQ-02`, `INV-1`).
- **`Onglet Comptes` :** champ recherche par pseudo, bannière d'erreur serveur, zone scrollable à hauteur fixe `240 px` listant tous les autres `Compte` A→Z, actions `Promouvoir`/`Rétrograder` et `Supprimer` unitaire (`REQ-03`, `REQ-04`, `REQ-06`, `REQ-07`, `REQ-18`, `REQ-20`, `REQ-22`).
- **`Onglet Redémarrage` :** contrôles existants de redémarrage immédiat (30 s), heure exacte et retour serveur conservés intacts (`INV-8`, `REQ-21`).
- **`Popup de confirmation` :** modale empilée (`z-index 80/81`) sur recette `BoardsTable`, pseudo en gras, case « Supprimer le contenu collaboratif » décochée par défaut, `Annuler` focalisé en premier et bouton rouge « Supprimer définitivement » (`INV-7`, `REQ-08`, `REQ-09`, `REQ-16`, `REQ-19`).
- **Attributions sur `Tableau` tiers :** libellé figé « Compte supprimé » sur post-it, panneau Info et commentaires conservés, ou disparition temps réel en mode purge (`REQ-12`, `REQ-13`, `REQ-14`).
- **Exigences non-UI :** `REQ-05` (exclusion serveur, Story 1), `REQ-10`, `REQ-11`, `REQ-15`, `REQ-17`, `REQ-23` (transaction atomique, coupure WS, restauration `Version`, refus serveur et preuve d'intégrité, Story 2 / `arch-epic`).

## Flows and journeys

Parcours détaillés étape par étape (avec climax, annulation et erreurs) dans [EXPERIENCE.md — Key Flows](EXPERIENCE.md#key-flows) :

- **Parcours 1 (`UJ-1`) :** Ouverture `Paramètres` → filtrage/repérage d'un compte fantôme → `Supprimer` → coche de « Supprimer le contenu collaboratif » → « Supprimer définitivement » → verrouillage en vol (`REQ-19`) → retrait immédiat de la liste (`REQ-22`) en moins de 10 s.
- **Parcours 2 (`UJ-2`) :** Suppression avec case collaborative décochée (`REQ-09`) → destruction des tableaux possédés et conservation des contributions tiers sous « Compte supprimé » (`REQ-12`).
- **Parcours 3 (`UJ-3`) :** Bascule vers `Onglet Redémarrage` sans saut de hauteur ni régression des contrôles existants (`INV-8`, `REQ-21`).

## States and edge cases

Storyboard (`K0` Chargement skeleton → `K1` Liste A→Z → `K2` Confirmation → `K3` En vol → `K4` Succès/Erreur) et matrice complète (chargement sans flash d'état vide, états vides complet/filtré, mutations en vol, refus 400/401/403/404/409/500, hors-ligne, focus/confinement clavier et persistance d'état entre onglets) spécifiés dans [EXPERIENCE.md — State Patterns](EXPERIENCE.md#state-patterns).

## Component and visual deltas

Spécifications détaillées dans [EXPERIENCE.md — Component Patterns](EXPERIENCE.md#component-patterns), incluant les verrous anti-dérive sur [styles.css](../../../app/web/src/styles.css) :

- **Onglets soulignés :** filet bas `2px solid {colors.primary}` sous l'onglet actif, `role="tablist"`/`tab`/`tabpanel`, navigation `←`/`→`.
- **Hauteur stabilisée :** boîte `.settings-list-box` à `height: 240px` (~6 lignes visibles, `overflow-y: auto`) et hauteur alignée sur `Onglet Redémarrage` (`0 px` de saut vertical).
- **Ligne compacte sur `560 px` :** `pseudo` ellipsé + badge `Administrateur` (`{colors.badge-soft-bg}`) + `Promouvoir`/`Rétrograder` + `Supprimer` discret passant `{colors.danger}` au survol et au focus visible.
- **Popup empilé (`z-index 80/81`) :** recette `BoardsTable`, focus initial sur `Annuler`, sous-texte dynamique sous la case collaborative et bouton rouge plein « Supprimer définitivement ».
- **Gardes CSS propres au dépôt :** exclusion de `[data-settings-ctl]` dans `button:not(...)` ([styles.css](../../../app/web/src/styles.css#L296)), surcharge explicite `flex-direction: row` sur le `<label>` de la case à cocher et `padding: 0` sur `input[type="checkbox"]` ([styles.css](../../../app/web/src/styles.css#L247-L259)), et ajout de `.settings-danger-btn` aux porteurs danger sombres ([styles.css](../../../app/web/src/styles.css#L116-L126)).

## Microcopy and accessibility

Formulations exactes (Do / Don't) et plancher WCAG 2.2 AA détaillés dans [EXPERIENCE.md — Voice and Tone](EXPERIENCE.md#voice-and-tone) et [EXPERIENCE.md — Accessibility Floor](EXPERIENCE.md#accessibility-floor) :

- Textes figés du PRD repris verbatim : « Aucun autre compte enregistré. », « Aucun compte ne correspond à « … ». », « Supprimer le contenu collaboratif », « Supprimer définitivement », « Compte supprimé », ainsi que tous les refus serveur affichés tels quels.
- Focus visible `2px solid {colors.primary}`, `role="alertdialog"`, `role="alert"`, `role="status"` et contraste vérifié clair + sombre (`#FFFFFF` / `#F2F2EF` sur `#DE3541`).

## Mockups and visual references

- **Maquette HTML interactive promue :** [mockups/key-settings-accounts.html](mockups/key-settings-accounts.html) — liée dans [EXPERIENCE.md — Information Architecture](EXPERIENCE.md#information-architecture), [Key Flows](EXPERIENCE.md#key-flows), [State Patterns](EXPERIENCE.md#state-patterns) et [Component Patterns](EXPERIENCE.md#component-patterns). Couvre les thèmes clair et sombre, la navigation `Comptes` / `Redémarrage` sans saut vertical, le filtrage temps réel A→Z, les états Chargement (skeleton), Vide, Erreur 404/409, le `Popup de confirmation` (sous-texte dynamique, annulation `Échap` et verrouillage En vol) ainsi que l'aperçu « Compte supprimé » (`REQ-12`). Vérifiée en rendu Chromium (`1280×800` et `1024×640`).

## System impact and deferred

- **Impact sur le système parent (`ux-miro-2026-12-08`) :** `None`. Le patron de modale de confirmation destructive existe déjà (`BoardsTable`) et aucun jeton global de [DESIGN.md](../../ux-designs/ux-miro-2026-12-08/DESIGN.md) n'est modifié. Si d'autres modales d'administration adoptent ultérieurement les onglets soulignés, ce patron pourra être promu dans le `EXPERIENCE.md` parent.
- **Différé au build (`bmad-build` par story) :** Découpage des tâches techniques, noms exacts de classes CSS (tant que les gardes `button:not(...)`, `label`/`checkbox` et `[data-theme='dark']` sont respectées) et sélecteurs de tests E2E Playwright.

## Open questions

Aucune question ouverte bloquante. Les cinq choix UX validés le 2026-12-15 (onglets soulignés bleu `{colors.primary}`, hauteur fixe `240 px` alignée sur `Redémarrage`, `Supprimer` discret passant `{colors.danger}` au survol, sous-texte collaboratif dynamique et ordre `Annuler` → `Supprimer définitivement`, skeleton initial 4 lignes) sont verrouillés dans [EXPERIENCE.md](EXPERIENCE.md) et [mockups/key-settings-accounts.html](mockups/key-settings-accounts.html).
