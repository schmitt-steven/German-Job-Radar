package io.github.schmittsteven.germanjobradar.profile;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Year;
import java.time.YearMonth;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import io.github.schmittsteven.germanjobradar.places.PlaceDirectory;
import io.github.schmittsteven.germanjobradar.relevance.RelevanceUpdater;
import io.github.schmittsteven.germanjobradar.web.ApiExceptionHandler;

class UserProfileControllerTest {

    private final UserProfileRepository repository = mock(UserProfileRepository.class);

    private final MockMvc mvc = MockMvcBuilders
            .standaloneSetup(new UserProfileController(new UserProfileService(repository, mock(RelevanceUpdater.class)), new PlaceDirectory()))
            .setControllerAdvice(new ApiExceptionHandler())
            .build();

    @BeforeEach
    void storeAnEmptyProfile() {
        when(repository.get()).thenReturn(new UserProfile());
    }

    @Test
    void getReturnsTheStoredProfile() throws Exception {
        var stored = new UserProfile();
        stored.setSearchTerms(List.of("Software-Entwickler"));
        stored.setLocation("50667", "Köln");
        stored.setSearchRadius(50);
        stored.setLevel(CareerLevel.MID);
        stored.setYearsExperience(4);
        stored.setVersions(3, 2);
        when(repository.get()).thenReturn(stored);

        mvc.perform(get("/api/profile"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.searchTerms[0]").value("Software-Entwickler"))
                .andExpect(jsonPath("$.locationPlz").value("50667"))
                .andExpect(jsonPath("$.locationName").value("Köln"))
                .andExpect(jsonPath("$.searchRadius").value(50))
                .andExpect(jsonPath("$.isTemporaryAgencyWorkExcluded").value(false))
                .andExpect(jsonPath("$.level").value("MID"))
                .andExpect(jsonPath("$.yearsExperience").value(4))
                .andExpect(jsonPath("$.version").value(3))
                .andExpect(jsonPath("$.searchTermsVersion").value(2));
    }

    @Test
    void putSavesAndReturnsTheProfile() throws Exception {
        saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchTerms": ["Software-Entwickler"], "locationPlz": "50667", "locationName": "Köln", "searchRadius": 50}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.searchTerms[0]").value("Software-Entwickler"))
                .andExpect(jsonPath("$.locationPlz").value("50667"))
                .andExpect(jsonPath("$.locationName").value("Köln"))
                .andExpect(jsonPath("$.searchRadius").value(50));

        verify(repository).save(any(UserProfile.class));
    }

    @Test
    void anEmptyProfileCanBeSaved() throws Exception {
        saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchTerms": [], "locationPlz": null, "locationName": null, "searchRadius": null}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.searchTerms").isEmpty())
                .andExpect(jsonPath("$.locationPlz").doesNotExist())
                .andExpect(jsonPath("$.searchRadius").doesNotExist());

        verify(repository).save(any(UserProfile.class));
    }

    @Test
    void aPartialProfileCanBeSaved() throws Exception {
        saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchTerms": ["Software-Entwickler"], "searchRadius": null}
                """).andExpect(status().isOk());
        saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchTerms": [], "locationPlz": "50667", "locationName": "Köln"}
                """).andExpect(status().isOk());
        saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchTerms": [], "searchRadius": 30}
                """).andExpect(status().isOk());
    }

    @Test
    void missingSearchTermsAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchRadius": 30}
                """));
    }

    @Test
    void putSavesTheZeitarbeitSwitch() throws Exception {
        saveProfile("""
                {"searchTerms": [], "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "isTemporaryAgencyWorkExcluded": true}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isTemporaryAgencyWorkExcluded").value(true));

        verify(repository).save(argThat(UserProfile::isTemporaryAgencyWorkExcluded));
    }

    @Test
    void aMissingZeitarbeitSwitchIsInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": []}
                """));
    }

    @Test
    void putSavesTheLanguagesInTheirOrder() throws Exception {
        saveProfile(withLanguages("""
                [{"name": "ENGLISH", "level": "VERY_GOOD"}, {"name": "GERMAN", "level": "NATIVE"}]"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.languages[0].name").value("ENGLISH"))
                .andExpect(jsonPath("$.languages[0].level").value("VERY_GOOD"))
                .andExpect(jsonPath("$.languages[1].name").value("GERMAN"));

        verify(repository).save(argThat(profile -> profile.getLanguages().equals(List.of(
                new Language(LanguageName.ENGLISH, LanguageLevel.VERY_GOOD),
                new Language(LanguageName.GERMAN, LanguageLevel.NATIVE)))));
    }

    @Test
    void aLanguageOutsideTheListIsInvalid() throws Exception {
        expectInvalid(saveProfile(withLanguages("""
                [{"name": "KLINGON", "level": "BASIC"}]""")));
        expectInvalid(saveProfile(withLanguages("""
                [{"name": "en", "level": "BASIC"}]""")));
    }

    @Test
    void aLanguageTwiceIsInvalid() throws Exception {
        expectInvalid(saveProfile(withLanguages("""
                [{"name": "ENGLISH", "level": "BASIC"}, {"name": "ENGLISH", "level": "NATIVE"}]""")));
    }

    @Test
    void aLanguageWithoutNameOrLevelIsInvalid() throws Exception {
        expectInvalid(saveProfile(withLanguages("""
                [{"name": "ENGLISH"}]""")));
        expectInvalid(saveProfile(withLanguages("""
                [{"level": "BASIC"}]""")));
        expectInvalid(saveProfile(withLanguages("""
                [null]""")));
    }

    @Test
    void anUnknownLanguageLevelIsInvalid() throws Exception {
        expectInvalid(saveProfile(withLanguages("""
                [{"name": "ENGLISH", "level": "C1"}]""")));
    }

    @Test
    void putSavesTheSkillsTrimmedAndInTheirOrder() throws Exception {
        saveProfile(withSkills("""
                [{"name": " Spring Boot ", "level": "EXPERIENCED"}, {"name": "Go", "level": "MISSING"}]"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skills[0].name").value("Spring Boot"))
                .andExpect(jsonPath("$.skills[0].level").value("EXPERIENCED"))
                .andExpect(jsonPath("$.skills[1].name").value("Go"));

        verify(repository).save(argThat(profile -> profile.getSkills().equals(List.of(
                new Skill("Spring Boot", SkillLevel.EXPERIENCED),
                new Skill("Go", SkillLevel.MISSING)))));
    }

    @Test
    void aSkillTwiceIsInvalidRegardlessOfCase() throws Exception {
        expectInvalid(saveProfile(withSkills("""
                [{"name": "Java", "level": "EXPERT"}, {"name": "java ", "level": "BASICS"}]""")));
    }

    @Test
    void aSkillWithoutNameOrLevelIsInvalid() throws Exception {
        expectInvalid(saveProfile(withSkills("""
                [{"name": "   ", "level": "EXPERT"}]""")));
        expectInvalid(saveProfile(withSkills("""
                [{"level": "EXPERT"}]""")));
        expectInvalid(saveProfile(withSkills("""
                [{"name": "Java"}]""")));
        expectInvalid(saveProfile(withSkills("""
                [null]""")));
    }

    @Test
    void aSkillNameOf50CharactersIsValid() throws Exception {
        saveProfile(withSkills("""
                [{"name": "%s", "level": "EXPERT"}]""".formatted("a".repeat(50))))
                .andExpect(status().isOk());
    }

    @Test
    void aSkillNameOver50CharactersIsInvalid() throws Exception {
        expectInvalid(saveProfile(withSkills("""
                [{"name": "%s", "level": "EXPERT"}]""".formatted("a".repeat(51)))));
    }

    @Test
    void anUnknownSkillLevelIsInvalid() throws Exception {
        expectInvalid(saveProfile(withSkills("""
                [{"name": "Java", "level": "SENIOR"}]""")));
    }

    @Test
    void missingSkillsAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": [], "preferences": []}
                """));
    }

    @Test
    void putSavesTheEducationsTrimmedAndInTheirOrder() throws Exception {
        saveProfile(withEducations("""
                [{"degreeType": "MASTER", "fieldOfStudy": " Informatik "}, {"degreeType": "AUSBILDUNG", "fieldOfStudy": "Fachinformatiker"}]"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.educations[0].degreeType").value("MASTER"))
                .andExpect(jsonPath("$.educations[0].fieldOfStudy").value("Informatik"))
                .andExpect(jsonPath("$.educations[1].degreeType").value("AUSBILDUNG"));

        verify(repository).save(argThat(profile -> profile.getEducations().equals(List.of(
                new Education(DegreeType.MASTER, "Informatik"),
                new Education(DegreeType.AUSBILDUNG, "Fachinformatiker")))));
    }

    @Test
    void oneDegreeTypeInTwoSubjectsIsValid() throws Exception {
        saveProfile(withEducations("""
                [{"degreeType": "BACHELOR", "fieldOfStudy": "Informatik"}, {"degreeType": "BACHELOR", "fieldOfStudy": "Mathematik"}]"""))
                .andExpect(status().isOk());
    }

    @Test
    void anEducationTwiceIsInvalidRegardlessOfCase() throws Exception {
        expectInvalid(saveProfile(withEducations("""
                [{"degreeType": "BACHELOR", "fieldOfStudy": "Informatik"}, {"degreeType": "BACHELOR", "fieldOfStudy": "informatik"}]""")));
    }

    @Test
    void anEducationWithoutTypeOrSubjectIsInvalid() throws Exception {
        expectInvalid(saveProfile(withEducations("""
                [{"degreeType": "BACHELOR", "fieldOfStudy": "  "}]""")));
        expectInvalid(saveProfile(withEducations("""
                [{"degreeType": "BACHELOR"}]""")));
        expectInvalid(saveProfile(withEducations("""
                [{"fieldOfStudy": "Informatik"}]""")));
        expectInvalid(saveProfile(withEducations("""
                [null]""")));
    }

    @Test
    void aSubjectOver100CharactersIsInvalid() throws Exception {
        expectInvalid(saveProfile(withEducations("""
                [{"degreeType": "OTHER", "fieldOfStudy": "%s"}]""".formatted("a".repeat(101)))));
    }

    @Test
    void anUnknownDegreeTypeIsInvalid() throws Exception {
        expectInvalid(saveProfile(withEducations("""
                [{"degreeType": "ABITUR", "fieldOfStudy": "Allgemeine Hochschulreife"}]""")));
    }

    @Test
    void tenEducationsAreValid() throws Exception {
        saveProfile(withEducations(educations(10))).andExpect(status().isOk());
    }

    @Test
    void elevenEducationsAreInvalid() throws Exception {
        expectInvalid(saveProfile(withEducations(educations(11))));
    }

    @Test
    void missingEducationsAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": [], "careerStations": [], "skills": [], "preferences": []}
                """));
    }

    @Test
    void putSavesTheCareerStationsTrimmedAndInTheirOrder() throws Exception {
        saveProfile(withStations("""
                [{"employer": " Beispiel AG ", "role": " Backend-Entwickler ", "startDate": "2022-03", "endDate": null, "description": " Java, Spring "},
                 {"employer": "Alt GmbH", "role": "Werkstudent", "startDate": "2019-10", "endDate": "2022-02", "description": "  "}]"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.careerStations[0].employer").value("Beispiel AG"))
                .andExpect(jsonPath("$.careerStations[0].startDate").value("2022-03"))
                .andExpect(jsonPath("$.careerStations[0].endDate").doesNotExist())
                .andExpect(jsonPath("$.careerStations[0].endNotBeforeStart").doesNotExist())
                .andExpect(jsonPath("$.careerStations[0].inPlausibleYears").doesNotExist())
                .andExpect(jsonPath("$.careerStations[1].endDate").value("2022-02"));

        verify(repository).save(argThat(profile -> profile.getCareerStations().equals(List.of(
                new CareerStation("Beispiel AG", "Backend-Entwickler", YearMonth.of(2022, 3), null, "Java, Spring"),
                new CareerStation("Alt GmbH", "Werkstudent", YearMonth.of(2019, 10), YearMonth.of(2022, 2), null)))));
    }

    @Test
    void aStationThatEndsInItsStartMonthIsValid() throws Exception {
        saveProfile(withStations("[" + station("\"2022-03\"", "\"2022-03\"") + "]")).andExpect(status().isOk());
    }

    @Test
    void aStationFrom1950ToTheEndOfThisYearIsValid() throws Exception {
        saveProfile(withStations("[" + station("\"1950-01\"", "\"%d-12\"".formatted(Year.now().getValue())) + "]"))
                .andExpect(status().isOk());
    }

    @Test
    void aStationThatEndsBeforeItStartsIsInvalid() throws Exception {
        expectInvalid(saveProfile(withStations("[" + station("\"2022-03\"", "\"2022-02\"") + "]")));
    }

    @Test
    void aStationOutsideThePlausibleYearsIsInvalid() throws Exception {
        expectInvalid(saveProfile(withStations("[" + station("\"1949-12\"", "null") + "]")));
        expectInvalid(saveProfile(withStations("[" + station("\"2022-03\"", "\"%d-01\"".formatted(Year.now().getValue() + 1)) + "]")));
    }

    @Test
    void aStationWithoutEmployerRoleOrStartIsInvalid() throws Exception {
        expectInvalid(saveProfile(withStations("""
                [{"employer": " ", "role": "Entwickler", "startDate": "2022-03"}]""")));
        expectInvalid(saveProfile(withStations("""
                [{"employer": "Beispiel AG", "startDate": "2022-03"}]""")));
        expectInvalid(saveProfile(withStations("[" + station("null", "null") + "]")));
        expectInvalid(saveProfile(withStations("[null]")));
    }

    @Test
    void aMalformedDateIsInvalid() throws Exception {
        expectInvalid(saveProfile(withStations("[" + station("\"03/2022\"", "null") + "]")));
    }

    @Test
    void tooLongStationTextsAreInvalid() throws Exception {
        expectInvalid(saveProfile(withStations("""
                [{"employer": "%s", "role": "Entwickler", "startDate": "2022-03"}]""".formatted("a".repeat(101)))));
        expectInvalid(saveProfile(withStations("""
                [{"employer": "Beispiel AG", "role": "Entwickler", "startDate": "2022-03", "description": "%s"}]"""
                .formatted("a".repeat(2001)))));
    }

    @Test
    void tenStationsAreValid() throws Exception {
        saveProfile(withStations(stations(10))).andExpect(status().isOk());
    }

    @Test
    void elevenStationsAreInvalid() throws Exception {
        expectInvalid(saveProfile(withStations(stations(11))));
    }

    @Test
    void missingCareerStationsAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "skills": [], "preferences": []}
                """));
    }

    @Test
    void putSavesThePreferencesTrimmedAndInTheirOrder() throws Exception {
        saveProfile(withPreferences("""
                [{"kind": "NO_GO", "text": " Reine Remote-Stelle "}, {"kind": "MUST_HAVE", "text": "Homeoffice möglich"}]"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.preferences[0].kind").value("NO_GO"))
                .andExpect(jsonPath("$.preferences[0].text").value("Reine Remote-Stelle"))
                .andExpect(jsonPath("$.preferences[1].kind").value("MUST_HAVE"));

        verify(repository).save(argThat(profile -> profile.getPreferences().equals(List.of(
                new Preference(PreferenceKind.NO_GO, "Reine Remote-Stelle"),
                new Preference(PreferenceKind.MUST_HAVE, "Homeoffice möglich")))));
    }

    @Test
    void aPreferenceTextTwiceIsInvalidRegardlessOfKindAndCase() throws Exception {
        expectInvalid(saveProfile(withPreferences("""
                [{"kind": "MUST_HAVE", "text": "Homeoffice möglich"}, {"kind": "NICE_TO_HAVE", "text": "homeoffice möglich"}]""")));
    }

    @Test
    void aPreferenceWithoutKindOrTextIsInvalid() throws Exception {
        expectInvalid(saveProfile(withPreferences("""
                [{"kind": "NO_GO", "text": "  "}]""")));
        expectInvalid(saveProfile(withPreferences("""
                [{"kind": "NO_GO"}]""")));
        expectInvalid(saveProfile(withPreferences("""
                [{"text": "Homeoffice möglich"}]""")));
        expectInvalid(saveProfile(withPreferences("""
                [null]""")));
    }

    @Test
    void aPreferenceOf100CharactersIsValid() throws Exception {
        saveProfile(withPreferences("""
                [{"kind": "NICE_TO_HAVE", "text": "%s"}]""".formatted("a".repeat(100))))
                .andExpect(status().isOk());
    }

    @Test
    void aPreferenceOver100CharactersIsInvalid() throws Exception {
        expectInvalid(saveProfile(withPreferences("""
                [{"kind": "NICE_TO_HAVE", "text": "%s"}]""".formatted("a".repeat(101)))));
    }

    @Test
    void tenPreferencesOfEachKindAreValid() throws Exception {
        saveProfile(withPreferences("[%s, %s, %s]".formatted(
                preferences("MUST_HAVE", 10), preferences("NO_GO", 10), preferences("NICE_TO_HAVE", 10))))
                .andExpect(status().isOk());
    }

    @Test
    void elevenPreferencesOfOneKindAreInvalid() throws Exception {
        expectInvalid(saveProfile(withPreferences("[%s]".formatted(preferences("NO_GO", 11)))));
    }

    @Test
    void anUnknownPreferenceKindIsInvalid() throws Exception {
        expectInvalid(saveProfile(withPreferences("""
                [{"kind": "MAYBE", "text": "Homeoffice möglich"}]""")));
    }

    @Test
    void missingPreferencesAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": []}
                """));
    }

    @Test
    void missingLanguagesAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "educations": [], "careerStations": [], "skills": [], "preferences": []}
                """));
    }

    @Test
    void putSavesTheLevel() throws Exception {
        saveProfile("""
                {"searchTerms": [], "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "isTemporaryAgencyWorkExcluded": false, "level": "SENIOR"}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.level").value("SENIOR"));

        verify(repository).save(argThat(profile -> profile.getLevel() == CareerLevel.SENIOR));
    }

    @Test
    void anUnknownLevelIsInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "isTemporaryAgencyWorkExcluded": false, "level": "GURU"}
                """));
    }

    @Test
    void putSavesTheYearsOfExperience() throws Exception {
        saveProfile("""
                {"searchTerms": [], "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "isTemporaryAgencyWorkExcluded": false, "yearsExperience": 0}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.yearsExperience").value(0));

        verify(repository).save(argThat(profile -> Integer.valueOf(0).equals(profile.getYearsExperience())));
    }

    @Test
    void negativeYearsOfExperienceAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "isTemporaryAgencyWorkExcluded": false, "yearsExperience": -1}
                """));
    }

    @Test
    void putIgnoresVersionsInTheRequest() throws Exception {
        saveProfile("""
                {"searchTerms": [], "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "isTemporaryAgencyWorkExcluded": false, "version": 99, "searchTermsVersion": 99}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(0))
                .andExpect(jsonPath("$.searchTermsVersion").value(0));
    }

    @Test
    void theRadiusLimitsAreInclusive() throws Exception {
        saveProfile(profileJson("[\"Software-Entwickler\"]", "50667", "Köln", "1")).andExpect(status().isOk());
        saveProfile(profileJson("[\"Software-Entwickler\"]", "50667", "Köln", "100")).andExpect(status().isOk());
    }

    @Test
    void aRadiusOutsideOneToHundredIsInvalid() throws Exception {
        expectInvalid(saveProfile(profileJson("[\"Software-Entwickler\"]", "50667", "Köln", "0")));
        expectInvalid(saveProfile(profileJson("[\"Software-Entwickler\"]", "50667", "Köln", "101")));
    }

    @Test
    void moreThanOneSearchTermIsInvalid() throws Exception {
        expectInvalid(saveProfile(profileJson("[\"Java\", \"Kotlin\"]", "50667", "Köln", "50")));
    }

    @Test
    void aPlzWithoutAPlaceIsInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchTerms": ["Software-Entwickler"], "locationPlz": "50667", "searchRadius": 50}
                """));
    }

    @Test
    void aPlaceWithoutAPlzIsInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchTerms": ["Software-Entwickler"], "locationName": "Köln", "searchRadius": 50}
                """));
    }

    @Test
    void aPlzOfAnotherPlaceIsInvalid() throws Exception {
        expectInvalid(saveProfile(profileJson("[\"Software-Entwickler\"]", "10115", "Köln", "50")));
    }

    @Test
    void aPlaceThatDoesNotExistIsInvalid() throws Exception {
        expectInvalid(saveProfile(profileJson("[\"Software-Entwickler\"]", "99999", "Zzqxkv", "50")));
    }

    private ResultActions saveProfile(String json) throws Exception {
        return mvc.perform(put("/api/profile").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    // Identical stations are fine, a promotion or a return can look alike.
    private static String stations(int count) {
        return IntStream.range(0, count)
                .mapToObj(i -> station("\"2022-03\"", "null"))
                .collect(Collectors.joining(", ", "[", "]"));
    }

    private static String educations(int count) {
        return IntStream.range(0, count)
                .mapToObj(i -> """
                        {"degreeType": "OTHER", "fieldOfStudy": "Fach %d"}""".formatted(i))
                .collect(Collectors.joining(", ", "[", "]"));
    }

    /** Distinct preferences of one kind, as comma-separated JSON objects. */
    private static String preferences(String kind, int count) {
        return IntStream.range(0, count)
                .mapToObj(i -> """
                        {"kind": "%s", "text": "%s %d"}""".formatted(kind, kind, i))
                .collect(Collectors.joining(", "));
    }

    private static String withEducations(String educations) {
        return """
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": %s, "careerStations": [], "skills": [], "preferences": []}
                """.formatted(educations);
    }

    private static String withStations(String careerStations) {
        return """
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": %s, "skills": [], "preferences": []}
                """.formatted(careerStations);
    }

    private static String station(String startDate, String endDate) {
        return """
                {"employer": "Beispiel AG", "role": "Entwickler", "startDate": %s, "endDate": %s}""".formatted(startDate, endDate);
    }

    private static String withPreferences(String preferences) {
        return """
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": %s}
                """.formatted(preferences);
    }

    private static String withSkills(String skills) {
        return """
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": %s, "preferences": []}
                """.formatted(skills);
    }

    private static String withLanguages(String languages) {
        return """
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": %s, "educations": [], "careerStations": [], "skills": [], "preferences": []}
                """.formatted(languages);
    }

    private static String profileJson(String searchTerms, String plz, String name, String radius) {
        return """
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "educations": [], "careerStations": [], "skills": [], "preferences": [], "searchTerms": %s, "locationPlz": "%s", "locationName": "%s", "searchRadius": %s}
                """.formatted(searchTerms, plz, name, radius);
    }

    private void expectInvalid(ResultActions result) throws Exception {
        result.andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
                .andExpect(jsonPath("$.instance").value("/api/profile"));
        verify(repository, never()).save(any(UserProfile.class));
    }

}
