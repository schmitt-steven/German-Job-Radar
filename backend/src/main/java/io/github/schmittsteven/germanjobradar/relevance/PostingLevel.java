package io.github.schmittsteven.germanjobradar.relevance;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.profile.CareerLevel;

/** The levels a title can name, in order. Two levels are too far apart if one lies between them. */
public enum PostingLevel {
    ENTRY("Ausbildung", "Azubi", "Praktikum", "Praktikant", "Werkstudent"),
    JUNIOR("Junior"),
    MID("Mid"),
    SENIOR("Senior", "Specialist"),
    LEAD(leadWords());

    // "Assistenz der Bereichsleitung" works for the lead, it isn't one.
    private static final Pattern ASSISTANT_OF_LEAD = Pattern.compile(
            "assisten(?:z|tin|t)(?:[:*/_]-?in)?\\s+(?:\\([^)]*\\)\\s+)?(?:(?:der|des|die|für)\\s+){0,2}[\\p{L}-]*leit(?:ung|erin|ers|er)(?!\\p{L})");

    private final List<WordMatcher> words;

    PostingLevel(String... words) {
        this.words = List.of(words).stream().map(WordMatcher::new).toList();
    }

    boolean isNamedIn(String lowercasedText) {
        String text = ASSISTANT_OF_LEAD.matcher(lowercasedText).replaceAll(" ");
        return words.stream().anyMatch(word -> word.isIn(text));
    }

    // A fixed list, since "Schulbegleitung", "Bauleitung" and "Projektleiter" don't lead people.
    private static String[] leadWords() {
        Stream<String> leadership = Stream.of("", "Team", "Gruppen", "Abteilungs", "Bereichs", "Einrichtungs", "Haus", "Kita",
                "Filial", "Markt", "Stations", "Wohnbereichs", "Pflegedienst", "Schicht", "Küchen", "Betriebs", "Standort",
                "Niederlassungs")
                .flatMap(area -> Stream.of(area + "leitung", area + "leiter", area + "leiterin"));
        return Stream.concat(Stream.of("Lead", "Principal"), leadership).toArray(String[]::new);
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
