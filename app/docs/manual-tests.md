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