---
name: "Mira — Gestion et suppression des comptes dans les paramètres administrateur"
description: "Contrat UX d'epic pour la popup Paramètres à onglets (Comptes / Redémarrage), la liste alphabétique compacte et la suppression unitaire avec confirmation. Hérite en lecture seule du DESIGN.md Mira."
status: final
sources:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/epic-gestion-comptes-admin/epic-gestion-comptes-admin.md
  - _bmad-output/epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md
  - _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md
  - app/web/src/components/SettingsDialog.tsx
  - app/web/src/components/BoardsTable.tsx
  - app/web/src/styles.css
created: "2026-12-15"
updated: "2026-12-15"
---

# Expérience produit — Gestion et suppression des comptes dans les paramètres administrateur

> **Règle d'autorité :** Cette spine et le [DESIGN.md parent](../../ux-designs/ux-miro-2026-12-08/DESIGN.md) priment sur toute maquette en cas de conflit. Aucun `DESIGN.md` local n'est émis : cet epic réutilise exclusivement les jetons `:root` et `[data-theme='dark']` existants de Mira.

## Foundation

- **Périmètre UX :** Évolution de la fenêtre modale `Paramètres` réservée à l'`Administrateur` (`SettingsDialog`), ajout du `Popup de confirmation` de suppression de `Compte`, et affichage de l'auteur « Compte supprimé » sur les tableaux tiers (post-it, panneau Info, commentaires).
- **Héritage visuel en lecture seule :** Tous les jetons proviennent de [DESIGN.md](../../ux-designs/ux-miro-2026-12-08/DESIGN.md) (`{colors.surface-base}`, `{colors.surface-sunken}`, `{colors.ink}`, `{colors.ink-muted}`, `{colors.line}`, `{colors.primary}`, `{colors.badge-soft-bg}`, `{colors.danger}`, variantes `-dark`, `{typography.ui}`, `{typography.ui-sm}`, `{rounded.sm}`, `{rounded.md}`, `{rounded.xl}`, `{rounded.full}`, `{components.pill-floating}`).
- **Appuis architecture (`AD-12`) :** [arch-epic-gestion-comptes-admin.md](../arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md#invariants-and-decisions) fige l'écouteur `keydown` unique en phase captante, la séparation du focus de recherche et le confinement clavier du `Popup de confirmation`.
- **Exclusions héritées :** Pas de sélection multiple ni de cases à cocher en liste (`REQ-07`), pas de page dédiée hors popup (`REQ-02`), pas de saisie manuelle de mot-clé de confirmation, pas de corbeille et aucune modification des contrôles de redémarrage (`INV-8`, `REQ-21`).

## Information Architecture

| Surface | Atteinte depuis | Rôle | Exigences couvertes |
| --- | --- | --- | --- |
| `Paramètres` (coque modale à onglets) | Menu latéral (`NavDrawer`) → `Paramètres` (visible uniquement pour un `Administrateur`) | Héberger les réglages admin dans une modale compacte à deux onglets (`Comptes` actif par défaut, `Redémarrage`) sans saut de hauteur | Navigation par onglets (`REQ-01`), Hauteur compacte bornée (`REQ-02`), Enforcement serveur (`INV-1`) |
| `Onglet Comptes` | Actif par défaut à l'ouverture de `Paramètres` ou clic sur l'onglet `Comptes` | Lister tous les autres `Compte` de A à Z dans une zone scrollable à hauteur fixe, filtrer par pseudo, promouvoir/rétrograder et déclencher la suppression unitaire | Chargement alphabétique (`REQ-03`), Filtrage pseudo (`REQ-04`), Actions de rang (`REQ-06`), Suppression unitaire (`REQ-07`), Erreurs client (`REQ-18`), États vides (`REQ-20`), Retrait immédiat (`REQ-22`) |
| `Onglet Redémarrage` | Clic sur l'onglet `Redémarrage` dans `Paramètres` | Conserver à l'identique le redémarrage immédiat (30 s), la planification à heure exacte et l'affichage verbatim des retours serveur | Préservation redémarrage (`INV-8`, `REQ-21`) |
| `Popup de confirmation` | Clic sur `Supprimer` sur une ligne d'`Onglet Comptes` | Exiger une confirmation explicite « Supprimer définitivement », exposer l'option collaborative décochée par défaut et empêcher toute double soumission | Confirmation obligatoire (`INV-7`), Ouverture popup (`REQ-08`), Option collaborative décochée (`REQ-09`), Annulation sûre (`REQ-16`), Verrouillage en vol (`REQ-19`) |
| Attribution sur `Tableau` tiers (post-it, panneau Info, commentaires) | Ouverture d'un `Tableau` contenant des contributions d'un `Compte` supprimé sans purge | Afficher l'auteur figé « Compte supprimé » sur les éléments et commentaires conservés, ou refléter en temps réel la purge collaborative | Conservation collaborative (`REQ-12`), Purge collaborative (`REQ-13`), Préservation d'autrui (`REQ-14`) |

- **Exigences non-UI (portées par le serveur et les tests) :** Exclusion serveur du compte courant (`REQ-05` — Story 1, [arch-epic](../arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md#story-seam-contracts)), Suppression atomique (`REQ-10`, `INV-6` — Story 2, `AD-7`), Coupure WebSocket et levée des verrous (`REQ-11` — Story 2, `AD-10`), Restauration sûre des versions (`REQ-15` — Story 2, `AD-11`), Refus serveur nommés (`REQ-17`, `INV-1`, `INV-5` — Story 2, `AD-7`), Preuve d'intégrité automatisée (`REQ-23` — Story 2, [epic-gestion-comptes-admin.md](../epic-gestion-comptes-admin.md#done-when)).

→ Maquette de composition et navigation entre surfaces : [mockups/key-settings-accounts.html](mockups/key-settings-accounts.html) (coque à onglets `Comptes` / `Redémarrage`, popup empilé et aperçu « Compte supprimé » en clair et sombre).

## Key Flows

→ Parcours cliquables de bout en bout illustrés dans [mockups/key-settings-accounts.html](mockups/key-settings-accounts.html).

### Parcours 1 — Repérer et purger un compte fantôme (`UJ-1`, protagoniste : Gilles, `Administrateur`)

1. Gilles ouvre le panneau latéral et clique sur `Paramètres`.
2. `Paramètres` s'ouvre sur `Onglet Comptes` (`REQ-01`), place le focus dans `Rechercher un pseudo` et charge tous les autres `Compte` de A à Z dans la zone scrollable compacte (`REQ-02`, `REQ-03`).
3. Gilles tape `verif` pour filtrer (`REQ-04`), repère `verif-ctx`, vérifie que `Promouvoir` reste disponible (`REQ-06`) et clique sur `Supprimer` (`REQ-07`).
4. `Popup de confirmation` s'ouvre par-dessus `Paramètres` avec `verif-ctx` en gras, « Supprimer le contenu collaboratif » décochée, `Annuler` focalisé et « Supprimer définitivement » (`INV-7`, `REQ-08`, `REQ-09`).
5. Gilles coche « Supprimer le contenu collaboratif » : le sous-texte détaille la purge des éléments/commentaires et la préservation des contributions d'autrui (`REQ-13`, `REQ-14`).
6. Gilles clique sur « Supprimer définitivement » : le libellé passe à « Suppression… » et les actions du popup se verrouillent (`REQ-19`).
7. **Climax :** Le serveur répond `204` ; `Popup de confirmation` se ferme, `verif-ctx` disparaît immédiatement (`REQ-22`) et le focus revient sur la recherche en moins de 10 s.

- **Branche annulation (`REQ-16`) :** Gilles clique `Annuler` / `✕`, presse `Échap` ou clique sur le voile extérieur : seul `Popup de confirmation` se ferme, `Paramètres` reste ouvert et le focus revient sur le bouton `Supprimer` de `verif-ctx`.
- **Branche erreur serveur (`REQ-17`, `REQ-18`) :** Sur refus serveur (`404` « Utilisateur introuvable. » ou `409` « Au moins un administrateur est requis. »), `Popup de confirmation` se ferme, la bannière d'`Onglet Comptes` affiche l'erreur verbatim et la liste se rafraîchit sur `404` sans effacer la bannière.

### Parcours 2 — Supprimer un compte en conservant ses contributions (`UJ-2`, protagoniste : Gilles)

1. Gilles ouvre `Popup de confirmation` sur `ancien-membre` et laisse « Supprimer le contenu collaboratif » décochée (`REQ-09`).
2. Le sous-texte confirme la destruction des tableaux possédés et la conservation des contributions tiers sous « Compte supprimé » (`REQ-12`).
3. **Climax :** Gilles clique sur « Supprimer définitivement » ; `ancien-membre` quitte immédiatement la liste (`REQ-22`) et ses post-it, entrées Info et commentaires tiers affichent « Compte supprimé » (`REQ-12`).

### Parcours 3 — Basculer vers `Onglet Redémarrage` sans régression (`UJ-3`, protagoniste : Gilles)

1. Depuis `Paramètres`, Gilles clique sur `Redémarrage` ou utilise `Flèche droite` depuis la barre d'onglets (`REQ-01`).
2. **Climax :** La popup garde une hauteur constante (`0 px` de saut) ; Gilles retrouve « Redémarrer maintenant (30 s) », l'heure exacte, « Planifier » et le message serveur verbatim (`INV-8`, `REQ-21`).

## State Patterns

→ États interactifs (`Liste`, `Chargement`, `Vide`, `Erreur 404`, `Erreur 409`, `En vol`, `Clair`/`Sombre`) vérifiables dans [mockups/key-settings-accounts.html](mockups/key-settings-accounts.html).

### Storyboard clé dans `Onglet Comptes` et `Popup de confirmation`

- **K0 Chargement initial :** `SettingsDialog` ouvre la boîte fixe `240 px` avec 4 barres skeleton `{colors.surface-sunken}` (`REQ-02`, `REQ-03`). `SettingsDialog` masque tout message d'état vide avant la première réponse serveur (`REQ-20`).
- **K1 Liste peuplée A→Z :** `Onglet Comptes` affiche tous les autres `Compte` triés A→Z dans la zone scrollable `240 px`. Chaque ligne porte `pseudo` ellipsé, badge `Administrateur` si applicable, `Promouvoir`/`Rétrograder` et `Supprimer` (`REQ-02`..`REQ-07`).
- **K2 Confirmation ouverte :** `Popup de confirmation` s'empile au-dessus de `Paramètres` (`z-index 80/81`), place le focus initial sur `Annuler` et initialise « Supprimer le contenu collaboratif » décochée (`INV-7`, `REQ-08`, `REQ-09`).
- **K3 Suppression en vol :** `Popup de confirmation` remplace « Supprimer définitivement » par « Suppression… » et désactive ses contrôles (`REQ-19`). `Popup de confirmation` ignore `Échap` et le clic extérieur jusqu'à la réponse serveur.
- **K4 Succès ou erreur :** Sur `204`, `SettingsDialog` ferme `Popup de confirmation`, incrémente `searchSeqRef`, retire la ligne immédiatement et rend le focus à la recherche (`REQ-22`). Sur erreur, `SettingsDialog` ferme `Popup de confirmation`, affiche l'erreur serveur verbatim dans `.error` et rafraîchit sur `404` avec `preserveError: true` (`REQ-18`).

### Matrice complète des états par surface

| État | Surface | Traitement normatif |
| --- | --- | --- |
| Chargement initial (`accounts === null`, sans erreur) | `Onglet Comptes` | `Onglet Comptes` affiche 4 barres skeleton `{colors.surface-sunken}` dans la boîte fixe `240 px`. `Onglet Comptes` n'affiche jamais l'état vide avant la réponse serveur (`REQ-03`, `REQ-20`). |
| Liste complète vide (`query` vide, `0` compte) | `Onglet Comptes` | `Onglet Comptes` centre « Aucun autre compte enregistré. » en `{colors.ink-muted}` dans la boîte fixe `240 px` sans message d'erreur (`REQ-20`). |
| Recherche sans résultat (`query` non vide, `0` compte) | `Onglet Comptes` | `Onglet Comptes` affiche « Aucun compte ne correspond à « {query.trim()} ». » dans la boîte fixe `240 px`. Vider le champ recharge la liste complète A→Z (`REQ-03`, `REQ-04`, `REQ-20`). |
| Mutation de rang en vol (`busyId !== null`) | `Onglet Comptes` | `Onglet Comptes` désactive `Promouvoir`, `Rétrograder` et `Supprimer` sur toutes les lignes jusqu'à la réponse `PATCH` (`REQ-06`). |
| Suppression en vol (`deleteBusy === true`) | `Popup de confirmation` | `Popup de confirmation` désactive « Supprimer définitivement » (libellé « Suppression… »), `Annuler`, `✕` et la case collaborative. `Popup de confirmation` ignore `Échap` et le clic extérieur (`REQ-19`). |
| Refus serveur (`400`, `404`, `409`, `500`) | `Onglet Comptes` | `SettingsDialog` ferme `Popup de confirmation` et affiche le champ `error` du serveur verbatim dans `.error` (`role="alert"`). Sur `404`, `SettingsDialog` exécute `refresh(query, { preserveError: true })` (`REQ-17`, `REQ-18`). |
| Permission refusée (`401`, `403`) | `Paramètres` (`Comptes` et `Redémarrage`) | `NavDrawer` masque `Paramètres` aux non-administrateurs (`INV-1`). Sur `401`/`403` en session, `Onglet Comptes` vide la liste et affiche le refus serveur verbatim ; `Onglet Redémarrage` l'affiche dans `restartFeedback` (`REQ-17`, `REQ-21`). |
| Données périmées / concurrence | `Onglet Comptes` | `SettingsDialog` incrémente `searchSeqRef` à chaque requête `GET` et à chaque succès `204`. Une réponse `GET` plus ancienne ne réinsère jamais un `Compte` supprimé (`REQ-22`). |
| Hors-ligne / erreur réseau | `Onglet Comptes` & `Onglet Redémarrage` | `SettingsDialog` ferme `Popup de confirmation`, conserve la ligne et affiche l'erreur dans `.error`. L'`Administrateur` réessaie via `Entrée` ou `Supprimer` ; `OfflineBanner` reste inchangé (`REQ-18`). |
| Focus et confinement clavier | `Paramètres` & `Popup de confirmation` | `SettingsDialog` focalise la recherche à l'ouverture et au retour sur `Onglet Comptes`. `Popup de confirmation` focalise `Annuler` et confine `Tab` ; l'annulation rend le focus au bouton `Supprimer` source et le succès `204` à la recherche (`REQ-16`, `AD-12`). |
| Bascule d'onglet (`Comptes` ↔ `Redémarrage`) | `Paramètres` | `SettingsDialog` garde la popup ouverte à hauteur constante (`0 px` de saut). `SettingsDialog` préserve `query`, `restartAt`, `restartBusy` et `restartFeedback` (`REQ-01`, `REQ-21`). |

## Component Patterns

→ Anatomie visuelle et états interactifs de chaque composant illustrés dans [mockups/key-settings-accounts.html](mockups/key-settings-accounts.html).

### 1. Barre d'onglets `Paramètres` (`.settings-tabs` / `.settings-tab`)
- **Structure ARIA :** `SettingsDialog` rend un `role="tablist"` (`aria-label="Sections des paramètres"`) portant deux boutons `role="tab"` (`Comptes` actif par défaut, `Redémarrage`) liés à leur `role="tabpanel"` via `aria-controls` et `aria-selected` (`REQ-01`).
- **Clavier :** `Flèche gauche` et `Flèche droite` basculent entre `Comptes` et `Redémarrage` et déplacent le focus sur l'onglet activé.
- **Habillage visuel :** Filet inférieur `1px solid {colors.line}`, onglets alignés à gauche (`gap: {spacing.4}`), inactif en `{colors.ink-muted}` (`500`), actif en `{colors.ink}` (`600`) souligné par `2px solid {colors.primary}`, survol inactif en `{colors.surface-sunken}`.
- **Garde CSS :** `styles.css` exclut `[data-settings-ctl]` (incluant `.settings-tab`) de la règle globale `button:not(...)` ([styles.css](../../../app/web/src/styles.css#L296)).

### 2. Zone de liste scrollable à hauteur fixe (`.settings-list-box`)
- **Stabilité verticale (`REQ-02`) :** `.settings-list-box` fixe `height: 240px` (~6 lignes visibles à `~36 px` par ligne), applique `overflow-y: auto` et encadre la liste de filets `1px solid {colors.line}`.
- **Panneau `Paramètres` :** `.settings-panel` conserve `.pill-floating` (`{rounded.xl}`, `{components.pill-floating.shadow}`), largeur `min(560px, calc(100vw - {spacing.6}))` et `max-height: min(640px, calc(100vh - {spacing.6}))`. La bannière `.error` se place au-dessus de `.settings-list-box`.

### 3. Ligne de compte (`.settings-user-row`)
- **Anatomie stricte sur une ligne (sans retour à la ligne) :**
  1. `pseudo` (`.settings-pseudo`, `flex: 1`, `min-width: 0`, `text-overflow: ellipsis`, `white-space: nowrap`, attribut `title={account.pseudo}`).
  2. Pastille `Administrateur` (`.settings-badge-admin`, affichée si `account.isAdmin`, fond `{colors.badge-soft-bg}`, texte `{colors.ink-muted}`, rayon `{rounded.full}`, `flex-shrink: 0`).
  3. Groupe d'actions aligné à droite (`flex-shrink: 0`, `gap: {spacing.1}`) : `Promouvoir`/`Rétrograder` (`.settings-row-action`, `{colors.ink-muted}`, survol `{colors.primary}` sur `{colors.surface-sunken}`, `REQ-06`), suivi d'une marge `{spacing.1}` et du bouton unitaire `Supprimer` (`.settings-row-action.is-danger`, `{colors.ink-muted}` au repos, `{colors.danger}` sur `{colors.surface-sunken}` au survol et au focus visible, `REQ-07`).
- **Interdit :** Aucune case à cocher de sélection ni barre d'action en lot (`REQ-07`).

### 4. `Popup de confirmation` empilé (`.settings-confirm-scrim` / `.settings-confirm-dialog`)
- **Empilement visuel :** Reprend la recette `.boards-dialog` de [BoardsTable.tsx](../../../app/web/src/components/BoardsTable.tsx#L342-L364) au-dessus de `Paramètres` : voile `.settings-confirm-scrim` en `z-index: 80` (`rgba(15, 18, 22, 0.35)`), fenêtre `.settings-confirm-dialog.pill-floating` en `z-index: 81`, largeur `min(460px, calc(100vw - {spacing.6}))`, `padding: {spacing.5}`, `gap: {spacing.4}`, `role="alertdialog"`, `aria-modal="true"`.
- **Contenu (de haut en bas) :**
  1. En-tête : titre « Supprimer le compte ? » + bouton rond discret `✕` (`32 × 32 px`, `aria-label="Fermer la confirmation"`, désactivé en vol).
  2. Corps d'impact permanent : phrase nommant le pseudo en `<strong>` (`overflow-wrap: anywhere`) et précisant la suppression irréversible du compte, de ses sessions actives et de ses tableaux possédés.
  3. Encart option collaborative (fond `{colors.surface-sunken}`, bordure `1px solid {colors.line}`, rayon `{rounded.md}`, `padding: {spacing.3}`) :
     - `<label className="settings-confirm-check">` impose `display: flex; flex-direction: row; align-items: flex-start; gap: {spacing.2};` (**surcharge obligatoire** du `label { flex-direction: column }` global dans [styles.css](../../../app/web/src/styles.css#L247)).
     - `<input type="checkbox">` impose `padding: 0; margin: 3px 0 0; width: 16px; height: 16px; flex-shrink: 0; accent-color: {colors.danger};` (**surcharge obligatoire** de `input { padding: 10px 12px }` dans [styles.css](../../../app/web/src/styles.css#L254)), réinitialisé décoché à chaque ouverture (`REQ-09`).
     - Libellé « Supprimer le contenu collaboratif » suivi d'un sous-texte `{typography.ui-sm}` `{colors.ink-muted}` qui bascule selon l'état de la case (`REQ-12`, `REQ-13`, `REQ-14`).
  4. Pied d'actions (aligné à droite, `gap: {spacing.3}`) : `Annuler` en texte discret (`{colors.ink-muted}`, focus initial, `REQ-16`), puis `Supprimer définitivement` (`.settings-danger-btn`, fond `{colors.danger}`, texte `#FFFFFF` en clair et `{colors.ink-on-dark}` sous `[data-theme='dark']`, rayon `{rounded.md}`, `padding: 10px 18px`, `INV-7`, `REQ-08`).
- **Gardes CSS obligatoires :** Exclure `[data-settings-ctl]` de `button:not(...)` ([styles.css](../../../app/web/src/styles.css#L296)) et ajouter `.settings-danger-btn` aux porteurs danger sombres ([styles.css](../../../app/web/src/styles.css#L116-L126)).

### 5. `Onglet Redémarrage` (préservation stricte)
- **Zéro dérive (`INV-8`, `REQ-21`) :** `Onglet Redémarrage` conserve le texte d'aide existant, `.settings-restart-row` (« Redémarrer maintenant (30 s) », `input[type="datetime-local"]`, « Planifier ») et `restartFeedback` (`role="status"`). Le panneau d'onglet aligne sa hauteur minimale sur `Onglet Comptes` (`~323 px`) pour éliminer tout saut vertical à la bascule.

## Voice and Tone

Microcopy française factuelle, sobre et concrète — cohérente avec la voix Mira ([EXPERIENCE.md parent](../../ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#voice-and-tone)), sans exclamation ni jargon technique.

| Contexte | À faire (formulation retenue) | À éviter |
| --- | --- | --- |
| Onglets `Paramètres` | `Comptes` · `Redémarrage` | `Gestion des utilisateurs` · `Système` |
| Champ recherche | Placeholder « Rechercher un pseudo » | « Filtrer l'annuaire » |
| État vide (installation) | « Aucun autre compte enregistré. » | « Liste vide » ou flash pendant le chargement |
| État vide (filtre) | « Aucun compte ne correspond à « {query} ». » | « 0 résultat trouvé » |
| Titre `Popup de confirmation` | « Supprimer le compte ? » | « Attention ! Action critique ! » |
| Corps `Popup de confirmation` | « Le compte **{pseudo}**, ses sessions actives et tous ses tableaux seront supprimés. Cette action est irréversible. » | « Êtes-vous sûr de vouloir continuer ? » |
| Case collaborative (décochée) | **Supprimer le contenu collaboratif** — *Décochée : ses éléments et commentaires sur les tableaux d'autrui restent visibles sous « Compte supprimé ».* | *Conserver les références étrangères en mode anonymisé* |
| Case collaborative (cochée) | **Supprimer le contenu collaboratif** — *Cochée : ses éléments et commentaires sur les tableaux d'autrui seront supprimés. Les éléments et réponses d'autrui sont préservés.* | *Purge récursive des entités collaboratives* |
| Boutons `Popup de confirmation` | `Annuler` · `Supprimer définitivement` (en vol : `Suppression…`) | `Confirmer` · `OK` · `Oui, supprimer` |
| Refus et erreurs serveur | Message serveur affiché **tel quel** (« Utilisateur introuvable. », « Au moins un administrateur est requis. », « Impossible de supprimer votre propre compte. », « Réservé aux administrateurs. ») | « Une erreur est survenue, veuillez réessayer. » |
| Auteur conservé sur tableaux tiers | « Compte supprimé » (post-it, panneau Info, commentaires) | « Inconnu », « Anonyme », `—` |

## Accessibility Floor

Hérite du plancher **WCAG 2.2 AA** du [EXPERIENCE.md parent](../../ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#accessibility-floor) sans cérémonie réglementaire additionnelle :

- **Clavier et focus :** Focus visible `2px solid {colors.primary}` (`:focus-visible`) sur chaque onglet, champ, bouton de ligne, case à cocher et action de confirmation. Confinement `Tab` dans la couche active (`Paramètres` ou `Popup de confirmation`) et capture clavier isolée du canvas (`AD-12`).
- **Rôles ARIA :** `role="dialog"` + `aria-modal="true"` sur `Paramètres` ; `role="tablist"` / `role="tab"` / `role="tabpanel"` avec `aria-selected` sur les onglets ; `role="alertdialog"` + `aria-modal="true"` sur `Popup de confirmation` ; `role="alert"` sur la bannière d'erreur d'`Onglet Comptes` ; `role="status"` sur `restartFeedback`.
- **Contraste clair et sombre :** En thème sombre (`[data-theme='dark']`), `.settings-danger-btn` pair `{colors.ink-on-dark}` (`#F2F2EF`) sur `{colors.danger}` (`#DE3541`) ; les champs `input` de `Paramètres` utilisent `background: var(--color-surface-base)` et `color: var(--color-ink)` avec `color-scheme: dark`.

## Responsive & Platform

Mira cible le **poste de travail (desktop/laptop ≥ 1024 px)** ([EXPERIENCE.md parent](../../ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#responsive--platform)).

- Sur viewport `≥ 1024 px`, `Paramètres` mesure `560 px` et `Popup de confirmation` `460 px`, centrés avec marge minimale `16 px` (`calc(100vw - {spacing.6})`).
- Si la hauteur de fenêtre passe sous `640 px`, `.settings-panel` reste borné à `calc(100vh - {spacing.6})` et `.settings-list-box` réduit jusqu'à `min-height: 120px` en conservant son défilement interne (`REQ-02`).
- Dans `Onglet Redémarrage`, `.settings-restart-row` applique `flex-wrap: wrap` sur largeur réduite afin d'empêcher tout débordement horizontal.
