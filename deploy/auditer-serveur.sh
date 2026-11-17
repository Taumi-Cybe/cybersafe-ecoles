#!/usr/bin/env bash
# Audit de sécurité du serveur qui héberge CyberSafe Écoles (Debian / Ubuntu + Docker Compose).
# LECTURE SEULE : ce script ne modifie rien. À lancer sur le serveur, en root :
#   sudo bash deploy/auditer-serveur.sh votre-domaine.fr
# Résultat : ✔ conforme, ✘ à corriger (avec la commande ou le réglage à appliquer), • information.
set -uo pipefail

DOMAIN="${1:-${DOMAIN:-}}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OK=0; KO=0
ok()   { printf '  \033[32m✔\033[0m %s\n' "$1"; OK=$((OK + 1)); }
ko()   { printf '  \033[31m✘\033[0m %s\n      → %s\n' "$1" "$2"; KO=$((KO + 1)); }
info() { printf '  • %s\n' "$1"; }
has()  { command -v "$1" >/dev/null 2>&1; }
section() { printf '\n\033[1m%s\033[0m\n' "$1"; }

[ "$(id -u)" -eq 0 ] || { echo "Lancez ce script en root (sudo)."; exit 1; }

section "Système"
. /etc/os-release 2>/dev/null && info "Système : ${PRETTY_NAME:-inconnu}, noyau $(uname -r)"
if has apt-get; then
  n=$(apt-get -s -o Debug::NoLocking=1 upgrade 2>/dev/null | grep -c '^Inst .*securi' || true)
  [ "${n:-0}" -eq 0 ] && ok "Aucune mise à jour de sécurité en attente" || ko "$n mise(s) à jour de sécurité en attente" "apt update && apt upgrade"
  dpkg -s unattended-upgrades >/dev/null 2>&1 && ok "Mises à jour de sécurité automatiques installées" || ko "Mises à jour automatiques absentes" "apt install unattended-upgrades && dpkg-reconfigure -plow unattended-upgrades"
fi
[ -f /var/run/reboot-required ] && ko "Redémarrage nécessaire (noyau mis à jour)" "planifiez un redémarrage : reboot" || ok "Aucun redémarrage en attente"
t=$(timedatectl show -p NTPSynchronized --value 2>/dev/null || echo "?")
[ "$t" = "yes" ] && ok "Horloge synchronisée (indispensable pour la double authentification et les journaux)" || ko "Horloge non synchronisée" "timedatectl set-ntp true"

section "Accès SSH"
if has sshd; then
  S="$(sshd -T 2>/dev/null)"
  v() { echo "$S" | awk -v k="$1" '$1==k{print $2; exit}'; }
  [ "$(v permitrootlogin)" = "no" ] && ok "Connexion root directe interdite" || ko "Connexion root autorisée ($(v permitrootlogin))" "PermitRootLogin no (bash deploy/durcir-serveur.sh)"
  [ "$(v passwordauthentication)" = "no" ] && ok "Connexion par mot de passe désactivée (clés uniquement)" || ko "Connexion SSH par mot de passe autorisée" "PasswordAuthentication no, après avoir installé votre clé SSH"
  [ "$(v kbdinteractiveauthentication)" != "yes" ] && ok "Authentification interactive désactivée" || ko "KbdInteractiveAuthentication activée" "KbdInteractiveAuthentication no"
  m=$(v maxauthtries); [ "${m:-6}" -le 4 ] && ok "Tentatives SSH limitées ($m)" || ko "MaxAuthTries = ${m:-6}" "MaxAuthTries 3"
  [ "$(v x11forwarding)" = "no" ] && ok "Redirection X11 désactivée" || ko "X11Forwarding activé" "X11Forwarding no"
  info "Port SSH : $(v port)"
else info "sshd introuvable"; fi
if systemctl is-active --quiet fail2ban 2>/dev/null; then ok "fail2ban actif (bannit les attaques par force brute SSH)"; else ko "fail2ban inactif" "apt install fail2ban (bash deploy/durcir-serveur.sh)"; fi

section "Pare-feu et ports ouverts"
if has ufw && ufw status 2>/dev/null | grep -q "Status: active"; then ok "Pare-feu UFW actif"; ufw status | sed -n '5,20p' | sed 's/^/      /'
elif has nft && nft list ruleset 2>/dev/null | grep -q 'policy drop'; then ok "Pare-feu nftables actif (politique drop)"
else ko "Aucun pare-feu actif" "bash deploy/durcir-serveur.sh (UFW : seuls 22, 80, 443 ouverts)"; fi
if has ss; then
  ports=$(ss -Htlnu 2>/dev/null | awk '{print $5}' | grep -vE '^(127\.|\[::1\]|::1)' | sed -E 's/.*:([0-9]+)$/\1/' | sort -un | tr '\n' ' ')
  info "Ports en écoute sur l'extérieur : ${ports:-aucun}"
  extra=$(echo " $ports " | tr ' ' '\n' | grep -vE '^(|22|80|443)$' | tr '\n' ' ')
  [ -z "${extra// /}" ] && ok "Seuls SSH, HTTP et HTTPS sont exposés" || ko "Ports inattendus exposés : $extra" "fermez-les ou limitez-les (base de données, Docker, panneau d'administration ne doivent jamais être publics)"
fi
if ss -Htln 2>/dev/null | grep -qE ':(2375|2376)\s'; then ko "API Docker exposée sur le réseau (2375/2376)" "retirez -H tcp:// de la configuration de dockerd : c'est un accès root à distance"; else ok "API Docker non exposée sur le réseau"; fi

section "Docker"
if has docker; then
  for c in $(docker ps --format '{{.Names}}'); do
    i=$(docker inspect "$c" --format '{{.HostConfig.Privileged}}|{{.HostConfig.ReadonlyRootfs}}|{{.HostConfig.CapDrop}}|{{.HostConfig.SecurityOpt}}|{{.Config.User}}|{{range .Mounts}}{{.Source}} {{end}}')
    IFS='|' read -r priv ro capdrop secopt user mounts <<<"$i"
    msg=""
    [ "$priv" = "true" ] && msg+=" privilégié;"
    [ "$ro" != "true" ] && msg+=" système de fichiers modifiable;"
    echo "$capdrop" | grep -qi all || msg+=" capacités noyau non retirées;"
    echo "$secopt" | grep -q no-new-privileges || msg+=" no-new-privileges absent;"
    echo "$mounts" | grep -q docker.sock && msg+=" socket Docker monté (accès root à l'hôte);"
    if [ -z "$msg" ]; then ok "Conteneur $c durci (lecture seule, sans privilèges${user:+, utilisateur $user})"; else ko "Conteneur $c :$msg" "utilisez docker-compose.prod.yml du dépôt (read_only, cap_drop, no-new-privileges)"; fi
  done
  [ -f /etc/docker/daemon.json ] && grep -q '"no-new-privileges": *true' /etc/docker/daemon.json && ok "Docker : no-new-privileges par défaut" || ko "Docker : no-new-privileges non imposé par défaut" "bash deploy/durcir-serveur.sh (daemon.json)"
else info "Docker absent"; fi

section "Secrets et données"
if [ -f "$DIR/.env" ]; then
  p=$(stat -c '%a' "$DIR/.env"); [ "$p" = "600" ] || [ "$p" = "400" ] && ok ".env lisible par son seul propriétaire ($p)" || ko ".env trop ouvert ($p)" "chmod 600 $DIR/.env"
  for k in JWT_SECRET FILES_KEY OWNER_TOKEN APP_URL; do grep -qE "^$k=.+" "$DIR/.env" && ok "$k renseignée" || ko "$k absente de .env" "voir docs/DEPLOY.md et docs/securite.md"; done
  grep -qE '^FILES_KEY=[0-9a-fA-F]{64}$' "$DIR/.env" || ko "FILES_KEY invalide" "openssl rand -hex 32 (et gardez une copie hors du serveur)"
  [ -d "$DIR/.git" ] && git -C "$DIR" ls-files --error-unmatch .env >/dev/null 2>&1 && ko ".env est suivi par Git !" "git rm --cached .env, puis changez TOUS les secrets"
else info ".env introuvable dans $DIR (déploiement hors Docker Compose ?)"; fi
if has docker; then
  app=$(docker ps --format '{{.Names}}' | grep -m1 -E 'app' || true)
  if [ -n "$app" ]; then
    last=$(docker exec "$app" node -e "const fs=require('fs');const d='/data/backups';try{const f=fs.readdirSync(d).filter(x=>/\.db(\.enc)?$/.test(x)).sort();console.log(f.at(-1)||'')}catch{console.log('')}" 2>/dev/null)
    if [ -n "$last" ]; then ok "Dernière sauvegarde : $last"; echo "$last" | grep -q '\.enc$' && ok "Sauvegardes chiffrées" || ko "Sauvegardes non chiffrées" "définissez FILES_KEY puis redémarrez"; else ko "Aucune sauvegarde trouvée dans /data/backups" "vérifiez les journaux de l'application"; fi
    info "Pensez à copier chaque jour les sauvegardes HORS du serveur (stockage objet, autre région)."
  fi
fi
df -P / | awk 'NR==2{u=$5+0; if (u<85) print "  \033[32m✔\033[0m Espace disque : " $5 " utilisé"; else print "  \033[31m✘\033[0m Espace disque presque plein : " $5}'

section "Site public"
if [ -n "$DOMAIN" ] && has curl; then
  h=$(curl -sSI --max-time 10 "https://$DOMAIN/" 2>/dev/null)
  [ -n "$h" ] && ok "https://$DOMAIN répond" || ko "https://$DOMAIN ne répond pas" "vérifiez DNS, Caddy et le pare-feu"
  for x in strict-transport-security content-security-policy x-frame-options x-content-type-options referrer-policy; do echo "$h" | grep -qi "^$x:" && ok "En-tête $x présent" || ko "En-tête $x absent" "le trafic passe-t-il bien par l'application ?"; done
  echo "$h" | grep -qiE '^(server|x-powered-by|via):' && ko "Le serveur révèle son logiciel ($(echo "$h" | grep -iE '^(server|x-powered-by|via):' | tr -d '\r' | head -1))" "utilisez deploy/Caddyfile du dépôt" || ok "Logiciel serveur non divulgué"
  r=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://$DOMAIN/") ; [ "$r" = "308" ] || [ "$r" = "301" ] && ok "HTTP redirigé vers HTTPS ($r)" || ko "HTTP non redirigé ($r)" "Caddy le fait automatiquement"
  if has openssl; then
    for v in tls1 tls1_1; do
      out=$(echo | timeout 8 openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" -"$v" 2>&1)
      if echo "$out" | grep -qE 'Protocol *: TLSv1(\.1)?$' && ! echo "$out" | grep -q 'Cipher is (NONE)'; then ko "$v accepté (obsolète)" "TLS 1.2 minimum"; else ok "$v refusé"; fi
    done
    end=$(echo | timeout 8 openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
    [ -n "$end" ] && { d=$(( ($(date -d "$end" +%s) - $(date +%s)) / 86400 )); [ "$d" -gt 14 ] && ok "Certificat valide encore $d jours" || ko "Certificat expire dans $d jours" "vérifiez le renouvellement automatique de Caddy"; }
  fi
  for p in /.env /.git/config /data.db /backups/ /api/owner/stats; do
    c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "https://$DOMAIN$p"); [ "$c" = "200" ] && ko "https://$DOMAIN$p accessible !" "à bloquer immédiatement" || ok "$p non accessible ($c)"
  done
  st=$(curl -s --max-time 10 "https://$DOMAIN/.well-known/security.txt"); echo "$st" | grep -q '^Contact:' && ok "security.txt publié" || ko "security.txt sans contact" "renseignez SECURITY_EMAIL ou CONTACT_EMAIL"
else info "Indiquez votre domaine pour tester le site public : sudo bash deploy/auditer-serveur.sh votre-domaine.fr"; fi

if has lynis; then section "Lynis (audit système complet)"; lynis audit system --quick --no-colors 2>/dev/null | grep -E 'Hardening index|Warnings \(' | sed 's/^/  /'; else info "Pour un audit système complet : apt install lynis && lynis audit system"; fi

printf '\n\033[1mRésultat : %d point(s) conforme(s), %d à corriger.\033[0m\n' "$OK" "$KO"
[ "$KO" -eq 0 ]
