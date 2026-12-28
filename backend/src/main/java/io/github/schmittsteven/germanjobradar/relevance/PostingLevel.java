package io.github.schmittsteven.germanjobradar.relevance;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.profile.CareerLevel;

/** The levels a title can name, in order. Two levels are too far apart if one lies between them. */
public enum PostingLevel {
    ENTRY("Ausbildung", "Azubi", "Praktikum", "Praktikant", "Werkstudent"),
    JUNIOR("Junior"),
    MID("Mid"),
    SENIOR("Senior", "Specialist"),
    LEAD("Lead", "Principal");

    private final List<WordMatcher> words;

    PostingLevel(String... words) {
        this.words = List.of(words).stream().map(WordMatcher::new).toList();
    }

    boolean isNamedIn(String lowercasedText) {
        return words.stream().anyMatch(word -> word.isIn(lowercasedText));
    }

    /** True if the title names a level above Junior. "(Senior)" in brackets is open to both and doesn't count. */
    public static boolean isAboveJunior(String title) {
        String lowercasedTitle = title.toLowerCase(Locale.ROOT).replaceAll("\\([^)]*\\)", " ");
        return Arrays.stream(values()).anyMatch(level -> level.compareTo(JUNIOR) > 0 && level.isNamedIn(lowercasedTitle));
    }

    /** True if the title names Junior and no level above it. "(Junior)" in brackets counts, such a job is open to both. */
    public static boolean isJunior(String title) {
        return JUNIOR.isNamedIn(title.toLowerCase(Locale.ROOT)) && !isAboveJunior(title);
    }

    boolean isFarFrom(PostingLevel other) {
        return Math.abs(ordinal() - other.ordinal()) > 1;
    }

    @Nullable
    static PostingLevel of(@Nullable CareerLevel level) {
        if (level == null) {
            return null;
        }
        return switch (level) {
            case JUNIOR -> JUNIOR;
            case MID -> MID;
            case SENIOR -> SENIOR;
            case LEAD, PRINCIPAL -> LEAD;
        };
    }
}
