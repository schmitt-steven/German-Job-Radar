package io.github.schmittsteven.germanjobradar.profile;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import io.github.schmittsteven.germanjobradar.persistence.RepositoryTest;

@Import({ UserProfileRepository.class, UserProfileService.class })
class UserProfileServiceTest extends RepositoryTest {

    @Autowired
    private UserProfileService service;

    @Autowired
    private UserProfileRepository repository;

    @BeforeEach
    @AfterEach
    void storeAnEmptyProfile() {
        repository.save(new UserProfile());
    }

    @Test
    void savingTheSameProfileTwiceCountsUpOnce() {
        service.save(new UserProfile(List.of("Java"), null, null, null, false, CareerLevel.MID, null, List.of()));
        service.save(new UserProfile(List.of("Java"), null, null, null, false, CareerLevel.MID, null, List.of()));

        UserProfile stored = repository.get();
        assertThat(stored.getVersion()).isEqualTo(1);
        assertThat(stored.getSearchTermsVersion()).isEqualTo(1);
    }
}
