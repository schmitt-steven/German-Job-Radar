package io.github.schmittsteven.germanjobradar.profile;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;

import org.jspecify.annotations.Nullable;

import com.fasterxml.jackson.annotation.JsonProperty;

public class UserProfile {
    private final List<String> searchTerms = new ArrayList<>();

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

    private final List<Language> languages = new ArrayList<>();

    private final List<Education> educations = new ArrayList<>();

    private final List<CareerStation> careerStations = new ArrayList<>();

    private final List<Skill> skills = new ArrayList<>();

    private final List<Preference> preferences = new ArrayList<>();

    private int version;

    private int searchTermsVersion;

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

    public List<Education> getEducations() {
        return List.copyOf(educations);
    }

    public List<CareerStation> getCareerStations() {
        return List.copyOf(careerStations);
    }

    public List<Skill> getSkills() {
        return List.copyOf(skills);
    }

    public List<Preference> getPreferences() {
        return List.copyOf(preferences);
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
                && Set.copyOf(languages).equals(Set.copyOf(other.languages))
                && Set.copyOf(educations).equals(Set.copyOf(other.educations))
                && Set.copyOf(careerStations).equals(Set.copyOf(other.careerStations))
                && Set.copyOf(skills).equals(Set.copyOf(other.skills))
                && Set.copyOf(preferences).equals(Set.copyOf(other.preferences));
    }

    public void setLanguages(List<Language> languages) {
        this.languages.clear();
        this.languages.addAll(languages);
    }

    public void setEducations(List<Education> educations) {
        this.educations.clear();
        this.educations.addAll(educations);
    }

    public void setCareerStations(List<CareerStation> careerStations) {
        this.careerStations.clear();
        this.careerStations.addAll(careerStations);
    }

    public void setSkills(List<Skill> skills) {
        this.skills.clear();
        this.skills.addAll(skills);
    }

    public void setPreferences(List<Preference> preferences) {
        this.preferences.clear();
        this.preferences.addAll(preferences);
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
