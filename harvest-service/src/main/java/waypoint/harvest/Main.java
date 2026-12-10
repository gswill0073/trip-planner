package waypoint.harvest;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.lang.ref.Reference;
import java.net.InetSocketAddress;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import waypoint.harvest.Catalog.Job;
import waypoint.harvest.Catalog.Phase;

public final class Main {
    private static final String PARK = "grand-teton";
    private static final String ROOT = "/api/parks/" + PARK + "/hiking";
    private static final int COOLDOWN_SECONDS = 1800;
    private static final System.Logger LOG = System.getLogger(Main.class.getName());

    private final ObjectMapper json = new ObjectMapper();
    private final NpsTrails nps = new NpsTrails(json);
    private final ExecutorService background = Executors.newSingleThreadExecutor();
    private final Catalog catalog;
    private final String appOrigin;
    private final int cooldownSeconds;

    private Main(Path data, String appOrigin, int cooldownSeconds) throws SQLException {
        this.catalog = new Catalog(data.resolve("catalog.sqlite").toString(), json);
        this.appOrigin = appOrigin;
        this.cooldownSeconds = cooldownSeconds;
    }

    public static void main(String[] args) throws IOException, SQLException {
        Path data = Path.of(env("WAYPOINT_DATA_DIR", "harvest-service/data")).toAbsolutePath();
        Files.createDirectories(data);
        var diskLock = FileChannel.open(data.resolve("service.lock"),
                StandardOpenOption.CREATE, StandardOpenOption.WRITE);
        var lock = diskLock.tryLock();
        if (lock == null) throw new IllegalStateException("The catalog is already open by another service");

        var app = new Main(data, env("WAYPOINT_APP_ORIGIN", "http://localhost:4200"),
                Math.max(1, Integer.parseInt(env("WAYPOINT_COOLDOWN_SECONDS",
                        Integer.toString(COOLDOWN_SECONDS)))));
        var server = HttpServer.create(new InetSocketAddress(
                env("WAYPOINT_BIND", "127.0.0.1"), Integer.parseInt(env("PORT", "8787"))), 32);
        var requests = Executors.newFixedThreadPool(8);
        server.setExecutor(requests);
        server.createContext(ROOT, app::handle);

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            server.stop(1);
            requests.shutdownNow();
            app.background.shutdownNow();
            // Keep the lock until the JVM exits and closes its SQLite connection.
            Reference.reachabilityFence(lock);
        }));
        Job previous = app.catalog.job(PARK);
        if (previous != null && previous.active()) {
            app.background.submit(() -> app.harvest(previous));
        }
        server.start();
        LOG.log(System.Logger.Level.INFO, "Harvest API listening on " + server.getAddress());
    }

    private void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            String path = exchange.getRequestURI().getRawPath();
            boolean isCatalog = path.equals(ROOT);
            boolean isHarvest = path.equals(ROOT + "/harvest");
            String method = exchange.getRequestMethod();
            boolean read = method.equals("GET");
            String origin = exchange.getRequestHeaders().getFirst("Origin");

            if (read) {
                exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
            } else if (appOrigin.equals(origin)) {
                exchange.getResponseHeaders().set("Access-Control-Allow-Origin", appOrigin);
                exchange.getResponseHeaders().set("Vary", "Origin");
            }
            exchange.getResponseHeaders().set("Cache-Control", "no-store");
            try {
                if (isHarvest && method.equals("OPTIONS") && appOrigin.equals(origin)) {
                    exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "POST");
                    exchange.sendResponseHeaders(204, -1);
                } else if (isCatalog && read) {
                    reply(exchange, 200, catalog.view(PARK));
                } else if (isHarvest && read) {
                    reply(exchange, 200, new JobView(catalog.job(PARK)));
                } else if (isHarvest && method.equals("POST")) {
                    if (origin != null && !appOrigin.equals(origin)) {
                        reply(exchange, 403, Map.of("error", "This site cannot start a harvest."));
                        return;
                    }
                    Start result = start();
                    if (result.status() == 429) {
                        long seconds = Math.max(1, (result.job().retryAt() - Instant.now().toEpochMilli() + 999) / 1000);
                        exchange.getResponseHeaders().set("Retry-After", Long.toString(seconds));
                    }
                    reply(exchange, result.status(), new JobView(result.job()));
                } else {
                    reply(exchange, 404, Map.of("error", "Catalog endpoint not found."));
                }
            } catch (SQLException failure) {
                LOG.log(System.Logger.Level.ERROR, "Catalog access failed", failure);
                reply(exchange, 503, Map.of("error", "The trail catalog is temporarily unavailable."));
            }
        }
    }

    private synchronized Start start() throws SQLException {
        Job existing = catalog.job(PARK);
        long now = Instant.now().toEpochMilli();
        if (existing != null && existing.active()) return new Start(202, existing);
        if (existing != null && existing.retryAt() > now) return new Start(429, existing);
        var job = new Job(UUID.randomUUID().toString(), Phase.queued, "Waiting to check NPS trails.",
                now + cooldownSeconds * 1000L);
        catalog.queue(PARK, job);
        background.submit(() -> harvest(job));
        return new Start(202, job);
    }

    private void harvest(Job job) {
        try {
            catalog.progress(job.id(), Phase.fetching, "Fetching trail segments from the National Park Service.");
            var features = nps.fetch();
            catalog.progress(job.id(), Phase.validating, "Checking which segments form complete routes.");
            var results = new ArrayList<Hike>();
            String checked = Instant.now().toString();
            for (var route : GrandTetonRoutes.ROUTES) {
                try {
                    results.add(NpsTrails.validate(route, features, checked));
                } catch (IllegalArgumentException invalid) {
                    LOG.log(System.Logger.Level.WARNING, route.id() + ": " + invalid.getMessage());
                }
            }
            if (results.isEmpty()) {
                catalog.progress(job.id(), Phase.failed, "The current NPS data did not verify either route.");
                return;
            }
            catalog.progress(job.id(), Phase.publishing, "Publishing verified trails.");
            catalog.publish(job, results, GrandTetonRoutes.ROUTES.size());
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            // A restart resumes the unfinished job from its stored phase.
        } catch (IOException | SQLException | RuntimeException failure) {
            LOG.log(System.Logger.Level.ERROR, "Harvest failed", failure);
            try {
                catalog.progress(job.id(), Phase.failed, "The trail check failed. Try again after the cooldown.");
            } catch (SQLException updateFailure) {
                LOG.log(System.Logger.Level.ERROR, "Could not record the failed harvest", updateFailure);
            }
        }
    }

    private void reply(HttpExchange exchange, int status, Object value) throws IOException {
        byte[] body = json.writeValueAsBytes(value);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.sendResponseHeaders(status, body.length);
        exchange.getResponseBody().write(body);
    }

    private static String env(String name, String fallback) {
        return System.getenv().getOrDefault(name, fallback);
    }

    private record Start(int status, Job job) {}
    private record JobView(Job job) {}
}
