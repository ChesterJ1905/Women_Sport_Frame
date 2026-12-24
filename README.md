# Women's Sports Frame

Run `npm start` with Node.js 20 or newer and open http://127.0.0.1:3000. No dependencies or API keys are needed. Opening index.html directly or using a static preview skips the schedule and score APIs.

For Vercel, choose the Other framework preset and leave the build command and output directory overrides empty. Vercel runs the handlers in api/ directly.

The schedule uses American Soccer Analysis for the Gainbridge Super League and ESPN for the other leagues, including seven NCAA women’s sports. It loads data for seven Eastern calendar days. The browser displays local times and refreshes every 30 minutes. Open /api/schedule to inspect any league errors. Settings and cached events are saved in browser storage when available.
