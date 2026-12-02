#!/bin/bash
# Prüft das Hook-Skript: Aufträge lösen aus, Fragen nicht. Mit und ohne jq. Aufruf: bash tests/test-hook.sh
cd "$(dirname "$0")/.." || exit 1
s=scripts/auftrags-verstaerker.sh
fehler=0; nr=0
pruefe() { # $1 erwartet (1/0)  $2 Satz  $3 ohne-jq?
  nr=$((nr+1))
  j=$(printf '%s' "$2" | sed 's/\\/\\\\/g; s/"/\\"/g')
  eingabe="{\"session_id\":\"test-$nr-$RANDOM\",\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"$j\"}"
  aus=$(printf '%s' "$eingabe" | bash "$s" prompt 2>&1); rc=$?
  [ "$rc" = 0 ] || { echo "FEHLER Exit $rc: $2"; fehler=1; }
  if [ -n "$aus" ]; then ist=1; printf '%s' "$aus" | jq -e '.hookSpecificOutput.additionalContext|length>100' >/dev/null || { echo "FEHLER kein gültiges JSON: $2"; fehler=1; }; else ist=0; fi
  if [ "$ist" = "$1" ]; then echo "ok   [$1] $2"; else echo "FALSCH [erwartet $1, ist $ist] $2"; fehler=1; fi
}
# Aufträge (inkl. Tippfehler, diktiert, Englisch)
pruefe 1 "Bau mir eine neue Startseite für den Laden"
pruefe 1 "ersetlle mir einen insta post zum winterservice"
pruefe 1 "schreib einen newsletter für dezember mit den e-bikes"
pruefe 1 "mach die homepage moderner"
pruefe 1 "Redesign vom Velo-TV, komplett neu"
pruefe 1 "kannst du mir ein Bild von einem E-Bike im Schnee machen?"
pruefe 1 "gestallte ein plakat für die werkstatt"
pruefe 1 "neues werbevideo für tiktok"
pruefe 1 "build me a landing page for the bike shop"
pruefe 1 "programier mir eine app für die kasse"
pruefe 1 "überarbeite den text auf der seite inspektion"
# Normale Fragen / Auskünfte
pruefe 0 "Wie spät ist es?"
pruefe 0 "Wie viel km ist es von Wörth nach Karlsruhe?"
pruefe 0 "Was kostet eine Inspektion beim KTM Macina?"
pruefe 0 "Wie baue ich ein Regal?"
pruefe 0 "Was ist ein Reel?"
pruefe 0 "warte"
pruefe 0 "ja"
pruefe 0 "Das Video ist super geworden"
pruefe 0 "Wann hat der Laden morgen offen"
pruefe 0 "what time is it in New York?"
pruefe 0 "/loop 5m /status"
# Ohne jq (wie Git Bash unter Windows)
mkdir -p /tmp/avjq && ln -sf /bin/false /tmp/avjq/jq
for satz in "erstelle eine grafik für den winter-check" "Wie spät ist es?"; do
  nr=$((nr+1)); erw=1; [ "$satz" = "Wie spät ist es?" ] && erw=0
  aus=$(printf '{"session_id":"nojq-%s","prompt":"%s"}' "$nr$RANDOM" "$satz" | PATH="/tmp/avjq:$PATH" bash "$s" prompt); ist=0; [ -n "$aus" ] && ist=1
  [ -n "$aus" ] && { printf '%s' "$aus" | jq -e . >/dev/null || { echo "FEHLER JSON ohne jq"; fehler=1; }; }
  if [ "$ist" = "$erw" ]; then echo "ok   [$erw] (ohne jq) $satz"; else echo "FALSCH (ohne jq) $satz"; fehler=1; fi
done
# Start-Hook und Doppelt-Schutz
aus=$(printf '{"session_id":"st-%s","source":"resume"}' "$RANDOM" | bash "$s" start)
printf '%s' "$aus" | jq -e '.hookSpecificOutput.hookEventName=="SessionStart"' >/dev/null && echo "ok   Start-Hook" || { echo "FALSCH Start-Hook"; fehler=1; }
e='{"session_id":"dup-'$RANDOM'","prompt":"baue mir eine seite"}'
a1=$(printf '%s' "$e" | bash "$s" prompt); a2=$(printf '%s' "$e" | bash "$s" prompt)
[ -n "$a1" ] && [ -z "$a2" ] && echo "ok   Doppelt-Schutz" || { echo "FALSCH Doppelt-Schutz"; fehler=1; }
# Kaputte Eingabe: nie blockieren
printf 'kein json' | bash "$s" prompt >/dev/null; [ $? = 0 ] && echo "ok   kaputte Eingabe -> Exit 0" || fehler=1
# Repo-Kopien in .claude/ müssen dem Plugin entsprechen
wurzel=$(git rev-parse --show-toplevel 2>/dev/null)
if [ -f "$wurzel/.claude/hooks/auftrags-verstaerker.sh" ]; then
  cmp -s "$s" "$wurzel/.claude/hooks/auftrags-verstaerker.sh" && cmp -s skills/auftrags-verstaerker/SKILL.md "$wurzel/.claude/skills/auftrags-verstaerker/SKILL.md" && echo "ok   Repo-Kopien aktuell" || { echo "FALSCH Repo-Kopien veraltet: bash scripts/einbauen.sh $wurzel"; fehler=1; }
fi
[ "$fehler" = 0 ] && echo "ALLE TESTS GRÜN" || { echo "TESTS FEHLGESCHLAGEN"; exit 1; }
