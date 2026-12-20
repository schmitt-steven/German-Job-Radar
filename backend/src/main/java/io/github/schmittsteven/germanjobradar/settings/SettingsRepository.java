package io.github.schmittsteven.germanjobradar.settings;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class SettingsRepository {

    private final JdbcClient jdbc;

    public SettingsRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Settings get() {
        return jdbc.sql("SELECT zoom_level FROM settings WHERE id = 1")
                .query((rs, rowNum) -> new Settings(rs.getInt("zoom_level")))
                .single();
    }

    public void save(Settings settings) {
        jdbc.sql("UPDATE settings SET zoom_level = :zoomLevel WHERE id = 1")
                .param("zoomLevel", settings.zoomLevel())
                .update();
    }
}
