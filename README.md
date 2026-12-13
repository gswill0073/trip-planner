# Waypoint Trip Planner

Waypoint is a map-first Angular 22 prototype for planning driving and flying trips. It ships with a Mountain West sample trip.

## Run locally

Install Node.js 24.15 or newer in the Node 24 line. From this folder, install the locked dependencies and start Angular's development server.

```bash
npm ci
npm start
```

Open [http://localhost:4200](http://localhost:4200). The app defaults to dark mode and remembers the browser's theme choice.

On macOS 12 or 13, use a compatible Node.js 22 release (22.22.3 or later in the 22 line) and run `NG_BUILD_SASS_EMBEDDED=0 npm start` to use Angular's JavaScript Sass compiler.

```bash
npm test -- --watch=false
npm run build
```

## What works

- Start with a destination you know, or browse by trip type and region. Destination ideas include photos and points of interest, and you can save a shortlist in your browser.
- Add drive and flight legs, enter flight information, and move whole legs with their stops and activities.
- Add intermediate stops and edit the destination as a stop. Select a stop to zoom in when it has coordinates.
- Explore destinations when adding a leg, or look for stops near a place on the leg or another area. Choose a search radius and category, or browse curated trip ideas for destinations. Choosing a place fills the form for review.
- Plan activities on different dates at the same stop, with local times, duration, notes, costs and reservations.
- Add trip costs and a budget target. Activity costs are included automatically, and totals are shown per currency.
- Search for origins, destinations, stops and activity venues, or enter your own names. Selecting a route place fills in its map coordinates. Activity suggestions favor the stop’s area when its coordinates are available.

Place suggestions use the public [Photon](https://github.com/komoot/photon) service with [OpenStreetMap data](https://www.openstreetmap.org/copyright). No API key or backend is required for occasional personal use. The browser sends the search text and, for activity searches, the selected stop’s coordinates when available. Saved trip places and activities at the current stop can supply suggestions when online search has no results or is unavailable. Manual entry is always available. At a mapped stop, browse kid-friendly places, outdoor attractions and food using category filters on the same Photon service. The browser sends the stop’s coordinates when you choose a category. Results can prefill an activity, and a Google Maps link is available for more details and ratings.

Airport codes for scheduled-service airports come from the bundled public-domain [OurAirports data](https://ourairports.com/data/). To refresh the index, download the current `airports.csv` and run `python3 scripts/update-airport-index.py /path/to/airports.csv`. The current snapshot is from [December 9, 2026](https://github.com/davidmegginson/ourairports-data/commit/f40eed21eb19af61b02a06d3b210300ab044ace8).

The route map connects points with straight lines. Selecting a stop or editing a leg zooms to its local map and connects that stop to any activities with pinned coordinates. Fit route returns to the full trip. OpenStreetMap tiles load online under the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). The itinerary and plotted points remain usable if tiles fail. The default tile endpoint lives in `trip-map.constants.ts`. The hero photo is [Jackson Lake Lodge, U.S. National Park Service](https://npgallery.nps.gov/AssetDetail/8ea61956-b47f-4413-98fd-32baf1978433), public domain.

## Grand Teton hiking catalog

The Hiking page can check the National Park Service trail feed in the background and add a verified hike to an existing trip. See [the TypeScript harvester](harvest-service/README.md) for local setup, hosting, and route validation.

## Project structure

`src/app/trips` is organized by feature. Each component has separate TypeScript, HTML and SCSS files. Domain interfaces, configuration constants, sample data, persistence and map projection live in dedicated modules. Routes lazy-load the trip list and planner. Browser storage has a versioned schema and checks for concurrent changes before saving.

Dates are calendar dates. Leg and activity times use local wall-clock values and optional IANA time zones. Moving legs changes itinerary order and keeps each leg's endpoints. An itinerary notice identifies a mismatch between adjacent endpoints.

## Next phases

This prototype saves trips in the current browser's local storage. Sign-in, shared trips, cloud sync and turn-by-turn directions are later phases. Before cloud deployment, choose an authentication method, define invite expiry and revocation, and test ownership and membership with backend rules. Use a hosting rewrite for Angular paths, or choose hash routing if publishing to GitHub Pages without a rewrite.
