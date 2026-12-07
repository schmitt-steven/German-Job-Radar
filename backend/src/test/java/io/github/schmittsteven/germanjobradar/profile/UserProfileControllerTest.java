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

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import io.github.schmittsteven.germanjobradar.places.PlaceDirectory;
import io.github.schmittsteven.germanjobradar.web.ApiExceptionHandler;

class UserProfileControllerTest {

    private final UserProfileRepository repository = mock(UserProfileRepository.class);

    private final MockMvc mvc = MockMvcBuilders
            .standaloneSetup(new UserProfileController(new UserProfileService(repository), new PlaceDirectory()))
            .setControllerAdvice(new ApiExceptionHandler())
            .build();

    @BeforeEach
    void storeAnEmptyProfile() {
        when(repository.get()).thenReturn(new UserProfile());
    }

    @Test
    void getReturnsTheStoredProfile() throws Exception {
        var stored = new UserProfile(List.of("Software-Entwickler"), "50667", "Köln", 50, false, CareerLevel.MID, 4, List.of());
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
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchTerms": ["Software-Entwickler"], "locationPlz": "50667", "locationName": "Köln", "searchRadius": 50}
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
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchTerms": [], "locationPlz": null, "locationName": null, "searchRadius": null}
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
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchTerms": ["Software-Entwickler"], "searchRadius": null}
                """).andExpect(status().isOk());
        saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchTerms": [], "locationPlz": "50667", "locationName": "Köln"}
                """).andExpect(status().isOk());
        saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchTerms": [], "searchRadius": 30}
                """).andExpect(status().isOk());
    }

    @Test
    void missingSearchTermsAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchRadius": 30}
                """));
    }

    @Test
    void putSavesTheZeitarbeitSwitch() throws Exception {
        saveProfile("""
                {"searchTerms": [], "languages": [], "isTemporaryAgencyWorkExcluded": true}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isTemporaryAgencyWorkExcluded").value(true));

        verify(repository).save(argThat(UserProfile::isTemporaryAgencyWorkExcluded));
    }

    @Test
    void aMissingZeitarbeitSwitchIsInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "languages": []}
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
    void missingLanguagesAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false}
                """));
    }

    @Test
    void putSavesTheLevel() throws Exception {
        saveProfile("""
                {"searchTerms": [], "languages": [], "isTemporaryAgencyWorkExcluded": false, "level": "SENIOR"}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.level").value("SENIOR"));

        verify(repository).save(argThat(profile -> profile.getLevel() == CareerLevel.SENIOR));
    }

    @Test
    void anUnknownLevelIsInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "languages": [], "isTemporaryAgencyWorkExcluded": false, "level": "GURU"}
                """));
    }

    @Test
    void putSavesTheYearsOfExperience() throws Exception {
        saveProfile("""
                {"searchTerms": [], "languages": [], "isTemporaryAgencyWorkExcluded": false, "yearsExperience": 0}
                """)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.yearsExperience").value(0));

        verify(repository).save(argThat(profile -> Integer.valueOf(0).equals(profile.getYearsExperience())));
    }

    @Test
    void negativeYearsOfExperienceAreInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"searchTerms": [], "languages": [], "isTemporaryAgencyWorkExcluded": false, "yearsExperience": -1}
                """));
    }

    @Test
    void putIgnoresVersionsInTheRequest() throws Exception {
        saveProfile("""
                {"searchTerms": [], "languages": [], "isTemporaryAgencyWorkExcluded": false, "version": 99, "searchTermsVersion": 99}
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
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchTerms": ["Software-Entwickler"], "locationPlz": "50667", "searchRadius": 50}
                """));
    }

    @Test
    void aPlaceWithoutAPlzIsInvalid() throws Exception {
        expectInvalid(saveProfile("""
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchTerms": ["Software-Entwickler"], "locationName": "Köln", "searchRadius": 50}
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

    private static String withLanguages(String languages) {
        return """
                {"searchTerms": [], "isTemporaryAgencyWorkExcluded": false, "languages": %s}
                """.formatted(languages);
    }

    private static String profileJson(String searchTerms, String plz, String name, String radius) {
        return """
                {"isTemporaryAgencyWorkExcluded": false, "languages": [], "searchTerms": %s, "locationPlz": "%s", "locationName": "%s", "searchRadius": %s}
                """.formatted(searchTerms, plz, name, radius);
    }

    private void expectInvalid(ResultActions result) throws Exception {
        result.andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
                .andExpect(jsonPath("$.instance").value("/api/profile"));
        verify(repository, never()).save(any(UserProfile.class));
    }

}
