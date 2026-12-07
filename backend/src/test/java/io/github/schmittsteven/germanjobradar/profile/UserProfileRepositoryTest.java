package io.github.schmittsteven.germanjobradar.profile;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import io.github.schmittsteven.germanjobradar.persistence.RepositoryTest;

@Import(UserProfileRepository.class)
class UserProfileRepositoryTest extends RepositoryTest {

    @Autowired
    private UserProfileRepository profiles;

    @Test
    void theProfileStartsEmpty() {
        UserProfile profile = profiles.get();

        assertThat(profile.getSearchTerms()).isEmpty();
        assertThat(profile.getLocationPlz()).isNull();
        assertThat(profile.getLocationName()).isNull();
        assertThat(profile.getSearchRadius()).isNull();
        assertThat(profile.isTemporaryAgencyWorkExcluded()).isFalse();
        assertThat(profile.getLevel()).isNull();
        assertThat(profile.getYearsExperience()).isNull();
        assertThat(profile.getLanguages()).isEmpty();
        assertThat(profile.getVersion()).isZero();
        assertThat(profile.getSearchTermsVersion()).isZero();
    }

    @Test
    void saveKeepsTheLanguagesInTheirOrder() {
        var languages = List.of(new Language(LanguageName.ENGLISH, LanguageLevel.VERY_GOOD), new Language(LanguageName.GERMAN, LanguageLevel.NATIVE));
        profiles.save(new UserProfile(List.of("A"), null, null, null, false, null, null, languages));

        assertThat(profiles.get().getLanguages()).isEqualTo(languages);
    }

    @Test
    void saveReplacesTheLanguages() {
        profiles.save(new UserProfile(List.of("A"), null, null, null, false, null, null,
                List.of(new Language(LanguageName.ENGLISH, LanguageLevel.BASIC), new Language(LanguageName.FRENCH, LanguageLevel.BASIC))));

        profiles.save(new UserProfile(List.of("A"), null, null, null, false, null, null,
                List.of(new Language(LanguageName.ENGLISH, LanguageLevel.ADVANCED))));

        assertThat(profiles.get().getLanguages()).containsExactly(new Language(LanguageName.ENGLISH, LanguageLevel.ADVANCED));
    }

    @Test
    void saveKeepsTheVersions() {
        var profile = new UserProfile();
        profile.setVersions(3, 2);

        profiles.save(profile);

        assertThat(profiles.get().getVersion()).isEqualTo(3);
        assertThat(profiles.get().getSearchTermsVersion()).isEqualTo(2);
    }

    @Test
    void saveKeepsAllFields() {
        profiles.save(new UserProfile(List.of("Software-Entwickler"), "50667", "Köln", 50, true, CareerLevel.SENIOR, 4, List.of()));

        UserProfile profile = profiles.get();

        assertThat(profile.getSearchTerms()).containsExactly("Software-Entwickler");
        assertThat(profile.getLocationPlz()).isEqualTo("50667");
        assertThat(profile.getLocationName()).isEqualTo("Köln");
        assertThat(profile.getSearchRadius()).isEqualTo(50);
        assertThat(profile.isTemporaryAgencyWorkExcluded()).isTrue();
        assertThat(profile.getLevel()).isEqualTo(CareerLevel.SENIOR);
        assertThat(profile.getYearsExperience()).isEqualTo(4);
    }

    @Test
    void zeroYearsOfExperienceStayZero() {
        profiles.save(new UserProfile(List.of("A"), null, null, null, false, null, 0, List.of()));

        assertThat(profiles.get().getYearsExperience()).isZero();
    }

    @Test
    void aMissingRadiusStaysNullNextToALocation() {
        profiles.save(new UserProfile(List.of("A"), "50667", "Köln", null, false, null, null, List.of()));

        assertThat(profiles.get().getSearchRadius()).isNull();
    }

    @Test
    void saveReplacesTheSearchTermsAndKeepsTheirOrder() {
        profiles.save(new UserProfile(List.of("A"), null, null, null, false, null, null, List.of()));

        profiles.save(new UserProfile(List.of("C", "B"), null, null, null, false, null, null, List.of()));

        assertThat(profiles.get().getSearchTerms()).containsExactly("C", "B");
    }

    @Test
    void saveCanClearEverything() {
        profiles.save(new UserProfile(List.of("A"), "50667", "Köln", 50, false, null, null, List.of()));

        profiles.save(new UserProfile());

        UserProfile profile = profiles.get();
        assertThat(profile.getSearchTerms()).isEmpty();
        assertThat(profile.getLocationPlz()).isNull();
        assertThat(profile.getSearchRadius()).isNull();
    }
}
