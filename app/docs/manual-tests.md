# Test manuel — ZOM-1 et PAN-1

Preuve manuelle des gestes de navigation du canvas (E01). Les calculs sous-jacents
(zoom centré pointeur, bornes 25 %–400 %, pan libre) sont couverts automatiquement
par `web/tests/viewport.test.ts` ; ce document couvre le rendu réel dans un navigateur.

## Prérequis

```bash
cd app
npm install
npm run build   # construit la SPA (dist/web)
npm start       # sert API + SPA sur http://localhost:3000
```

## ZOM-1 — Zoom molette au pointeur

1. Se connecter (ou créer un compte), créer un board « Nouveau board » → le canvas s'ouvre strictement vide.
2. Poser le pointeur **au centre** de l'écran et tourner la molette vers le haut :
   - le zoom augmente, centré sur le pointeur (le point du monde sous le curseur ne bouge pas) ;
   - l'indicateur « Zoom N % » dans la barre du haut suit en direct.
3. Tourner la molette très longtemps vers le haut : le zoom **s'arrête exactement à 400 %**, sans erreur, sans blocage.
4. Pareil vers le bas jusqu'à l'arrêt : plancher exact à **25 %**.
5. Zoomer puis déplacer le pointeur dans un coin de l'écran et refaire le zoom : il est toujours centré sur la nouvelle position du pointeur.

## PAN-1 — Déplacement du canvas (geste renégocié 2026-12-09)

> Le drag gauche sur le fond trace désormais la box de sélection (parité Miro d'origine,
> voir « Multi-sélection » ci-dessous) ; le pan vit sur **clic droit + glisser**, **Espace maintenu
> + drag** et **bouton central de la souris** — moteur `pan()` E01 inchangé.
> Complément de parité Miro (2026-12-10, [help.miro.com — souris](https://help.miro.com/hc/fr/articles/360017731053)) :
> le clic droit + glisser est le geste principal de pan à la souris dans Miro ; il s'applique aussi
> depuis un élément et n'ouvre pas le menu contexte navigateur.

1. Maintenir **Espace** (curseur passe à `grab`) puis cliquer-glisser n'importe où :
   le plan se déplace latéralement et verticalement sans borne, `grabbing` pendant le glisser ;
2. Cliquer-glisser avec le **clic droit** ou le **bouton central** : même pan, sans Espace ;
   aucun menu contexte navigateur ne s'affiche pendant ni après le glisser au bouton droit ; démarrer
   le geste **sur un élément** pane aussi (l'élément n'est ni déplacé ni persisté) ;
3. Relâcher Espace : curseur flèche au repos (le drag gauche redevient marquee).

> Note E01 : ZOM-1 impose molette = zoom ; le défilement continu n'est donc pas un geste de pan.
> Un mode « défilement deux doigts = pan » type Figma n'est pas livré en E01 ; à renégocier
> avec le demandeur si ce geste devient nécessaire.

## Fluidité (rendu GPU, pas de re-layout)

1. Dans les outils de développement → onglet Performance / Rendering, activer « Paint flashing » ou observer le layout :
   - pendant zoom/pan, aucun **reflow** du document : seuls la transformation (`transform` + `will-change: transform`) et la peinture de la grille sont mises à jour ;
2. Le zoom reste fluide (aucun saccadement lié au re-layout) aux bornes 25 % et 400 %.

## Grille canvas — fines lignes 1 px (REQ-02, story S1 epic-refonte-ux-mira)

1. Ouvrir un board : le plan infini se présente en **fines lignes 1 px** (jamais de points), couleur discret `{colors.grid-canvas}` sur fond blanc plein cadre ;
2. Zoomer/dézoomer à 25 %, 100 % puis 400 % et paner Espace+drag : les lignes suivent le viewport, leur **épaisseur reste constante à 1 px** quel que soit le scale (seule la maille s'étire/comprime). Tolérance acceptée : aux scales fractionnaires et pendant le pan, un léger adoucissement d'anti-aliasing peut apparaître (décalage de tuile sub-pixel dans la peinture CSS background — comportement navigateur attendu) ; l'épaisseur géométrique reste 1 px, seule la netteté perçue varie — ce n'est pas un défaut REQ-02 ;
3. Vérifier qu'aucun reflow n'est déclenché pendant ces gestes (même check « Fluidité » ci-dessus).

## Charte DESIGN.md — chrome re-charté (REQ-01, story S1)

Ouvrir auth/accueil puis un board : surfaces en blanc chaud Miro (`{colors.surface-*}`), filets tièdes `{colors.line}`, accent bleu `{colors.primary}` — aucune teinte slate résiduelle ; barre d'actions, toast et compteur de sélection portent la pilule flottante (rayon 16 px, ombre douce unique).

## Résultat attendu récapitulatif

| Geste | Attendu |
|---|---|
| Molette sur canvas | Zoom centré pointeur, clamp silencieux à 25 % / 400 % (ZOM-1) |
| Clic droit, Espace+drag ou bouton central | Pan libre latéral/vertical, curseurs grab/grabbing ; clic droit sans menu contexte (PAN-1 renégocié 2026-12-09 + parité Miro 2026-12-10) |
| Drag gauche fond | Box de sélection (marquee), pas de pan — voir Multi-sélection |
| Trackpad | Pincement = zoom |
| Rendu | Transformation GPU uniquement — pas de re-layout pendant la navigation |

---

# Test manuel — édition riche (E02 : TXT-1 · Formes façon Miro · images posées, LCK-1, INV-2, ELN-1)

Les comportements d'API sont couverts automatiquement par
`server/tests/elements.test.ts` ; ce document couvre les gestes réels dans un navigateur —
c'est la preuve OKR-2 (bande Passable) : **recopier une semaine réelle à l'identique**.

## Prérequis

```bash
cd app && npm install
npm run dev   # http://localhost:3000 — recompilation auto après chaque sauvegarde ; prod : npm run build && npm start
```

> B6 (REQ-16, décision demandeur 2026-12-11) : la recherche d'images « libres de droits »
> (Pixabay) a été **supprimée définitivement** — plus d'entrée rail ni drawer droit ; aucune clé
> API n'est attendue. Les images déjà posées sur les boards restent affichées et redimensionnables.

## TXT-1 — texte enrichi posé et édité

1. Bouton « T Texte » puis clic sur le canvas → curseur dans une saisie vide ;
   taper du texte, cliquer ailleurs : il est persisté. (Double-clic direct sur le fond = même geste.)
2. Sélectionner le texte, changer de couleur dans la palette de la barre d'actions → appliqué aussitôt.
3. Double-clic sur un texte libre → saisie directe ; vider complètement puis cliquer ailleurs
   → **l'élément disparaît** (saisie vide = rien de fantôme créé).

## Formes façon Miro — popover étendu, tracé au drag, clic en fond blanc éditable
(REQ-05..REQ-08, story « tracé au drag » ; logique pure couverte par `web/tests/selection.test.ts`
et `server/tests/elements.test.ts`, gestes réels ci-dessous.)

1. Ouvrir le popover **Formes** du rail : les 7 entrées sont là — Rectangle (R), Carré arrondi,
   Ellipse (O), Losange (D), Étoile, Triangle, Bulle de dialogue — chacune avec son glystre ;
2. **Tracé au drag** : armer Rectangle, puis clic-glissé d'environ 300×150 sur le fond →
   prévisualisation live de la forme à la taille du geste (pointillés {colors.primary}, opacité
   réduite) ; au relâcher : pose EXACTEMENT à cette taille et retour Sélection — tracer les
   colonnes de la grid hebdo se fait d'un seul geste, comme dans Miro ;
3. **Seuil clic parasite** : enfoncement + frémissement ≤ 4 px écran → pas de prévisualisation figée,
   geste traité comme un clic seul (REQ-07) ; aucun marquee déclenché pendant un tracé ;
4. **Clic seul paritaire** : armer une forme puis clic simple sans glisser → forme posée à la taille
   par défaut Miro, **fond blanc — jamais noir** (les 7 kinds compris : losange et bulle inclus),
   curseur texte déjà actif au centre ; frapper immédiatement : le texte est visible dans la forme ;
5. Double-clic sur une forme posée → édition du texte interne ; vider puis cliquer ailleurs → la
   forme RESTE (contrairement au texte libre — pas de suppression sur contenu vide) ;
6. **Redimensionnement libre** : sélectionner une forme, tirer un coin vers large puis vers haut →
   ratio 100 % libre carré ↔ rectangle ; Alt maintenu conserve les proportions (régression S-resize) ;
7. Zoomer à 400 % puis reposer/tracer une forme : elle tombe exactement sous le curseur ; zoomer à
   25 % et déplacer le board : positions ET dimensions conservées — recharger ×2, tout tient ;
8. Pan protégé (INV-1) : Espace+drag ou mode Hand pendant qu'une forme est armée → panne sans tracer
   ni poser ; clic droit+glisser inchangé ;
9. Refus nommé (INV-2) : couper le réseau au relâcher d'un tracé → toast nommé, aucune forme fantôme,
   l'outil reste consommé comme un posage refusé.

### Formes — récapitulatif des gestes livrés (REQ-05..REQ-08)

| Geste | Attendu |
|---|---|
| Popover Formes | 7 formes armables ; segment actif tant qu'une forme est armée (S4) |
| Clic-glissé fond (forme armée) | Prévisualisation live → pose à la zone tracée exacte (toute direction), retour Sélection au relâcher |
| Glissement ≤ seuil anti-clic | Traité comme clic seul, pas de marquee ni d'aperçu figé |
| Clic seul fond / élément | Pose taille par défaut, fond blanc — jamais noir ; curseur texte déjà actif au centre |
| Double-clic sur une forme | Édition du texte interne (persisté) ; vider ne supprime JAMAIS la forme |
| Poignées de coin / Alt | Ratio 100 % libre ; Alt conserve les proportions (régression S-resize) |

## Images posées — BUG-03 (B6 / REQ-16)

1. Ouvrir un board existant contenant des images : elles s'affichent exactement comme avant le retrait ;
2. Les sélectionner et les redimensionner par les coins : comportement inchangé ;
   recharger le board affiche toujours les mêmes images (octets servis en local sous `/assets/images/`) ;
3. Vérifier qu'aucune entrée « Images libres de droits » ni drawer droit n'existe dans la tool-rail.

## ELN-1 — déplacement et persistance

1. Glisser un élément libre (texte/forme/image) : il suit le pointeur quel que soit zoom/pan ;
2. Recharger la page (F5) → **positions identiques** ; redémarrer le serveur aussi, idem ;
3. Éteindre le réseau puis relâcher un drag → retour visuel de l'état précédent + toast d'erreur.

## LCK-1 / INV-2 — verrous simple et protégé (deux comptes : Alice = manager, Bob = membre)

1. Alice sélectionne un bloc figé — y compris un losange ◇, badge visible malgré la forme —,
   « 🛡 Protéger » → badge bouclier visible ;
2. Bob tente de déplacer / éditer / supprimer le bloc → **refus nommé** : toast
   (« verrouillé (protégé) par alice ») au geste, barre d'actions affichant
   « 🛡 verrou protégé par alice — modification refusée », bouton Supprimer désactivé,
   *et* refus serveur 403 même hors UI ;
3. Verrou simple (🔒) : personne ne peut déplacer/éditer via l'UI tant qu'il est posé,
   mais n'importe quel membre peut « Lever le verrou » — poseur affiché ;
4. Alice (poseuse) peut retirer sa propre protection.

## Vérification OKR-2 (Passable) — la semaine réelle

Recopier une vraie semaine de planning dans un board : colonnes/lignes en formes, tâches en
textes colorés, visuels en images cherchées ; chaque geste doit tenir sans ouvrir Miro.

---

# Test manuel — multi-sélection et drag groupé (REQ-01 → REQ-07)

La logique de capture est couverte automatiquement par `web/tests/selection.test.ts` ;
ce document couvre les gestes réels dans un navigateur. Cadre de sélection : chaque élément
sélectionné est cerclé d'un fin liseré ~1 px écran `{colors.primary}` avec petits cercles blancs
Ø9 px aux coins (recette Miro, DESIGN.md selection-frame — décision 2026-12-13).

## Prérequis

```bash
cd app && npm install
npm run dev   # http://localhost:3000 — recompilation auto après chaque sauvegarde ; prod : npm run build && npm start
```

## REQ-01 / REQ-02 — marquee tracé et capture

1. Poser une demi-grille d'éléments (formes/textes) ;
2. Clic gauche + glisser depuis le fond : un rectangle **contour bleu foncé, intérieur
   bleu clair** se trace en coordonnées monde (il suit zoom/pan pendant le geste) ;
3. Relâcher sur une demi-grille → **la sélection devient** tout élément traversé OU contenu,
   chacun encadré primary ; tracer à l'envers (bas-droite → haut-gauche) donne le même résultat ;
   avec `Ctrl+A` préalable puis un petit marquee : la sélection est **remplacée** par la capture
   (décision demandeur 2026-12-09, arbitrage Q2 — l'ajout unitaire passe par `Maj+clic`) ;
4. Clic simple sans glisser sur le fond → la sélection se vide ; double-clic fond → « texte ici » toujours posable.

## REQ-03 — ajustement Maj+clic

1. `Maj+clic` sur un élément non sélectionné → il s'ajoute seul, le reste est intact ;
2. `Maj+clic` sur un élément sélectionné → il sort de la sélection seul ;
3. Un verrou reste sélectionnable au `Maj+clic` (la sélection est toujours autorisée).
4. Outil armé (T Texte / forme) + `Maj+clic` sur un élément → **l'élément est posé, pas basculé** :
   l'outil armé consomme le prochain clic même avec Maj maintenue (parité Miro « l'outil est
   consommé » — décision demandeur 2026-12-09, arbitrage Q3) ; la bascule REQ-03 s'entend hors outil armé.
5. Avec ≥ 2 éléments sélectionnés : une pastille « N éléments sélectionnés » apparaît en haut du canvas
   (retour utilisateur de l'état multi — revue ADV-2).

## REQ-04 — drag groupé d'un seul geste

1. Marquee sur une demi-grille hebdo, retirer une case au `Maj+clic` ;
2. Glisser depuis n'importe quel élément de la sélection → **tous les éléments suivent**,
   sans décalage relatif, positions monde entières (vérifier en zoomant 25 % et 400 %) ;
3. Relâcher puis recharger la page (F5) → toutes les nouvelles positions sont persistées ;
4. Groupe contenant un verrou : **au premier mouvement confirmé** du glisser seulement, le bloc protégé
   reste en place et le reste avance avec un toast nommé citant son poseur (« laissé(s) en place pendant
   le déplacement ») ; un simple clic sans mouvement ne déclenche aucun toast (revue ADV-1) ;
5. Couper le réseau puis relâcher le drag → retour visuel de l'état précédent + toast du serveur ;
6. Échec PATCH en milieu de séquence (verrou posé entre-temps par un tiers, quota serveur…) : la
   persistance partielle est **assumée** — les éléments déjà patchés gardent leur nouvelle position,
   `refreshElements()` realigne l'affichage sur le serveur et le toast nomme le poseur ; pas de rollback
   compensateur (décision demandeur 2026-12-09, arbitrage Q1a).
7. Maintenir Espace puis Alt+Tab sans relâcher Espace : au retour sur l'onglet, un drag gauche trace
   encore le marquee — l'arme de pan a été réinitialisée par la perte de focus (revue ADV-4).

## REQ-05 / REQ-06 — clavier (et revues itération 1 : Échap, pan sur élément, accessibilité)

1. `Ctrl+A` (hors zone de saisie) → tous les éléments sélectionnés, verrous compris ;
2. Échap sans panneau ouvert → toute la sélection se vide ;
3. `Suppr` avec 1 élément OU une multi-sélection → **suppression** de toute la sélection éligible
   (renégociation demandeur 2026-12-11 — parité Miro ; l'ancienne contrainte Never VG-1 « pas de
   suppression groupée au clavier » est annulée) : les protégés autrui restent intacts avec toast nommé,
   comme le bouton « Supprimer » de la barre. `Ctrl/Meta+Suppr` reste le raccourci natif du navigateur.
4. Pendant un marquee tracé ou un drag groupé en cours, `Échap` **annule le geste** : rien n'est capturé
   ni persisté au relâcher, et la sélection n'est pas vidée par cet appui ; un second `Échap`, hors geste,
   vide bien la sélection (revue ADV-8/EDGE-4).
5. Avec le panneau image ouvert (y compris focus dans son champ de recherche) : `Échap` ne ferme que le
   panneau — la multi-sélection en cours est **préservée** (REQ-06 « sans panneau à fermer ») ; idem pour
   désarmer un outil armé sans toucher à la sélection.
6. Focus clavier (`Tab`) sur un bouton de la barre d'outils ou de la barre d'actions : `Espace` active le
   bouton normalement — le pan Espace ne s'arme pas depuis un contrôle, et `Ctrl`/`Meta`/`Alt`+`Espace`
   n'arme jamais le pan (revue ADV-6/EDGE-5).
7. Panner au **clic droit**, au **bouton central** ou à `Espace` maintenu en démarrant le geste **sur un élément** : le plan
   se déplace, l'élément n'est ni déplacé ni persisté (« cliquer-glisser n'importe où », PAN-1 — revue ADV-2/EDGE-1).
8. Avec un outil armé (`T Texte`, forme…) et `Espace` maintenu : le curseur reste `grab` (le pan prime sur
   le `crosshair` de posage) ; à 25 % comme à 400 %, la bordure du marquee reste visible (~1,5 px écran,
   revue ADV-10).

---

# Test manuel — Smart guides pendant le drag (story-smart-guides-alignement-drag)

La géométrie est couverte hors DOM par `web/tests/smartGuides.test.ts` (chaque ligne de la matrice) ;
ce protocole est la preuve navigateur des guidelines à l'écran. Prérequis : `npm run dev` puis un board
avec au moins trois blocs posés et un réseau actif pour les vérifications de persistance.

1. **Guidelines surgissent au voisinage (REQ-01/REQ-02)** : glisser un bloc vers un voisin — à
   ~8 px écran d'un bord ou d'un centre, une ligne bleue `{colors.primary}` apparaît et le bloc SE
   COLLE sur la ligne avant relâcher ; tester bord à bord puis centre à centre, horizontale ET verticale.
2. **Loin de tout voisin (REQ-03)** : glisser loin de toute cible → aucune guideline, suivi libre du pointeur.
3. **Espacement médian (REQ-07/REQ-08)** : insérer un troisième bloc entre deux alignés → il se cale sur
   l'espacement médian exact (deux guidelines d'espacement aux milieux des gaps) avant relâcher.
4. **Voisin verrouillé (REQ-05 / INV-2)** : viser un bloc protégé par un tiers → la guideline s'appuie
   sur lui et l'aimantation fonctionne ; le bloc protégé reste IMMOBILE, toast nommé inchangé.
5. **Multi-sélection / portage cadre (EDGE-GROUP)** : glisser plusieurs éléments ensemble → une seule
   aimantation calculée sur la boîte du groupe, même delta pour tous ; les ids du geste ne s'aimantent jamais.
6. **Relâcher/annuler (REQ-04)** : guidelines disparaissent immédiatement au relâcher comme au
   pointercancel et à `Échap` pendant le geste — AUCUN résidu, y compris après rechargement de page ×2
   (non persistées).
7. **Persistance de la position aimantée (REQ-06)** : relâcher sur une ligne → positions collées
   persistées et rechargées à l'identique ; coupure réseau puis relâcher → rollback ELN-1 nommé inchangé.
8. **Zoom/pan (EDGE-ZOOM)** : rejouer 1–3 à 25 %, 100 % et 400 % avec pan — le seuil visuel reste
   ~8 px écran et les lignes gardent un trait continu constant ; zoom molette gelé E01 non impacté.

---

# Test manuel — Drawer de navigation (REQ-03/REQ-04, story S2 epic-refonte-ux-mira)

Aucun test automatisé ne pilote le DOM React ici (`web/tests` couvre viewport et sélection) ; ce
document est la preuve manuelle des lignes REQ-03/REQ-04 de la matrice d'entrée/sortie du plan.

## Prérequis

```bash
cd app && npm install
npm run dev   # http://localhost:3000 — recompilation auto après chaque sauvegarde ; prod : npm run build && npm start
```

## NAV-1 — Ouverture des deux surfaces (REQ-03)

1. Sur l'**accueil** : le panneau est **fixe** — colonne 280 px permanente à gauche, sans bouton
   ☰ ni voile (directive demandeur 2026-12-10) ; même menu qu'avant (« + », Accueil · Mes tableaux ·
   Rechercher, compte en bas), le contenu s'affiche à côté du panneau ;
2. Dans un **board** : la ☰ placée dans la pilule titre ouvre le drawer modal 280 px par la gauche
   (comportement inchangé) ;
3. Dans le board le drawer **chevauche le contenu sans réduire le canvas**, fond `{colors.surface-page}`,
   focus visible à l'intérieur du panneau, voile léger au-dessus du reste de la page.

## NAV-2 — Fermetures Échap / clic-hors + restitution du focus (REQ-03)

1. Drawer ouvert depuis le board : appuyer sur **Échap** → le drawer se ferme et le **focus revient
   sur la ☰** d'ouverture ; un élément sélectionné derrière reste sélectionné (Échap ne fait que
   fermer le drawer, comme pour le panneau image — E02 REQ-06) ;
2. Sur l'**accueil** : rien à fermer — le panneau fixe n'a ni Échap, ni clic-hors, ni voile
   (directive 2026-12-10) ; le reste de la page se tabule normalement ;
3. Ouvrir puis **cliquer hors du panneau** sur la couche : fermeture immédiate **sans autre effet** —
   aucun élément n'est créé ni désélectionné dessous, aucune navigation déclenchée ; le focus revient
   au déclencheur.

## NAV-3 — Entrées v1 (REQ-04)

Le drawer ne présente **que** : « + », **Accueil**, **Mes tableaux**, **Rechercher**, puis le compte
ancré en bas — ni Favoris, ni Parcourir, ni Espaces, ni outil IA, ni Marketplace.

1. **« Accueil »** et **« Mes tableaux »** depuis un board → navigation vers l'accueil (liste des récents) ;
2. **« Rechercher »** → **focus sur le champ « Rechercher un tableau » de l'accueil** (champ sous la
   salutation, filtrage et Entrée couverts par S8 / HOME-2) — depuis un board → retour à l'accueil avec
   ce même champ focussé ;
3. Échec API de liste : l'accueil existant affiche déjà son erreur — rien de régénéré ici.

## NAV-4 — Menu compte : déconnexion puis reconnexion (REQ-04)

1. (Board : ouvrir le drawer via ☰.) Cliquer le **pseudo en bas du panneau** → menu : **Profil grisée « bientôt » (inerte)** ·
   **Se déconnecter** ;
2. **« Se déconnecter »** → session terminée via le flux existant (`api.logout()` best-effort), écran
   d'authentification affiché — depuis l'accueil comme depuis un board ;
3. Se reconnecter ensuite avec le même compte : accueil atteint, boards listés (reconnexion OK).

## NAV-5 — Bouton « + » nouveau tableau (REQ-04)

1. Depuis un board, drawer ouvert → cliquer le **« + »** charbon rond en tête du drawer ;
2. Un **board vierge nommé « Tableau sans titre »** est créé et **ouvert** (`#/board/…`, canvas vide) ;
3. Échec serveur simulé (API arrêtée puis bouton re-cliqué) : un **refus nommé s'affiche dans le
   drawer**, aucune navigation n'a lieu.

## Résultat attendu récapitulatif

| Case | Attendu |
|---|---|
| Panneau fixe accueil / ☰ board | Accueil : colonne 280 px permanente sans pliage ; board : drawer superposé, canvas non réduit (NAV-1, directive 2026-12-10) |
| Échap / clic-hors | Uniquement en board : fermeture + focus rendu au déclencheur ; l'accueil n'a rien à fermer (NAV-2) |
| Trois entrées v1 uniquement | Accueil · Mes tableaux · Rechercher ; Rechercher focuse la recherche (NAV-3) |
| Compte en bas | Profil grisée « bientôt » · Se déconnecter → AuthView puis reconnexion OK (NAV-4) |
| « + » charbon rond | Crée « Tableau sans titre » et ouvre le board ; échec = refus nommé, pas de navigation (NAV-5) |

---

# Story S3 — Pilule titre du board (REQ-05..REQ-08)

Prérequis : un compte, au moins un board existant. Le chrome du board est désormais une **pilule
flottante top-left** (☰ · nom · badge « Interne » · ⋮) posée au-dessus d'un canvas plein cadre — la
toolbar d'édition E02 flotte à côté de la pilule, sans changement de comportement.

## PILL-1 — Plus de flèche texte (REQ-05)

1. Ouvrir un board depuis l'accueil ;
2. Le chrome du board **ne contient plus « ← Mes boards »** : le seul retour arrière est ☰ → drawer ;
3. Les écrans de garde (« Board introuvable », erreur de chargement) conservent leur bouton texte — inchangés jusqu'à S9.

## PILL-2 — Renommage persisté via clic et ⋮ (REQ-06, REQ-08)

1. **Clic sur le nom** dans la pilule → l'édition inline s'ouvre dans la pilule même (input prérempli) ;
2. Saisir un nouveau nom puis **Entrée** → le nouveau nom s'affiche ; **recharger la page (F5)** : il est toujours là ;
3. Ouvrir le menu **⋮** → choisir **« Renommer »** → l'édition inline s'ouvre comme au clic ; valider par Entrée, F5 : persisté ;
4. Contrôle serveur : `PATCH /api/boards/<id>` en réseau renvoie 200 avec le board renommé (onglet réseau).

## PILL-3 — Échap annule l'édition sans appel serveur (REQ-06)

1. Clic sur le nom → saisir du texte → **Échap** ;
2. L'édition se ferme, le nom affiché est le précédent, et **aucune requête PATCH n'est émise** (onglet réseau vide pour /boards/<id>) ;
3. La sélection d'éléments éventuelle n'a pas été vidée par la frappe Échap dans l'input.

## PILL-4 — Refus nommé du PATCH (REQ-07, INV-2)

Deux branches à vérifier séparément :

1. **Refus serveur réel** (message nommé tel quel) : ouvrir l'app dans deux onglets ; dans le second,
   déconnecter la session, puis depuis le premier valider un renommage → 401 « Non authentifié. »
   affiché nommé dans le toast ; l'édition se referme et le nom affiché revient au dernier persisté.
2. **Coupure réseau** (pas de réponse HTTP) : arrêter le serveur (`npm start` stoppé), puis valider —
   le toast porte le repli client « Renommage impossible. », l'édition se referme, le nom affiché est
   revenu au dernier persisté — jamais d'échec muet.
3. Redémarrer l'API (`npm start`), recharger : le nom affiché est bien le dernier réellement persisté.

## PILL-5 — Menu ⋮ v1 (REQ-08)

1. Ouvrir **⋮** depuis la pilule : uniquement **« Renommer »** est actif ;
   **« Préférences bientôt »** et **« Historique bientôt »** sont grisées et inertes (clic sans effet) ;
2. Clic en dehors du menu → il se ferme ;
3. Rouvrir puis **Échap** → le menu se ferme et **le focus revient au bouton ⋮** d'ouverture ;
4. Vide après trim : valider un nom réduit qu'à des espaces → toast « Le nom du board est requis », l'édition reste ouverte, aucune requête émise.

## Résultat attendu récapitulatif (S3)

| Case | Attendu |
|---|---|
| Chrome du board | Pilule flottante top-left ; plus de « ← Mes boards » (PILL-1) |
| Renommage clic/⋮ + Entrée | Persisté et relu après F5 (PILL-2) |
| Échap édition | Nom restauré, zéro requête PATCH émise (PILL-3) |
| API arrêtée pendant le PATCH | Toast nommé + nom restauré au dernier persisté (PILL-4) |
| Menu ⋮ | Renommer actif ; Préférences/Historique grisées « bientôt » ; Échap ferme avec focus rendu (PILL-5) |

---

# Story S4 — Tool-rail gauche et cycle de vie des outils (REQ-09..REQ-12 + renégociation 2026-12-11)

> **Renégociation demandeur 2026-12-11** : la « persistance outil » de S4 REQ-10 est annulée — les outils
> sont à usage unique façon Miro (retour Sélection au posage), avec bascule Sélection ⇄ Hand et pan clic droit.
> RAIL-2 ci-dessous réécrit en conséquence ; RAIL-3/RAIL-4 restent valables, enrichis du mode Hand.

Prérequis : un compte, au moins un board existant. Le chrome du board porte désormais une **tool-rail
gauche flottante segmentée** dans l'ordre de la doc officielle Miro « Toolbars » (Sélection ⇄ Hand ·
Formats & Flux (réservé) · Modèles · Pense-bête · Texte · Formes et lignes · Dessin à main levée
(réservé) · Cadre (F — menu figé des neuf formats, actif depuis epic-cadre story 2) · Image* · Commentaire + carte pill dédiée Undo/Redo juste en
dessous, petit espacement entre les deux cartes) ; la toolbar plate E02 a disparu.
*(Image = entrée existante tenant temporairement la place d'Émojis tant que S5/B6 ne sont pas livrés.)

## RAIL-1 — Rail rendu, segments et entrées réservées (REQ-09, REQ-12)

1. Ouvrir un board : la tool-rail flottante est ancrée au bord gauche, centrée verticalement ;
   la colonne d'outils SANS filets entre segments suit l'ordre Miro ci-dessus, espacement homogène
   (renégociation demandeur 2026-12-11 — les filets de segment ont été retirés) ;
   relever l'ordre de haut en bas et le comparer à la capture Miro fournie par
   le demandeur — il doit être identique ;
2. **Aucun emoji ni glyphe texte** dans la rail : uniquement des icônes outline fines ;
3. Les entrées réservées — **Formats & Flux, Dessin à main levée, Annuler, Rétablir** — sont
   visibles mais grisées et inertes (**Annuler/Rétablir portent leur propre carte pill juste sous le
   rail**, espacement petit entre les cartes) : clic sans effet (aucun outil armé, aucun panneau ouvert), Tab ne
   les atteint pas (bouton `disabled` jamais focusable) ; survol → infobulle « Bientôt — … » et aria-label
   équivalent, SANS identifiant d'épopée dans le chrome ;
4. Le segment Sélection est actif par défaut (fond en creux), comme le curseur permanent de Miro ;
5. **Cadre** n'est plus une entrée réservée (epic-cadre story 2) : clic sur le segment OU touche `F`
   ouvre le menu figé des **neuf formats** ancré à la rail SANS ARMER aucun cadre ; Échap ou clic-hors
   referme en préservant intégralement l'outil courant (aucun armement parasite) ; seul un choix de tuile
   arme Cadre avec son format. Détail des gestes de posage dans la section « epic-cadre » plus bas (FRM-*).

## RAIL-2 — Posage à usage unique : retour Sélection (REQ-01, renégociation 2026-12-11)

1. Armer **Texte** (clic rail ou touche `T`) ; cliquer deux endroits différents du canvas : un texte est
   posé par clic et, après **chaque** posage, le rail revient à Sélection (bouton inactif, curseur default) —
   le deuxième texte exige de réarmer l'outil (« one-time use », doc officielle Miro « Toolbars ») ;
2. Idem avec une forme armée via le popover Formes depuis un élément existant ; DEPUIS LE FOND, la
   forme se TRACE au drag (story « tracé au drag ») : l'outil est consommé à la FIN DU GESTE posant —
   relâcher tracé OU clic seul ≤ seuil — jamais à l'enfoncement (clause Never du plan) ; un geste
   interrompu (Échap, perte de capture) laisse l'outil armé, aucun fantôme ;
3. **Coupure API** (posage refusé) : toast nommé INV-2 affiché et retour Sélection pareil — le texte est
   consommé au clic, la forme tracée au relâcher du geste posant ; succès comme refus, de la même façon ;
4. Clic sur le bouton **Sélection** avec un outil armé → désarmement direct, le marquee et le clic-fond
   (désélection) fonctionnent normalement ;
5. Le commentaire armé reste consommé à l'ouverture de son composeur, comme livré E03.

## RAIL-3 — Raccourcis d'armement V/T/R/O/D/H (REQ-11 + REQ-03)

1. Hors champ : `V` armer Sélection (quitte Hand), `H` Hand, `T` Texte, `R` Rectangle, `O` Ellipse,
   `D` Losange — le bon état du board change à chaque frappe ;
2. Dans un texte en cours d'édition (textarea) ou l'input de renommage : ces lettres tapent du texte,
   **aucun outil n'est armé** ;
3. `Ctrl+T` / `Ctrl+D` / Alt+lettre : aucun armement (raccourcis navigateur préservés).

## RAIL-4 — Cascade Échap une couche par appui (REQ-10, REQ-11)

1. Armer Texte + ouvrir le panneau Image + sélectionner un élément ;
2. Appuyer sur **Échap** à plusieurs reprises : chaque appui ne referme qu'**une** couche dans l'ordre —
   geste en cours (drag/marquee) → outil armé désarmé → panneau image fermé → sélection vidée ;
3. Tant qu'une couche se referme, la sélection n'est pas vidée ; le dernier Échap vide la sélection sans autre effet.

## RAIL-5 — Segment Modèles : créer un tableau vierge (REQ-12)

1. Clic sur **Modèles** → popover léger avec « Créer un tableau vierge » comme première entrée ;
2. Choisir l'entrée → un board **« Tableau sans titre »** est créé et ouvert (`#/board/…`) ;
3. Échap ou clic-hors referme le popover, focus rendu au déclencheur ; tant qu'un popover est ouvert,
   Échap ne désarme pas l'outil ni la sélection du board (une couche par appui) ;
4. **Coupure API** (`npm start` stoppé) : choisir « Créer un tableau vierge » → refus nommé en toast,
   **pas de navigation** ; redémarrer l'API puis rejouer.

## RAIL-6 — Gestes intacts (INV-1)

Rejouer sans régression : zoom molette au pointeur 25–400 % (ZOM-1), pan Espace+drag et bouton central
(PAN-1), marquee clic-glisser fond, Maj+clic, Suppr/Ctrl+A — y compris avec un outil armé (le posage
prime, le pan reste disponible).

## RAIL-7 — Bascule Sélection ⇄ Hand et pan clic droit (REQ-03/REQ-04, renégociation 2026-12-11)

1. **Recliquer la flèche Sélection** alors qu'elle est active → mode Hand : curseur grab partout sur le
   canvas, drag gauche panse le board dans les deux sens, marquee désarmé, poignées de redimensionnement
   masquées ; un second clic (ou `V`) revient à Sélection **sans effacer la sélection** ;
2. Hors champ : `H` active Hand, `V` y revient — dans un texte en cours d'édition ou l'input de renommage :
   ces lettres tapent du texte, aucune bascule ; `Ctrl/Alt+lettre` : rien ne bascule (raccourcis préservés) ;
3. Avec un outil armé puis `H` → Hand prend le relais, l'outil posant est désarmé (comme T/R/O/D qui se
   remplacent mutuellement) ; en mode Hand aucun clic ne pose d'élément : rien ne se crée ;
4. **Pan au bouton droit** (`REQ-04`) : drag droit depuis le fond PANSE le board sans déplacer ni modifier un
   seul élément, marquee non déclenché, et aucun menu contextuel natif du navigateur n'apparaît — pendant le
   geste ET au relâchement ;
5. Drag bouton droit **depuis un élément** (sans relâcher sur lui) : même pan, élément intact au rechargement.

## Résultat attendu récapitulatif (S4)

| Case | Attendu |
|---|---|
| Rail | Ordre Miro conforme à la capture demandeur, colonne sans filets (gap homogène), icônes outline zéro emoji ; réserves Formats & Flux / main levée / Undo / Redo grisées inertes au clic ET au clavier, infobulles « Bientôt — … » ; Cadre actif — menu figé des neuf formats, ouverture sans armement (RAIL-1 + section epic-cadre) |
| Outil armé | Usage unique : retour Sélection après CHAQUE posage, refus serveur compris ; sortie par Échap ou Sélection (RAIL-2) |
| Hand + clic droit | Grab partout, drag gauche panse, V/H sans vider la sélection ; pan bouton droit depuis fond et élément, menu natif absent (RAIL-7) |
| V/T/R/O/D/H | Arment hors champ uniquement ; modificateurs préservés (RAIL-3) |
| Échap | Une couche par appui, ordre décroissant Miro — sélection jamais touchée tant qu'une couche se referme (RAIL-4) |
| Modèles | Tableau vierge créé/ouvert ; refus nommé sans navigation si API coupée (RAIL-5) |
| Gestes | Zoom molette / pan / marquee inchangés — tests ZOM/PAN verts (RAIL-6) |

---

# Story S5 — Widget zoom bottom-right (REQ-13, REQ-14)

Prérequis : un compte, au moins un board existant avec quelques éléments posés. Le header du board
n'affiche plus le label muet « Zoom % » ; une **pilule flottante bas-droite** porte désormais les
contrôles de zoom (ajuster-au-contenu · − / % ▾ / + · zoom sur la sélection).

## ZOOM-1 — Widget rendu, label muet remplacé (REQ-01, REQ-13)

1. Ouvrir un board : le widget est ancré **bas-droite**, en pilule flottante chartée DESIGN.md
   (tokens, boutons icônes 40 px outline — aucun emoji ni glyphe bricolé) ;
2. Le header ne contient plus de texte « Zoom % » muet non contrôlable (DESIGN.md L178) ;
3. Le pourcentage affiché dans le widget est un **contrôle** (clic → menu), pas une étiquette grise.

## ZOOM-2 — Pas − / + multiplicatifs centrés viewport (REQ-13)

1. Clic répété sur **+** : le zoom augmente par pas d'environ × 1,25, **centré sur le centre du
   viewport visible** (le contenu central ne dérive pas latéralement) ;
2. Clic répété sur **−** : dézoom symétrique ÷ 1,25 ;
3. À 400 % comme à 25 %, les clics au-delà de la borne sont **absorbés par le clamp** — aucun état
   corrompu (le pourcentage reste aux bornes, pan/zoom toujours fonctionnels).

## ZOOM-3 — Menu % : presets et fermetures (REQ-13)

1. Clic sur le **%▾** → popover au-dessus du widget avec 25 / 50 / 100 / 200 / 400 % ;
2. Choisir un preset : le viewport l'applique, centré sur le centre du viewport visible ; le %
   affiché se met à jour (et l'annonce aria-live « Zoom N % » suit) ;
3. **Échap** et **clic-hors** ferment le menu d'un seul geste avec le focus rendu au bouton % —
   tant qu'il est ouvert, Échap ne désarme pas l'outil ni la sélection du board (une couche par appui).

## ZOOM-4 — Ajuster-au-contenu (REQ-14)

1. Avec des éléments étalés : clic ajuster → le viewport cadre **tous** les éléments (boîte
   englobante + marge de sécurité, rien ne touche le bord), scale borné 25–400 % ;
2. Un contenu minuscule est **agrandi** pour cadrer (jamais un simple recentrage muet) ;
3. Sur board **vide** : l'entrée est désactivée (grisée, clic sans effet) avec infobulle nommant la
   condition — aucun geste muet possible.

## ZOOM-5 — Zoom sur la sélection (REQ-14)

1. Sélectionner plusieurs éléments (marquee ou Maj+clic) puis cliquer l'entrée : le viewport cadre
   **l'union des boîtes** de la sélection, scale borné ;
2. Sans aucune sélection : entrée désactivée avec infobulle convenant la condition — jamais muette.

## ZOOM-6 — Gestes intacts (INV-1)

Rejouer sans régression : zoom **molette au pointeur** 25–400 % inchangé (ZOM-1), pan Espace+drag et
bouton central (PAN-1), marquee clic-glisser fond, Maj+clic — avec le widget rendu. Zoom fluide sans
re-layout aux bornes ; suite `npm test` ZOM/PAN + cadrages S5 verte.

## Résultat attendu récapitulatif (S5)

| Case | Attendu |
|---|---|
| Widget | Pilule bas-droite chartée, % = contrôle ; plus de label muet au header (ZOOM-1) |
| − / + | ×/÷ 1,25 centré viewport, bornes absorbées sans état corrompu (ZOOM-2) |
| Menu % | Presets 25–400 appliqués centrés ; Échap/clic-hors avec focus restitué à % (ZOOM-3) |
| Ajuster | Cadre l'englobante de tous les éléments avec marge, même contenu déjà visible ; désactivé board vide (ZOOM-4) |
| Sélection | Union des boîtes sélectionnées cadrée ; désactivé sans sélection (ZOOM-5) |
| Gestes | Molette/pan/marquee inchangés — suite de tests verte (ZOOM-6, INV-1) |

---

# Story S6 — Barre d'actions contextuelle ancrée sur la sélection (REQ-15, REQ-16)

Les calculs d'ancrage et les plans d'action groupe sont couverts automatiquement par
`web/tests/selection.test.ts` (`planActionBarPlacement`, `planBulkAction`, `commitBulkAction`) ;
ce document couvre le rendu réel dans un navigateur.

## Prérequis

```bash
cd app && npm install
npm run dev   # http://localhost:3000 — recompilation auto après chaque sauvegarde ; prod : npm run build && npm start
# Deux navigateurs/comptes (ou sessions privé/non privé) pour les cas verrou protégé autrui.
```

## BAR-1 — Barre mono ancrée près de l'élément (REQ-15, INV-1)

1. Poser un texte et une forme ; cliquer sur un élément : la barre apparaît **au-dessus** de sa boîte
   écran, centrée horizontalement sur lui, entièrement dans le canvas — plus d'ancrage figé sous le topbar ;
2. Sélectionner un élément posé tout en haut du plan (en paner pour le monter) : place au-dessus
   insuffisante → la barre passe **en dessous** de la boîte ;
3. Zoom molette, pan Espace+drag, cadrages du widget zoom pendant qu'un élément est sélectionné :
   la barre suit **sans dérive ni re-layout** (peinture directe — check « Fluidité » plus haut) ;
4. Cliquer-glisser un élément vers les bords gauche/droit de la fenêtre : la barre reste entièrement
   visible (bornes latérales clampées).

## BAR-2 — Repositionnement sous drag de la sélection

Cliquer-glisser plusieurs éléments sélectionnés : la barre suit l'union des boîtes écran pendant le
geste et se repositionne au relâcher, sans saut à la fin du drag.

## BAR-3 — Repli pastille ⋯ sur manque de place réel (REQ-15)

1. Réduire fortement la fenêtre (ou poser une sélection très large d'éléments avec libellés de verrous)
   jusqu'à ce que la barre pleine ne tienne plus horizontalement : elle se replie en **pastille ronde « ⋯ »**
   ancrée au même point ;
2. Cliquer la pastille : la barre complète se déplie, recentrée et clampée comme BAR-1 — sur un
   conteneur plus étroit que la barre, ses extrémités peuvent déborder jusqu'au redimensionnement
   (le dépliage explicite prime sur le confinement ; revue quick S6 ADV-7) ;
3. Changer de sélection : l'évaluation du repli se refait (pas de breakpoint fixe — c'est la place
   réelle qui decide).

## BAR-4 — Couleur au groupe (REQ-16)

1. Marquee sur ≥ 2 textes/formes **déverrouillés** (+ une image pour le cas mixte) : la barre groupée
   affiche les swatches ; un swatch n'est « actif » que si **toutes** les cibles partagent cette couleur ;
2. Cliquer une couleur : chaque cible éligible est patchée (visuel mis à jour), **l'image n'est pas teintée** ;
3. Ajouter un élément verrouillé à la sélection avant l'action : au clic, toast nommé agrégé
   (« Élément(s) verrouillé(s) par … — laissé(s) intact(s)… »), les autres éléments se teintent, le
   verrouillé reste tel quel — jamais d'échec muet.

## BAR-5 — Verrous et suppression au groupe (REQ-16, INV-2)

Avec deux comptes (Alice et Bob) sur un même board :

1. Alice protège un de ses éléments ; Bob marque une sélection qui l'inclut + d'autres éléments libres ;
2. « 🛡 Protéger » puis « 🔒 Verrouiller » au groupe depuis la barre : les protégés autrui restent **intacts**,
   toast nommé agrégé nommant Alice, le reste de la sélection suit d'un seul geste ;
3. « Supprimer » au groupe : mêmes laissés intacts ; les autres disparaissent **instantanément à
   l'écran** (retrait optimiste) puis partent en DELETE parallèles — plus de latence sériée visible par
   objet (renégociation demandeur 2026-12-11). Si le serveur refuse une cible (hors ligne par exemple),
   elle **revient à sa place** au realignement (refreshElements) et le toast nomme le motif tel quel ;
4. « Lever le verrou » au groupe : lève les verrous simples (réversibles par tous) et les propres
   protections, laisse intacts les protégés autrui avec toast nommé.

## BAR-6 — Comportements mono E02 préservés (INV-1, INV-2)

Rejouer sans régression sur une sélection unitaire : levier de verrou simple (« Lever le verrou »),
suppression danger, refus du protégé autrui nommé en infobulle + bouton Supprimer désactivé ;
`Suppr` clavier supprime désormais **mono ET multi** (renégociation demandeur 2026-12-11 — l'ancienne
« mono exact uniquement » est annulée) ;
annonce lecteurs d'écran « N éléments sélectionnés » toujours présente (région sr-only permanente).

## Résultat attendu récapitulatif (S6)

| Case | Attendu |
|---|---|
| Ancrage | Barre au-dessus de la sélection, dessous si near-edge, centrée et clampée dans le canvas ; suit zoom/pan/drag sans dérive ni re-layout (BAR-1, BAR-2) |
| Repli ⋯ | Pastille ronde sur manque de place réel, dépliage au clic, réévalué à chaque sélection (BAR-3) |
| Couleur groupe | Textes/formes déverrouillés teints d'un geste ; image exclue ; actif seulement si toutes les cibles partagent la couleur (BAR-4) |
| Verrous groupe | Protégés autrui intacts + toast nommé agrégé ; refus mid-séquence → arrêt, toast tel quel, realignement (BAR-5, INV-2) |
| Suppression groupe | Retrait optimiste immédiat + DELETE parallèles ; refusée → revient à sa place, toast nommé tel quel (BAR-5, renégociation 2026-12-11) |
| Mono préservé | Leviers verrous, danger, refus nommés — comportements E02 inchangés ; Suppr clavier mono ET multi (BAR-6, INV-1) |

# Accueil Miro-like (REQ-18…REQ-21, story S8 epic-refonte-ux-mira)

Prérequis : un compte connecté ; pour la bascule persistante, le localStorage du navigateur actif.
Salutation à tester en changeant l'heure système si besoin — bornes du code : < 12 h, [12 h ; 18 h), ≥ 18 h.

## HOME-1 — Salutation serif selon l'heure (REQ-18)

1. Se connecter puis arriver sur l'accueil : le titre est une **salutation dynamique calquée sur
   Miro** — « Bonjour, {pseudo} » avant midi (< 12 h), « Bon après-midi, {pseudo} » de 12 h
   comprise à avant 18 h (à 18:00 exactement c'est déjà « Bonsoir »), « Bonsoir, {pseudo} » dès 18 h ;
2. Le titre est rendu en **serif éditorial** (`{typography.greeting}`) — la seule place où le serif
   parle hors de l'écran vide (charte DESIGN.md).

## HOME-2 — Recherche : « / », filtrage, Entrée (REQ-19)

1. Sur l'accueil, appuyer sur **`/`** hors champ de saisie : le champ « Rechercher un tableau »
   reçoit le focus sans que `/` ne soit saisi ;
2. Taper une sous-chaîne : la liste des récents se **filtre par nom** (insensible à la casse) ;
3. **Entrée** ouvre le premier résultat affiché ; sans correspondance, un message discret s'affiche
   et Entrée ne navigue pas.

## HOME-3 — Carrousel « Commencer de zéro » (REQ-20)

1. La section propose une première carte **« Créer un tableau vierge »** (aperçu canvas vide 96 px,
   label sous la carte) ;
2. Un clic crée le board (« Tableau sans titre ») et **ouvre immédiatement** `#/board/…` — il
   démarre strictement vide (E01) ;
3. Sur un compte vierge, l'écran d'accueil affiche « Rien pour l'instant. » en serif avec cette
   seule action ; en cas d'échec serveur, le **refus nommé** reste visible et aucune navigation
   n'a lieu.

## HOME-4 — Récents : colonnes, bascule persistante (REQ-21)

1. Le tableau « Revenir aux éléments récents » liste chaque board avec sa **pastille couleur**
   (= contenu : dernier élément coloré modifié ; neutre si le board n'en a aucun), **« Ouvert … »**
   et **« Modifié … »** ; un clic ouvre le board ;
2. Ouvrir un board puis revenir à l'accueil : ce board **remonte en tête** avec « Ouvert » à
   l'heure courante ; y poser un élément puis revenir : « Modifié » est rafraîchi (vérif serveur
   couverte par les tests S8) ;
3. Basculer **liste ⇄ tuiles** via le bouton d'en-tête, puis recharger la page : le mode choisi
   **survit au rechargement**.

## Résultat attendu récapitulatif (S8)

| Case | Attendu |
|---|---|
| Salutation | « Bonjour / Bon après-midi / Bonsoir, {pseudo} » selon l'heure, en serif greeting (HOME-1, REQ-18) |
| Recherche | `/` focuse le champ ; filtrage par nom ; Entrée ouvre le premier résultat ; 0 résultat = message discret sans navigation (HOME-2, REQ-19) |
| Carrousel | Première carte « Créer un tableau vierge » → board vide créé et ouvert ; refus nommé visible en cas d'échec ; écran vide serif + action unique (HOME-3, REQ-20) |
| Récents | Nom + pastille couleur du contenu, Ouvert/Modifié triés par activité décroissante ; bascule liste/tuiles persistée au rechargement (HOME-4, REQ-21) |

# États & accessibilité (REQ-22…REQ-25, story S9 epic-refonte-ux-mira)

Prérequis : un compte, au moins un board existant ; DevTools pour le throttling réseau et la
bascule offline. Les checks DOM purs suivent la doctrine navigateur manuel établie S1–S8 (le
serveur est couvert par `npm test`).

## STATES-1 — Skeletons de chargement accueil (REQ-22)

1. DevTools → Network → **Slow 3G** (ou throttling personnalisé), puis recharger l'accueil ;
2. Pendant le fetch des récents : la salutation, la recherche et le carrousel sont **déjà
   interactifs**, et les lignes du tableau sont remplacées par des **barres grises sobres**
   (`--color-surface-sunken`) calibrées comme de vraies lignes — jamais de spinner seul ;
3. Au peuplement, les barres sont remplacées sans saut de gabarit perceptible : en mode liste,
   même tracé que `.board-row` ; en mode tuiles persisté (`mira.home.view-mode === 'grid'`), les
   silhouettes sont déjà des cartes `.recent-grid`.

## STATES-2 — Silhouettes chrome au chargement du board (REQ-22)

1. Throttling réseau actif, ouvrir un board depuis l'accueil ;
2. Pendant le fetch : plus de carte « Chargement du board… » — trois **silhouettes sunken**
   apparaissent aux ancrages réels du chrome : pilule top-left, barre gauche centrée verticalement
   (rail), pilule bas-droite (zoom) ;
3. Dès que le board est chargé, le vrai chrome (pilule, tool-rail, widget zoom) est **immédiatement
   interactif** et les éléments se peuplent ensuite sans bloquer le chrome.

## STATES-3 — Bandeau « Hors connexion » (REQ-23)

1. Sur un board ou l'accueil : DevTools → Network → **Offline**, puis déclencher une action réseau
   (ou attendre l'événement navigateur) ;
2. Un **bandeau pilule ambre** (`--color-badge-soft-bg`) s'affiche en haut-centre avec le texte exact
   « Hors connexion — vos actions reprendront au retour » ; il ne cappe aucun clic ni geste ;
3. Le **canvas reste navigable** pendant la coupure : zoom molette, pan Espace/bouton central et
   sélection fonctionnent (gestes locaux) ;
4. Repasser en ligne (DevTools → Online) : le bandeau **disparaît sans rechargement de page**.

## STATES-4 — Carte 404 et écran d'erreur re-chartés (REQ-24)

1. Ouvrir un board supprimé (ou un `#/board/<id-inexistant>` saisi à la main) : carte propre
   **« Tableau introuvable. »** + un seul CTA charbon « Retour à mes boards » — plus aucun bouton
   texte fléché « ← … » ;
2. Le clic sur le CTA ramène à l'accueil ;
3. Coupure réseau avant ouverture d'un board (getBoard en échec non-404) : même carte re-chartée,
   avec le message d'erreur serveur et le même CTA.

## STATES-5 — Tab focus visible partout + Tab-sélection canvas (REQ-25)

1. Parcourir au **Tab / Maj+Tab** l'accueil, le drawer et le chrome du board : chaque contrôle
   focalisable montre un **anneau bleu `--color-primary`** (Chrome/Firefox : clavier uniquement —
   pas d'anneau parasite à la souris) ;
2. Sur un board peuplé, Tab continue jusqu'aux **éléments du canvas** : chacun reçoit l'anneau et
   devient **la sélection** (barre d'actions mono affichée) ; le Tab suivant passe à l'élément
   suivant ;
3. Un **clic souris** sur un élément (y compris Maj+clic pour basculer, ou drag d'un ensemble
   multi-sélectionné) ne remplace PAS la sélection par l'élément cliqué — la bascule et le drag
   groupé E02/S6 sont intacts ;
4. Échap continue de vider la sélection une couche à la fois ; les raccourcis V/T/R/O/D armés avec
   un élément focalisé au clavier fonctionnent toujours (la frappe dans un textarea ne déclenche pas d'armement).
5. Avec un **élément du canvas focalisé au clavier**, appuyer sur `Espace` arme le pan comme partout
   ailleurs sur le board — comportement v1 assumé : le garde « contrôle focusable » du pan ne couvre
   que boutons/liens/champs, pas les wrappers d'éléments (revue quick S9) ; dans la zone de saisie
   d'un texte en édition, Espace reste une frappe normale.

## STATES-6 — Toast refus en rouge plein nommé (INV-2, REQ-25)

1. Déclencher un refus serveur nommé (ex. drag d'un élément verrouillé protégé par un tiers, ou
   renommage avec API coupée) ;
2. Le toast s'affiche en **pilule rouge plein `--color-danger` texte blanc** (variante DESIGN.md
   « Toast » réservée aux refus), message serveur nommé inchangé, disparition après ~5 s comme
   avant — aucun échec muet ;
3. Échec des éléments APRÈS chargement du board (DevTools : bloquer `/api/boards/:id/elements` en
   offline juste après l'ouverture) : le chrome reste vivant, un toast nommé « Éléments du board
   indisponibles » s'affiche et la grille vide reste navigable — plus de carte d'erreur totale.

## Résultat attendu récapitulatif (S9)

| Case | Attendu |
|---|---|
| Chargement accueil | Barres skeleton sunken à la place des lignes ; salutation/recherche interactives dès l'affichage (STATES-1, REQ-22) |
| Chargement board | Silhouettes pilule/rail/zoom aux ancrages du chrome ; chrome interactif pendant le peuplement ; échec d'éléments post-chargement = toast nommé, canvas vide navigable (STATES-2/6, REQ-22, INV-2) |
| Hors connexion | Bandeau ambre haut-centre au texte exact de la spine ; affiché/caché par l'événement navigateur sans rechargement ; canvas navigable pendant la coupure (STATES-3, REQ-23) |
| 404 / erreur garde | Carte « Tableau introuvable. » + CTA charbon unique re-chartés ; plus de bouton texte fléché nulle part (STATES-4, REQ-24) |
| Clavier | Anneau `--color-primary` visible sur tout control au Tab ; Tab-sur-élément-canvas = sélection de cet élément ; clic/Maj+clic/drag conservent la sémantique E02–S6 (STATES-5, REQ-25) |
| Toast refus | Rouge plein `--color-danger` texte blanc, message nommé serveur inchangé, aria-live polite via role=status (STATES-6, INV-2/REQ-25) |

# Pense-bête façon Miro (story-le-pense-bete-facon-miro — REQ-09..REQ-11)

Outil « Pense-bête » de bout en bout : armement rail/N → menu figé des 16 couleurs près du rail →
curseur post-it au fond choisi → clic pose un carré éditable au centre, retour Sélection. Resize qui
conserve le carré. Les maths pures (N, plan/frames) sont prouvées dans `web/tests/selection.test.ts`
et la persistance dans `server/tests/elements.test.ts` ; ce protocole couvre le rendu navigateur.

## Prérequis

```bash
cd app && npm run build && npm start
```

Ouvrir un board existant. Optionnel : une deuxième session (navigateur privé) pour les cas refus
INV-2 — poser ici un élément protégé par le compte A et tenter de le redimensionner depuis B.

## PIN-1 — Armement rail + menu figé des 16 couleurs (REQ-10)

1. Cliquer l'entrée « Pense-bête » du rail gauche (entre Modèles et Texte — position provisoire,
   story 4 fixera l'ordre définitif) : le segment s'active et un popover de **16 pastilles**
   (grille 4×4, palette figée Mira) s'ouvre ancré près du rail.
2. Échap ou clic-hors referme le menu (focus rendu au déclencheur), l'outil reste armé SANS couleur ;
   recliquer l'entrée rouvre le menu. Aucun post-it ne se pose avant un choix de couleur : cliquer
   le fond dans cet état **rouvre simplement le menu**, rien n'est créé.
3. Choisir une couleur : popover refermé, segment actif (raccourci N disponible).

## PIN-2 — Curseur mini post-it (REQ-10)

Après un choix de couleur, parcourir le fond : un **mini post-it ~48 px au fond choisi suit le
pointeur** sous celui-ci. Taille constante quel que soit le zoom (calque écran, pas monde) ; il
disparaît dès que l'outil est désarmé (Échap/V/clic Sélection ou posage) et reste absent tant qu'
 aucune couleur n'est choisie.

## PIN-3 — Pose éditable au centre + retour Sélection (REQ-10, usage unique REQ-01)

1. Clic simple sur le fond : un **carré ~200×200** (gabarit serveur clampé 16–4096) est posé au fond
   choisi avec la **saisie texte déjà active** — frapper immédiatement écrit dans la carte.
2. Le retour Sélection est immédiat : un second clic sur le fond ne repose RIEN et désélectionne ;
   recliquer N (ou l'entrée rail) re-arme pour le pense-bête suivant.
3. Double-clic sur un pose existant = ré-édition du texte interne ; vider la saisie et sortir **ne
   supprime JAMAIS** le sticky (même règle que les formes, contrairement au texte libre).
4. La pose fonctionne aussi depuis un élément déjà posé (l'outil armé prime sur la sélection).

## PIN-4 — Persistance additive (REQ-09)

Poser deux stickies de deux couleurs avec des textes différents, puis recharger ×2 : types,
couleurs et textes restitués à l'identique ; un second navigateur connecté au même board voit les
mêmes cartes. Refus serveur simulé (hors UI ou coupure) : toast nommé tel quel, **aucun post-it
fantôme**, outil consommé pareil — le rechargement realigne la vérité.

## PIN-5 — Resize carré verrouillé (REQ-11)

1. Sélectionner un sticky seul, tirer CHAQUE coin vers large puis vers petit : l'échelle est uniforme
   sur les 4 coins — c'est **toujours un carré**, ancré au coin opposé de la poignée ; le plancher
   16×16 s'applique.
2. Sélection mêlée sticky + shape/image : le sticky garde son carré pendant que la shape conserve sa
   règle libre (axes indépendants, Alt = proportions) — pas d'héritage du carré ; les éléments
   verrouillés sont laissés intacts avec toast nommé (comportement livré inchangé).
3. Régression shapes/images : tracé au drag S2 et resize/Alt existants sont inchangés.

## Résultat attendu récapitulatif (Pense-bête)

| Geste | Attendu |
|---|---|
| Entrée rail ou touche N (hors champ, sans modificateur) | Outil armé + menu des 16 couleurs figées près du rail ; segment actif tant que l'outil est armé (PIN-1/2) |
| Clic fond avec sticky armé SANS couleur | Aucun posage — le menu figé revient ; pas de fantôme ni de refus muet |
| Souris sur le fond, couleur choisie | Mini post-it ~48 px fixes au fond choisi suit le pointeur, disparaît au désarmement (PIN-2) |
| Clic simple avec couleur choisie | Carré ~200×200 posé au fond choisi, saisie active au centre, retour Sélection — usage unique en succès ET en refus nommé serveur (INV-2) (PIN-3/4) |
| Second clic fond sans réarmer | Rien n'est reposé ; clic simple = désélection comme livré |
| Vider la saisie interne | Le sticky est conservé vide, jamais supprimé |
| Tirer un coin du sticky | Carré verrouillé sur les 4 coins, ancré au coin opposé ; co-sélectionnés suivent leurs règles propres (PIN-5) |
| Rechargement ×2 / autre session | Types « sticky », couleurs et textes restitués à l'identique (REQ-09) |

---

# Test manuel — EMO : panneau Émojis OpenMoji (story epic-parite-outils-creation n°5)

Panneau « Émojis ⑨ » de bout en bout : ouverture depuis la rail → recherche FR/EN locale → pose au
centre du viewport → persistance. Le contrat pur de recherche (soleil / SOLEIL / zertyu) est prouvé
dans `web/tests/emoji-search.test.ts`, le type serveur + allowlist dans `server/tests/elements.test.ts`
(cas EMO-1..3) ; ce protocole couvre le rendu navigateur et l'ancrage.

## Prérequis

```bash
cd app && npm run build && npm start
```

Ouvrir un board existant. Les visuels sont EMBARQUÉS (`app/openmoji/`, produits une fois par
`node scripts/fetch-openmoji.mjs`) et servis same-origin sous `/openmoji/` — aucune configuration
réseau n'est nécessaire.

## EMO-1 — Ouverture du panneau (REQ-13)

1. Cliquer l'entrée Émojis de la tool-rail gauche (sourire outline, entre Image et Commentaire —
   ordre Miro « Stickers & Emojis ») : un **panneau non modal s'ancre près de la rail à gauche**,
   champ « Rechercher un émoji » **déjà focus**, grille des visuels locaux affichée immédiatement.
2. Onglet Réseau des outils de développement, filtre « All » pendant l'ouverture et la recherche
   (les tuiles étant des <img> chargées en lazy, le filtre « Fetch/XHR » seul les masquerait) :
   seules les tuiles SVG same-origin `/openmoji/emoji/…` transitent — **aucune requête externe**
   (REQ-14), SVG compris. Aucun appel à un domaine tiers.
3. Échap ferme le panneau ET rend le focus au bouton de la rail ; idem au clic-hors (scrim) ; le ✕
   fait de même. Recliquer l'entrée rouvre avec la grille complète.

## EMO-2 — Recherche FR/EN et état vide (REQ-14)

| Saisie dans le champ | Attendu |
|---|---|
| `soleil` | ☀️ présent parmi les résultats, suivi de ses similarités (« soleil levant », « coucher de soleil »…) — filtrage 100 % local, instantané |
| `SOLEIL`, `SoleiL` | Résultats IDENTIQUES (insensible à la casse ; accents ignorés : « emoticone » trouve aussi) |
| `zertyu` | État vide sobre **« Aucun émoji trouvé pour zertyu »** — grille intacte, aucune erreur réseau possible |
| champ vidé | La grille complète revient immédiatement |

## EMO-3 — Pose, resize au ratio libre (REQ-15)

1. Cliquer une vignette : l'émoji est posé **au centre du viewport visible** (~120×120 monde, jitter
   anti-empilement comme les images), sélectionné — le panneau **reste ouvert** pour poser un second
   émoji sans refermer (persistant façon Miro). Deux clics successifs ne s'empilent jamais exactement.
2. L'émoji sélectionné affiche les **poignées de coin** ; tirer chaque coin redimensionne au **ratio
   libre** comme une image (seul le sticky garde son carré verrouillé — régression PIN-5 à revérifier).
3. Suppr supprime l'émoji sélectionné comme tout autre élément ; double-clic ne lance aucune édition
   de texte (pas de contenu interne, contrairement aux formes/stickies).

## EMO-4 — Persistance additive et refus nommé (INV-2)

1. Poser deux émojis, **recharger ×2** puis rouvrir le board dans une autre session : mêmes émojis,
   mêmes positions/tailles, restitués à l'identique ; un second navigateur sur le board les voit aussi.
2. Refus serveur simulé (par exemple payload d'émoji falsifié hors UI — `curl` POST `{ type: 'emoji',
   x: 0, y: 0 }` sur la session) : **400 nommé** (« Émoji requis… » / « Émoji inconnu… »), l'UI ne
   pose jamais rien de son côté — dans le parcours normal un refus se traduit par le toast nommé tel
   quel, **aucun émoji fantôme** sur le canvas.

## EMO-5 — Crédit licence (REQ-14)

Ouvrir le drawer ☰ puis le **menu Profil / À propos** en bas du drawer : la ligne
« Émojis : OpenMoji — CC BY-SA 4.0 » est visible, avec lien vers https://openmoji.org (nouvel onglet).
La console navigateur reste silencieuse pendant tout ce protocole.

## EMO-6 — Rangée de symboles et « Récemment utilisés » (présentation messagerie, demandeur 2026-12-11)

| Étape | Attendu |
|---|---|
| Ouvrir le panneau sans recherche | Sous la recherche : une rangée de **symboles outline** — horloge (récents, seulement si des émojis ont déjà été posés) puis une icône par catégorie CLDR non vide (smiley, personnes, patte, mug, globe, trophée, sac, #, drapeau), infobulles FR au survol ; vue ouverte = récents s'il y en a, sinon la première catégorie |
| Cliquer le symbole « Animaux et nature » puis « Nourriture et boissons » | La grille montre la catégorie choisie sous son **titre de section en capitales** ; le symbole actif est surligné (creux + accent primaire) |
| Saisir « chat » ou « soleil » quel que soit le symbole choisi | La recherche parcourt **tout l'index** (y compris les extras OpenMoji, jamais tabulés) ; vider le champ → la vue de la catégorie/symbole sélectionné revient intacte |
| Poser deux émojis (grille ou recherche), refermer puis rouvrir le panneau | Le symbole horloge apparaît ; sa vue « Récemment utilisés » montre les posés en tête, cliquables pour reposer ; rechargement page ×2 → conservée (localStorage) |
| Refus de posage serveur simulé | Les récents ne sont PAS pollués par l'échec — mémorisation uniquement après réponse positive du serveur (INV-2) |

## Résultat attendu récapitulatif (Émojis)

| Geste | Attendu |
|---|---|
| Clic entrée Émojis ⑨ de la rail | Panneau non modal ancré près de la rail gauche, champ focus, grille immédiate — zéro requête externe (EMO-1) |
| Recherche « soleil » / « SOLEIL » / « zertyu » | Similaires rendues ; état vide sobre nommé ; filtrage instantané local (EMO-2) |
| Clic sur une vignette | Émoji ~120×120 au centre du viewport + jitter, panneau ouvert pour la pose suivante (EMO-3) |
| Poignées de coin | Resize ratio libre comme l'image ; sticky toujours carré verrouillé (EMO-3/PIN-5) |
| Rechargement ×2 / autre session | Émojis restitués à l'identique ; refus serveur → toast nommé, jamais de fantôme (INV-2) (EMO-4) |
| Menu compte du drawer | « Émojis : OpenMoji — CC BY-SA 4.0 » + lien openmoji.org, console muette (EMO-5) |
| Rangée de symboles + vue « Récemment utilisés » | Symboles outline par catégorie CLDR filtrant la grille sous titre en capitales ; recherche globale quelle que soit la sélection ; posés réussis dans les récents, persistés au rechargement ; refus INV-2 jamais mémorisé (EMO-6) |

---

# epic-cadre — Segment Cadre et menu figé des neuf formats (story-les-neuf-formats-du-menu-cadre — REQ-01..REQ-05)

Entrée « Cadre » de bout en bout : clic segment ou touche `F` → menu figé des neuf formats ancré à la
rail (rien n'est armé avant choix) → une tuile arme Cadre avec son format → posage aux dimensions
exactes pour un format fixe, geste libre story 1 pour Personnalisé. Le calcul pur (registre
FRAME_FORMATS, `frameFormatSize` prototypage-sûre, projetages d'armement) est prouvé dans
`web/tests/selection.test.ts` (« Cadre — armement F, projetage et consommation » + « Cadre — les neuf
formats du menu figé ») ; ce protocole couvre le rendu navigateur et les gestes pointeur.

## Prérequis

```bash
cd app && npm run build && npm start
```

Ouvrir un board existant. Optionnel : coupure `npm start` pour le cas refus INV-2 (FRM-2).

## FRM-1 — Le menu s'ouvre sans rien armer (REQ-01/REQ-02)

1. Cliquer le segment **Cadre** (ou appuyer sur `F` hors champ et sans modificateur) : un popover de
   **neuf tuiles** ancré à la rail s'affiche dans cet ordre exact — Personnalisé / A4 / Lettre /
   16:9 / 4:3 / 1:1 / Mobile / Tablette / Bureau ; chaque tuile porte un aperçu aux proportions du
   format + son label. **Aucune ligne sous licence Miro** (ni Diapositives, ni Diagramme/Engage,
   ni Activités Engage, ni Prototype).
2. Dans cet état (menu ouvert, aucun choix) cliquer le fond : RIEN n'est posé et Cadre n'est PAS
   armé — le segment ne devient actif qu'APRÈS un choix de tuile ; une shape ou un texte déjà armés
   avant l'ouverture restent intégralement intacts après la fermeture.
3. **Échap** ou **clic-hors** referme le menu avec focus rendu au déclencheur, SANS toucher à l'état
   des outils : armer Rectangle puis `F`, fermer au clavier → le Rectangle reste armé (aucun cadre nu
   armé en coulisses, aucun outil perdu — clause GELÉE REQ-01).

## FRM-2 — Posage au clic d'un format fixe à ses dimensions exactes (REQ-04/REQ-05)

1. Choisir « A4 » dans le menu : popover refermé, segment Cadre actif ; un clic simple sur le fond pose
   un cadre aux dimensions **exactes 595×842**, coin haut-gauche = point cliqué ; retour Sélection après
   la pose (usage unique). Idem pour chaque format fixe à ses dimensions nommées : Lettre 612×792 ·
   16:9 960×540 · 4:3 800×600 · 1:1 720×720 · Mobile 390×844 · Tablette 820×1180 · Bureau 1280×800.
   Le posage depuis un élément existant fonctionne pareil (l'outil armé prime).
2. **Rechargement ×2** (+ autre session) : le cadre restitué avec ses w/h du format à l'identique
   (INV-C1 — aucun changement serveur côté type/payload/route).
3. **Coupure API** : choisir une tuile puis cliquer → toast nommé E02 tel quel, **aucun cadre fantôme**
   sur le canvas ; retour Sélection pareil en succès et en refus.

## FRM-3 — Glisser-déposer tel quel au point déposé (REQ-04)

1. Armer « 16:9 » puis glisser sur le fond : **le rect de geste live n'est jamais peint** — le format
   fixe ne se trace pas en taille libre ; au relâcher, le cadre 960×540 est posé TEL QUEL avec son coin
   haut-gauche AU POINT DÉPOSÉ (jamais la taille du rectangle tracé).
2. Échap en cours de geste : geste annulé comme pour tout outil armé — rien n'est posé ; le format
   reste armé pour un geste suivant.

## FRM-4 — Personnalisé conserve le geste story 1, titre inchangé (REQ-03/REQ-07)

1. Choisir « Personnalisé » : **clic simple = gabarit standard** serveur (960×540) au point cliqué ;
   tracé drag > seuil de **4 px** partagé E02 = taille tracée avec aperçu live du rectangle comme en
   story 1 ; glissé ≤ 4 px traité en simple clic — jamais le marquee. Le seuil reste exactement celui
   livré (rien n'est réinventi).
2. Double-clic sur l'en-tête d'un cadre posé (formaté OU Personnalisé) : édition inline du titre,
   Entrée valide, Échap annule ; rechargement → texte ET dimensions restitués — la transformation du
   segment n'a rien changé au cycle titre/persistance story 1.
3. Choisir une AUTRE tuile pendant qu'un cadre est déjà armé : l'armement se re-projette avec le nouveau
   format (comme un swatch sticky qui re-colore) — aucune pose intermédiaire déclenchée par ce choix.

## Résultat attendu récapitulatif (Cadre — formats)

| Geste | Attendu |
|---|---|
| Clic segment Cadre ou touche F (hors champ, sans modificateur) | Menu figé des neuf tuiles dans l'ordre REQ-02, aucune ligne licence Miro ; RIEN n'est armé ni posé avant choix (FRM-1) |
| Échap / clic-hors sur le menu fermé | Fermeture avec focus restitué ; outil courant intégralement préservé — aucun cadre nu armé en coulisses (FRM-1) |
| Choix d'une tuile puis clic fond (format fixe) | Cadre aux dimensions EXACTES du format, coin haut-gauche au point cliqué ; retour Sélection ; refus serveur → toast nommé E02 sans fantôme (FRM-2) |
| Glisser-déposer avec format fixe | Aucun rect de geste peint ; posage tel quel au point déposé, jamais tracé en taille libre (FRM-3) |
| Personnalisé : clic / tracé > 4 px / glissé ≤ 4 px | Gabarit standard / taille tracée avec aperçu live / gabarit standard — geste story 1 et seuil E02 intacts (FRM-4) |
| Double-clic sur l'en-tête, rechargement ×2 | Titre édité inline inchangé ; texte + dimensions du format restitués à l'identique (INV-C1) (FRM-2/FRM-4) |
| Re-armement avec une autre tuile | L'armement se re-projette au nouveau format, sans pose déclenchée par le choix (FRM-4) |

---

# epic-cadre — Ranger et déplacer un bloc d'un geste (story-ranger-et-deplacer-un-bloc-d-un-geste — REQ-06/REQ-09..REQ-11)

Le cadre devient un PORTAGE : membre-ship `payload.frameId` porté par l'élément, attachement au posage,
« Créer un cadre » depuis la barre d'actions et portage du bloc entier d'un seul geste. Le calcul pur
(`planFrameAttach`, `withFrameMembers`, couverture ENTIRE seulement) est prouvé dans
`web/tests/selection.test.ts` (« Cadre — attachement à la pose », « Cadre — portage »), l'intégrité
référentiel côté serveur (`frameId` validé, nettoyage à la suppression du cadre) dans
`server/tests/elements.test.ts` (BLK-SRV). Ce protocole couvre le rendu navigateur et les gestes pointeur.

## Prérequis

```bash
cd app && npm run build && npm start
```

Ouvrir un board existant avec au moins deux blocs posés. Idéalement un **second onglet** connecté sur le
même board (comptes distincts pour BLK-4) — les cas synchronisés l'exigent.

## BLK-1 — « Créer un cadre » depuis la sélection (REQ-06)

1. Sélectionner **≥ 2 éléments** de la grid (marquee ou Maj+clic) : l'entrée **« Créer un cadre »**
   apparaît dans la barre d'actions, en mono comme en multi.
2. Cliquer l'entrée : un cadre est posé **englobant toute la sélection avec une marge constante (~24
   monde)** aux quatre côtés ; les éléments non verrouillés **rejoignent le cadre** (POST du cadre puis
   PATCH d'attachement séquentiel) ; la **sélection finale = le nouveau cadre**.
3. Idem avec UNE SEULE sélection, et sur des éléments déjà membres d'un autre cadre : le rattachement est
   réécrit, jamais dupliqué.
4. **Rechargement ×2** : les mêmes éléments restent visuellement dans le cadre (les positions monde n'ont
   pas bougé — INV-C1).
5. **Coupure API** sur le POST du cadre : toast nommé E02 tel quel, aucun cadre fantôme ; sur un refus d'un
   PATCH d'attachement : premier refus → arrêt, le board se realigne (refreshElements), les membres déjà
   attachés le restent.

## BLK-2 — Attachement au posage, sans refresh côté témoin (REQ-09)

1. Armer Cadre (F) et **poser un cadre recouvrant entièrement** des éléments non verrouillés existants
   (clic, tracé ou format fixe — les trois chemins) : ces éléments rejoignent le cadre juste après sa pose.
2. Second éditeur sur le même board, **sans refresh** : les membres attachés sont mis à jour sans action de
   sa part (`resource.changed` diffusé par chaque PATCH d'attachement).
3. Un élément seulement **entièrement couvert** rejoint ; un élément dont le cadre chevauche un bord ne
   rejoint PAS (règle de couverture entière — seule une exclusion verrou est signalée, par toast nommé).
4. Sélection entièrement protégée sous le futur cadre : le cadre se pose quand même, les protégés sont
   exclus avec **toast nommé agrégé** (« verrouillé(s) par X — laissé(s) hors du cadre ») ; aucune mutation.

## BLK-3 — Portage bordure/titre : contenu + cadre ensemble (REQ-10)

1. Glisser le **titre** ou une **bordure** d'un cadre (Sélection armée, clic gauche sur l'en-tête / le corps
   du cadre) : le cadre ET ses membres non verrouillés se déplacent **d'un seul geste, même delta** — aucun
   élément tiers ne bouge (OKR-2 « déplacer d'un bloc »).
2. Second éditeur pendant le geste : les prévisualisations `drag.frame` relayées montrent cadre + membres
   glissant ensemble ; au relâcher chaque PATCH arrive par `resource.changed`, sans refresh.
3. Un **refus milieu de vol** (verrou posé entre-temps, second éditeur) : premier refus → arrêt, positions
   locales restaurées pour les non-persistés, toast nommé tel quel — exactement le drag groupé livré.
4. Double-clic sur l'en-tête juste après un portage : édition du titre intacte (clic sans mouvement = aucun
   PATCH) ; **rechargement ×2** : positions cadre + membres restituées à l'identique (INV-C1).
5. Glisser un MEMBRE seul hors/sous le cadre : le cadre parent ne bouge pas, le membre seul se déplace.
6. Supprimer le cadre puis recharger ses anciens membres : aucun déplacement parasite ni crash — les
   pointeurs fantômes sont nettoyés côté serveur et ignorés par les planners en attendant (REQ-11).

## BLK-4 — Protégé immobile pendant le portage, toast nommé agrégé (INV-C2)

1. Membre protégé par **Cédric** dans un cadre ; ouvrir le board avec **Sam** et porter ce cadre : l'élément
   protégé reste **IMMOBILE pendant tout le geste** ; au premier mouvement confirmé, toast nommé agrégé
   « …verrouillé(s) par Cédric — laissé(s) en place » (lockNote existant étendu aux membres).
2. Rechargement : le protégé est toujours à sa position d'origine, les autres membres ont suivi le cadre.
3. Tentative **hors UI** de PATCH direct sur le protégé (`curl` PATCH `{x,y}` avec la session Sam) :
   **403 nommé** (« verrouillé (protégé) par Cédric »), déjà garanti serveur — inchangé.

## Résultat attendu récapitulatif (Cadre — portage)

| Geste | Attendu |
|---|---|
| « Créer un cadre » sur sélection ≥ 1 (barre d'actions) | Cadre englobant + marge ~24 monde, membres non verrouillés attachés, sélection finale = le cadre ; refus POST → toast nommé sans fantôme (BLK-1) |
| Pose d'un cadre recouvrant des éléments (clic / tracé / format fixe) | Les entièrement couverts rejoignent après la pose ; second éditeur voit sans refresh ; partiellement couverts jamais attachés (BLK-2/REQ-09) |
| Sélection protégée uniquement sous un cadre posé | Cadre posé, protégés exclus avec toast nommé agrégé — jamais muet (BLK-2, INV-C2) |
| Glisser titre/bordure d'un cadre sélectionné | Cadre + membres non verrouillés ensemble, même delta ; preview relayée ; rollback partiel comme le drag groupé (BLK-3/REQ-10/OKR-2) |
| Membre protégé autrui dans un cadre porté | Immobile pendant tout le geste, toast nommé « laissé(s) en place » ; PATCH direct → 403 nommé (BLK-4/INV-C2) |
| Suppression d'un cadre avec membres, puis rechargement | frameId des membres nettoyé serveur (passe unique), aucun déplacement parasite ni crash sur pointeurs fantômes (BLK-3.6/REQ-11) |
| Rechargement ×2 après attachement/portage | frameId et positions restaurés à l'identique via GET elements + DTO existant (INV-C1) |
---

# epic-cadre — Ajuster et supprimer un cadre sans perdre son contenu (story-ajuster-et-supprimer-un-cadre-sans-perdre-son-contenu-plan — REQ-12/REQ-13/REQ-14)

Le cadre se règle par ses poignées de bordure comme les autres éléments, prend un ratio pur depuis la
barre d'actions et se supprime en libérant son contenu sans perte. Le calcul pur (cadre admis dans
`planGroupResize`, membres JAMAIS expansionnés par le chemin resize — « resize ≠ portage » ; `planFrameRatio`
largeur conservée + h dérivé, bornes répliquées) est prouvé dans `web/tests/selection.test.ts` (« Cadre —
ajuster et supprimer sans perdre son contenu (epic-cadre story 4) ») ; la libération référentielle côté
serveur (`frameId` nettoyé à la suppression du cadre) dans `server/tests/elements.test.ts` (BLK-SRV, story 3).
Ce protocole couvre le rendu navigateur et les gestes pointeur.

## Prérequis

```bash
cd app && npm run build && npm start
```

Ouvrir un board existant avec **au moins un cadre posé contenant des éléments non verrouillés**. Optionnel :
un **second onglet** sur le même board (comptes distincts pour CAD-3) et une coupure API (`Ctrl+C` sur
`npm start`) pour les cas E02.

## CAD-1 — La bordure s'élargit, le contenu ne bouge pas (REQ-12 / INV-C1/C2)

1. Sélectionner un cadre **déverrouillé** : ses poignées de coin apparaissent sur la boîte englobante,
   comme pour une shape — « par ses bordures comme les autres éléments » ; aucun geste nouveau à inventer.
2. Tirer une poignée : le cadre se redimensionne au rectangle du geste **pendant que chaque membre reste
   VISUELLEMENT EN PLACE** — le chemin resize ne porte PAS ses membres (`withFrameMembers` n'est appelé QUE
   par le drag groupé). Rétrécir sous un membre ne l'attache pas plus : l'appartenance se décide à la pose,
   jamais par géométrie (REQ-09, Never gelé).
3. Au relâcher : PATCH x/y/w/h clampés ; **rechargement ×2** → le cadre revient à sa nouvelle taille et les
   éléments restants à leurs positions IDENTIQUES avec leurs pointeurs `frameId` intacts (INV-C1). Un porter
   ensuite emporte toujours tout le bloc (BLK-3 inchangé).
4. Sélection MIXTE cadre déverrouillé + cadre **verrouillé** : seuls les déverrouillés se redimensionnent ;
   au premier mouvement confirmé, toast nommé agrégé « …laissé(s) en place pendant le redimensionnement » —
   jamais muet (INV-C2). Cadre verrouillé SEUL : aucune poignée ne part d'un geste depuis lui ; son drag
   nomme déjà son poseur (LCK-1 livré, inchangé).
5. **Coupure API** sur le PATCH au relâcher : toast nommé E02 tel quel, le cadre reprend visuellement sa
   géométrie de départ et `refreshElements()` realigne — pipeline ELN-1 déjà garanti, aucun code d'échec dédié.

## CAD-2 — Le ratio mono-cadre depuis la barre d'actions (REQ-13)

1. Sélectionner UN SEUL cadre : sa barre d'actions porte le groupe **ratio** — trois entrées « 16:9 · 4:3 ·
   1:1 » (les ratios purs du registre du menu Cadre), avant « Créer un cadre ». Le multi-sélection et les
   autres types n'affichent AUCUNE entrée ratio ; chrome et repli ⋯ inchangés.
2. Cliquer « 4:3 » : le cadre garde sa **largeur courante** et sa hauteur devient `round(largeur × 3/4)` —
   contenu intact, aucun membre ne bouge, ancré comme tout PATCH w/h (coin haut-gauche fixe). Idem « 16:9 »
   puis « 1:1 ». Les dimensions obtenues survivent au **rechargement ×2** (INV-C1).
3. Cadre **verrouillé** : les trois entrées sont désactivées comme les swatches — aucun geste muet ; lever le
   verrou les réactive.
4. Bornes : un cadre très petit ou très grand reste dans 16–4096 monde côté client (réplication du clamp
   serveur) — jamais de « clignotement » au relâcher (miroir ADV-3 du resize).
5. **Second éditeur** sur le même board, sans refresh : le cadre passe au nouveau ratio dès l'arrivée du
   `resource.changed` du PATCH (OKR-2) ; reconnexion coupée → `refreshElements()` realigne.

## CAD-3 — Supprimer libère sans perte (REQ-14 / INV-C2)

1. Avec des éléments **protégés par un autre compte** dans le cadre : les supprimer avec le cadre présent ne
   doit RIEN muter sur eux. Supprimer le cadre (« Supprimer » barre ou touche `Suppr`) : la délimitation est
   retirée, les membres restent **en place sur le board**, sélection du cadre tombée — DELETE existant +
   nettoyage transactionnel serveur du `frameId` des membres (BLK-SRV story 3, re-vérifié de bout en bout).
2. Un membre protégé par **autrui** dans ce cadre : il reste IMMOBILE pendant la suppression — aucune mutation
   ne le cible (EDGE_CASE matrice) ; un refus hors UI (`curl` DELETE avec la session d'autrui sur son élément
   protégé) répond 403 nommé tel quel — pipeline livré, inchangé.
3. **Rechargement ×2** après suppression libérante : les éléments restants reviennent à leurs positions
   IDENTIQUES, pointeurs nettoyés — aucun déplacement parasite ni crash (fantômes ignorés par conception).
4. **Second éditeur** sans refresh : le cadre disparaît et ses membres restent où ils sont dès l'arrivée du
   `resource.changed` du DELETE (OKR-2 — vérifié en manuel, aucun code ajouté côté temps réel).

## Résultat attendu récapitulatif (Cadre — ajuster et libérer)

| Geste | Attendu |
|---|---|
| Poignées sur un cadre déverrouillé + glisser de bordure | Le cadre se redimensionne au rectangle du geste ; PATCH x/y/w/h au relâcher ; les MEMBRES ne bougent pas (resize ≠ portage) (CAD-1/REQ-12) |
| Rétrécir le cadre sous un membre | Aucun détachement ni rattachement automatique — membership décidé à la pose, jamais par géométrie (Never gelé / REQ-09) |
| Sélection mixte avec cadre verrouillé | Verrouillé laissé en place + toast nommé agrégé au premier mouvement ; jamais muet (INV-C2) (CAD-1.4) |
| Ratios « 16:9 · 4:3 · 1:1 » mono-cadre (barre d'actions) | Largeur conservée, h = round(w / ratio), contenu intact ; absents du multi et des autres types ; désactivés si verrouillé (CAD-2/REQ-13) |
| Supprimer le cadre sélectionné (barre ou Suppr) | Délimitation retirée, membres en place, frameId nettoyé serveur — libération sans perte (CAD-3.1/REQ-14) |
| Membre protégé autrui dans un cadre supprimé | Immobile, aucune mutation le ciblant ; refus hors UI → 403 nommé (CAD-3.2/INV-C2) |
| Rechargement ×2 après resize / ratio / suppression | Dimensions du cadre persistées, positions des éléments identiques, pointeurs nettoyés (INV-C1/C2) |
| Second éditeur même board sans refresh | Resize, ratio et suppression visibles via resource.changed ; reconnexion → refreshElements() realigne (OKR-2) |

---

# epic-cadre — Imbrication des cadres à la Miro actuelle (story-imbrication-des-cadres-a-la-miro-actuelle-plan — REQ-15/REQ-16/REQ-17)

Les cadres s'imbriquent à toute profondeur : un cadre déposé ENTièrement dans un autre y pénètre, le
portage d'un parent emporte descendants ET cadres imbriqués (BFS transitif), le glisser-sortir détache
automatiquement (décision demandeur 2026-12-12, option B) et Ctrl superpose sans aucune trace. Le calcul
pur (`withFrameMembers` transitif cycle-safe, `planFrameNestTarget` — couverture entière + profondeur la
plus grande, exclusion Ctrl/verrous), le garde serveur anti-cycle nommé et le nettoyage DELETE élargi aux
frames enfants sont prouvés dans `web/tests/selection.test.ts` (« Cadre — portage », « Cadre — cible
d'imbrication au dépôt ») et `server/tests/elements.test.ts` (BLK-SRV story 5). Ce protocole couvre le
rendu navigateur, les gestes pointeur et la synchronisation.

## Prérequis

```bash
cd app && npm run build && npm start
```

Ouvrir un board existant avec au moins deux cadres posés dont l'un contient des éléments non verrouillés.
Idéalement : un **second onglet** sur le même board (comptes distincts pour IMB-3/IMB-5) et un troisième
compte « Cédric » pour poser un verrou autrui.

## IMB-1 — Imbriquer au dépôt, à toute profondeur (REQ-15 / INV-C1)

1. Poser un grand cadre « Personnalisé » (ou format fixe), puis armer Cadre → **A4** et cliquer
   **entièrement dans** le grand cadre : l'A4 rejoint le parent — sa boîte porte la classe imbriquée, son
   titre est CACHÉ au repos ; un simple chevauchement partiel superpose SANS imbriquer.
2. Glisser un petit cadre (déverrouillé) **entièrement dans l'A4 déjà imbriqué** : il pénètre dans le
   plus spécifique — imbrication à TROIS niveaux avec la même règle, aucune borne de niveau.
3. **Rechargement ×2** (+ autre session) : cadres, rattachements et positions restaurés à l'identique via
   GET elements + DTO existants (INV-C1 — aucun nouveau champ ni route).
4. Poser un cadre sous Ctrl maintenu : pose par simple SUPERPOSITION — aucun `frameId` posé ni modifié
   pour ce geste, rechargement ×2 identique (REQ-16 ; détail IMB-3).
5. Hors UI (`curl` PATCH d'un cadre vers lui-même ou vers l'un de ses descendants) : **400 nommé**
   (« imbriquer dans soi-même ou l'un de ses descendants »), fantôme / autre board inchangés — aucune
   mutation partielle ; le client n'émet jamais ces cibles (ids du geste exclus).

## IMB-2 — Le portage emporte la hiérarchie entière d'un geste (REQ-15/REQ-10, OKR-2)

1. Construire une cascade de trois niveaux (grand ⊃ moyen ⊃ petit) avec des éléments à l'intérieur de
   chaque niveau ; glisser le **grand** : descendants ET cadres imbriqués + membres non verrouillés
   suivent **d'un seul geste, même delta** — aucun autre élément du board ne bouge (BFS transitif).
2. Un membre **verrouillé par Cédric** à CHAQUE niveau reste IMMOBILE pendant le portage ; toast nommé
   agrégé « …verrouillé(s) par Cédric — laissé(s) en place » au premier mouvement confirmé (`lockNote`
   existant, jamais muet). Refus serveur milieu de vol : premier refus → arrêt + rollback partiel comme
   story 3 (commitGroupDrag inchangé).
3. **Rechargement ×2** : la cascade et les positions restituées à l'identique — rattachements intacts
   (`payload.frameId` des enfants inchangés par le portage, INV-C1/C2).

## IMB-3 — Ctrl superpose sans trace ; glisser-sortir détache (REQ-16 / décision B)

1. Cadre **imbriqué** porté et relâché **entièrement hors de son parent** : `payload.frameId` passe à
   null au relâcher — visible après rechargement ×2 ; le titre redevient VISIBLE comme tout cadre de
   premier niveau (la classe imbriquée tombe). Ses propres descendants ne sont PAS affectés.
2. Idem avec **Ctrl maintenu** au relâcher : NI rattachement NI détachement — la frameId d'origine survit
   intacte à ce geste ; rechargement ×2 identique (matrice EDGE_CASE REQ-16). Un cadre déjà hors-parent
   ne se « re-détache » pas : pas de parent = aucun PATCH émis.
3. Relâcher un cadre imbriqué **entièrement dans** un autre cadre au-dessus : il se re-rattache à la
   cible la plus profonde contenante — UN seul PATCH dans la fenêtre de réservation, refus nommé → toast
   E02 + refreshElements() realigne.

## IMB-4 — Titre caché au repos, révélé au survol et à la sélection (REQ-17)

1. Cadre imbriqué titré, au repos (pointeur ailleurs, non sélectionné) : **titre caché**, rectangle nu
   comme liseré fin — aucun bruit visuel dans une semaine imbriquée.
2. Survol de l'imbriqué OU sélection (clic/Tab focus) : titre AFFICHÉ + léger contour sur le rectangle ;
   double-clic sur l'en-tête visible → édition du titre accessible comme avant (aucun état React, CSS pur
   sur `:hover`/`.selected`). Les cadres de premier niveau gardent leur titre affiché en permanence.

## IMB-5 — Temps réel : la hiérarchie vue sans rechargement (PASS-THROUGH)

1. Second éditeur même board ouvert : poser/imbriquer/détacher un cadre chez l'un se reflète chez
   l'autre **sans refresh** via `resource.changed` du PATCH (relais drag existants pour le portage).
2. Supprimer le grand parent : ses cadres enfants sont libérés SUR le board à leur position, pointeurs
   nettoyés serveur (passe DELETE élargie) — rechargement ×2 identique, aucun crash sur fantômes.

## Résultat attendu récapitulatif (Cadre — imbrication)

| Geste | Attendu |
|---|---|
| Dépôt d'un cadre entièrement dans un autre (clic ou glisser) | Imbrication à toute profondeur — la cible contenante la plus profonde gagne ; chevauchement partiel = superposition sans trace (IMB-1/REQ-15) |
| Rechargement ×2 après imbrication 3 niveaux | Cadres, rattachements et positions restaurés à l'identique via GET elements + DTO (INV-C1) (IMB-1.3) |
| Glisser le parent d'une cascade 3 niveaux | Descendants + cadres imbriqués + membres non verrous suivent en un seul geste ; verrous autrui immobiles + toast nommé par niveau (IMB-2/OKR-2, INV-C2) |
| Cadre imbriqué relâché hors de son parent géométrique | Détachement automatique `frameId` = null — titre redevient visible après rechargement ×2 ; descendants non affectés (IMB-3.1/décision B) |
| Même geste sous Ctrl maintenu | Ni rattachement ni détachement pour CE geste — frameId d'origine intacte, rechargement ×2 identique (REQ-16) (IMB-3.2) |
| Cadre imbriqué au repos / survolé ou sélectionné | Titre caché au repos ; affiché + léger contour au survol et à la sélection ; édition accessible une fois sélectionnée (REQ-17) (IMB-4) |
| PATCH hors UI vers soi-même ou un descendant | 400 nommé « …soi-même…descendants », fantôme/cross-board inchangés — aucune mutation partielle (IMB-1.5/REQ-15 ERROR_CASE) |
| Suppression du cadre parent d'une cascade | Frames enfants libérés sur le board, frameId nettoyé passe élargie — pas de cascade destructive (IMB-5.2) |
| Second éditeur même board sans refresh | Imbrication et portage vus via resource.changed / relais drag existants ; reconnexion → refreshElements() realigne (PASS-THROUGH) (IMB-5.1) |

# Test manuel — UPD-1 et UPD-2 (mises à jour admin, E02)

Preuve manuelle du parcours « sans quitter le board » : icône admin-seule ancrée haut-droite,
panneau d'état de version (git = source de vérité des tags), lancement réel ou échec simulé de
`scripts/update.sh`. Le contrôle serveur est prouvé automatiquement par
`server/tests/update.test.ts` ; ce document couvre le rendu navigateur et le geste sur poste serveur.

## Prérequis

```bash
cd app
npm install
npm run build   # construit la SPA (dist/web)
npm start       # sert API + SPA sur http://localhost:3000
```

Deux comptes : un premier inscrit (bootstrap admin, ex. « alice ») et un second non-admin (« bob »).

## UPD-1 — Panneau : deux états, masquage non-admin, refus API

1. Se connecter en **alice** (admin) sur l'accueil PUIS ouvrir un board : la pastille icône
   « mises à jour » apparaît en haut à droite des DEUX surfaces (surimpression fixed, hors flux) ;
2. Cliquer l'icône → le panneau s'ancre sous elle et vérifie les versions :
   - si aucun tag `vX.Y.Z` n'existe côté origin ou si le dépôt distant ne répond pas, un message
     nommé s'affiche (« Vérification impossible… » ou « Aucune étiquette de version côté dépôt… ») —
     jamais de crash, jamais de fausse « à jour » ;
   - sinon : lignes « Installée » / « Dernière version ». Version plus récente → bouton
     **« Mettre à jour »** ; sinon → « La dernière version est installée. » ;
3. Échap et clic-hors referment le panneau, focus restitué à l'icône — même geste que le panneau émoji ;
4. Se connecter en **bob** (non-admin), accueil puis board : AUCUNE icône « mises à jour » n'est rendue ;
5. Vérification serveur (l'épreuve du contrôle) : dans la console de bob, appeler directement l'API —
   `fetch('/api/admin/update/state').then(r => r.json())` → `{ error: "Réservé aux administrateurs." }`
   avec statut 403 ; même résultat sur POST `/api/admin/update/run`. Aucun effet de bord (pas de spawn).

## UPD-2 — Lancement réel puis échec simulé (poste serveur)

> ⚠️ Ces gestes touchent le checkout et les dépendances du poste serveur (`git fetch --tags`,
> `npm ci`, `npm run build`). À faire sur la machine cible, base sauvegardée de toute façon par le script.

1. **État « disponible »** : côté repo, créer un tag plus récent que celui installé (ou qu'aucun tag
   local n'existe — cas du dépôt actuel) et le pousser : `git tag v9.9.9 && git push origin v9.9.9`.
   Rouvrir le panneau d'alice → « Mise à jour disponible » avec la cible affichée ;
2. **Lancement réel** : cliquer « Mettre à jour ». Le bouton passe en état de progression, les lignes
   `==> …` du script remontent (poll ~1 s) puis le résultat nommé « Mise à jour installée : v9.9.9… »
   s'affiche. Un SECOND clic pendant le run est refusé nommé (« Une mise à jour est déjà en cours. »).
   Vérifier : `ls app/data/backups/` contient la sauvegarde horodatée de `app.db`, et l'app continue
   de répondre PENDANT et APRÈS le build (l'ancien processus sert toujours — aucun restart proposé ici) ;
3. **Échec simulé** : rétablir un tag « plus récent » factice, puis casser volontairement le build
   (ex. ajouter une ligne `export const broken: number = 'x';` dans un fichier serveur TypeScript),
   relancer depuis le panneau → résultat nommé « La mise à jour a échoué — l'installation précédente
   reste intacte » avec la sortie du script affichée pour diagnostic ;
4. Après l'échec : l'application SERVE toujours (rechargement de page, boards ouverts intacts), un
   nouveau run est possible depuis le panneau ; corriger le code cassé avant tout nouvel essai.

# Test manuel — RST-1 à RST-5 (redémarrage planifié averti, E02)

Preuve manuelle du parcours « redémarrage averti » (AD-6) : planification depuis le bloc « Redémarrage »
de la Fenêtre Paramètres admins — immédiat avec compte à rebours de 30 s ou heure exacte — puis
`systemctl --user restart mira.service`. L'avertissement part AVANT l'arrêt sur le canal WS existant
(motif `system.restart_warning`, pas de second bus). Le contrôle serveur est prouvé automatiquement par
`server/tests/restart.test.ts` ; ce document couvre le rendu navigateur, la réception membre et les
gestes sur poste serveur sous unité systemd. Prérequis identiques à UPD-*.

## RST-1 — Fenêtre Paramètres : bloc « Redémarrage » (alice admin)

1. Se connecter en **alice** (premier compte → admin) puis ouvrir les Paramètres : la section
   « Comptes » est complétée par la section sœur « Redémarrage », avec l'indication que le
   redémarrage met en service le nouveau code (décision OQ2→a — autorisé à tout moment, sans exiger
   d'update installé) ;
2. Le bouton « Redémarrer maintenant (30 s) » est actif immédiatement ; le champ heure + bouton
   « Planifier » ne s'activent qu'une fois une date choisie ;
3. Vérification serveur (l'épreuve du contrôle, en **bob** non-admin) : dans la console de bob,
   `fetch('/api/admin/update/restart', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ immediate: true }) }).then(r => r.json())`
   → `{ error: "Réservé aux administrateurs." }` avec statut 403 ; AUCUN compte à rebours n'a été
   annoncé et aucun timer armé (zéro effet de bord — INV-1) ;
4. Corps hors contrat en alice : même fetch avec body `{}` → 400 nommé « Redémarrage invalide… ».

## RST-2 — Redémarrage immédiat sous `mira.service` (poste serveur)

> ⚠️ À faire UNIQUEMENT sur le poste où l'unité utilisateur est installée et chargée :
> `systemctl --user status mira.service` doit montrer « active ». Voir
> `app/scripts/mira.service.example` pour l'installation.

1. Deux onglets membres ouverts sur UN board (alice admin compris — l'avertissement vise tout le
   monde, sans exclusion d'expéditeur) ;
2. Alice déclenche « Redémarrer maintenant (30 s) » → message nommé « Redémarrage planifié… » affiché
   TEL QUEL dans la fenêtre ; sur les DEUX onglets board, la pilule ambre haut-centre affiche le texte
   serveur « Redémarrage du serveur dans 30 secondes… » avec décompte à la seconde (aria-live conservé) ;
3. Au bout de ~30 s le processus se relance via `systemctl --user restart mira.service` : les sockets
   tombent, la reconnexion silencieuse existante reprend et l'app est de retour en ligne — vérifier que
   le NOUVEAU code est actif (ex. affichage d'une version modifiée) ;
4. Vérifier `journalctl --user -u mira.service -n 20` : pas de trace sudo/root, redémarrage utilisateur.

## RST-3 — Heure exacte planifiée (spot manuel)

1. Alice choisit une heure ~2 minutes dans le futur et clique « Planifier » → message nommé «
   Redémarrage planifié pour …T…Z… » affiché tel quel ; AUCUN compte à rebours n'apparaît avant l'échéance ;
2. À l'échéance, la pilule « Redémarrage du serveur en cours… » part sur les boards connectés puis le
   serveur redémarre et revient en ligne (même reprise silencieuse que RST-2) ;
3. Un POST ultérieur remplace simplement le plan précédent (pas de bouton annuler — hors périmètre) :
   re-planifier une autre heure sans attendre l'échéance ne laisse qu'UN seul redémarrage au programme.

## RST-4 — Heure passée refusée nommée

1. Saisir une heure déjà passée dans le champ, OU — plus fiable — POST direct côté serveur :
   `fetch('/api/admin/update/restart', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ at: new Date(Date.now()-60000).toISOString() }) }).then(r => r.json())`
   → 400 nommé « L'heure choisie est déjà passée ou invalide… » ; aucun timer armé, aucune annonce.

## RST-5 — Dev hors systemd : message manuel, serveur stable

1. Sur un poste SANS l'unité chargée (`systemctl --user status mira.service` → introuvable/non chargé) :
   `npm start`, alice déclenche « Redémarrer maintenant » ou une heure exacte future ;
2. Réponse nommée « Hors unité mira.service chargée : redémarrage manuel nécessaire… » affichée TELLE
   QUELLE — AUCUNE commande systemctl n'est émise vers le restart (la détection `show LoadState`
   échoue proprement), AUCUN compte à rebours trompeur n'apparaît sur les boards ;
3. Le serveur continue de servir sans crash (boards, APIs) et un nouveau geste redevient possible —
   l'état est repassable au repos ; redémarrer le processus à la main reste le seul chemin (AD-5).

---

# Test manuel — Lignes des récents : tri, favori, menu ⋮ (S10, ticket story-les-lignes-des-recents)

Comportements purement UI de la vue liste de l'accueil (REQ-26…REQ-33, REQ-36). Les contrats
serveur sont couverts automatiquement par `server/tests/boards.test.ts` (suite S10).
Prérequis : `cd app && npm run build && npm start`, connecté avec au moins 3 tableaux nommés.

## RECENTS-A — Colonnes et tri par en-tête (REQ-26, REQ-27)

1. Accueil → vue liste : chaque ligne porte Nom (+ pastille couleur), Dernière ouverture
   (« Aujourd'hui » / « Hier » / date courte) et Propriétaire (pseudo du créateur) ; les trois
   en-têtes sont présents ;
2. Clic sur « Dernière ouverture » → tri croissant, flèche ▲ ; reclique → ordre inversé ▼ ;
3. Idem sur « Nom » puis « Propriétaire » : premier clic = croissant, second = inversé ;
4. Au chargement (et après recherche), l'ordre de départ reste le serveur — activité décroissante ;
5. Le tri ne touche ni la recherche (Entrée ouvre toujours le premier résultat filtré) ni la vue tuiles.

## RECENTS-B — Contrôles au survol et au focus clavier (REQ-36)

1. Pointeur hors des lignes : étoile et ⋮ invisibles sur chaque ligne ;
2. Survol d'une ligne → étoile + ⋮ apparaissent ; retrait du pointeur → masqués de nouveau ;
   l'étoile d'un board DÉJÀ favori reste affichée en permanence (repère persistant façon Miro) ;
3. Tab depuis la recherche : focus successif lien-nom → étoile → ⋮ de chaque ligne — les contrôles
   se révèlent au focus et le menu s'ouvre/utilise entièrement au clavier (Entrée, flèches non
   requises, Échap ferme).

## RECENTS-C — Menu ⋮ : ordre des cinq entrées, fermetures, focus restitué (REQ-28)

1. Ouvrir ⋮ en fin de ligne → Cinq entrées dans cet ordre FIGÉ : « Ouvrir dans un nouvel onglet ·
   Renommer · Détails du tableau · Copier le lien du tableau · Supprimer » ;
2. Échap → menu fermé ET focus rendu au bouton ⋮ de la même ligne ;
3. Clic-hors (zone claire) → fermeture identique, focus restitué ;
4. « Ouvrir dans un nouvel onglet » ouvre bien `…#/board/<id>` dans un nouvel onglet ;
5. Pas d'entrée « Dupliquer » ni « Partager » au menu (écartées demandeur 2026-12-12) ;
6. ⋮ sur une ligne BAS de page : la place sous le déclencheur étant trop courte, le menu s'ouvre
   VERS LE HAUT et les cinq entrées tiennent entièrement dans la fenêtre (fix demandeur 2026-12-12) ;
   idem en haut de page avec place au-dessus : il reste ouvert vers le bas.

## RECENTS-D — Renommer validé / annulé (REQ-29)

1. ⋮ → « Renommer » : fenêtre « Renommer le tableau », champ focussable avec nom PRÉ-SÉLECTIONNÉ ;
2. Saisir un nouveau nom → « Enregistrer » : fenêtre fermée, nouveau nom affiché sur la ligne ;
   recharger la page (F5) → le nouveau nom est relu du serveur ;
3. Rouvrir Renommer puis « Annuler », ou Échap, ou ✕, ou clic-hors → rien n'est persisté, ancien nom ;
4. Le clic sur une autre zone de la ligne (hors contrôles) ouvre toujours le board — inchangé (story 8).

## RECENTS-E — Détails du tableau + crayon (REQ-30)

1. ⋮ → « Détails du tableau » : Nom (avec crayon ✎), Propriétaire, Date de création,
   Dernière modification ;
2. Clic crayon → édition inline du nom pré-sélectionnée ; Enregistrer abouti → le nouveau nom est
   reflété DANS la fenêtre Détails ouverte et sur la ligne ;
3. Échap / clic-hors / ✕ ferment la fenêtre sans rien persister.

## RECENTS-F — Copier le lien (REQ-31)

1. ⋮ → « Copier le lien du tableau » → toast « Lien copié » en HAUT de fenêtre ;
2. Coller dans un champ : l'URL collée se termine par `#/board/<id>` du board et l'ouvre réellement ;
3. (Simuler un refus presse-papier — ex. DevTools → blocage du presse-papier) → toast d'erreur nommé,
   aucun état visuel modifié.

## RECENTS-G — Suppression confirmée puis annulée (REQ-32, REQ-32 bis)

1. ⋮ sur une ligne → « Supprimer » : fenêtre « Supprimer le tableau ? », nom du board EN GRAS,
   phrase « Cette action est irréversible. », bouton rouge « Supprimer » + « Annuler » ;
2. « Annuler » (ou Échap / ✕ / clic-hors) sur cette ligne puis ouvrir le menu ⋮ d'AUTRE ligne :
   rien n'a été supprimé, la liste des récents est inchangée au rechargement ;
3. Confirmer « Supprimer » → la ligne quitte les récents immédiatement et après F5 ; coller son URL
   (copiée via RECENTS-F avant suppression) dans un onglet → carte « Tableau introuvable. » avec
   retour accueil (REQ-24 — aucune régression S9).

## RECENTS-H — Étoile favori persistée par utilisateur (REQ-33)

1. Bascule ⭐ sur une ligne → étoile pleine ; F5 → l'état rempli/vide est restauré pour CE compte ;
2. Se déconnecter, connecter un second compte : ses lignes portent LEUR propre état d'étoile —
   les favoris du premier compte ne contaminent rien (table board_favorites par utilisateur) ;
3. (Refus réseau simulable via DevTools hors-ligne) bascule → toast d'erreur nommé et l'étoile
   revient à son état précédent (INV-2).

## RECENTS-I — Bascule liste/tuiles inchangée (garde story 8)

1. Basculer liste ↔ tuiles : les tuiles conservent menu vignette ⋮, badges et « Mis à jour » ;
   le mode choisi survit au F5 (localStorage `mira.home.view-mode`) ;
2. Le tableau S10 ne s'affiche qu'en vue LISTE ; la recherche filtre les deux modes comme avant.

---

# Test manuel — Page Favoris : drawer et état vide (S11, ticket story-le-drawer-propose-favoris)

Comportements purement UI de la nouvelle entrée « Favoris » du drawer partagé et de sa page
(REQ-34/REQ-35, plus REQ-27/28/33/36 version Favoris). Les contrats serveur sont inchangés (favori
de S10) et couverts par `server/tests/boards.test.ts`. Prérequis : `cd app && npm run build && npm start`,
connecté avec au moins 3 tableaux nommés.

## FAVORIS-A — Entrée drawer des deux surfaces (REQ-34)

1. Drawer FIXE de l'accueil : « Favoris » apparaît immédiatement APRÈS « Accueil », avant Paramètres /
   Mes tableaux / Rechercher ; icône étoile outline 20 px cohérente avec ses consœurs ;
2. Drawer repliable d'un board ouvert : même position, même rendu ; clic sur « Favoris » → navigation
   vers `#/favorites` ET le panneau se referme (aucun geste supplémentaire) ;
3. Compte non-admin : Paramètres masqué mais « Favoris » reste immédiatement après « Accueil » ;
4. Bouton retour du navigateur et F5 sur `#/favorites` : la page reste la page Favoris (route hash).

## FAVORIS-B — Liste uniquement les favoris, tri par en-tête (REQ-35, REQ-27)

1. Étoiler deux tableaux depuis l'accueil, ouvrir Favoris → le tableau ne liste QUE ces deux lignes ;
   un tableau non favori n'y apparaît jamais ;
2. Colonnes Nom · Dernière ouverture (« Aujourd'hui » / « Hier » / date courte) · Propriétaire ; les
   trois en-têtes trient au clic (premier clic croissant, reclique = inversé), comme les récents S10 ;
3. Pas de colonne « En ligne » ni « Espace », pas de salutation/recherche/tuiles sur cette page
   (périmètre borné par le plan).

## FAVORIS-C — Dé-favoriser depuis la page (REQ-33 Favoris, INV-2)

1. Clic sur l'étoile PLEINE d'une ligne Favoris → la ligne est retirée de la page immédiatement ;
   retour à l'accueil : son étoile y est vide ;
2. F5 sur `#/favorites` : le tableau reste absent (la disparition est confirmée côté serveur) ;
3. Dé-favoriser le DERNIER favori → l'état vide s'affiche sans rechargement ;
4. (Refus réseau simulable via DevTools hors-ligne) bascule → toast d'erreur nommé ET la ligne revient
   à sa place avec son étoile pleine — état visuel précédent restauré au millimètre (INV-2).

## FAVORIS-D — État vide exact sans favori + sélecteur liste/tuiles (REQ-35, renégociation 2026-12-12)

1. Compte sans aucun board favorisé → page Favoris : message EXACT « Vous n'avez pas encore de
   tableaux favoris. » centré ; les EN-TÊTES Nom · Dernière ouverture · Propriétaire restent affichés
   au-dessus (parité capture Miro — demandeur 2026-12-12) ;
2. Sélecteur liste/tuiles en haut à droite : clic → tuiles des favoris (mêmes tuiles que l'accueil,
   menu ⋮ de vignette inclus) ; reclique → liste ; le choix survit au F5 et reste INDÉPENDANT de
   celui des récents (`mira.favorites.view-mode`) ; en tuiles sans favori, seul le message s'affiche ;
3. Pendant le chargement, les skeletons du mode affiché apparaissent (jamais d'écran vide muet).
4. SURVEILLANCE RÉGRESSION accueil : la bascule liste/tuiles des récents et le menu ⋮ de vignette
   des tuiles se comportent exactement comme avant l'extraction BoardTiles (même rendu, mêmes toasts).

## FAVORIS-E — Contrôles au survol/focus ; étoile active hors survol (REQ-36 Favoris)

1. Pointeur sur une ligne Favoris → ⋮ apparaît en fin de ligne, retrait → masqué ;
2. Ligne favorisée SANS survol : l'étoile pleine reste TOUJOURS visible (décision demandeur
   2026-12-12 — identique à l'accueil, `.is-on` de S10 validé tel quel) ;
3. Tab clavier sur la page : les contrôles se révèlent au focus ; menu ⋮ = mêmes cinq entrées que
   les récents (nouvel onglet · Renommer · Détails · Copier le lien · Supprimer), Échap/clic-hors
   ferment avec focus restitué au bouton ⋮ de la ligne.

## Résultat attendu récapitulatif (S11)

Entrée « Favoris » stable après « Accueil » sur les deux surfaces ; page `#/favorites` limitée aux
favoris avec tri, dé-favorisation immédiate et confirmée par rechargement, en-têtes toujours visibles,
sélecteur liste/tuiles propre à la page, état vide mot pour mot ; zéro changement serveur ni retour
sur `BoardsTable`.

---

# Test manuel — Panneau latéral : en-tête Miro et recherche intégrée (renégociations demandeur 2026-12-12)

Prérequis : `cd app && npm run build`, connecté avec au moins 3 tableaux nommés différemment.

## DRAWER-A — En-tête façon Miro

1. Marque « Mira » en GROS (jeton --font-size-brand, encre pleine) à gauche du header ;
2. Bouton « + » charbon CARRÉ aux bords arrondis (radius-lg, 36 px), plus un cercle — clic = crée
   « Tableau sans titre » comme avant.

## DRAWER-B — « Rechercher » ouvre la recherche DANS le panneau (deux surfaces)

1. Clic sur « Rechercher » : UN champ « Saisir un titre ou thème » se déplie sous les entrées du
   panneau, déjà focussé ; la liste « Récents » affiche tous les tableaux (pastille + nom) ;
2. Depuis un BOARD (drawer repliable ☰) pareil rendu — le panneau ne se referme PAS en dépliant
   (contrairement aux autres entrées qui naviguent) ;
3. Saisie d'un sous-titre : la liste se restreint aux titres correspondants ; sans correspondance →
   « Aucun tableau ne correspond à « … » » ; vidage du champ → les Récents reviennent ;
4. Clic sur un résultat : le board s'ouvre (drawer refermé en mode repliable, navigation normale) ;
5. Dans le drawer d'un board, refermer (Échap/clic-hors) puis rouvrir : le champ est replié,
   comme au premier affichage ;
6. SURVEILLANCE RÉGRESSION : l'accueil garde son propre champ recherche centré et le raccourci « / »
   qui le focuse inchangés (REQ-19) — seule la NAVIGATION du drawer a changé ; en cas d'échec réseau
   au dépliage, un message nommé s'affiche dans le panneau (jamais muet).
