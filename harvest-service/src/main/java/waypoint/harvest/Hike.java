package waypoint.harvest;

import java.util.List;

record Hike(String id, String name, String trailhead, double miles, String sourceUrl,
            String geometrySourceUrl, String lastChecked, List<SourceSegment> sourceSegments,
            List<Point> route) {
    record SourceSegment(String geometryId, int objectId, String featureId) {}

    record Point(double latitude, double longitude) {
        double metersTo(Point next) {
            double latitudeDelta = Math.toRadians(next.latitude - latitude);
            double longitudeDelta = Math.toRadians(next.longitude - longitude);
            double haversine = Math.pow(Math.sin(latitudeDelta / 2), 2)
                    + Math.cos(Math.toRadians(latitude)) * Math.cos(Math.toRadians(next.latitude))
                    * Math.pow(Math.sin(longitudeDelta / 2), 2);
            return 12_742_000 * Math.asin(Math.sqrt(haversine));
        }
    }
}
