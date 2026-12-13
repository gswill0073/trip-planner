# Grand Teton hiking harvest

GitHub Pages serves the Angular app. The TypeScript backend serves the catalog and starts a Vercel Workflow to fetch, validate, and publish trails. Postgres stores the shared catalog and the current job for the park. Personal trips remain in browser storage.

## Run locally

Use a current Node.js 22 or 24 release and an empty Postgres database. A local Postgres database or a development branch of a hosted Postgres database both work.

```sh
cd harvest-service
npm ci
cp .env.example .env.local
# Set DATABASE_URL in .env.local to your development database.
npm run db:setup
npm run dev
```

From the repository root, run `npm ci` and `npm start` in a second terminal. Open [Grand Teton Hiking](http://localhost:4200/explore/grand-teton/hiking) and choose **Find more trails**. The same page is available in **Explore trip ideas → National parks → Grand Teton National Park → Hiking** and from the Grand Teton stop in the sample trip. The local Workflow backend is started by the development server.

## Deploy the backend to Vercel

1. Create a Vercel project from this repository with `harvest-service` as its root directory and the Next.js framework preset. Enable Fluid compute.
2. Connect a Postgres database such as Neon. Set `DATABASE_URL` to the pooled Postgres connection string if the integration uses a different variable name. Apply [db/schema.sql](db/schema.sql) in the database's SQL editor, or run `npm run db:setup` from this directory with that database's connection string. Use a development database for local and preview runs.
3. Set `WAYPOINT_APP_ORIGIN` to `https://gswill0073.github.io` for the current GitHub Pages site. The backend accepts public starts, with one active job and a default 30-minute cooldown per park. `WAYPOINT_COOLDOWN_SECONDS` can adjust that interval.
4. After the Vercel API is deployed, set `apiUrl` in [public/harvest-config.json](../public/harvest-config.json) to its HTTPS origin and publish the Angular app through the existing Pages workflow.

The workflow retries upstream request failures. An expired job releases the park for a new run after the cooldown. Publication commits the verified trails and terminal status together. Stable hike IDs prevent duplicates, and a partial or failed harvest preserves previously verified routes and their checked dates.

## How the pilot validates routes

This pilot checks two known hikes against live geometry from the [NPS Public Trails layer](https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0).

- [Jenny Lake Loop](https://www.nps.gov/thingstodo/jennylakeloop.htm) closes through three South Jenny Lake Walkways segments.
- [Taggart Lake – Beaver Creek Loop](https://www.nps.gov/thingstodo/taggartloop.htm) connects Taggart Lake Loop Trail to Valley Trail, then retraces the trailhead approach.

The validator checks segment ordering, endpoint joins and loop closure within two meters, coordinate bounds, gaps, and the difference from the listed NPS mileage. Published records keep NPS source IDs, links, and the UTC time when the geometry was checked. The NPS links provide current park conditions.
