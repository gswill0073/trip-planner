# Grand Teton hiking harvest

Angular and the Java service live in the same GitHub repository. GitHub Pages serves the Angular build. A single Java 21 process serves the public catalog and runs the background job. The SQLite database lives on the Java host's persistent disk. Trip activities still live in the browser where the trip was created.

| Component | Location |
| --- | --- |
| Angular and Java source code | Waypoint GitHub repo |
| Web UI | Existing GitHub Pages site |
| Java API and background job | An always-on machine you run |
| Shared catalog and job state | `catalog.sqlite` on that machine |
| Personal trips and saved activities | Each browser's local storage |

## Run locally

Install a JDK 21 and Maven 3.9+. From the repository root, run:

```sh
mvn -f harvest-service/pom.xml package
java -jar harvest-service/target/harvest-service-0.1.0.jar
```

Run `npm start` in a second terminal. At `http://localhost:4200`, open **Explore trip ideas → National parks → Grand Teton National Park → Hiking → Find more trails**. After the results appear, open a route or add a hike to an existing trip and stop. The Grand Teton stop in the Mountain West sample trip also links to Hiking.

## Connect the existing GitHub Pages site

Run the same JAR on an always-on host with persistent local storage. For an existing home server or small VM, run one process under your service manager and route a public HTTPS hostname to its loopback HTTP listener through a reverse proxy. An existing host can reuse your GitHub account for code. A hosted VM adds a hosting account. The public site needs a reachable HTTPS API URL even when you're away from home.

| Environment variable | Default | Public deployment |
| --- | --- | --- |
| `WAYPOINT_APP_ORIGIN` | `http://localhost:4200` | `https://gswill0073.github.io` for the current Pages site |
| `WAYPOINT_DATA_DIR` | `harvest-service/data` relative to the working directory | Set an absolute path on persistent local disk |
| `WAYPOINT_COOLDOWN_SECONDS` | `1800` | 30 minutes between job starts for Grand Teton |
| `WAYPOINT_BIND` | `127.0.0.1` | Keep loopback when the proxy runs on the same host |
| `PORT` | `8787` | Set to the proxy's upstream port |

Set `apiUrl` in [public/harvest-config.json](../public/harvest-config.json) to the API origin, such as `https://waypoint-api.example.com`. The existing Pages workflow publishes the config with Angular on the next site release. After that connection is made, a harvest writes directly to SQLite and the Pages app reads those results at runtime.

## How the pilot validates routes

The only harvest target is Grand Teton Hiking. The backend asks the [NPS Public Trails layer](https://mapservices.nps.gov/arcgis/rest/services/NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0) for live geometry by NPS `GEOMETRYID`. The ordered segment definitions describe two known hikes. They are the validation rules for this pilot. Segment geometry and published catalog records are stored in SQLite.

- [Jenny Lake Loop](https://www.nps.gov/thingstodo/jennylakeloop.htm) closes through three South Jenny Lake Walkways segments. The route leaves out the short disconnected spurs with the same name.
- [Taggart Lake – Beaver Creek Loop](https://www.nps.gov/thingstodo/taggartloop.htm) joins Taggart Lake Loop Trail segments to Valley Trail, then retraces the trailhead approach. One approach feature contains two paths that must be oriented and joined independently.

The service checks each endpoint join and the loop closure within 2 m, rejects unexpected coordinates and large jumps, and compares measured route length with the listed NPS mileage. Published records retain the current NPS Object IDs, geometry and feature IDs where present, source links, and the UTC date and time the geometry was checked. Trail status and last-checked dates refer to the GIS data. Visitors can follow the NPS links for current park information. The pilot publishes no trail photos.

A public request starts or joins one shared job for the park. The API limits how often it starts a new job, and Angular polls job progress while the page is open. A service restart resumes unfinished work. Valid results and the completed job status are committed together. Repeat runs update by stable hike ID, and a failed or partial run preserves any previously verified route with its original checked date.

## Cloudflare free-tier evaluation

| Service | Free tier | Fit for Waypoint |
| --- | --- | --- |
| [Workers](https://developers.cloudflare.com/workers/platform/limits/) | 100,000 requests/day, 10 ms CPU per HTTP request | Enough for a lightweight API at pilot traffic. The standard Workers runtime supports TypeScript directly. |
| [Queues](https://developers.cloudflare.com/queues/platform/pricing/) | 10,000 operations/day, 24-hour retention, normally three operations per delivery | Fits a job ID per harvest with room for retries at pilot volume. |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) | 5 million rows read/day, 100,000 written/day, 5 GB storage across the account, [500 MB per database](https://developers.cloudflare.com/d1/platform/limits/) | Fits the pilot catalog and job state. Indexed path and job IDs keep API reads small. |

Workers, Queues and D1 are a viable managed option if the backend is written for the Workers runtime. An ordinary Java 21 process uses a JVM, and [Cloudflare Containers](https://developers.cloudflare.com/containers/) requires Workers Paid. This version keeps the backend in Java and uses its job executor with SQLite, so there is no Cloudflare account to manage. For a free hosted VM, [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) supports Java but has capacity limits and can reclaim idle instances.
