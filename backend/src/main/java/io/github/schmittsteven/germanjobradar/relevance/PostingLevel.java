package io.github.schmittsteven.germanjobradar.relevance;

import java.util.List;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.profile.CareerLevel;

/** The levels a title can name, in order. Two levels are too far apart if one lies between them. */
enum PostingLevel {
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
