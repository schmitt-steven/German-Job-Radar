package io.github.schmittsteven.germanjobradar.relevance;

import java.util.List;
import java.util.Locale;

/**
 * Finds a word or phrase as whole words, "java" in "java-entwickler", not in "javascript".
 * Letters, digits, + and # are part of a word, so "c" is not found in "c++". A space in the phrase also matches a hyphen.
 * An indexOf search, since a regex over every description is wayyy too slow.
 */
final class WordMatcher {

    private final List<String> words;

    WordMatcher(String phrase) {
        words = List.of(phrase.strip().toLowerCase(Locale.ROOT).split("\\s+"));
    }

    /** The text must already be lowercased with {@link Locale#ROOT}, so it is lowercased once, not per word. */
    boolean isIn(String lowercasedText) {
        String first = words.getFirst();
        for (int start = lowercasedText.indexOf(first); start >= 0; start = lowercasedText.indexOf(first, start + 1)) {
            if (start > 0 && isWordChar(lowercasedText.charAt(start - 1))) {
                continue;
            }
            int end = endOfRest(lowercasedText, start + first.length());
            if (end >= 0 && (end == lowercasedText.length() || !isWordChar(lowercasedText.charAt(end)))) {
                return true;
            }
        }
        return false;
    }

    // Where the words after the first end, each after spaces or hyphens, or -1 if they don't follow.
    private int endOfRest(String text, int position) {
        for (String word : words.subList(1, words.size())) {
            int afterSeparator = position;
            while (afterSeparator < text.length() && isSeparator(text.charAt(afterSeparator))) {
                afterSeparator++;
            }
            if (afterSeparator == position || !text.startsWith(word, afterSeparator)) {
                return -1;
            }
            position = afterSeparator + word.length();
        }
        return position;
    }

    private static boolean isSeparator(char c) {
        return Character.isWhitespace(c) || c == '-';
    }

    private static boolean isWordChar(char c) {
        return Character.isLetterOrDigit(c) || c == '+' || c == '#';
    }
}
