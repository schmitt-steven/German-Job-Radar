package io.github.schmittsteven.germanjobradar.profile;

import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import io.github.schmittsteven.germanjobradar.places.GeoPoint;

@Repository
public class UserProfileRepository {

    private final JdbcClient jdbc;

    public UserProfileRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public UserProfile get() {
        List<String> searchTerms = jdbc.sql("SELECT term FROM user_profile_search_term ORDER BY id")
                .query(String.class)
                .list();
        List<Language> languages = jdbc.sql("SELECT name, level FROM user_profile_language ORDER BY id")
                .query((rs, rowNum) -> new Language(
                        LanguageName.valueOf(rs.getString("name")),
                        LanguageLevel.valueOf(rs.getString("level"))))
                .list();
        List<Education> educations = jdbc.sql("SELECT degree_type, field_of_study FROM user_profile_education ORDER BY id")
                .query((rs, rowNum) -> new Education(DegreeType.valueOf(rs.getString("degree_type")), rs.getString("field_of_study")))
                .list();
        List<CareerStation> careerStations = jdbc.sql(
                        "SELECT employer, role, start_date, end_date, description FROM user_profile_career_station ORDER BY id")
                .query((rs, rowNum) -> {
                    String endDate = rs.getString("end_date");
                    return new CareerStation(
                            rs.getString("employer"),
                            rs.getString("role"),
                            YearMonth.parse(rs.getString("start_date")),
                            endDate == null ? null : YearMonth.parse(endDate),
                            rs.getString("description"));
                })
                .list();
        List<Skill> skills = jdbc.sql("SELECT name, level FROM user_profile_skill ORDER BY id")
                .query((rs, rowNum) -> new Skill(rs.getString("name"), SkillLevel.valueOf(rs.getString("level"))))
                .list();
        List<Preference> preferences = jdbc.sql("SELECT kind, text FROM user_profile_preference ORDER BY id")
                .query((rs, rowNum) -> new Preference(PreferenceKind.valueOf(rs.getString("kind")), rs.getString("text")))
                .list();
        return jdbc.sql("""
                        SELECT location_plz, location_name, search_radius, is_temporary_agency_work_excluded,
                               level, years_experience, version, search_terms_version
                        FROM user_profile WHERE id = 1""")
                .query((rs, rowNum) -> {
                    var profile = new UserProfile();
                    profile.setSearchTerms(searchTerms);
                    profile.setLocation(rs.getString("location_plz"), rs.getString("location_name"));
                    // wasNull() only refers to the column read just before it.
                    int searchRadius = rs.getInt("search_radius");
                    profile.setSearchRadius(rs.wasNull() ? null : searchRadius);
                    profile.setTemporaryAgencyWorkExcluded(rs.getBoolean("is_temporary_agency_work_excluded"));
                    profile.setLevel(toLevel(rs.getString("level")));
                    int yearsExperience = rs.getInt("years_experience");
                    profile.setYearsExperience(rs.wasNull() ? null : yearsExperience);
                    profile.setLanguages(languages);
                    profile.setEducations(educations);
                    profile.setCareerStations(careerStations);
                    profile.setSkills(skills);
                    profile.setPreferences(preferences);
                    profile.setVersions(rs.getInt("version"), rs.getInt("search_terms_version"));
                    return profile;
                })
                .single();
    }

    /** The center Arbeitsagentur geocoded for the profile's PLZ, empty until a run has set it. */
    public Optional<GeoPoint> findLocationCoordinates() {
        return jdbc.sql("SELECT location_latitude, location_longitude FROM user_profile"
                        + " WHERE id = 1 AND location_latitude IS NOT NULL AND location_longitude IS NOT NULL")
                .query((rs, rowNum) -> new GeoPoint(rs.getDouble("location_latitude"), rs.getDouble("location_longitude")))
                .optional();
    }

    /** Only while the profile still has this PLZ, so a run doesn't overwrite a place changed meanwhile. */
    public void saveLocationCoordinates(String plz, GeoPoint coordinates) {
        jdbc.sql("UPDATE user_profile SET location_latitude = :latitude, location_longitude = :longitude"
                        + " WHERE id = 1 AND location_plz = :plz")
                .param("latitude", coordinates.latitude())
                .param("longitude", coordinates.longitude())
                .param("plz", plz)
                .update();
    }

    @Transactional
    public void save(UserProfile profile) {
        CareerLevel level = profile.getLevel();
        // A new place drops the coordinates of the old one, the next run sets them again.
        jdbc.sql("UPDATE user_profile SET location_latitude = CASE WHEN location_plz IS :plz THEN location_latitude END,"
                + " location_longitude = CASE WHEN location_plz IS :plz THEN location_longitude END,"
                + " location_plz = :plz, location_name = :name, search_radius = :radius,"
                + " is_temporary_agency_work_excluded = :isTemporaryAgencyWorkExcluded, level = :level, years_experience = :yearsExperience,"
                + " version = :version, search_terms_version = :searchTermsVersion WHERE id = 1")
                .param("plz", profile.getLocationPlz())
                .param("name", profile.getLocationName())
                .param("radius", profile.getSearchRadius())
                .param("isTemporaryAgencyWorkExcluded", profile.isTemporaryAgencyWorkExcluded())
                .param("level", level == null ? null : level.name())
                .param("yearsExperience", profile.getYearsExperience())
                .param("version", profile.getVersion())
                .param("searchTermsVersion", profile.getSearchTermsVersion())
                .update();
        jdbc.sql("DELETE FROM user_profile_language").update();
        for (Language language : profile.getLanguages()) {
            jdbc.sql("INSERT INTO user_profile_language (name, level) VALUES (:name, :level)")
                    .param("name", language.name().name())
                    .param("level", language.level().name())
                    .update();
        }
        jdbc.sql("DELETE FROM user_profile_education").update();
        for (Education education : profile.getEducations()) {
            jdbc.sql("INSERT INTO user_profile_education (degree_type, field_of_study) VALUES (:degreeType, :fieldOfStudy)")
                    .param("degreeType", education.degreeType().name())
                    .param("fieldOfStudy", education.fieldOfStudy())
                    .update();
        }
        jdbc.sql("DELETE FROM user_profile_career_station").update();
        for (CareerStation station : profile.getCareerStations()) {
            YearMonth endDate = station.endDate();
            jdbc.sql("""
                            INSERT INTO user_profile_career_station (employer, role, start_date, end_date, description)
                            VALUES (:employer, :role, :startDate, :endDate, :description)""")
                    .param("employer", station.employer())
                    .param("role", station.role())
                    .param("startDate", station.startDate().toString())
                    .param("endDate", endDate == null ? null : endDate.toString())
                    .param("description", station.description())
                    .update();
        }
        jdbc.sql("DELETE FROM user_profile_skill").update();
        for (Skill skill : profile.getSkills()) {
            jdbc.sql("INSERT INTO user_profile_skill (name, level) VALUES (:name, :level)")
                    .param("name", skill.name())
                    .param("level", skill.level().name())
                    .update();
        }
        jdbc.sql("DELETE FROM user_profile_preference").update();
        for (Preference preference : profile.getPreferences()) {
            jdbc.sql("INSERT INTO user_profile_preference (kind, text) VALUES (:kind, :text)")
                    .param("kind", preference.kind().name())
                    .param("text", preference.text())
                    .update();
        }
        jdbc.sql("DELETE FROM user_profile_search_term").update();
        for (String term : profile.getSearchTerms()) {
            jdbc.sql("INSERT INTO user_profile_search_term (term) VALUES (:term)")
                    .param("term", term)
                    .update();
        }
    }

    @Nullable
    private static CareerLevel toLevel(@Nullable String level) {
        return level == null ? null : CareerLevel.valueOf(level);
    }
}
