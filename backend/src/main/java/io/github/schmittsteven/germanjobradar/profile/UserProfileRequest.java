package io.github.schmittsteven.germanjobradar.profile;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

import org.jspecify.annotations.Nullable;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UserProfileRequest(
    @NotNull(message = "Die Suchbegriffe fehlen.")
    @Size(max = 1, message = "Es ist höchstens 1 Suchbegriff erlaubt.")
    List<String> searchTerms,
    @Nullable String locationPlz,
    @Nullable String locationName,
    @Nullable
    @Min(value = 1, message = "Der Radius muss zwischen 1 und 100 km liegen.")
    @Max(value = 100, message = "Der Radius muss zwischen 1 und 100 km liegen.")
    Integer searchRadius,
    @NotNull(message = "Die Einstellung zur Zeitarbeit fehlt.")
    Boolean isTemporaryAgencyWorkExcluded,
    @Nullable CareerLevel level,
    @Nullable
    @Min(value = 0, message = "Die Berufserfahrung darf nicht negativ sein.")
    @Max(value = 50, message = "Die Berufserfahrung muss zwischen 0 und 50 Jahren liegen.")
    Integer yearsExperience,
    @NotNull(message = "Die Sprachen fehlen.")
    List<@NotNull(message = "Eine Sprache ist leer.") @Valid Language> languages,
    @NotNull(message = "Die Abschlüsse fehlen.")
    @Size(max = 10, message = "Es sind höchstens 10 Abschlüsse erlaubt.")
    List<@NotNull(message = "Ein Abschluss ist leer.") @Valid Education> educations,
    @NotNull(message = "Die Stationen fehlen.")
    @Size(max = 10, message = "Es sind höchstens 10 Stationen erlaubt.")
    List<@NotNull(message = "Eine Station ist leer.") @Valid CareerStation> careerStations,
    @NotNull(message = "Die Skills fehlen.")
    List<@NotNull(message = "Ein Skill ist leer.") @Valid Skill> skills,
    @NotNull(message = "Die Präferenzen fehlen.")
    List<@NotNull(message = "Eine Präferenz ist leer.") @Valid Preference> preferences) {

    public UserProfile toProfile() {
        var profile = new UserProfile();
        profile.setSearchTerms(searchTerms);
        profile.setLocation(locationPlz, locationName);
        profile.setSearchRadius(searchRadius);
        profile.setTemporaryAgencyWorkExcluded(isTemporaryAgencyWorkExcluded);
        profile.setLevel(level);
        profile.setYearsExperience(yearsExperience);
        profile.setLanguages(languages);
        profile.setEducations(educations);
        profile.setCareerStations(careerStations);
        profile.setSkills(skills);
        profile.setPreferences(preferences);
        return profile;
    }

    @AssertTrue(message = "PLZ und Ortsname müssen zusammen angegeben werden.")
    public boolean isLocationComplete() {
        return (locationPlz == null) == (locationName == null);
    }

    @AssertTrue(message = "Jede Sprache darf nur einmal vorkommen.")
    public boolean isEveryLanguageOnce() {
        if (languages == null) {
            return true;
        }
        var names = new HashSet<LanguageName>();
        return languages.stream().allMatch(language -> language == null || names.add(language.name()));
    }

    // Two degrees of one type are fine in different subjects.
    @AssertTrue(message = "Jeder Abschluss darf nur einmal vorkommen.")
    public boolean isEveryEducationOnce() {
        if (educations == null) {
            return true;
        }
        var keys = new HashSet<String>();
        return educations.stream().allMatch(education -> education == null || education.fieldOfStudy() == null
                || keys.add(education.degreeType() + " " + education.fieldOfStudy().toLowerCase(Locale.ROOT)));
    }

    // "Java" and "java" are the same skill.
    @AssertTrue(message = "Jeder Skill darf nur einmal vorkommen.")
    public boolean isEverySkillOnce() {
        if (skills == null) {
            return true;
        }
        var names = new HashSet<String>();
        return skills.stream().allMatch(skill -> skill == null || skill.name() == null
                || names.add(skill.name().toLowerCase(Locale.ROOT)));
    }

    // Each preference is one model question per job.
    @AssertTrue(message = "Es sind höchstens 10 Präferenzen je Art erlaubt.")
    public boolean isAtMostTenPreferencesPerKind() {
        if (preferences == null) {
            return true;
        }
        return preferences.stream()
                .filter(preference -> preference != null && preference.kind() != null)
                .collect(Collectors.groupingBy(Preference::kind, Collectors.counting()))
                .values().stream()
                .allMatch(count -> count <= 10);
    }

    // The same text twice contradicts itself when the kinds differ, and is a duplicate when they don't.
    @AssertTrue(message = "Jede Präferenz darf nur einmal vorkommen.")
    public boolean isEveryPreferenceOnce() {
        if (preferences == null) {
            return true;
        }
        var texts = new HashSet<String>();
        return preferences.stream().allMatch(preference -> preference == null || preference.text() == null
                || texts.add(preference.text().toLowerCase(Locale.ROOT)));
    }
}
