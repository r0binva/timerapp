# Min WebApp (PWA) – iPhone-vänlig
Detta är en minimal PWA som fungerar fint på iPhone när den läggs till på hemskärmen.

## Kör lokalt
1) Ladda ner zip-filen och packa upp.
2) Starta en enkel server i mappen:
   - Python: `python3 -m http.server 8000` (eller `py -m http.server 8000` på Windows)
   - Node: `npx http-server -p 8000`
3) Surfa till `http://localhost:8000` i Safari på iPhone eller dator.
4) På iPhone: tryck **Dela** → **Lägg till på hemskärmen** för helskärmsläge och offline-stöd.

## Struktur
- index.html – appens skal (tabs, tema, demo-funktion, localStorage)
- manifest.webmanifest – PWA-metadata + ikoner
- sw.js – service worker (offline-cache)
- assets/icon-*.png – appikoner

## Vidareutveckling
- Byt ut sektionen “Din första funktion” mot riktig funktionalitet.
- Lägg till egna vyer/komponenter, API-anrop (fetch), etc.
- För pushnotiser krävs serverdel + PushManager (iOS 16.4+ stöds via installerad webapp).

## Tips för iOS
- Använd Safari när du installerar på hemskärmen.
- Web push kräver att appen är installerad och att du sköter VAPID/APNs via server.


## Feature Pack 1 (tillagt)
- Router (hash + tabs)
- Toast + Modal komponenter
- IndexedDB-lager (persistent)
- CRUD-lista med sök, export, import och dela
- Nätverksstatus-indikator
- Förbättrad service worker med uppdateringscache
