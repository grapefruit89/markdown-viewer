# Lokale Werkzeuge

## Debug-Bridge (opt-in, mit Token)

Die Debug-Bridge verbindet den Service Worker der Erweiterung mit einem
lokalen Server, über den Logs gelesen und Kommandos wie `tabs`,
`probeFile` oder `clickLink` ausgeführt werden können. Das ist mächtig
und deshalb **standardmäßig aus** – in jeder Installation, auch unpacked.
Sie startet nur nach ausdrücklichem Opt-in mit einem gemeinsamen,
zufälligen Token. Das Token selbst wird nie über die Leitung geschickt:
Extension und Server beweisen sich gegenseitig per HMAC-Challenge, dass
sie es kennen. Die WebSocket-URL ist auf Loopback beschränkt
(`ws://127.0.0.1:8765/mdv`).

### Einrichtung (normaler Weg: Agenten-Knopf)

1. Markdown-Datei im Browser öffnen, auf das Erweiterungs-Icon
   klicken und **Agentenzugriff** einschalten. Die Erweiterung erzeugt
   ein frisches Token, zeigt den Verbindungsstatus und bietet den
   fertigen Startbefehl zum Kopieren an. Der Zugriff endet automatisch
   nach 60 Minuten; Ausschalten trennt sofort und löscht das Token.
   Am Icon zeigt ein Punkt den Zustand: orange = wartet, grün = Agent
   verbunden.
2. Den kopierten Befehl an den Agenten geben bzw. selbst ausführen:

   ```sh
   MDV_DEBUG_TOKEN=<Token> python3 tools/mdv-debug-server.py
   ```

   Abhängigkeiten einmalig: `python3 -m pip install aiohttp websockets`.

Danach kann der Agent über die HTTP-API unten arbeiten, z. B. `tabs`,
`domProbe`, `clickLink`, `reloadTab`, `getLogs`.

### Einrichtung (manuell, ohne Popup)

1. Abhängigkeiten installieren:

   ```sh
   python3 -m pip install aiohttp websockets
   ```

2. Token erzeugen und Server starten:

   ```sh
   export MDV_DEBUG_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
   python3 tools/mdv-debug-server.py
   ```

   Ohne Token (mindestens 32 Zeichen) verweigert der Server den Start.

3. In Chromium die Service-Worker-Konsole der Erweiterung öffnen
   (`chrome://extensions` → Markdown Viewer → „Service Worker“ bzw.
   „Inspect views“) und dort Opt-in plus dasselbe Token setzen:

   ```js
   await chrome.storage.local.set({
     mdvDebugBridge: true,
     mdvDebugToken: '<Token aus Schritt 2>',
   })
   ```

   Optional kann mit `mdvDebugUrl` ein anderer Loopback-Port gesetzt
   werden; erlaubt sind nur `ws://127.0.0.1:<port>/mdv`,
   `ws://localhost:<port>/mdv` und `ws://[::1]:<port>/mdv`.

4. HTTP-API des Servers nur mit Token ansprechen:

   ```sh
   curl -H "Authorization: Bearer $MDV_DEBUG_TOKEN" \
     http://127.0.0.1:8766/status

   curl -H "Authorization: Bearer $MDV_DEBUG_TOKEN" \
     -H 'Content-Type: application/json' \
     -d '{"cmd":"ping"}' \
     http://127.0.0.1:8766/rpc
   ```

   Requests ohne gültiges Token, mit fremdem `Host`-Header oder mit
   Browser-`Origin`-Header werden abgelehnt.

### Ausschalten

In der Service-Worker-Konsole:

```js
await chrome.storage.local.set({mdvDebugBridge: false})
await chrome.storage.local.remove(['mdvDebugToken', 'mdvDebugUrl'])
```

Die Bridge trennt sich sofort; ein Neustart der Erweiterung ist nicht
nötig. Das Token sollte wie ein Passwort behandelt und bei Verdacht
rotiert werden (neues Token erzeugen, Server und Storage aktualisieren).

## Native-Messaging-Host

`mdv-native-host.py` öffnet Ordner im Dateimanager (nur innerhalb des
Home-Verzeichnisses). Er muss als Native Host `de.moritz.mdv_folder`
registriert werden; ohne Registrierung nutzt die Erweiterung den
Tab-Fallback.


## Folder-Host (#14)
Linux/xdg-open only. Install: `tools/install-native-host.sh <extension-id> [config-dir]`. Autoreload: authentifizierte Intranet-Seiten nur mit same-origin Credentials.
