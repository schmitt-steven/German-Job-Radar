package io.github.schmittsteven.germanjobradar.profile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.YearMonth;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import io.github.schmittsteven.germanjobradar.persistence.RepositoryTest;
import io.github.schmittsteven.germanjobradar.places.GeoPoint;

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
        assertThat(profile.getEducations()).isEmpty();
        assertThat(profile.getCareerStations()).isEmpty();
        assertThat(profile.getSkills()).isEmpty();
        assertThat(profile.getPreferences()).isEmpty();
        assertThat(profile.getVersion()).isZero();
        assertThat(profile.getSearchTermsVersion()).isZero();
    }

    @Test
    void saveKeepsTheLanguagesInTheirOrder() {
        var languages = List.of(new Language(LanguageName.ENGLISH, LanguageLevel.VERY_GOOD), new Language(LanguageName.GERMAN, LanguageLevel.NATIVE));
        profiles.save(withLanguages(languages));

        assertThat(profiles.get().getLanguages()).isEqualTo(languages);
    }

    @Test
    void saveReplacesTheLanguages() {
        profiles.save(withLanguages(List.of(new Language(LanguageName.ENGLISH, LanguageLevel.BASIC), new Language(LanguageName.FRENCH, LanguageLevel.BASIC))));

        profiles.save(withLanguages(List.of(new Language(LanguageName.ENGLISH, LanguageLevel.ADVANCED))));

        assertThat(profiles.get().getLanguages()).containsExactly(new Language(LanguageName.ENGLISH, LanguageLevel.ADVANCED));
    }

    @Test
    void saveReplacesTheSkillsAndKeepsTheirOrder() {
        profiles.save(withSkills(List.of(new Skill("Java", SkillLevel.EXPERT), new Skill("Go", SkillLevel.MISSING))));
        var skills = List.of(new Skill("Kotlin", SkillLevel.BASICS), new Skill("Java", SkillLevel.EXPERIENCED));

        profiles.save(withSkills(skills));

        assertThat(profiles.get().getSkills()).isEqualTo(skills);
    }

    @Test
    void theTableAllowsEachSkillOnceRegardlessOfCase() {
        assertThatThrownBy(() -> profiles.save(withSkills(
                List.of(new Skill("Java", SkillLevel.EXPERT), new Skill("JAVA", SkillLevel.BASICS)))))
                .hasMessageContaining("UNIQUE constraint failed");
    }

    @Test
    void saveReplacesThePreferencesAndKeepsTheirOrder() {
        profiles.save(withPreferences(List.of(new Preference(PreferenceKind.MUST_HAVE, "Homeoffice möglich"))));
        var preferences = List.of(
                new Preference(PreferenceKind.NO_GO, "Reine Remote-Stelle"),
                new Preference(PreferenceKind.NICE_TO_HAVE, "Gehalt angegeben"));

        profiles.save(withPreferences(preferences));

        assertThat(profiles.get().getPreferences()).isEqualTo(preferences);
    }

    @Test
    void theTableAllowsEachPreferenceTextOnceRegardlessOfCase() {
        assertThatThrownBy(() -> profiles.save(withPreferences(List.of(
                new Preference(PreferenceKind.MUST_HAVE, "Homeoffice möglich"),
                new Preference(PreferenceKind.NICE_TO_HAVE, "HOMEOFFICE möglich")))))
                .hasMessageContaining("UNIQUE constraint failed");
    }

    @Test
    void saveReplacesTheEducationsAndKeepsTheirOrder() {
        profiles.save(withEducations(List.of(new Education(DegreeType.DIPLOM, "Physik"))));
        var educations = List.of(
                new Education(DegreeType.MASTER, "Informatik"),
                new Education(DegreeType.AUSBILDUNG, "Fachinformatiker"));

        profiles.save(withEducations(educations));

        assertThat(profiles.get().getEducations()).isEqualTo(educations);
    }

    @Test
    void theTableAllowsEachEducationOnceRegardlessOfCase() {
        profiles.save(withEducations(List.of(
                new Education(DegreeType.BACHELOR, "Informatik"),
                new Education(DegreeType.MASTER, "Informatik"))));

        assertThatThrownBy(() -> profiles.save(withEducations(List.of(
                new Education(DegreeType.BACHELOR, "Informatik"),
                new Education(DegreeType.BACHELOR, "INFORMATIK")))))
                .hasMessageContaining("UNIQUE constraint failed");
    }

    @Test
    void saveReplacesTheCareerStationsAndKeepsTheirOrder() {
        profiles.save(withStations(List.of(new CareerStation("Alt GmbH", "Werkstudent", YearMonth.of(2019, 10), null, null))));
        var stations = List.of(
                new CareerStation("Beispiel AG", "Backend-Entwickler", YearMonth.of(2022, 3), null, "Java, Spring"),
                new CareerStation("Alt GmbH", "Werkstudent", YearMonth.of(2019, 10), YearMonth.of(2022, 2), null));

        profiles.save(withStations(stations));

        assertThat(profiles.get().getCareerStations()).isEqualTo(stations);
    }

    @Test
    void theTableRejectsAStationThatEndsBeforeItStarts() {
        assertThatThrownBy(() -> profiles.save(withStations(List.of(
                new CareerStation("Beispiel AG", "Entwickler", YearMonth.of(2022, 3), YearMonth.of(2022, 2), null)))))
                .hasMessageContaining("CHECK constraint failed");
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
        var saved = new UserProfile();
        saved.setSearchTerms(List.of("Software-Entwickler"));
        saved.setLocation("50667", "Köln");
        saved.setSearchRadius(50);
        saved.setTemporaryAgencyWorkExcluded(true);
        saved.setLevel(CareerLevel.SENIOR);
        saved.setYearsExperience(4);
        profiles.save(saved);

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
        var profile = new UserProfile();
        profile.setYearsExperience(0);
        profiles.save(profile);

        assertThat(profiles.get().getYearsExperience()).isZero();
    }

    @Test
    void aMissingRadiusStaysNullNextToALocation() {
        var profile = new UserProfile();
        profile.setLocation("50667", "Köln");
        profiles.save(profile);

        assertThat(profiles.get().getSearchRadius()).isNull();
    }

    @Test
    void saveReplacesTheSearchTermsAndKeepsTheirOrder() {
        profiles.save(withSearchTerms(List.of("A")));

        profiles.save(withSearchTerms(List.of("C", "B")));

        assertThat(profiles.get().getSearchTerms()).containsExactly("C", "B");
    }

    @Test
    void saveCanClearEverything() {
        var filled = withSearchTerms(List.of("A"));
        filled.setLocation("50667", "Köln");
        filled.setSearchRadius(50);
        profiles.save(filled);

        profiles.save(new UserProfile());

        UserProfile profile = profiles.get();
        assertThat(profile.getSearchTerms()).isEmpty();
        assertThat(profile.getLocationPlz()).isNull();
        assertThat(profile.getSearchRadius()).isNull();
    }

    private static UserProfile withLanguages(List<Language> languages) {
        var profile = new UserProfile();
        profile.setLanguages(languages);
        return profile;
    }

    private static UserProfile withPreferences(List<Preference> preferences) {
        var profile = new UserProfile();
        profile.setPreferences(preferences);
        return profile;
    }

    private static UserProfile withEducations(List<Education> educations) {
        var profile = new UserProfile();
        profile.setEducations(educations);
        return profile;
    }

    private static UserProfile withStations(List<CareerStation> careerStations) {
        var profile = new UserProfile();
        profile.setCareerStations(careerStations);
        return profile;
    }

    private static UserProfile withSkills(List<Skill> skills) {
        var profile = new UserProfile();
        profile.setSkills(skills);
        return profile;
    }

    private static UserProfile withSearchTerms(List<String> searchTerms) {
        var profile = new UserProfile();
        profile.setSearchTerms(searchTerms);
        return profile;
    }

    @Test
    void theCoordinatesOfThePlaceAreSavedOnlyWhileItIsStillThePlace() {
        profiles.save(locatedIn("50667", "Köln"));

        profiles.saveLocationCoordinates("10115", BERLIN);
        assertThat(profiles.findLocationCoordinates()).isEmpty();

        profiles.saveLocationCoordinates("50667", KOELN);
        assertThat(profiles.findLocationCoordinates()).contains(KOELN);
    }

    @Test
    void aSaveKeepsTheCoordinatesUnlessThePlaceChanges() {
        profiles.save(locatedIn("50667", "Köln"));
        profiles.saveLocationCoordinates("50667", KOELN);

        UserProfile samePlace = locatedIn("50667", "Köln");
        samePlace.setSearchRadius(30);
        profiles.save(samePlace);
        assertThat(profiles.findLocationCoordinates()).contains(KOELN);

        profiles.save(locatedIn("10115", "Berlin"));
        assertThat(profiles.findLocationCoordinates()).isEmpty();
    }

    private static final GeoPoint KOELN = new GeoPoint(50.9514309, 6.969884);
    private static final GeoPoint BERLIN = new GeoPoint(52.52, 13.405);

    private static UserProfile locatedIn(String plz, String name) {
        var profile = new UserProfile();
        profile.setLocation(plz, name);
        return profile;
    }
}
