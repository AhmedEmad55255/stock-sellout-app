# Stock & Sellout – Fix/PWA Reliability

## Changes in this branch
- Reworked the service worker so missing optional assets cannot abort installation.
- Removed references to icon files that are not present in the repository from the web app manifest.
- Scoped service-worker interception to same-origin requests; third-party CDN libraries use normal browser networking and the app's existing CDN fallback.
- Added a safe offline navigation fallback to the cached app shell.
- Bumped the cache version so clients do not reuse the broken cache.

## Validation status
- Source changes committed to `fix/pwa-reliability`.
- This branch has not been merged into `main` and does not replace the live GitHub Pages site.
- Browser-level XLSX import/export and PDF export still require a full runtime test with the monthly workbook and the required CDN libraries available.
- Do not treat this branch as production-approved until those tests pass.
