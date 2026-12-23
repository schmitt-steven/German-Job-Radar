package io.github.schmittsteven.germanjobradar.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

/** V18 adds run_job and the run's search, the existing runs keep their data and get NEW from foundAt. */
class RunJobMigrationTest {

    @Test
    void v18KeepsTheRunsAndRecordsTheirNewJobs(@TempDir Path folder) {
        var dataSource = new SingleConnectionDataSource(
                "jdbc:sqlite:" + folder.resolve("test.db") + "?foreign_keys=true", true);
        try {
            migrate(dataSource, "17");
            var jdbc = JdbcClient.create(dataSource);
            jdbc.sql("""
                    INSERT INTO run (id, started_at, finished_at, overall_status, new_job_count, is_initial_search, source_count)
                    VALUES (1, '2026-11-01T08:00:00.000Z', '2026-11-01T08:01:00.000Z', 'SUCCESS', 2, 1, 1),
                           (2, '2026-11-02T08:00:00.000Z', '2026-11-02T08:01:00.000Z', 'SUCCESS', 1, 0, 1),
                           (3, '2026-11-03T08:00:00.000Z', '2026-11-03T08:01:00.000Z', 'SUCCESS', 0, 0, 1),
                           (4, '2026-11-04T08:00:00.000Z', '2026-11-04T08:00:05.000Z', 'CANCELED', 0, 0, 1)""").update();
            jdbc.sql("""
                    INSERT INTO job (id, found_at) VALUES
                        (10, '2026-11-01T08:00:30.000Z'), (11, '2026-11-01T08:00:31.000Z'), (12, '2026-11-02T08:00:40.000Z')""")
                    .update();

            migrate(dataSource, "latest");

            assertThat(jdbc.sql("SELECT COUNT(*) FROM run").query(Long.class).single()).isEqualTo(4);
            assertThat(jdbc.sql("SELECT run_id || ':' || job_id || ':' || outcome FROM run_job ORDER BY job_id")
                    .query(String.class).list())
                    .containsExactly("1:10:NEW", "1:11:NEW", "2:12:NEW");
            assertThat(jdbc.sql("SELECT location_plz IS NULL AND location_name IS NULL AND search_radius IS NULL FROM run WHERE id = 2")
                    .query(Boolean.class).single()).isTrue();
            assertThat(jdbc.sql("SELECT COUNT(*) FROM run_search_term").query(Long.class).single()).isZero();
            assertThat(jdbc.sql("PRAGMA foreign_key_check").query().listOfRows()).isEmpty();
        } finally {
            dataSource.destroy();
        }
    }

    private static void migrate(SingleConnectionDataSource dataSource, String target) {
        Flyway.configure().dataSource(dataSource).target(target).load().migrate();
    }
}
