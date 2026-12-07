package io.github.schmittsteven.germanjobradar.profile;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;

import org.jspecify.annotations.Nullable;

import com.fasterxml.jackson.annotation.JsonProperty;

public class UserProfile {
    private final List<String> searchTerms;

    @Nullable
    private String locationPlz;

    @Nullable
    private String locationName;

    @Nullable
    private Integer searchRadius;

    private boolean isTemporaryAgencyWorkExcluded;

    @Nullable
    private CareerLevel level;

    @Nullable
    private Integer yearsExperience;

    private final List<Language> languages;

    private int version;

    private int searchTermsVersion;

    public UserProfile() {
        this(List.of(), null, null, null, false, null, null, List.of());
    }

    public UserProfile(
            List<String> searchTerms,
            @Nullable String locationPlz,
            @Nullable String locationName,
            @Nullable Integer searchRadius,
            boolean isTemporaryAgencyWorkExcluded,
            @Nullable CareerLevel level,
            @Nullable Integer yearsExperience,
            List<Language> languages) {
        this.searchTerms = new ArrayList<>(searchTerms);
        setLocation(locationPlz, locationName);
        this.searchRadius = searchRadius;
        this.isTemporaryAgencyWorkExcluded = isTemporaryAgencyWorkExcluded;
        this.level = level;
        this.yearsExperience = yearsExperience;
        this.languages = new ArrayList<>(languages);
    }

    public List<String> getSearchTerms() {
        return List.copyOf(searchTerms);
    }

    @Nullable
    public String getLocationPlz() {
        return locationPlz;
    }

    @Nullable
    public String getLocationName() {
        return locationName;
    }

    @Nullable
    public Integer getSearchRadius() {
        return searchRadius;
    }

    // Jackson would drop the "is" prefix from the JSON name otherwise.
    @JsonProperty("isTemporaryAgencyWorkExcluded")
    public boolean isTemporaryAgencyWorkExcluded() {
        return isTemporaryAgencyWorkExcluded;
    }

    @Nullable
    public CareerLevel getLevel() {
        return level;
    }

    @Nullable
    public Integer getYearsExperience() {
        return yearsExperience;
    }

    public List<Language> getLanguages() {
        return List.copyOf(languages);
    }

    public int getVersion() {
        return version;
    }

    public int getSearchTermsVersion() {
        return searchTermsVersion;
    }

    public void setVersions(int version, int searchTermsVersion) {
        this.version = version;
        this.searchTermsVersion = searchTermsVersion;
    }

    /** Takes the versions of the profile this one replaces, each one up if its fields changed. */
    public void advanceVersionsFrom(UserProfile stored) {
        version = stored.version + (hasSameAssessmentFields(stored) ? 0 : 1);
        searchTermsVersion = stored.searchTermsVersion + (searchTerms.equals(stored.searchTerms) ? 0 : 1);
    }

    // Location, radius and temporary work only "shape" search, so they are excluded.
    private boolean hasSameAssessmentFields(UserProfile other) {
        return level == other.level
                && Objects.equals(yearsExperience, other.yearsExperience)
                && Set.copyOf(languages).equals(Set.copyOf(other.languages));
    }

    public void setLanguages(List<Language> languages) {
        this.languages.clear();
        this.languages.addAll(languages);
    }

    public void setSearchTerms(List<String> searchTerms) {
        this.searchTerms.clear();
        this.searchTerms.addAll(searchTerms);
    }

    public void setLocation(@Nullable String locationPlz, @Nullable String locationName) {
        this.locationPlz = locationPlz;
        this.locationName = locationName;
    }

    public void setSearchRadius(@Nullable Integer searchRadius) {
        this.searchRadius = searchRadius;
    }

    public void setTemporaryAgencyWorkExcluded(boolean isTemporaryAgencyWorkExcluded) {
        this.isTemporaryAgencyWorkExcluded = isTemporaryAgencyWorkExcluded;
    }

    public void setLevel(@Nullable CareerLevel level) {
        this.level = level;
    }

    public void setYearsExperience(@Nullable Integer yearsExperience) {
        this.yearsExperience = yearsExperience;
    }
}
