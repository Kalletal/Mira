# Visuels OpenMoji embarqués

Jeu officiel **OpenMoji** (couleur, SVG) — épinglé à la release GitHub `17.0.0` de
[hfg-gmuend/openmoji](https://github.com/hfg-gmuend/openmoji). Produit UNIQUEMENT par :

```bash
cd app && node scripts/fetch-openmoji.mjs
```

- `emoji/` — les 4 495 visuels SVG couleur servis same-origin sous `/openmoji/emoji/…` ;
- `index.json` — index FR/EN de recherche ({ id, fichier, nom anglais, mots-clés EN, libellé + tags FR })
  généré depuis les métadonnées officielles OpenMoji + traductions françaises épinglées
  (emojibase-data@18.0.0, sources CLDR). Copie embarquée au bundle par `EmojiPanel.tsx` — la grille et
  la recherche n'émettent AUCUNE requête externe ;
- les trois téléchargements sont contrôlés par SHA-256 (voir le script) : contenu reproductible.

## Licence & attribution

All emojis designed by [OpenMoji](https://openmoji.org/) — the open-source emoji and icon project.
License: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Le crédit « OpenMoji — CC BY-SA 4.0 » est affiché dans le menu compte de l'application (NavDrawer, REQ-14).
