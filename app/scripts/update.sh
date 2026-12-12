#!/usr/bin/env bash
# E02 «Détecter, télécharger et installer une mise à jour» — AD-4 : script atomique lancé en
# sous-processus par l'API admin (server/update-routes.ts). Sortie ≠ 0 à N'IMPORTE QUELLE étape =
# l'ancienne version reste intacte ; le processus serveur déjà chargé en mémoire continue de servir.
# Aucune hypothèse systemd ici (AD-5 = périmètre story 2.2) : le script ne présume pas d'unité.
set -euo pipefail

TAG="${1:-}"
if [ -z "$TAG" ]; then
  echo "Usage: update.sh <vX.Y.Z>" >&2
  exit 2
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"        # …/app — WorkingDirectory du serveur et des npm scripts.
REPO_ROOT="$(cd "$APP_DIR/.." && pwd)"         # racine git (au-dessus de app/) — AD-3 : les tags git sont la source de vérité.
DATA_DIR="$APP_DIR/data"
DB_FILE="$DATA_DIR/app.db"
BACKUP_DIR="$DATA_DIR/backups"
BACKUP_KEEP=5                                  # rotation des 5 dernières sauvegardes (AD-4).

echo "==> Mise à jour demandée vers $TAG"

# ---- 1) Backup horodaté de data/app.db + rotation --------------------------------------------
if [ -f "$DB_FILE" ]; then
  STAMP="$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$BACKUP_DIR"
  cp "$DB_FILE" "$BACKUP_DIR/app-$STAMP.db"
  echo "==> Sauvegarde de la base : data/backups/app-$STAMP.db"
  # Rotation : on garde les $BACKUP_KEEP plus récentes, le reste est purgé.
  ls -1t "$BACKUP_DIR"/app-*.db 2>/dev/null | tail -n +$((BACKUP_KEEP + 1)) | while read -r OLD; do rm -f -- "$OLD"; done
else
  echo "==> Aucune base $DB_FILE à sauvegarder — étape ignorée."
fi

# Révision servie avant la bascule : filet de restauration si une étape POST-checkout échoue — sinon
# le working tree resterait sur la version cassée alors que « l'installation précédente reste intacte ».
PREV_REF="$(git -C "$REPO_ROOT" rev-parse HEAD)"
restore_previous() {
  echo "==> Échec après checkout — retour à la version précédente ($PREV_REF)…" >&2
  git -C "$REPO_ROOT" checkout --quiet "$PREV_REF" || echo "ATTENTION : impossible de restaurer $PREV_REF — vérification manuelle requise." >&2
}

# ---- 2) Tags git : fetch puis checkout du tag demandé ----------------------------------------
echo "==> Récupération des étiquettes (git fetch --tags origin)…"
git -C "$REPO_ROOT" fetch --tags origin
echo "==> Bascule vers $TAG…"
git -C "$REPO_ROOT" checkout "$TAG"

# ---- 3) Dépendances et build — tout échec ici APRÈS un checkout réussi restaure la version précédente.
cd "$APP_DIR"
echo "==> Installation des dépendances (npm ci)…"
if ! npm ci; then
  restore_previous
  exit 1
fi
echo "==> Construction de l'application (npm run build)…"
if ! npm run build; then
  restore_previous
  exit 1
fi

echo "==> Mise à jour installée : $TAG."
echo "==> L'ancien processus continue de servir ; le nouveau code sera actif après redémarrage du serveur."