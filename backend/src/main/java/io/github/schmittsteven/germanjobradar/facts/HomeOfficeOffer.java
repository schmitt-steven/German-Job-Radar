package io.github.schmittsteven.germanjobradar.facts;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** How much home office the text offers. */
record HomeOfficeOffer(HomeOffice homeOffice, String evidence) {

    private static final String TERM = "(?:home[ -]?office|mobile[nsrm]?[ -](?:und flexible[snm]? )?(?:arbeiten?s?|office|arbeitsregelung)\\b"
            + "|\\bmobil (?:zu )?arbeiten|\\(mobiles?\\) arbeiten|\\bremote\\b(?![ -]?(?:support|desktop|zugriff|zugang|wartung|unterstützung|service|sensing))"
            + "|hybride?[sn]? (?:\\w+ )?(?:arbeit\\w*|office)|\\bhybrid(?=\\W*$|\\s*\\|)|\\btelearbeit|arbeiten von zu ?hause|von zu ?hause (?:aus )?arbeiten)";

    private static final Pattern MENTION = GermanPattern.of(TERM);
    private static final Pattern NEGATED = GermanPattern.of("\\bkeine?n?\\b[^.,]{0,20}" + TERM + "|" + TERM + "[^.,]{0,30}\\bnicht\\b");
    private static final Pattern FULL = GermanPattern.of(
            "\\b(full|fully|komplett|vollständig|ausschließlich|rein)[ -](im )?" + TERM + "|100 ?(%|prozent)[^,.]{0,20}" + TERM
            + "|" + TERM + "[^,.\\d]{0,15}100 ?(%|prozent)");
    // "Hybrid oder 100 % remote" leaves the choice
    private static final Pattern OR_OFFICE = GermanPattern.of(
            "\\bhybrid|\\b(büro|vor ort)\\b[^.]{0,30}\\boder\\b|\\boder\\b[^.]{0,30}\\b(büro|vor ort)\\b");
    private static final Pattern MAYBE = GermanPattern.of("\\b(ggf|gegebenenfalls|evtl|eventuell)\\b");
    private static final Pattern TASKS_HEADING = GermanPattern.of("\\baufgaben|\\btätigkeit");

    static Optional<HomeOfficeOffer> findIn(List<Statement> statements) {
        return statements.stream()
                .filter(statement -> !TASKS_HEADING.matcher(statement.heading()).find())
                .map(Statement::text)
                .filter(text -> MENTION.matcher(text).find() && !NEGATED.matcher(text).find())
                .map(HomeOfficeOffer::of)
                .max(Comparator.comparing(HomeOfficeOffer::homeOffice));
    }

    private static HomeOfficeOffer of(String text) {
        Matcher mention = MENTION.matcher(text);
        String evidence = Evidence.around(text, mention.find() ? mention.start() : 0);
        boolean isFull = FULL.matcher(text).find() && !MAYBE.matcher(text).find() && !OR_OFFICE.matcher(text).find();
        return new HomeOfficeOffer(isFull ? HomeOffice.FULL : HomeOffice.POSSIBLE, evidence);
    }
}
