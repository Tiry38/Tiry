#!/usr/bin/env bash
# Velocenter-Runner – Teil 2 (läuft als root im Linux-Unterbau WSL, gestartet von runner-einrichten.ps1).
# Richtet je Repo einen GitHub-Actions-Runner als Hintergrund-Dienst ein (Label „velocenter“, niedrige Priorität).
# Erwartet: VC_NAME (Rechnername) und VC_TOKENS („repo:anzahl=token …“, Registrierungs-Tokens, 1 h gültig).
# Mehrfach ausführbar: schon eingerichtete Repos werden übersprungen, Werkzeuge nur nachinstalliert, wenn sie fehlen.
set -euo pipefail
U=runner
OWNER=Tiry38
: "${VC_NAME:?VC_NAME fehlt}" "${VC_TOKENS:?VC_TOKENS fehlt}"
schritt() { printf '\n== %s\n' "$*"; }

if [ "$(ps -p 1 -o comm=)" != "systemd" ]; then echo "SYSTEMD_FEHLT"; exit 3; fi

schritt "Benutzer $U (ohne Passwort-Abfrage für sudo – wie auf den GitHub-Rechnern)"
id "$U" >/dev/null 2>&1 || useradd -m -s /bin/bash "$U"
echo "$U ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/90-runner && chmod 440 /etc/sudoers.d/90-runner

schritt "Werkzeuge (git, python3, ffmpeg, jq, gh, node 22 …)"
export DEBIAN_FRONTEND=noninteractive
# Keine automatischen Ubuntu-Updates (blockierten am 03.12.2026 direkt nach dem Hochfahren die Paketverwaltung → Bilder-Agent
# scheiterte); die GitHub-Rechner haben sie auch nicht. Parallele Automatiken warten auf die Paketverwaltung statt abzubrechen.
systemctl disable --now unattended-upgrades apt-daily.timer apt-daily-upgrade.timer >/dev/null 2>&1 || true
printf 'DPkg::Lock::Timeout "900";
' > /etc/apt/apt.conf.d/90-runner-warten
apt-get update -qq
apt-get install -y -qq curl wget git jq unzip zip xz-utils python3 python3-pip python3-venv ffmpeg ca-certificates build-essential >/dev/null
if ! command -v gh >/dev/null; then
  install -d -m 755 /etc/apt/keyrings
  wget -qO /etc/apt/keyrings/githubcli-archive-keyring.gpg https://cli.github.com/packages/githubcli-archive-keyring.gpg
  chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list
  apt-get update -qq && apt-get install -y -qq gh >/dev/null
fi
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  # offizielles Paket von nodejs.org, Prüfsumme gegen SHASUMS256.txt
  NV=$(curl -fsSL https://nodejs.org/dist/index.json | jq -r '[.[] | select(.version|startswith("v22."))][0].version')
  F="node-$NV-linux-x64.tar.xz"; T=$(mktemp -d)
  curl -fsSL -o "$T/$F" "https://nodejs.org/dist/$NV/$F"
  curl -fsSL -o "$T/SHASUMS256.txt" "https://nodejs.org/dist/$NV/SHASUMS256.txt"
  (cd "$T" && grep " $F\$" SHASUMS256.txt | sha256sum -c -) >/dev/null
  tar -xJf "$T/$F" -C /usr/local --strip-components=1
  rm -rf "$T"
fi
# Browser-Bausteine für Playwright einmal vorab (Tempo-Wächter, Bilder-Agent, Showroom) – spätere Läufe müssen nichts mehr nachinstallieren
(cd /tmp && npx -y playwright@1.63.0 install-deps chromium >/dev/null 2>&1) || echo "Hinweis: Browser-Bausteine nicht vorinstalliert (werden bei Bedarf nachgeholt)"
echo "node $(node -v) · python $(python3 -V | cut -d' ' -f2) · gh $(gh --version | head -1 | cut -d' ' -f3)"

schritt "Runner-Programm (offiziell von github.com/actions/runner, Prüfsumme)"
REL=$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest)
VER=$(jq -r '.tag_name' <<<"$REL" | sed 's/^v//')
NAME="actions-runner-linux-x64-$VER.tar.gz"
SHA=$(jq -r --arg n "$NAME" '.assets[] | select(.name==$n) | .digest' <<<"$REL" | sed 's/^sha256://')
TGZ="/opt/vc-runner/$NAME"
if [ ! -f "$TGZ" ]; then
  install -d /opt/vc-runner
  curl -fsSL -o "$TGZ.tmp" "https://github.com/actions/runner/releases/download/v$VER/$NAME"
  if [ -n "$SHA" ] && [ "$SHA" != "null" ]; then echo "$SHA  $TGZ.tmp" | sha256sum -c - >/dev/null; fi
  mv "$TGZ.tmp" "$TGZ"
fi
echo "Runner $VER"

# Einträge „repo:anzahl=token“ (anzahl = wie viele Runner parallel für dieses Repo, Standard 1).
for paar in $VC_TOKENS; do
  kopf=${paar%%=*}; tok=${paar#*=}; repo=${kopf%%:*}; n=1; [ "$kopf" != "$repo" ] && n=${kopf#*:}
  for i in $(seq 1 "$n"); do
  sfx=""; [ "$i" -gt 1 ] && sfx="-$i"
  d="/home/$U/r-$repo$sfx"
  schritt "Repo $OWNER/$repo – Runner $i von $n"
  if [ -f "$d/.runner" ] && [ -f "$d/.service" ] && systemctl is-active --quiet "$(cat "$d/.service")"; then
    echo "schon eingerichtet und aktiv – übersprungen"; continue
  fi
  if [ -f "$d/.service" ]; then (cd "$d" && ./svc.sh stop >/dev/null 2>&1 || true; ./svc.sh uninstall >/dev/null 2>&1 || true); fi
  rm -rf "$d"; install -d -o "$U" -g "$U" "$d"
  tar -xzf "$TGZ" -C "$d"; chown -R "$U:$U" "$d"
  "$d/bin/installdependencies.sh" >/dev/null 2>&1 || true
  sudo -u "$U" -H bash -c "cd '$d' && ./config.sh --unattended --replace --url 'https://github.com/$OWNER/$repo' --token '$tok' --name '$VC_NAME-$repo$sfx' --labels velocenter --work _work" >/dev/null
  (cd "$d" && ./svc.sh install "$U" >/dev/null)
  svc=$(cat "$d/.service")
  # Niedrige Priorität: am PC weiterarbeiten, während im Hintergrund z. B. ein Video gebaut wird
  install -d "/etc/systemd/system/$svc.d"
  printf '[Service]
Nice=10
CPUWeight=20
IOSchedulingClass=idle
' > "/etc/systemd/system/$svc.d/prioritaet.conf"
  systemctl daemon-reload
  (cd "$d" && ./svc.sh start >/dev/null)
  systemctl is-active --quiet "$svc" && echo "läuft ✓ ($svc)"
  done
done

schritt "Fertig"
systemctl list-units --type=service --no-legend 'actions.runner.*' | awk '{print $1, $3, $4}'
