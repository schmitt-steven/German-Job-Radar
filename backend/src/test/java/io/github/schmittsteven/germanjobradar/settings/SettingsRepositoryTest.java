package io.github.schmittsteven.germanjobradar.settings;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import io.github.schmittsteven.germanjobradar.persistence.RepositoryTest;

@Import(SettingsRepository.class)
class SettingsRepositoryTest extends RepositoryTest {

    @Autowired
    private SettingsRepository repository;

    @Test
    void startsAtFullSize() {
        assertThat(repository.get()).isEqualTo(new Settings(100));
    }

    @Test
    void savesTheZoom() {
        repository.save(new Settings(130));

        assertThat(repository.get()).isEqualTo(new Settings(130));
    }
}
