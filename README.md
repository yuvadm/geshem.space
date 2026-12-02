# Geshem 🌧️

<img src="public/screenshot.png" height="600" align="right">

An interactive rain radar clone running on Mapbox GL, see it live at: [https://geshem.space](https://geshem.space)

Astro serves the site on Cloudflare Workers. A scheduled Worker downloads IMS 4GIS and Composite frames into R2 as `imgs/YYYYMMDD/HHMM/gis.png` and `imgs/YYYYMMDD/HHMM/composite.gif` (UTC). `/imgs/` lists available frames from the last hour for both products. Open `/?hours=3` for a three-hour live view (API: `/imgs/?hours=3`). `/imgs/?date=YYYYMMDD` lists stored frames for a UTC date.

Use the sparkle icon to switch between 4GIS and Composite, and the calendar icon to pick a UTC date and open `/history/YYYYMMDD`. Switching products keeps the same UTC timestamp when possible, or shows the closest available frame. Each product uses its own bounds from the IMS viewer. Composite history is available only for dates with stored Composite frames; the scheduled Worker imports the current IMS feed, not older archives.

## Local development

Use Node.js 22 LTS or newer and install from the lockfile:

```bash
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321). The local R2 bucket starts empty, so the homepage may show only the basemap. For radar development, either open [an archived date](http://localhost:4321/history/20251004) or start the opt-in live mode instead:

```bash
npm run dev:live
```

Live mode fetches the public production frame list server-side and displays the real IMS radar frames. It needs no Cloudflare credentials, never writes to production, and is disabled in production builds. Run `npm run build` to check the Worker build before deploying.

### Deploy

Deployment is handled transparently on Cloudflare Workers.
