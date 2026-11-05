#!/usr/bin/env bash
# Durcissement du serveur (Debian 12+ / Ubuntu 22.04+) qui héberge CyberSafe Écoles avec Docker Compose.
#   sudo bash deploy/durcir-serveur.sh              → affiche ce qui serait fait (aucune modification)
#   sudo bash deploy/durcir-serveur.sh --appliquer  → applique
# Sécurité anti-blocage : la connexion SSH par mot de passe n'est coupée QUE si un utilisateur non root possède
# déjà une clé SSH autorisée. Gardez une session SSH ouverte pendant l'opération et testez une nouvelle connexion.
set -euo pipefail

APPLY=0; [ "${1:-}" = "--appliquer" ] && APPLY=1
[ "$(id -u)" -eq 0 ] || { echo "Lancez ce script en root (sudo)."; exit 1; }
command -v apt-get >/dev/null || { echo "Script prévu pour Debian / Ubuntu."; exit 1; }
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
step() { printf '\n\033[1m%s\033[0m\n' "$1"; }
run()  { if [ "$APPLY" -eq 1 ]; then echo "  + $*"; "$@"; else echo "  (à faire) $*"; fi; }
write() { # write <fichier> : contenu sur l'entrée standard
  local f="$1" c; c="$(cat)"
  if [ "$APPLY" -eq 1 ]; then [ -f "$f" ] && cp -a "$f" "$f.avant-durcissement.$(date +%s)"; printf '%s\n' "$c" > "$f"; echo "  + écrit $f";
  else echo "  (à faire) écrire $f :"; printf '%s\n' "$c" | sed 's/^/      /'; fi
}

step "1. Mises à jour (et mises à jour de sécurité automatiques)"
run apt-get update -q
run env DEBIAN_FRONTEND=noninteractive apt-get -y -q upgrade
run env DEBIAN_FRONTEND=noninteractive apt-get -y -q install unattended-upgrades fail2ban ufw
write /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
run timedatectl set-ntp true

step "2. SSH"
KEYUSER=""
while IFS=: read -r u _ uid _ _ home _; do
  [ "$uid" -ge 1000 ] && [ "$uid" -lt 65000 ] && [ -s "$home/.ssh/authorized_keys" ] && { KEYUSER="$u"; break; }
done < /etc/passwd
if [ -z "$KEYUSER" ]; then
  echo "  ⚠ Aucun utilisateur non root n'a de clé SSH : la connexion par mot de passe est CONSERVÉE pour ne pas vous bloquer."
  echo "    Créez-en un :  adduser admin && usermod -aG sudo admin && ssh-copy-id admin@ce-serveur  (depuis votre poste), puis relancez."
  echo "    La connexion root est elle aussi CONSERVÉE (sinon vous risqueriez de perdre l'accès au serveur)."
  PASSAUTH="yes"; ROOTLOGIN="# PermitRootLogin inchangé : créez d'abord un utilisateur avec une clé SSH"
else echo "  Utilisateur avec clé SSH : $KEYUSER"; PASSAUTH="no"; ROOTLOGIN="PermitRootLogin no"; fi
write /etc/ssh/sshd_config.d/90-cybersafe.conf <<EOF
# Durcissement CyberSafe Écoles
$ROOTLOGIN
PasswordAuthentication $PASSAUTH
KbdInteractiveAuthentication no
PermitEmptyPasswords no
MaxAuthTries 3
LoginGraceTime 30
X11Forwarding no
AllowAgentForwarding no
AllowTcpForwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
EOF
if [ "$APPLY" -eq 1 ]; then
  if sshd -t; then systemctl reload ssh 2>/dev/null || systemctl reload sshd; echo "  + SSH rechargé (testez une NOUVELLE connexion avant de fermer celle-ci)";
  else echo "  ✘ configuration SSH invalide : fichier retiré"; rm -f /etc/ssh/sshd_config.d/90-cybersafe.conf; fi
fi
write /etc/fail2ban/jail.d/cybersafe.local <<'EOF'
[sshd]
enabled = true
maxretry = 5
findtime = 10m
bantime = 1h
EOF
run systemctl enable --now fail2ban

step "3. Pare-feu : seuls SSH, HTTP et HTTPS"
SSHPORT=$(sshd -T 2>/dev/null | awk '$1=="port"{print $2; exit}'); SSHPORT=${SSHPORT:-22}
run ufw default deny incoming
run ufw default allow outgoing
run ufw limit "$SSHPORT/tcp"
run ufw allow 80/tcp
run ufw allow 443/tcp
run ufw allow 443/udp
run ufw --force enable
echo "  Remarque : Docker contourne UFW pour les ports qu'il publie. docker-compose.prod.yml ne publie que 80 et 443"
echo "  (Caddy) ; ne publiez jamais le port de l'application ou d'une base de données."

step "4. Docker : options de sécurité par défaut"
if [ -f /etc/docker/daemon.json ] && [ -s /etc/docker/daemon.json ]; then
  echo "  /etc/docker/daemon.json existe déjà : vérifiez qu'il contient \"no-new-privileges\": true, \"live-restore\": true,"
  echo "  \"userland-proxy\": false et une rotation des journaux (log-opts max-size)."
else
  run mkdir -p /etc/docker
  write /etc/docker/daemon.json <<'EOF'
{
  "no-new-privileges": true,
  "live-restore": true,
  "userland-proxy": false,
  "icc": false,
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "5" }
}
EOF
  run systemctl restart docker
fi

step "5. Noyau et réseau"
write /etc/sysctl.d/90-cybersafe.conf <<'EOF'
kernel.kptr_restrict = 2
kernel.dmesg_restrict = 1
kernel.unprivileged_bpf_disabled = 1
net.ipv4.tcp_syncookies = 1
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.default.rp_filter = 1
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv4.icmp_echo_ignore_broadcasts = 1
fs.protected_hardlinks = 1
fs.protected_symlinks = 1
fs.suid_dumpable = 0
EOF
run sysctl --system -q

step "6. Secrets de l'application"
if [ -f "$DIR/.env" ]; then run chmod 600 "$DIR/.env"; else echo "  $DIR/.env introuvable : rien à faire."; fi

if [ "$APPLY" -eq 1 ]; then printf '\n\033[32mDurcissement appliqué.\033[0m Contrôlez avec : sudo bash deploy/auditer-serveur.sh votre-domaine.fr\n'
else printf '\nAucune modification faite. Pour appliquer : sudo bash deploy/durcir-serveur.sh --appliquer\n'; fi
