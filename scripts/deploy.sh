#!/usr/bin/env bash
# Met le serveur à jour avec la dernière version de la branche main (lancé par GitHub Actions ou à la main).
#   ./scripts/deploy.sh          → mise à jour si une nouvelle version existe
#   FORCE=1 ./scripts/deploy.sh  → reconstruit même sans changement
# Étapes : sauvegarde de la base, récupération du code, reconstruction, contrôle de santé,
# et retour automatique à la version précédente si le contrôle échoue.
set -euo pipefail
cd "$(dirname "$0")/.."
COMPOSE="docker compose -f ${DEPLOY_COMPOSE_FILE:-docker-compose.prod.yml}"
say() { printf '\n▶ %s\n' "$*"; }

[ -f .env ] || { echo "Fichier .env introuvable dans $(pwd) : voir DEPLOY.md." >&2; exit 1; }
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Des fichiers suivis ont été modifiés directement sur le serveur : mise à jour annulée pour ne rien écraser." >&2
  git status --short --untracked-files=no >&2; exit 1
fi

PREV=$(git rev-parse HEAD)
say "Récupération de la dernière version"
git fetch --quiet origin main
git merge --ff-only --quiet origin/main
NEW=$(git rev-parse HEAD)
if [ "$PREV" = "$NEW" ] && [ "${FORCE:-0}" != 1 ]; then echo "Déjà à jour (${NEW:0:7})."; exit 0; fi
echo "${PREV:0:7} → ${NEW:0:7}"

healthy() {
  for _ in $(seq 1 30); do
    if $COMPOSE exec -T app node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then return 0; fi
    sleep 2
  done
  return 1
}

# Sauvegarde de la base juste avant la mise à jour (les 3 dernières sont gardées dans /data/backups).
if $COMPOSE ps --status running --services 2>/dev/null | grep -qx app; then
  say "Sauvegarde de la base"
  $COMPOSE exec -T app node -e "
    const fs=require('fs'),path=require('path'),{DatabaseSync}=require('node:sqlite');
    const f=process.env.DB_FILE||'/data/data.db',dir=path.join(path.dirname(f),'backups');fs.mkdirSync(dir,{recursive:true});
    const t=path.join(dir,'avant-maj-'+new Date().toISOString().replace(/[:.]/g,'-')+'.db');
    new DatabaseSync(f).exec(\"VACUUM INTO '\"+t.replace(/'/g,\"''\")+\"'\");
    fs.readdirSync(dir).filter(x=>x.startsWith('avant-maj-')).sort().slice(0,-3).forEach(x=>fs.unlinkSync(path.join(dir,x)));
    console.log('Sauvegarde : '+t);" 2>/dev/null || echo "(sauvegarde impossible, on continue : les sauvegardes quotidiennes restent disponibles)"
fi

say "Reconstruction et redémarrage"
$COMPOSE up -d --build

say "Contrôle de santé"
if healthy; then
  docker image prune -f >/dev/null 2>&1 || true
  echo "✔ Version ${NEW:0:7} en ligne."
else
  echo "✘ La nouvelle version ne répond pas : retour à ${PREV:0:7}." >&2
  $COMPOSE logs --tail 40 app >&2 || true
  git reset --hard --quiet "$PREV"
  $COMPOSE up -d --build
  healthy && echo "Version précédente rétablie." >&2
  exit 1
fi
