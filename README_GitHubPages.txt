# Timer PWA – GitHub Pages build
Denna mapp är förberedd för GitHub Pages (körs under en sökväg som `/användarnamn/repo/`).

## Publicera på GitHub Pages
1) Skapa ett publikt repo på GitHub, t.ex. `timerapp`.
2) Ladda upp **allt innehåll** i `webapp_starter/` till repo-roten.
3) Gå till **Settings → Pages**:
   - Source: **Deploy from a branch**
   - Branch: **main** (root `/`)
4) Vänta tills GitHub bygger. Din sida kommer på `https://<user>.github.io/timerapp/`.

## Viktiga anmärkningar
- `index.html` registrerar service workern med **./sw.js** (relativt) – funkar under repo-sökväg.
- `manifest.webmanifest` använder `"start_url": "./index.html"` och `"scope": "."`.
- `sw.js` cachar relativa sökvägar (`./index.html`, `./assets/...`). Cache-namn är `app-cache-v3`.
- Lägg till sidan på hemskärmen via **Safari → Dela → Lägg till på hemskärmen**.
