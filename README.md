# Kickbase Overperformance Meter

Zeigt pro Manager die Summe der Punkteschnitte aller aufgestellten Spieler
("Ø-Erwartung"), die Punkte am Spieltag und die Differenz. Die Tabelle lässt
sich per Klick auf die Spaltenköpfe sortieren.

> **Hinweis:** Inoffizielles Projekt, nicht mit Kickbase verbunden. Es nutzt eine
> undokumentierte API, die sich jederzeit ändern kann. Die Nutzung kann gegen die
> Nutzungsbedingungen von Kickbase verstoßen, Zugriffe oder Konten können
> gesperrt werden. Nutzung auf eigene Verantwortung.

## Lokal starten

Voraussetzung: Node.js 22.18 oder neuer.

```bash
git clone https://github.com/stole311/kickbase-overperformance-meter.git
cd kickbase-overperformance-meter
npm install
npm run dev
```

Dann http://localhost:3000 öffnen und mit den Kickbase-Zugangsdaten anmelden.

Damit du nach einem Neustart angemeldet bleibst, kopiere `.env.example` nach
`.env.local` und trage ein `SESSION_SECRET` ein.

Prüfen: `npm test`, `npm run typecheck`, `npm run build`.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `lib/kickbase/client.ts` | HTTP-Zugriff, Zwischenspeicher, Begrenzung paralleler Requests |
| `lib/kickbase/parse.ts` | Feldnamen der API, einzige Stelle bei API-Änderungen |
| `lib/compare.ts` | Berechnung |
| `lib/dashboard.ts` | Lädt Rangliste, Aufstellungen und Spieler |
| `lib/session.ts` | Verschlüsseltes Session-Cookie |

## Anmeldung und Sicherheit

- Das Passwort wird an Kickbase weitergereicht und nicht gespeichert.
- Das Kickbase-Token liegt AES-256-GCM-verschlüsselt in einem httpOnly-Cookie.
- Nach 5 Fehlversuchen je E-Mail ist der Login 10 Minuten gesperrt.

## Vor dem Hosten für andere

- Nutzungsbedingungen von Kickbase prüfen. Die API ist inoffiziell, Zugriffe
  können blockiert werden, und fremde Nutzer würden ihr Passwort in deine App eingeben.
- `SESSION_SECRET` setzen (siehe `.env.example`) und nur über HTTPS betreiben.
- Login-Sperre und Zwischenspeicher liegen im Arbeitsspeicher eines Prozesses.
  Bei mehreren Instanzen oder Serverless braucht es einen gemeinsamen Speicher.
- Die Login-Sperre zusätzlich je IP-Adresse umsetzen, etwa im Reverse Proxy.
- Impressum und Datenschutzerklärung ergänzen.

## Lizenz

[MIT](LICENSE)
