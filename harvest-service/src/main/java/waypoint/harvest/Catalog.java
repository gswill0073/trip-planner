package waypoint.harvest;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

final class Catalog {
    private final Connection db;
    private final ObjectMapper json;

    enum Phase { queued, fetching, validating, publishing, complete, partial, failed }

    record Job(String id, Phase phase, String message, long retryAt) {
        boolean active() {
            return switch (phase) {
                case queued, fetching, validating, publishing -> true;
                default -> false;
            };
        }
    }

    Catalog(String database, ObjectMapper json) throws SQLException {
        this.json = json;
        db = DriverManager.getConnection("jdbc:sqlite:" + database);
        try (var sql = db.createStatement()) {
            sql.execute("PRAGMA journal_mode = WAL");
            sql.execute("""
                    CREATE TABLE IF NOT EXISTS hikes (
                        id TEXT PRIMARY KEY,
                        document TEXT NOT NULL
                    )
                    """);
            sql.execute("""
                    CREATE TABLE IF NOT EXISTS harvest_job (
                        park TEXT PRIMARY KEY,
                        id TEXT NOT NULL,
                        phase TEXT NOT NULL,
                        message TEXT NOT NULL,
                        retry_at INTEGER NOT NULL
                    )
                    """);
        }
    }

    record View(List<Hike> hikes, Job job) {}

    synchronized View view(String park) throws SQLException, IOException {
        return new View(hikes(), job(park));
    }

    synchronized Job job(String park) throws SQLException {
        try (var sql = db.prepareStatement("""
                SELECT id, phase, message, retry_at FROM harvest_job WHERE park = ?
                """)) {
            sql.setString(1, park);
            try (var row = sql.executeQuery()) {
                if (!row.next()) return null;
                return new Job(row.getString("id"), Phase.valueOf(row.getString("phase")),
                        row.getString("message"), row.getLong("retry_at"));
            }
        }
    }

    private List<Hike> hikes() throws SQLException, IOException {
        var hikes = new ArrayList<Hike>();
        try (var sql = db.createStatement(); var rows = sql.executeQuery(
                "SELECT document FROM hikes ORDER BY id")) {
            while (rows.next()) hikes.add(json.readValue(rows.getString(1), Hike.class));
        }
        return hikes;
    }

    synchronized void queue(String park, Job job) throws SQLException {
        try (var sql = db.prepareStatement("""
                INSERT INTO harvest_job (park, id, phase, message, retry_at) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(park) DO UPDATE SET id = excluded.id, phase = excluded.phase,
                    message = excluded.message, retry_at = excluded.retry_at
                """)) {
            sql.setString(1, park);
            sql.setString(2, job.id());
            sql.setString(3, job.phase().name());
            sql.setString(4, job.message());
            sql.setLong(5, job.retryAt());
            sql.executeUpdate();
        }
    }

    synchronized void progress(String id, Phase phase, String message) throws SQLException {
        try (var sql = db.prepareStatement("UPDATE harvest_job SET phase = ?, message = ? WHERE id = ?")) {
            sql.setString(1, phase.name());
            sql.setString(2, message);
            sql.setString(3, id);
            sql.executeUpdate();
        }
    }

    synchronized void publish(Job job, List<Hike> results, int expectedCount)
            throws SQLException, IOException {
        db.setAutoCommit(false);
        try (var sql = db.prepareStatement("""
                INSERT INTO hikes (id, document) VALUES (?, ?)
                ON CONFLICT(id) DO UPDATE SET document = excluded.document
                """)) {
            for (Hike hike : results) {
                sql.setString(1, hike.id());
                sql.setString(2, json.writeValueAsString(hike));
                sql.addBatch();
            }
            sql.executeBatch();
            boolean partial = results.size() < expectedCount;
            progress(job.id(), partial ? Phase.partial : Phase.complete,
                    partial ? "Published one verified trail. The other route needs verification."
                            : "Both verified trails are in the catalog.");
            db.commit();
        } catch (SQLException | IOException | RuntimeException failure) {
            db.rollback();
            throw failure;
        } finally {
            db.setAutoCommit(true);
        }
    }
}
