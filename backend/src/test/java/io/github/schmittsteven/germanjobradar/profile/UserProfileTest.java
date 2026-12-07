package io.github.schmittsteven.germanjobradar.profile;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

class UserProfileTest {

    private static UserProfile stored() {
        var profile = new UserProfile(List.of("Java"), "50667", "Köln", 30, false, CareerLevel.MID, 4,
                List.of(new Language(LanguageName.GERMAN, LanguageLevel.NATIVE), new Language(LanguageName.ENGLISH, LanguageLevel.VERY_GOOD)));
        profile.setVersions(3, 2);
        return profile;
    }

    private static UserProfile saved(UserProfile profile) {
        profile.advanceVersionsFrom(stored());
        return profile;
    }

    @Test
    void anUnchangedProfileKeepsBothVersions() {
        UserProfile profile = saved(stored());

        assertThat(profile.getVersion()).isEqualTo(3);
        assertThat(profile.getSearchTermsVersion()).isEqualTo(2);
    }

    @Test
    void aNewLevelCountsUpOnlyTheVersion() {
        UserProfile profile = stored();
        profile.setLevel(CareerLevel.SENIOR);
        saved(profile);

        assertThat(profile.getVersion()).isEqualTo(4);
        assertThat(profile.getSearchTermsVersion()).isEqualTo(2);
    }

    @Test
    void newYearsOfExperienceCountUpTheVersion() {
        UserProfile profile = stored();
        profile.setYearsExperience(null);

        assertThat(saved(profile).getVersion()).isEqualTo(4);
    }

    @Test
    void aNewLanguageLevelCountsUpTheVersion() {
        UserProfile profile = stored();
        profile.setLanguages(List.of(new Language(LanguageName.GERMAN, LanguageLevel.NATIVE), new Language(LanguageName.ENGLISH, LanguageLevel.ADVANCED)));

        assertThat(saved(profile).getVersion()).isEqualTo(4);
    }

    @Test
    void aRemovedLanguageCountsUpTheVersion() {
        UserProfile profile = stored();
        profile.setLanguages(List.of(new Language(LanguageName.GERMAN, LanguageLevel.NATIVE)));

        assertThat(saved(profile).getVersion()).isEqualTo(4);
    }

    @Test
    void reorderedLanguagesKeepTheVersion() {
        UserProfile profile = stored();
        profile.setLanguages(List.of(new Language(LanguageName.ENGLISH, LanguageLevel.VERY_GOOD), new Language(LanguageName.GERMAN, LanguageLevel.NATIVE)));

        assertThat(saved(profile).getVersion()).isEqualTo(3);
    }

    @Test
    void newSearchTermsCountUpOnlyTheSearchTermsVersion() {
        UserProfile profile = stored();
        profile.setSearchTerms(List.of("Kotlin"));
        saved(profile);

        assertThat(profile.getVersion()).isEqualTo(3);
        assertThat(profile.getSearchTermsVersion()).isEqualTo(3);
    }

    @Test
    void searchOnlyFieldsCountUpNeitherVersion() {
        UserProfile profile = stored();
        profile.setLocation("10115", "Berlin");
        profile.setSearchRadius(50);
        profile.setTemporaryAgencyWorkExcluded(true);
        saved(profile);

        assertThat(profile.getVersion()).isEqualTo(3);
        assertThat(profile.getSearchTermsVersion()).isEqualTo(2);
    }
}
