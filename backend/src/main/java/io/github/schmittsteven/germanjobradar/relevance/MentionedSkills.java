package io.github.schmittsteven.germanjobradar.relevance;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.profile.Skill;
import io.github.schmittsteven.germanjobradar.profile.SkillLevel;

/** Finds the profile skills a posting mentions, by the same word rule as the relevance. Says nothing about fit. */
public final class MentionedSkills {

    private MentionedSkills() {
    }

    /** The names of the skills, the ones in the title first, then the best known, then in the given order. */
    public static List<String> of(List<Skill> skills, @Nullable String title, @Nullable String description) {
        String lowercasedTitle = lowercased(title);
        String lowercasedDescription = lowercased(description);
        return skills.stream()
                .filter(skill -> skill.level() != SkillLevel.MISSING)
                .map(skill -> Mention.of(skill, lowercasedTitle, lowercasedDescription))
                .filter(mention -> mention.isInTitle() || mention.isInDescription())
                .sorted(Comparator.comparing(Mention::isInTitle)
                        .thenComparing(mention -> mention.skill().level())
                        .reversed())
                .map(mention -> mention.skill().name())
                .toList();
    }

    private static String lowercased(@Nullable String text) {
        return text == null ? "" : text.toLowerCase(Locale.ROOT);
    }

    private record Mention(Skill skill, boolean isInTitle, boolean isInDescription) {

        static Mention of(Skill skill, String title, String description) {
            WordMatcher matcher = new WordMatcher(skill.name());
            return new Mention(skill, matcher.isIn(title), matcher.isIn(description));
        }
    }
}
