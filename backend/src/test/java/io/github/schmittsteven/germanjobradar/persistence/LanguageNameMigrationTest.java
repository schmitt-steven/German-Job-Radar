package io.github.schmittsteven.germanjobradar.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.util.List;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

/** V10 turns the ISO codes of V9 into enum names, saved languages must keep their level and order. */
class LanguageNameMigrationTest {

    @Test
    void v10TurnsCodesIntoNames(@TempDir Path folder) {
        var dataSource = new SingleConnectionDataSource("jdbc:sqlite:" + folder.resolve("test.db"), true);
        try {
            migrate(dataSource, "9");
            var jdbc = JdbcClient.create(dataSource);
            jdbc.sql("""
                    INSERT INTO user_profile_language (id, code, level)
                    VALUES (1, 'en', 'VERY_GOOD'), (2, 'de', 'NATIVE'), (3, 'zh', 'BASIC')""").update();

            migrate(dataSource, "latest");

            assertThat(jdbc.sql("SELECT name || ' ' || level FROM user_profile_language ORDER BY id")
                    .query(String.class).list())
                    .isEqualTo(List.of("ENGLISH VERY_GOOD", "GERMAN NATIVE", "CHINESE BASIC"));
        } finally {
            dataSource.destroy();
        }
    }

    private static void migrate(SingleConnectionDataSource dataSource, String target) {
        Flyway.configure().dataSource(dataSource).target(target).load().migrate();
    }
}
