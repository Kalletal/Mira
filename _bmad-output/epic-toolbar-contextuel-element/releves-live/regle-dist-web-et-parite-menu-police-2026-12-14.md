# Règle « rebuild dist » + métrique de parité du menu Police (2026-12-14)

## 1. RÈGLE OBLIGATOIRE — localhost:3000 sert `app/dist/web/` pré-buildé

Le serveur (`node --import tsx server/index.ts`) sert les fichiers statiques depuis
**`app/dist/web/`** (`index.html`, `app.css`, `app.js`). Il n'y a **aucun HMR** : le process lit le
disque à chaque requête, mais ce qu'il lit c'est le build. Donc :

> **TOUT changement UI (TSX/CSS/assets) doit être suivi de `cd app && npm run build` avant toute
> vérification visuelle — sinon l'écran affiche l'ANCIEN bundle.** Le serveur n'a PAS besoin d'être
> redémarré après un rebuild.

C'est cette règle qui explique plusieurs allers-retours « ce n'est pas encore bon » : les corrections
étaient committées mais jamais buildées au moment de la capture. La spec Playwright (`webServer` de
la config) recompile dist à chaque run — seul le navigateur réel est piégé par un dist périmé.

## 2. Méthode de mesure « parité Miro » (vérifiée, réutilisable)

1. Capture d'écran Miro → `screenshot` computer-use-linux, sauvegarder le fichier, mesurer avec
   Pillow (pas numpy) : bounding box de la carte blanche, profil rangée par rangée pour les rayons,
   bbox des glyphes au seuil de luminance.
2. Échelle : dans `miro-aa-menu.png` (1920×1006), la barre contextuelle fait H=29 px et les contrôles
   Mira font 28 px CSS → **k≈1**, les mesures capture se portent directement en px CSS.
3. Vérification Mira SANS navigateur : spec Playwright temporaire (`boundingBox()` du popover +
   `popover.screenshot()`) — géométrie exacte, pas de conflit souris utilisateur.

## 3. Métrique retenue — menu Police (commit « fix(toolbar) parité pixel » 2026-12-14)

| Mesure | Miro (miro-aa-menu.png) | Mira après correction |
|---|---|---|
| Carte | capsule unique W=29 × H=62, rayon extrémités = W/2 | 30×30 + padding 1px → 32×64 (bordure pilule), radius-full ✓ |
| Rangées | 2 entrées empilées « Aa », pitch ≈31 px, SANS filet | 2×(30×30), gap 0 ✓ |
| Échantillons | sans-serif EN HAUT, manuscrite (Caveat) en bas, L≈15 px centrés | itération sur `FONT_BAR_MENU_IDS` (le catalogue alpha mettait Caveat 1ᵉʳ — corrigé) ✓ |
| Actif | AUCUN marqueur visible dans la capture | anneau bleu supprimé ; état via aria-label/title uniquement |

Encre : cœur de glyphe Miro ≈ rgb(63,62,57), Mira ≈ rgb(26,27,30) — écart d'anti-aliasing/épaisseur
de trait à 14 px ; décision : garder l'encre (grisâter fausserait les rendus plus grands).