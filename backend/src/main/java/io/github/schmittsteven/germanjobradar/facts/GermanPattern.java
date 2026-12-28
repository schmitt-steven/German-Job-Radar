package io.github.schmittsteven.germanjobradar.facts;

import java.util.regex.Pattern;

final class GermanPattern {

    private GermanPattern() {
    }

    /** Ignores case and treats umlauts as letters, so \\b and \\w work on German words. */
    static Pattern of(String regex) {
        return Pattern.compile(regex, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.UNICODE_CHARACTER_CLASS);
    }
}
