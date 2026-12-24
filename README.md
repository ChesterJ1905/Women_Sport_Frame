# Women's Sports Frame

Run `npm start` with Node.js 20 or newer and open http://127.0.0.1:3000. No dependencies or API keys are needed. Opening index.html directly or using a static preview skips the schedule and score APIs.

For Vercel, choose the Other framework preset and leave the build command and output directory overrides empty. Vercel runs the handlers in api/ directly.

The schedule uses ESPN with American Soccer Analysis as a backup for the Gainbridge Super League, including seven NCAA women’s sports. It loads data for seven Eastern calendar days. The browser displays local times and refreshes every 30 minutes. Open /api/schedule to inspect any league errors. Settings and cached events are saved in browser storage when available.

## Favorites directory

The frame loads the bundled catalog.json when Settings opens. Run `node scripts/catalog.js` to rebuild it from ESPN team lists, WTA rankings and tournament entries. The build requires internet access. Tennis favorites match singles and either partner in doubles.

The professional soccer settings separate the English Women’s Super League, UEFA Women’s Champions League (including qualifying), and other club competitions.
