package io.github.schmittsteven.germanjobradar.profile;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.YearMonth;
import java.util.List;

import org.junit.jupiter.api.Test;

class UserProfileTest {

    private static UserProfile stored() {
        var profile = new UserProfile();
        profile.setSearchTerms(List.of("Java"));
        profile.setLocation("50667", "Köln");
        profile.setSearchRadius(30);
        profile.setLevel(CareerLevel.MID);
        profile.setYearsExperience(4);
        profile.setLanguages(List.of(new Language(LanguageName.GERMAN, LanguageLevel.NATIVE), new Language(LanguageName.ENGLISH, LanguageLevel.VERY_GOOD)));
        profile.setSkills(List.of(new Skill("Java", SkillLevel.EXPERT), new Skill("Go", SkillLevel.MISSING)));
        profile.setPreferences(List.of(
                new Preference(PreferenceKind.MUST_HAVE, "Homeoffice möglich"),
                new Preference(PreferenceKind.NO_GO, "Reine Remote-Stelle")));
        profile.setEducations(List.of(new Education(DegreeType.BACHELOR, "Informatik"), new Education(DegreeType.MASTER, "Informatik")));
        profile.setCareerStations(List.of(
                new CareerStation("Beispiel AG", "Java-Entwickler", YearMonth.of(2022, 3), null, null),
                new CareerStation("Alt GmbH", "Assembler-Entwickler", YearMonth.of(2019, 1), YearMonth.of(2022, 2), null)));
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
    void aNewSkillLevelCountsUpTheVersion() {
        UserProfile profile = stored();
        profile.setSkills(List.of(new Skill("Java", SkillLevel.EXPERT), new Skill("Go", SkillLevel.BASICS)));

        assertThat(saved(profile).getVersion()).isEqualTo(4);
    }

    @Test
    void reorderedSkillsKeepTheVersion() {
        UserProfile profile = stored();
        profile.setSkills(List.of(new Skill("Go", SkillLevel.MISSING), new Skill("Java", SkillLevel.EXPERT)));

        assertThat(saved(profile).getVersion()).isEqualTo(3);
    }

    @Test
    void aPreferenceOfAnotherKindCountsUpTheVersion() {
        UserProfile profile = stored();
        profile.setPreferences(List.of(
                new Preference(PreferenceKind.NICE_TO_HAVE, "Homeoffice möglich"),
                new Preference(PreferenceKind.NO_GO, "Reine Remote-Stelle")));

        assertThat(saved(profile).getVersion()).isEqualTo(4);
    }

    @Test
    void reorderedPreferencesKeepTheVersion() {
        UserProfile profile = stored();
        profile.setPreferences(List.of(
                new Preference(PreferenceKind.NO_GO, "Reine Remote-Stelle"),
                new Preference(PreferenceKind.MUST_HAVE, "Homeoffice möglich")));

        assertThat(saved(profile).getVersion()).isEqualTo(3);
    }

    @Test
    void aNewEducationCountsUpTheVersion() {
        UserProfile profile = stored();
        profile.setEducations(List.of(new Education(DegreeType.BACHELOR, "Informatik")));

        assertThat(saved(profile).getVersion()).isEqualTo(4);
    }

    @Test
    void reorderedEducationsKeepTheVersion() {
        UserProfile profile = stored();
        profile.setEducations(List.of(new Education(DegreeType.MASTER, "Informatik"), new Education(DegreeType.BACHELOR, "Informatik")));

        assertThat(saved(profile).getVersion()).isEqualTo(3);
    }

    @Test
    void aChangedStationCountsUpTheVersion() {
        UserProfile profile = stored();
        profile.setCareerStations(List.of(
                new CareerStation("Beispiel AG", "Java-Entwickler", YearMonth.of(2022, 3), YearMonth.of(2026, 11), null),
                new CareerStation("Alt GmbH", "Assembler-Entwickler", YearMonth.of(2019, 1), YearMonth.of(2022, 2), null)));

        assertThat(saved(profile).getVersion()).isEqualTo(4);
    }

    @Test
    void reorderedStationsKeepTheVersion() {
        UserProfile profile = stored();
        profile.setCareerStations(List.of(
                new CareerStation("Alt GmbH", "Assembler-Entwickler", YearMonth.of(2019, 1), YearMonth.of(2022, 2), null),
                new CareerStation("Beispiel AG", "Java-Entwickler", YearMonth.of(2022, 3), null, null)));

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
