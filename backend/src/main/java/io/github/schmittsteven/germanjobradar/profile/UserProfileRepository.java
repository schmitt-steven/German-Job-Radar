package io.github.schmittsteven.germanjobradar.profile;

import java.util.List;

import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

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
        return jdbc.sql("""
                        SELECT location_plz, location_name, search_radius, is_temporary_agency_work_excluded,
                               level, years_experience, version, search_terms_version
                        FROM user_profile WHERE id = 1""")
                .query((rs, rowNum) -> {
                    // wasNull() only refers to the column read just before it.
                    int searchRadius = rs.getInt("search_radius");
                    Integer nullableSearchRadius = rs.wasNull() ? null : searchRadius;
                    int yearsExperience = rs.getInt("years_experience");
                    Integer nullableYearsExperience = rs.wasNull() ? null : yearsExperience;
                    var profile = new UserProfile(
                            searchTerms,
                            rs.getString("location_plz"),
                            rs.getString("location_name"),
                            nullableSearchRadius,
                            rs.getBoolean("is_temporary_agency_work_excluded"),
                            toLevel(rs.getString("level")),
                            nullableYearsExperience,
                            languages);
                    profile.setVersions(rs.getInt("version"), rs.getInt("search_terms_version"));
                    return profile;
                })
                .single();
    }

    @Transactional
    public void save(UserProfile profile) {
        CareerLevel level = profile.getLevel();
        jdbc.sql("UPDATE user_profile SET location_plz = :plz, location_name = :name, search_radius = :radius,"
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
