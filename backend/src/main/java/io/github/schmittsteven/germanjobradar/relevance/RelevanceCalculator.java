package io.github.schmittsteven.germanjobradar.relevance;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.facts.PostingFact;

/**
 * The relevance points of a posting. Built once per profile, then reused for every job. 
 * The sum of independent parts, so later signals can join as parts of their own.
 */
public final class RelevanceCalculator {

    static final int SEARCH_TERM_IN_TITLE = 3;
    static final int SKILL_IN_TITLE = 2;
    static final int LEVEL_IN_TITLE = 1;
    static final int FAR_LEVEL_IN_TITLE = -2;
    static final int SKILL_IN_DESCRIPTION = 1;
    static final int MISSING_YEAR = -1;
    static final int MAX_MISSING_YEARS = 3;

    private final List<WordMatcher> searchTerms;
    private final List<WordMatcher> skills;

    @Nullable
    private final PostingLevel level;

    @Nullable
    private final Integer yearsExperience;

    public RelevanceCalculator(RelevanceInputs inputs) {
        searchTerms = inputs.searchTerms().stream().map(WordMatcher::new).toList();
        skills = inputs.skills().stream().map(WordMatcher::new).toList();
        level = PostingLevel.of(inputs.level());
        yearsExperience = inputs.yearsExperience();
    }

    public int points(String title, @Nullable String description, List<PostingFact> facts) {
        String lowercasedTitle = title == null ? "" : title.toLowerCase(Locale.ROOT);
        return titlePoints(lowercasedTitle) + descriptionPoints(description) + experiencePoints(facts);
    }

    // Scaled, since most postings ask a beginner for some experience, and one year short is no reason to sink like five.
    private int experiencePoints(List<PostingFact> facts) {
        double missingYears = facts.stream().mapToDouble(fact -> fact.missingYears(yearsExperience)).max().orElse(0);
        return MISSING_YEAR * (int) Math.min(MAX_MISSING_YEARS, Math.ceil(missingYears));
    }

    private int titlePoints(String title) {
        int points = 0;
        if (searchTerms.stream().anyMatch(term -> term.isIn(title))) {
            points += SEARCH_TERM_IN_TITLE;
        }
        points += SKILL_IN_TITLE * count(skills, title);
        return points + levelPoints(title);
    }

    // Each rule counts once, even if the title names several levels.
    private int levelPoints(String title) {
        if (level == null) {
            return 0;
        }
        List<PostingLevel> named = Arrays.stream(PostingLevel.values()).filter(each -> each.isNamedIn(title)).toList();
        int points = 0;
        if (named.contains(level)) {
            points += LEVEL_IN_TITLE;
        }
        if (named.stream().anyMatch(each -> each.isFarFrom(level))) {
            points += FAR_LEVEL_IN_TITLE;
        }
        return points;
    }

    private int descriptionPoints(@Nullable String description) {
        if (description == null) {
            return 0;
        }
        return SKILL_IN_DESCRIPTION * count(skills, description.toLowerCase(Locale.ROOT));
    }

    private static int count(List<WordMatcher> words, String text) {
        return (int) words.stream().filter(word -> word.isIn(text)).count();
    }
}
