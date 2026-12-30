package io.github.schmittsteven.germanjobradar.relevance;

import java.util.Collection;
import java.util.List;
import java.util.Locale;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.profile.CareerLevel;
import io.github.schmittsteven.germanjobradar.profile.Skill;
import io.github.schmittsteven.germanjobradar.profile.SkillLevel;
import io.github.schmittsteven.germanjobradar.profile.UserProfile;

/**
 * The parts of the profile the relevance reads, lowercased, distinct and sorted,
 * so two profiles that differ only in order, case or skill level are equal.
 */
public record RelevanceInputs(List<String> searchTerms, List<String> skills, @Nullable CareerLevel level,
        @Nullable Integer yearsExperience) {

    public static RelevanceInputs of(UserProfile profile) {
        List<String> skills = profile.getSkills().stream()
                .filter(skill -> skill.level() != SkillLevel.MISSING)
                .map(Skill::name)
                .toList();
        return new RelevanceInputs(normalized(profile.getSearchTerms()), normalized(skills), profile.getLevel(),
                profile.getYearsExperience());
    }

    private static List<String> normalized(Collection<String> texts) {
        return texts.stream()
                .map(text -> text.strip().toLowerCase(Locale.ROOT))
                .filter(text -> !text.isEmpty())
                .distinct()
                .sorted()
                .toList();
    }
}
