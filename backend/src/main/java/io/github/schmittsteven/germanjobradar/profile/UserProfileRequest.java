package io.github.schmittsteven.germanjobradar.profile;

import java.util.HashSet;
import java.util.List;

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
    List<@NotNull(message = "Eine Sprache ist leer.") @Valid Language> languages) {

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
}
