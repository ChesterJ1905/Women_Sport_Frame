# Women's Sports Frame

Run `npm start` with Node.js 20 or newer and open http://127.0.0.1:3000. No dependencies or API keys are needed. Opening index.html directly or using a static preview skips the schedule and score APIs.

For Vercel, choose the Other framework preset and leave the build command and output directory overrides empty. Vercel runs the handlers in api/ directly.

The schedule uses ESPN with American Soccer Analysis as a backup for the Gainbridge Super League, including seven NCAA women’s sports. It loads data for seven Eastern calendar days. The browser displays local times and refreshes every 30 minutes. Open /api/schedule to inspect any league errors. Settings and cached events are saved in browser storage when available.

## Favorites directory

The frame checks for a fresh directory when Settings opens and caches it for a week. The bundled catalog.json is the offline fallback. Run `node scripts/catalog.js` to rebuild it from ESPN team lists, WTA rankings and tournament entries. The build requires internet access. Tennis favorites match singles and either partner in doubles.

The professional soccer settings separate the NWSL (including the Challenge Cup), English Women’s Super League, UEFA Women’s Champions League (including qualifying), and other club competitions.

## Frame controls

The schedule rolls over at local midnight and retries after network failures. On HTTPS or localhost, browsers with service workers can reopen the app offline after a successful visit. Stored schedules may be stale. Logo availability depends on the browser cache.

Visible live cards check for score changes about once a minute. The open scoreboard checks every 30 seconds. Use Settings to keep completed games for the rest of the day, adjust schedule text and logo sizes, or schedule page dimming in local time. Dimming leaves the settings panel readable and does not change device brightness.

Export downloads a JSON file with preferences, including favorites. Import replaces preferences with the selected settings file. File selection and downloads depend on the frame browser.
