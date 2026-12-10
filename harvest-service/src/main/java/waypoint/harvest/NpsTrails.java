package waypoint.harvest;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import waypoint.harvest.Hike.Point;
import waypoint.harvest.Hike.SourceSegment;

final class NpsTrails {
    private static final String LAYER = "https://mapservices.nps.gov/arcgis/rest/services/"
            + "NationalDatasets/NPS_Public_Trails_Geographic/FeatureServer/0";
    private static final double JOIN_TOLERANCE_METERS = 2;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final ObjectMapper json;

    NpsTrails(ObjectMapper json) {
        this.json = json;
    }

    Map<String, JsonNode> fetch() throws IOException, InterruptedException {
        String ids = GrandTetonRoutes.ROUTES.stream()
                .flatMap(route -> Stream.concat(route.approach().stream(), route.loop().stream()))
                .distinct().map(id -> "'{" + id.toUpperCase(Locale.ROOT) + "}'")
                .collect(Collectors.joining(","));
        String query = "UNITCODE='GRTE' AND GEOMETRYID IN (" + ids + ")";
        URI uri = URI.create(LAYER + "/query?f=json&outSR=4326&returnGeometry=true"
                + "&outFields=OBJECTID,GEOMETRYID,FEATUREID,TRLSTATUS,OPENTOPUBLIC&where="
                + URLEncoder.encode(query, StandardCharsets.UTF_8));
        var response = http.send(HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(20))
                .header("User-Agent", "Waypoint-Trip-Planner/0.1").build(),
                HttpResponse.BodyHandlers.ofByteArray());
        if (response.statusCode() != 200 || response.body().length > 2_000_000) {
            throw new IOException("Unexpected NPS response: HTTP " + response.statusCode());
        }
        JsonNode data = json.readTree(response.body());
        if (data.has("error") || data.path("exceededTransferLimit").asBoolean()
                || !data.path("features").isArray()
                || !"esriGeometryPolyline".equals(data.path("geometryType").asText())
                || data.path("spatialReference").path("wkid").asInt() != 4326) {
            throw new IOException("NPS response did not contain complete WGS84 polyline data");
        }

        Map<String, JsonNode> features = new HashMap<>();
        for (JsonNode feature : data.path("features")) {
            String id = feature.path("attributes").path("GEOMETRYID").asText()
                    .replace("{", "").replace("}", "").toLowerCase(Locale.ROOT);
            if (id.isBlank() || features.putIfAbsent(id, feature) != null) {
                throw new IOException("NPS returned missing or duplicate geometry IDs");
            }
        }
        return features;
    }

    static Hike validate(GrandTetonRoutes definition, Map<String, JsonNode> features, String checked) {
        var sources = new LinkedHashMap<String, SourceSegment>();
        var route = new ArrayList<Point>();
        appendSegments(route, definition.start(), definition.approach(), features, sources);
        int approachLength = route.size();
        Point junction = route.isEmpty() ? definition.start() : route.getLast();
        appendSegments(route, junction, definition.loop(), features, sources);
        if (route.getLast().metersTo(junction) > JOIN_TOLERANCE_METERS) {
            throw new IllegalArgumentException("The NPS segments no longer form a closed loop");
        }
        route.set(route.size() - 1, approachLength == 0 ? route.getFirst() : junction);
        if (approachLength > 0) {
            route.addAll(new ArrayList<>(route.subList(0, approachLength - 1)).reversed());
        }

        double lengthMeters = 0;
        for (int i = 1; i < route.size(); i++) {
            lengthMeters += route.get(i - 1).metersTo(route.get(i));
        }
        if (Math.abs(lengthMeters / 1609.344 - definition.miles()) > definition.miles() * 0.12) {
            throw new IllegalArgumentException("Route length differs substantially from the NPS hike");
        }

        return new Hike(definition.id(), definition.name(), definition.trailhead(), definition.miles(),
                definition.sourceUrl(), LAYER, checked, List.copyOf(sources.values()), List.copyOf(route));
    }

    private static void appendSegments(List<Point> route, Point start, List<String> ids,
                                       Map<String, JsonNode> features, Map<String, SourceSegment> sources) {
        Point end = start;
        for (String id : ids) {
            JsonNode feature = features.get(id);
            if (feature == null) throw new IllegalArgumentException("NPS segment missing: " + id);
            JsonNode attributes = feature.path("attributes");
            int objectId = attributes.path("OBJECTID").asInt();
            if (objectId <= 0 || !"Existing".equalsIgnoreCase(attributes.path("TRLSTATUS").asText())
                    || "No".equalsIgnoreCase(attributes.path("OPENTOPUBLIC").asText())) {
                throw new IllegalArgumentException("NPS segment is unavailable: " + id);
            }
            sources.put(id, new SourceSegment(id, objectId, attributes.path("FEATUREID").asText(null)));

            var remaining = new ArrayList<List<Point>>();
            for (JsonNode path : feature.path("geometry").path("paths")) {
                remaining.add(readPath(path));
            }
            if (!feature.path("geometry").path("paths").isArray() || remaining.isEmpty()) {
                throw new IllegalArgumentException("NPS segment has no paths: " + id);
            }

            while (!remaining.isEmpty()) {
                List<Point> matched = null;
                boolean reverse = false;
                for (List<Point> path : remaining) {
                    boolean startsHere = end.metersTo(path.getFirst()) <= JOIN_TOLERANCE_METERS;
                    boolean endsHere = end.metersTo(path.getLast()) <= JOIN_TOLERANCE_METERS;
                    if (!startsHere && !endsHere) continue;
                    if (matched != null || (startsHere && endsHere)) {
                        throw new IllegalArgumentException("Ambiguous junction in NPS segment: " + id);
                    }
                    matched = path;
                    reverse = endsHere;
                }
                if (matched == null) {
                    throw new IllegalArgumentException("Disconnected NPS segment: " + id);
                }
                List<Point> ordered = reverse ? matched.reversed() : matched;
                // The shared endpoint represents both segments within the measured tolerance.
                route.addAll(route.isEmpty() ? ordered : ordered.subList(1, ordered.size()));
                end = route.getLast();
                remaining.remove(matched);
            }
        }
    }

    private static List<Point> readPath(JsonNode path) {
        if (!path.isArray() || path.size() < 2) {
            throw new IllegalArgumentException("NPS path has too few points");
        }
        var points = new ArrayList<Point>();
        for (JsonNode vertex : path) {
            if (!vertex.isArray() || !vertex.path(0).isNumber() || !vertex.path(1).isNumber()) {
                throw new IllegalArgumentException("NPS path has an invalid coordinate");
            }
            double latitude = vertex.path(1).asDouble();
            double longitude = vertex.path(0).asDouble();
            if (!(latitude >= 43.68 && latitude <= 43.80 && longitude >= -110.77 && longitude <= -110.71)) {
                throw new IllegalArgumentException("NPS coordinate is outside the pilot area");
            }
            Point point = new Point(latitude, longitude);
            if (!points.isEmpty() && points.getLast().metersTo(point) > 60) {
                throw new IllegalArgumentException("NPS path contains a large gap");
            }
            points.add(point);
        }
        return points;
    }
}
