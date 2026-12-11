# Vignette personnalisée d'un board — contrat de flux (final · périmètre parité Miro v1)

Story source : `_bmad-output/backlog/story-vignettes-personnalisees-miro.md` (**renégociation Sofia nécessaire** — ce contrat ajoute emoji + entrée barre du board au périmètre gelé). Système visuel : [_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md](../ux-miro-2026-12-08/DESIGN.md) hérité. Maquette interactive : [mockups/vignette-flux.html](mockups/vignette-flux.html). En cas de conflit, ce fichier prime.

> **Décision demandeur 2026-12-11 :** « à l'identique de Miro dès la première version ; s'il y a des oublis, ils seront sujets à une v2 ». Preuves d'emplacement : captures demandeur du jour — puce icône à côté du nom dans (a) le dialog Renommer/Détails depuis la carte dashboard et (b) la barre d'un board ouvert ; sélecteur = grille d'emojis + « Sélectionner sur le tableau » + « Charger » ; capture du mode recadrage réel (même jour) : cadre **carré 1:1** déplaçable/redimensionnable au ratio constant, poignées en équerres aux coins, sélection éclairée sous voile tamisé, barre flottante haute `Tableau ▾` + **« ✓ Appliquer en tant que vignette »** + « Annuler ».

## Le sélecteur de vignette — composant unique (#selecteur-vignette)

Un seul composant, ouvert depuis les deux points d'entrée (ci-dessous), calqué sur la capture Miro :

- **En-tête — recherche par nom (Décision demandeur 2026-12-11 : dans la v1)** : champ « Rechercher un emoji » au-dessus de la grille ; filtrage live insensible aux accents et à la casse, sur mots-clés français (« soleil » → ☀️) ; état vide « Aucun emoji trouvé pour “…” ». La recherche porte sur un **index plus large** que la grille visible — sourcing du jeu de mots-clés FR en question ouverte build (#questions-ouvertes n°3) `[HYPOTHÈSE: index dérivé des noms Unicode/CLDR + keywords FR manuels]`.
- **Onglets catégories** (icônes façon Miro) sur une grille d'emojis curatés (~48–64 emoji affichés par catégorie, 3–4 catégories : Personnes, Objets, Nature, Symboles). Clic = vignette emoji immédiate.
- **Pied** : « Sélectionner sur le tableau » (gauche) · « Charger » (droit) → [#flux-choix-zone](#flux-choix-zone) / [#flux-upload](#flux-upload).

Rendu de la vignette emoji dans les tuiles : emoji centré (~56 px), fond `{colors.surface-sunken}`, badge pastille conservé `[HYPOTHÈSE]`. Le choix d'emoji remplace la source précédente ; « Revenir à l'illustration par défaut » ramasse les trois sources.

## Points d'entrée — parité Miro (#points-dentree)

- **A. Carte des récents (home)** : menu ⋮ de la tuile → **« Modifier la vignette »** ouvre le sélecteur directement. `[HYPOTHÈSE: Miro passe par Renommer/Détails ; on n'a ni l'un ni l'autre en v1 — un item direct est notre équivalent le plus proche]`
- **B. Barre du board ouvert** : puce icône à gauche de la pilule titre top-left → même sélecteur, au-dessus du canvas `[HYPOTHÈSE: dérive du chrome existant {pill-floating}, rayon {rounded.full}]`.
- Permissions identiques aux deux entrées : créateur uniquement (REQ-09) ; tolérés à tous si board sans créateur (REQ-10).

## Flux « Sélectionner sur le tableau » (#flux-choix-zone)

Depuis **A** (home) : navigation vers `#/board/{id}` + drapeau session unique `[HYPOTHÈSE: hash-routes gelées → sessionStorage, précédent FOCUS_SEARCH_SESSION_KEY]` ; le board s'ouvre en mode recadrage.
Depuis **B** (déjà dans le board) : le sélecteur se replie et la barre flottante haute prend le relais `[HYPOTHÈSE: position identique à A]`.

Modes recadrage (A et B, parité capture Miro) : voile tamisé `{colors.line}` ~55 % ; **cadre carré 1:1** glissable et redimensionnable par ses équerres de coins au ratio constant ; la sélection reste éclairée sous le voile ; barre flottante HAUT en pilule `{pill-floating}`, avec « ✓ Appliquer en tant que vignette » + « Annuler » (copy exact Miro) ; Échap annule, Entrée valide `[HYPOTHÈSE]` ; validation → POST zone + retour accueil (depuis A) ou toast « Vignette mise à jour. » (depuis B). Affichage dans nos tuiles : la zone **reste un carré**, sans recadrage vers le 16/9 — contain au ratio conservé dans la surface d'aperçu (**Décision demandeur 2026-12-11**).

## Flux « Charger » / upload (#flux-upload)

Depuis le pied du sélecteur → **sélecteur fichier natif** `[HYPOTHÈSE]`. Garde client PNG/JPEG ≤ 5 Mo (plafond à reconfirmer — question ouverte) avant envoi ; refus local ou serveur (REQ-04) = toast nommant la raison, vignette précédente intacte. Envoi en vol : spinner discret sur le sélecteur/barre concerné `[HYPOTHÈSE]`.

## États & microcopy (#etats-microcopy)

| État | Déclencheur | Copy / comportement |
| --- | --- | --- |
| Sélecteur ouvert (emoji) | ⋮ tuile → Modifier la vignette · puce barre | Recherche + grille + onglets ; clic = appliqué, toast « Vignette mise à jour. » |
| Recherche sans résultat | saisie inconnue | « Aucun emoji trouvé pour “…” » `[HYPOTHÈSE: guillemets FR autour de la requête]` — aucun envoi, grille intacte |
| Sans vignette personnalisée active | menu ⋮ / pilule titre | Puce/icône sobre (sourire fil de `{colors.ink-muted}`) — jamais vide `[HYPOTHÈSE]` |
| Vignette emoji/image/zone active | idem | La puce d'entrée reprend la vignette courante en miniature (parité Miro) `[HYPOTHÈSE]` |
| Retour au défaut | item du menu / bouton dans le sélecteur — affiché seulement si vignette active (REQ-06) | « Revenir à l'illustration par défaut » → toast « Illustration par défaut rétablie. », immédiat sans dialogue `[HYPOTHÈSE]` |
| Recadrage actif | flux zone | Barre haute, copy exact Miro : « ✓ Appliquer en tant que vignette » + « Annuler » ; cadre carré 1:1 au ratio constant, équerres de coins |
| Upload refusé | format/taille | « Image refusée — PNG ou JPEG, 5 Mo maximum. » ; vignette inchangée |
| Non-créateur (REQ-09) | menu ⋮ d'autrui · puce barre | Item et puce absents du chrome `[HYPOTHÈSE: la puce disparaît plutôt qu'elle ne se grise]` |

## Direction visuelle héritée (#direction-visuelle)

Zéro nouveau système : sélecteur = popover `{pill-floating}` (rayon `xl`, ombre unique existante) ; grille emoji en tuiles `{colors.surface-sunken}`, survol accent `{colors.primary}` discret ; voile de recadrage dérivé commenté `[HYPOTHÈSE: pas de -dark dédié avant build]` ; toasts existants. Vignettes posées dans `.tile-thumb` par-dessus l'illustration colorée (`story-illustrations-defaut-colorees`) au gabarit 16/9 identique — zéro re-layout.

## Questions ouvertes (#questions-ouvertes)

1. **[résolu 2026-12-11]** Plafond upload **confirmé à 5 Mo** PNG/JPEG par le demandeur ; consigné dans `story-vignettes-personnalisees-miro` (Decision).
2. **[demandeur + Sofia]** Renégociation du périmètre story : cet contrat ajoute **emoji** et **entrée barre du board** aux REQ gelées, et retire le non-goal « pas de vignette depuis le board ouvert ». Candidat de découpe proposé à Sofia : (1) socle sélecteur + zone + upload + puce, (2) lot emoji curaté — ou un seul epic si elle juge mieux.
3. **[build/Winston]** Contrat API vignette multi-sources (emoji string / asset image `/assets` / rectangle zone), drapeau session du mode recadrage, migration créateur REQ-07, **sourcing de l'index emoji** pour la recherche v1 (noms FR : table manuelle curatée vs données Unicode CLDR embarquées) — hors UX.

**Assumptions en attente de validation :** ~11 `[HYPOTHÈSE]` taguées ci-dessus (lot affiché 48–64/catégorie vs index recherche plus large, rendu tuile emoji, puce reprenant la vignette courante, repli du sélecteur depuis B, spinner upload, item « Modifier la vignette » direct en A, disparition de la puce pour non-créateur, dérivé voile sombre, icône sobre par défaut).