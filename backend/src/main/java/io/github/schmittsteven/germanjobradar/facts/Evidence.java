package io.github.schmittsteven.germanjobradar.facts;

final class Evidence {

    // A description without line breaks can be one long sentence
    private static final int MAX_LENGTH = 300;
    private static final int LENGTH_BEFORE = 120;

    private Evidence() {
    }

    /** The sentence, or if it is too long, the part around the position where the fact was found. */
    static String around(String sentence, int position) {
        if (sentence.length() <= MAX_LENGTH) {
            return sentence;
        }
        int start = position <= LENGTH_BEFORE ? 0 : sentence.indexOf(' ', position - LENGTH_BEFORE) + 1;
        if (start > position) {
            start = position;
        }
        int end = Math.min(sentence.length(), start + MAX_LENGTH);
        if (end < sentence.length()) {
            int lastSpace = sentence.lastIndexOf(' ', end);
            end = lastSpace > position ? lastSpace : end;
        }
        return (start > 0 ? "… " : "") + sentence.substring(start, end) + (end < sentence.length() ? " …" : "");
    }
}
