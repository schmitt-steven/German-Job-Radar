package io.github.schmittsteven.germanjobradar.facts;

import java.util.List;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/** Finds the sentence that welcomes beginners or career changers, or says that experience isn't needed. */
final class BeginnerWelcome {

    private static final Pattern WELCOME = GermanPattern.of(
            "\\b(berufs|quer)?einsteiger(?!gehalt|programm)|\\bquereinstieg|\\bberufseinstieg\\b|\\bam anfang [^.]{0,30}berufsleben|\\b(berufs)?anfänger|\\bfachfremd|\\bbranchenunerfahren"
            + "|\\bfrisch ausgelernt|\\bneu einarbeiten|\\bmit (und|oder|sowie|als auch) ohne \\w*erfahrung"
            + "|\\bauch ohne (vorkenntnisse|vorerfahrung|(berufs)?erfahrung)"
            + "|\\b(auch|gerne?)\\b[^.]{0,30}\\babsolvent|\\babsolvent[^.]{0,40}\\bwillkommen");
    private static final Pattern NEGATED_BEFORE = GermanPattern.of("\\b(kein|keine|keinen|nicht)\\b[^,.]{0,25}$");
    private static final Pattern NEGATED_AFTER = GermanPattern.of("^[^,.]{0,40}\\bnicht\\b[^,.]{0,20}\\b(geeignet|möglich)");

    // "Erfahrung ist kein Muss", but not "Erfahrung (eine Ausbildung ist nicht erforderlich)"
    private static final Pattern NOT_NEEDED = GermanPattern.of(
            "(\\b\\w*(erfahrung(en)?|vorkenntnisse)|\\bkenntnisse in der)\\b"
            + "(?:(?!ausbildung|studium|abschluss|bereitschaft|schein\\b|[.;]).){0,150}?"
            + "(\\bkein muss\\b|\\bnicht (\\w+ )?(erforderlich|notwendig|nötig|vorausgesetzt)\\b|\\bbrauchst du nicht\\b)"
            + "|\\bkeine (\\w+ )?(\\w*erfahrung(en)?|vorkenntnisse)\\b[^.;]{0,60}\\b(erforderlich|notwendig|nötig)\\b");

    private BeginnerWelcome() {
    }

    static Optional<String> findIn(String title, List<Statement> statements) {
        return Stream.concat(Stream.of(title), statements.stream().map(Statement::text))
                .map(BeginnerWelcome::welcomeIn)
                .flatMap(Optional::stream)
                .findFirst();
    }

    /** Weaker than a welcome: it may be about one task only, so it doesn't cancel experience required elsewhere. */
    static Optional<String> findNotNeededIn(List<Statement> statements) {
        return statements.stream()
                .map(Statement::text)
                .flatMap(text -> {
                    Matcher matcher = NOT_NEEDED.matcher(text);
                    return matcher.find() ? Stream.of(Evidence.around(text, matcher.start())) : Stream.empty();
                })
                .findFirst();
    }

    private static Optional<String> welcomeIn(String text) {
        Matcher matcher = WELCOME.matcher(text);
        while (matcher.find()) {
            if (!NEGATED_BEFORE.matcher(text.substring(0, matcher.start())).find()
                    && !NEGATED_AFTER.matcher(text.substring(matcher.end())).find()) {
                return Optional.of(Evidence.around(text, matcher.start()));
            }
        }
        return Optional.empty();
    }
}
