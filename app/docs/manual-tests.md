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

## PAN-1 — Déplacement du canvas

1. Cliquer-glisser n'importe où sur le fond du canvas (à la souris comme au trackpad) :
   le plan se déplace latéralement et verticalement sans borne ;
   - curseur `grab` au repos, `grabbing` pendant le glisser ;
2. Trackpad : pincement à deux doigts = zoom (événement molette avec modificateur) ;
   le glisser fait au trackpad déplace le canvas comme décrit ci-dessus.

> Note E01 : ZOM-1 impose molette = zoom ; le défilement continu n'est donc pas un geste de pan.
> Un mode « défilement deux doigts = pan » type Figma n'est pas livré en E01 ; à renégocier
> avec le demandeur si ce geste devient nécessaire.

## Fluidité (rendu GPU, pas de re-layout)

1. Dans les outils de développement → onglet Performance / Rendering, activer « Paint flashing » ou observer le layout :
   - pendant zoom/pan, aucun **reflow** du document : seuls la transformation (`transform` + `will-change: transform`) et la peinture du fond pointillé sont mises à jour ;
2. Le zoom reste fluide (aucun saccadement lié au re-layout) aux bornes 25 % et 400 %.

## Résultat attendu récapitulatif

| Geste | Attendu |
|---|---|
| Molette sur canvas | Zoom centré pointeur, clamp silencieux à 25 % / 400 % (ZOM-1) |
| Glisser-déposer fond | Pan libre latéral/vertical, curseur approprié (PAN-1) |
| Trackpad | Glisser pointeur = pan, pincement = zoom |
| Rendu | Transformation GPU uniquement — pas de re-layout pendant la navigation |

---

# Test manuel — édition riche (E02 : TXT-1, SHP-1, IMG-1, LCK-1, INV-2, ELN-1)

Les comportements d'API sont couverts automatiquement par
`server/tests/elements.test.ts` ; ce document couvre les gestes réels dans un navigateur —
c'est la preuve OKR-2 (bande Passable) : **recopier une semaine réelle à l'identique**.

## Prérequis

```bash
cd app && npm install && npm run build && npm start   # http://localhost:3000
# Optionnel pour la recherche d'images (sinon le panneau affiche un message clair) :
export PIXABAY_API_KEY=...   # clé gratuite https://pixabay.com/api/docs/
```

## TXT-1 — texte enrichi posé et édité

1. Bouton « T Texte » puis clic sur le canvas → curseur dans une saisie vide ;
   taper du texte, cliquer ailleurs : il est persisté. (Double-clic direct sur le fond = même geste.)
2. Sélectionner le texte, changer de couleur dans la palette de la barre d'actions → appliqué aussitôt.
3. Double-clic sur un texte libre → saisie directe ; vider complètement puis cliquer ailleurs
   → **l'élément disparaît** (saisie vide = rien de fantôme créé).

## SHP-1 — formes posées

1. Bouton ▭ / ◯ / ◇ puis clic sur le canvas → forme aux tailles par défaut, au point cliqué ;
2. Zoomer à 400 % puis reposer une forme : elle tombe exactement sous le curseur ;
   zoomer à 25 % et déplacer le board : position conservée (coordonnées monde).

## IMG-1 — image via recherche d'images

1. « 🖼 Image » ouvre le panneau → saisir une requête, « Rechercher » → grille de vignettes ;
2. Cliquer une vignette → l'image est posée au centre du board visible (jitter anti-empilement).
   L'octet est téléchargé côté serveur au posage et servi en local sous `/assets/images/` :
   recharger le board **le lendemain** affiche toujours l'image (URLs Pixabay éphémères 24 h) ;
3. Sans `PIXABAY_API_KEY` : message clair « recherche non configurée », board inchangé ;
   couper le réseau pendant une recherche → message d'erreur dans le panneau, rien sur le board.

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
