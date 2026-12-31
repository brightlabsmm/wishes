# The Day • One Sky 2027

Source revision 4dde60a324a5b5ba2080c7d10490c7aacd05f639. Use Node.js 22.13+ and npm. Extract the entire folder including hidden directories. Open a terminal in the folder containing package.json.

## First run

Run these commands in order. Apply each SQL migration only once to a fresh local database.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_tan_living_lightning.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_green_daredevil.sql
npm run dev
```

Open http://localhost:5173/ and use two tabs to try anonymous wish sharing. For later sessions run only npm run dev.

## Editing

- public/show.js handles the bilingual interface, shared wish sky and gift links.
- public/world.js handles rendering, particles and the canvas fallback.
- app/globals.css contains the styling. public/0.webp through 2.webp are the three landscapes.
- lantern.py generates public/lantern.json in Blender. The mesh is included. To regenerate it run `blender -b -P lantern.py` from this directory.
- app/api/sky/route.ts implements the shared feed. Keep its Myanmar midnight timestamp synchronized with public/show.js.

## Hosting

The app requires a Worker and D1 binding named DB. The included hosting manifest identifies the original Site. Use your own project identity for a separate deployment. No user records, credentials or installed dependencies are included. Anonymous public wishes are stored as plain text. Anyone with a gift link can read its contents. Before wide public use, review moderation and rate limiting.
