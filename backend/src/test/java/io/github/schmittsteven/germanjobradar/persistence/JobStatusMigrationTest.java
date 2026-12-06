package io.github.schmittsteven.germanjobradar.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

/** V4 rebuilds the job table, the postings of existing jobs must survive it. */
class JobStatusMigrationTest {

    @Test
    void v4KeepsJobsAndPostingsAndAllowsOffered(@TempDir Path folder) {
        var dataSource = new SingleConnectionDataSource(
                "jdbc:sqlite:" + folder.resolve("test.db") + "?foreign_keys=true", true);
        try {
            migrate(dataSource, "3");
            var jdbc = JdbcClient.create(dataSource);
            jdbc.sql("""
                    INSERT INTO job (id, found_at, opened_at, reaction, status)
                    VALUES (7, '2026-11-01T08:00:00Z', '2026-11-02T09:00:00Z', 'HEARTED', 'APPLIED')""").update();
            jdbc.sql("""
                    INSERT INTO job_posting (job_id, source_config_id, external_id, url, title, last_seen_at)
                    VALUES (7, 1, 'a', 'https://example.org/a', 'Entwickler', '2026-11-01T08:00:00Z'),
                           (7, 1, 'b', 'https://example.org/b', 'Entwickler', '2026-11-01T08:00:00Z')""").update();

            migrate(dataSource, "latest");

            assertThat(jdbc.sql("SELECT found_at, opened_at, reaction, status FROM job WHERE id = 7")
                    .query().singleRow().values())
                    .containsExactly("2026-11-01T08:00:00Z", "2026-11-02T09:00:00Z", "HEARTED", "APPLIED");
            assertThat(jdbc.sql("SELECT count(*) FROM job_posting WHERE job_id = 7").query(Long.class).single())
                    .isEqualTo(2);
            assertThat(jdbc.sql("PRAGMA foreign_keys").query(Long.class).single()).isEqualTo(1);
            assertThat(jdbc.sql("PRAGMA foreign_key_check").query().listOfRows()).isEmpty();

            jdbc.sql("UPDATE job SET status = 'OFFERED' WHERE id = 7").update();
            assertThatThrownBy(() -> jdbc.sql("UPDATE job SET status = 'UNKNOWN' WHERE id = 7").update())
                    .hasMessageContaining("CHECK constraint failed");

            // The cascade still points at the rebuilt table
            jdbc.sql("DELETE FROM job WHERE id = 7").update();
            assertThat(jdbc.sql("SELECT count(*) FROM job_posting").query(Long.class).single()).isZero();
        } finally {
            dataSource.destroy();
        }
    }

    private static void migrate(SingleConnectionDataSource dataSource, String target) {
        Flyway.configure().dataSource(dataSource).target(target).load().migrate();
    }
}
