# auftrags-verstaerker – PowerShell-Variante für Windows OHNE Git Bash. Gleiche Logik wie auftrags-verstaerker.sh.
# Aufruf: powershell -NoProfile -ExecutionPolicy Bypass -File auftrags-verstaerker.ps1 start|prompt
# Blockiert nie, kein Netz, Exit immer 0.
param([string]$Modus = 'prompt')
$ErrorActionPreference = 'SilentlyContinue'
try {
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  $roh = [Console]::In.ReadToEnd()
  $daten = $roh | ConvertFrom-Json
  $skill = Join-Path $PSScriptRoot '..\skills\auftrags-verstaerker\SKILL.md'
  $sitzung = ("$($daten.session_id)" -replace '[^A-Za-z0-9_-]', ''); if (-not $sitzung) { $sitzung = 'ohne' }
  $sperre = Join-Path $env:TEMP 'auftrags-verstaerker'
  New-Item -ItemType Directory -Force -Path $sperre | Out-Null
  Get-ChildItem $sperre | Where-Object { $_.LastWriteTime -lt (Get-Date).AddMinutes(-2) } | Remove-Item -Recurse -Force
  function Einmal($k) { $p = Join-Path $sperre $k; if (Test-Path $p) { return $false }; New-Item -ItemType Directory -Path $p | Out-Null; return $true }
  function Ausgabe($ev, $txt) { @{ hookSpecificOutput = @{ hookEventName = $ev; additionalContext = $txt } } | ConvertTo-Json -Compress -Depth 4 }

  if ($Modus -eq 'start') {
    if (-not (Einmal "s-$sitzung-$($daten.source)")) { exit 0 }
    Ausgabe 'SessionStart' "AUFTRAGS-VERSTAERKER aktiv (Tiry-Regel): Jede Nachricht von Tiry mit einem Erstell-Auftrag (bauen, erstellen, schreiben, gestalten, Redesign, Bild, Video, Post, Seite, App, Text, Newsletter ...) wird VOR der Arbeit mit dem Skill auftrags-verstaerker zu einem ausfuehrlichen Meister-Auftrag ausgeschrieben, dann genau so umgesetzt und geprueft. Reine Fragen nicht. Skill-Datei: $skill"
    exit 0
  }

  $text = "$($daten.prompt)"
  if (-not $text -or $text.StartsWith('/')) { exit 0 }
  $n = $text.Substring(0, [Math]::Min(4000, $text.Length)).ToLowerInvariant()
  $n = $n.Replace('ä','ae').Replace('ö','oe').Replace('ü','ue').Replace('ß','ss')

  function Osa([string]$a, [string]$b) {
    $d = New-Object 'int[,]' ($a.Length + 1), ($b.Length + 1)
    for ($i = 0; $i -le $a.Length; $i++) { $d[$i,0] = $i }; for ($j = 0; $j -le $b.Length; $j++) { $d[0,$j] = $j }
    for ($i = 1; $i -le $a.Length; $i++) { for ($j = 1; $j -le $b.Length; $j++) {
      $c = [int]($a[$i-1] -ne $b[$j-1]); $x = [Math]::Min([Math]::Min($d[($i-1),$j] + 1, $d[$i,($j-1)] + 1), $d[($i-1),($j-1)] + $c)
      if ($i -gt 1 -and $j -gt 1 -and $a[$i-1] -eq $b[$j-2] -and $a[$i-2] -eq $b[$j-1]) { $x = [Math]::Min($x, $d[($i-2),($j-2)] + 1) }
      $d[$i,$j] = $x } }
    return $d[$a.Length, $b.Length]
  }
  function Unscharf([string]$t, [string]$liste) {
    if ($t.Length -lt 5) { return $false }
    foreach ($w in $liste.Split(' ')) { if ($w.Length -lt 5 -or [Math]::Abs($t.Length - $w.Length) -gt 1) { continue }; if ((Osa $t $w) -le 1) { return $true } }
    return $false
  }
  $reA = '^(bau|baue|bauen|baust|baut|gebaut|aufbauen|umbauen|nachbauen|neubau|erstell|erstelle|erstellen|erstellst|erstellt|schreib|schreibe|schreiben|schreibst|schreibt|verfass|verfasse|verfassen|formulier|formuliere|formulieren|gestalt|gestalte|gestalten|gestaltest|design|designe|designen|designst|redesign|redesignen|entwirf|entwerfe|entwerfen|programmier|programmiere|programmieren|coden|entwickel|entwickle|entwickeln|generier|generiere|generieren|zeichne|zeichnen|male|malen|produzier|produziere|produzieren|animier|animiere|animieren|render|rendere|rendern|schneide|schneiden|texte|texten|bastel|bastle|basteln|build|builds|create|creates|write|writes|draft|generate|develop|implement|implementier|implementiere|implementieren)$'
  $fuzA = 'erstellen erstelle schreiben schreibe gestalten gestalte designen designe redesign programmieren programmiere entwickeln entwickle generieren generiere formulieren formuliere entwerfen produzieren animieren implementieren create generate develop implement'
  $reB = '^(moderni.*|moderner|modern|ueberarbeit.*|verbesser.*|optimier.*|umbau|umgestalt.*|aufhuebsch.*|aufpeppen|aufwerten|neu|neue|neuer|neues|neuen|aender.*|anpass.*|erweiter.*|polier.*|improve|redo|rework|refactor|revamp|upgrade|modernize|modernise)$'
  $fuzB = 'modernisieren modernisiere moderner ueberarbeiten ueberarbeite verbessern verbessere optimieren optimiere erweitern erweitere'
  $reC = '^(bild|bilder|foto|fotos|grafik|grafiken|video|videos|reel|reels|story|storys|stories|clip|clips|post|posts|posting|beitrag|beitraege|seite|seiten|webseite|website|homepage|landingpage|startseite|unterseite|app|apps|webapp|programm|programme|tool|tools|plugin|plugins|skill|skills|skript|script|scripts|text|texte|newsletter|mail|email|e-mail|mails|flyer|plakat|poster|banner|logo|logos|icon|icons|praesentation|folie|folien|slides|prompt|prompts|artikel|anzeige|werbung|kampagne|dashboard|spiel|game|addon|add-on|oberflaeche|layout|animation|vorlage|template|image|picture|page|site|landing|brief|angebot|sticker|aufkleber|visitenkarte|signatur|menue|widget|thumbnail|insta|instagram|tiktok|facebook|youtube)$'
  $sufC = '(video|videos|bild|bilder|foto|post|seite|text|texte|grafik|plakat|flyer|banner|logo|programm|newsletter|beitrag|reel|story|kampagne|anzeige|praesentation|vorlage)$'
  $fuzC = 'newsletter homepage webseite website landingpage praesentation programm plakat banner poster grafik video bilder beitrag instagram'
  $reM = '^(du|dir|mir|uns|bitte|kannst|koenntest|wuerdest|mach|mache|machen|machst|mal|brauch|brauche|will|moechte|haette|gern|gerne|fuer|zum|zur|you|me|please|can|could|make|need|want|for)$'
  $reR = '^(kannst|koenntest|wuerdest|magst|can|could|would)$'
  $reN = '^(erklaer|erklaere|erklaeren|sag|sage|sagen|nenn|nenne|explain|tell)$'
  $reQ = '^(wie|was|wann|wo|woher|wohin|wer|wem|wen|warum|wieso|weshalb|welche|welcher|welches|welchen|wieviel|wieviele|ist|sind|gibt|hat|haben|stimmt|lohnt|darf|soll|how|what|when|where|who|why|which|is|are|does|do)$'

  $t = @(($n -replace '[^a-z0-9?-]+', ' ').Trim().Split(' ') | Where-Object { $_ })
  $frage = $n.TrimEnd() -match '\?$'
  if ($t.Count -gt 0 -and ($t[0] -replace '[^a-z-]', '') -match $reQ) { $frage = $true }
  $A = $B = $C = $M = $R = $N = $false
  foreach ($w0 in ($t | Select-Object -First 400)) {
    $w = $w0 -replace '[^a-z-]', ''; if (-not $w) { continue }
    if ($w -match $reA -or (Unscharf $w $fuzA)) { $A = $true }
    if ($w -match $reB -or (Unscharf $w $fuzB)) { $B = $true }
    if ($w -match $reC -or ($w.Length -gt 6 -and $w -match $sufC -and $w -ne 'kontext') -or (Unscharf $w $fuzC)) { $C = $true }
    if ($w -match $reM) { $M = $true }; if ($w -match $reR) { $R = $true }; if ($w -match $reN) { $N = $true }
  }
  $ok = $false
  if ($A -and (-not $frage -or $M)) { $ok = $true }
  if ($B -and ($C -or $M) -and (-not $frage -or $M)) { $ok = $true }
  if ($C -and $M -and (-not $frage -or $R)) { $ok = $true }
  if ($N -and -not $A) { $ok = $false }
  if ($t.Count -lt 2 -and -not $A) { $ok = $false }
  if (-not $ok) { exit 0 }
  $hash = [BitConverter]::ToString([Security.Cryptography.MD5]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($text))).Replace('-', '')
  if (-not (Einmal "p-$sitzung-$hash")) { exit 0 }
  Ausgabe 'UserPromptSubmit' @"
AUFTRAGS-VERSTAERKER (Tiry-Regel, Pflicht, ohne Nachfrage): Diese Nachricht ist ein Erstell-Auftrag.
1. Lade SOFORT den Skill auftrags-verstaerker (als Plugin: auftrags-verstaerker:auftrags-verstaerker) und befolge ihn. Fehlt er im Skill-Werkzeug, lies diese Datei: $skill
2. Werkzeuge zuerst: werkzeug-scout und find-skills laden, SearchSkills/SearchPlugins nutzen und Passendes benutzen. Bei Visuellem zusaetzlich zukunfts-design, design-taste-frontend, modern-awwwards-web-design. Bei Texten humanizer. Bei Tirys Projekten tiry-projekte.
3. Schreibe VOR der Arbeit aus Tirys kurzer Nachricht einen extrem ausfuehrlichen Meister-Auftrag: Ziel in einem Satz, Zielgruppe, echter Projekt-Kontext, jede Funktion mit Bedienwegen, Sonderfaellen und Fehlerzustaenden, mind. 3 echte Innovationen, Design-Jahrgang 2070, KEINE KI-Elemente (Milliarden-Test auf jedes Element), Text wie von einem Menschen, Bilder sauber freigestellt und scharf, pruefbare Abnahme-Kriterien.
4. Zeig den Meister-Auftrag kurz und setze ihn SOFORT genau so um. Nur bei echter Entscheidung EINE Ja/Nein-Frage mit Vorschlag. Will Tiry ausdruecklich nur einen Prompt, ist der Meister-Auftrag das Ergebnis - dann nichts bauen.
5. Pruefen: Screenshots Handy + Desktop, Abnahme-Kriterien abhaken, jedes Element gegen die Verbotsliste. Erst dann fertig.
"@
} catch { }
exit 0
