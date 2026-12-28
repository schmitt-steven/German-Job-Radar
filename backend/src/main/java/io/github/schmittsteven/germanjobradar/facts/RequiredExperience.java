package io.github.schmittsteven.germanjobradar.facts;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.jspecify.annotations.Nullable;

/** The experience a posting requires. When in doubt it finds nothing, since a wrong warning is worse than a missing one. */
record RequiredExperience(ExperienceNeeded needed, @Nullable Integer years, String evidence) {

    // A company's "35 Jahre Erfahrung" is no requirement
    private static final int MAX_YEARS = 15;

    private static final Map<String, Integer> NUMBER_WORDS = Map.of("ein", 1, "einem", 1, "zwei", 2, "drei", 3,
            "vier", 4, "fünf", 5, "sechs", 6, "sieben", 7, "acht", 8, "zehn", 10);
    private static final String NUMBER = "(\\d{1,2}|" + String.join("|", NUMBER_WORDS.keySet()) + ")";

    // Not "Menschen mit Behinderungserfahrung"
    private static final Pattern MENTION = GermanPattern.of(
            "\\b(?!behinderung|flucht|migration|krisen|gewalt|trauma|lebens)\\w*erfahrung(en)?\\b");
    private static final Pattern YEARS = GermanPattern.of(
            "\\b" + NUMBER + "\\s*\\+?\\s*(?:(?:-|–|bis)\\s*" + NUMBER + "\\s*)?\\+?\\s*-?(?:jahre?n?|jährige[rnsm]?)\\b");
    private static final Pattern MANY_YEARS = GermanPattern.of("\\b(langjährig|jahrelang)");
    private static final Pattern SEVERAL_YEARS = GermanPattern.of("\\bmehrjährig|\\bmehrere[rn]? jahre");

    // Someone else's experience, or experience the job gives, pays for or asks about
    private static final Pattern NOT_THE_APPLICANTS = GermanPattern.of(
            "\\b(wir|uns|unser\\w*)\\b|\\b(abhängig von|je nach|anerkennung|austausch|gesammelt hast|welche erfahrung\\w*"
            + "|neue erfahrung\\w*|wachsender erfahrung|senior-(positionen|stellen|rollen)|deiner erfahrung passt|profitier\\w*|zählen|am (arbeits)?markt)\\b"
            + "|\\bwelche\\b[^.]*erfahrung[^.]*\\?"
            + "|\\b(unternehmen|gmbh|firma|dienstleister|partner|betrieb|kanzlei|team)\\b[^.]{0,60}\\bmit\\b[^.]{0,40}erfahrung"
            + "|(vergütung|gehalt|bezahlung|entlohnung|einstufung)\\b[^.]{0,150}\\bnach\\b[^.]{0,80}erfahrung");
    // "Bei uns kannst du Erfahrung sammeln", but not "du konntest Erfahrung sammeln"
    private static final Pattern GATHERING = GermanPattern.of("\\bsammeln\\b");
    private static final Pattern ALREADY_GATHERED = GermanPattern.of(
            "\\b(konntest|konnten)\\b.*\\bsammeln\\b|\\b(hast|haben)\\b.*\\bsammeln können\\b");
    private static final Pattern WE_ASK = GermanPattern.of("\\b(wir (suchen|erwarten|wünschen)|(erwarten|wünschen|suchen) wir)\\b|\\bsetzen wir\\b[^.]*\\bvoraus\\b");
    private static final Pattern OFFER_HEADING = GermanPattern.of(
            "\\b(biet\\w*|benefits?|vorteile|bekommst|erhalten|über uns|vergütung|gehalt)\\b|erwartet (dich|sie)|von uns erwarten|dürfen sie erwarten");
    private static final Pattern TASKS_HEADING = GermanPattern.of("\\baufgaben|\\btätigkeit");
    // The profile can follow the tasks without a heading of its own
    private static final Pattern STARTS_WITH_EXPERIENCE = GermanPattern.of("^(\\S+\\s+){0,4}\\w*erfahrung(en)?\\b");
    private static final Pattern AT_LEAST = GermanPattern.of("\\b(mindestens|mind\\.|min\\.)\\s+\\S+( bis \\w+)? jahre?n?\\b");
    private static final Pattern PROFILE_HEADING = GermanPattern.of(
            "profil|anforderung|voraussetzung|qualifikation|mitbring|bringst|bringen sie|erwart|must.have|zeichnet|ankommt|expertise|kompetenz");
    private static final Pattern ADDRESSED = GermanPattern.of("\\b(sie|du) (\\w+ )?(haben|hast|verfügen|verfügst|bringen|bringst|besitzen|besitzt|können|kannst)\\b"
            + "|\\b(haben|hast|verfügen|verfügst|bringen|bringst) (sie|du)\\b|\\bwenn sie\\b|\\bgefragt (ist|sind)\\b");
    private static final Pattern DEMANDED_BEFORE = GermanPattern.of(
            "\\b(erste|mehrjährige|langjährige|praktische|berufliche|fundierte|umfassende|einschlägige|nachweisbare)\\w?\\s+(\\w+\\s+)?$");

    private static final Pattern WISH_BEFORE = GermanPattern.of(
            "\\b(idealerweise|im idealfall|im besten fall|bestenfalls|gerne?|wünschen|freuen uns|optimalerweise|alternativ|gegebenenfalls|ggf|vorzugsweise|wünschenswert\\w*|von vorteil)\\b");
    private static final Pattern WISH_AFTER = GermanPattern.of(
            "wünschenswert|erwünscht|von vorteil|vorteilhaft|hilfreich|kein muss|\\bist willkommen|\\b(ein|klares|großes) plus\\b|pluspunkt|(?<!ausbildung ist )\\bnicht (\\w+ )?(erforderlich|notwendig|nötig|vorausgesetzt)|genau richtig");
    private static final Pattern WISH_HEADING = GermanPattern.of("erwünscht|wünschenswert|nice.to.have|idealerweise|von vorteil|pluspunkt");
    // "Ausbildung oder Erfahrung", but not "Ausbildung oder Studium sowie Erfahrung"
    private static final Pattern TRAINING_OR = GermanPattern.of(
            "(ausbildung|studium|abschluss|ausgelernt)\\b.*\\boder\\b(?:(?!\\b(?:sowie|und|mit)\\b|,).){0,60}$");
    private static final Pattern OR_TRAINING = GermanPattern.of("^[^.]{0,60}\\boder\\b[^.]{0,25}(ausbildung|studium)");
    // "Studium oder Meister oder Ausbildung mit mehrjähriger Berufserfahrung" is only one way in
    private static final Pattern ONE_WAY_IN = GermanPattern.of("\\boder\\b.*(ausbildung|studium|abschluss)\\b.*\\bmit\\s+(\\w+\\s+)?$");
    // "Erfahrung: idealerweise zwei Jahre", the wish follows the label
    private static final Pattern LABEL = GermanPattern.of("^\\s*:");
    private static final Pattern OR = GermanPattern.of("\\boder\\b");
    private static final Pattern WITHOUT = GermanPattern.of("\\b(ohne|keine)\\s+(\\w+\\s+)?$");
    private static final Pattern FIRST = GermanPattern.of("\\bersten?\\b[^.,;]{0,40}$");
    private static final Pattern FROM_STUDIES = GermanPattern.of("\\b(im rahmen|während|durch|aus)\\b[^.]{0,40}\\b(studiums?|praktik(um|ums|a))\\b");
    private static final Pattern FIRST_OR_MORE = GermanPattern.of("\\berste\\w? (oder|bis|und) \\w+\\s+$");
    private static final Pattern ONE_TOOL = GermanPattern.of("^\\s*(im umgang\\b|mit\\b|in der (dokumentation|erstellung|content)\\b)");

    // From several years on the higher one counts. Below, "erste Erfahrung" says best how little is enough
    private static final Comparator<RequiredExperience> BY_DEMAND = Comparator
            .comparingInt((RequiredExperience found) -> found.isSeveralYears() ? found.minYears() : 0)
            .thenComparing(found -> found.needed == ExperienceNeeded.FIRST_EXPERIENCE)
            .thenComparingInt(RequiredExperience::minYears);

    static Optional<RequiredExperience> findIn(List<Statement> statements) {
        return statements.stream()
                .map(RequiredExperience::of)
                .flatMap(Optional::stream)
                .max(BY_DEMAND);
    }

    /** What the requirement counts as when compared with the profile's years. */
    int minYears() {
        return years != null ? years : needed.minYears();
    }

    boolean isSeveralYears() {
        return minYears() >= ExperienceNeeded.SEVERAL_YEARS.minYears();
    }

    /** A stated year or more, or several years, stay required even if the posting welcomes beginners. */
    boolean outweighsWelcome() {
        return isSeveralYears() || years != null && years >= 1;
    }

    /** A Junior title is weaker than a welcome, only "erste Erfahrung" goes without saying there. */
    boolean outweighsJunior() {
        return needed != ExperienceNeeded.FIRST_EXPERIENCE || outweighsWelcome();
    }

    private static Optional<RequiredExperience> of(Statement statement) {
        String text = statement.text();
        if (WISH_HEADING.matcher(statement.heading()).find()
                || NOT_THE_APPLICANTS.matcher(text).find() && !WE_ASK.matcher(text).find()
                || GATHERING.matcher(text).find() && !ALREADY_GATHERED.matcher(text).find()) {
            return Optional.empty();
        }
        Matcher mention = MENTION.matcher(text);
        RequiredExperience result = null;
        int previousEnd = 0;
        while (mention.find()) {
            RequiredExperience found = ofMention(statement, mention);
            if (found == null) {
                continue;
            }
            // All of several requirements have to be met, but only the easier one of "A oder B"
            boolean isAlternative = OR.matcher(text.substring(previousEnd, mention.start())).find();
            if (result == null || (isAlternative ? found.minYears() < result.minYears() : BY_DEMAND.compare(found, result) > 0)) {
                result = found;
            }
            previousEnd = mention.end();
        }
        return Optional.ofNullable(result);
    }

    private static @Nullable RequiredExperience ofMention(Statement statement, Matcher mention) {
        String text = statement.text();
        String before = text.substring(0, mention.start());
        String after = text.substring(mention.end());
        if (!isAskedOfTheApplicant(statement, before, mention.group()) || isOnlyAWish(before, after)) {
            return null;
        }
        Integer years = yearsNear(text, mention.start(), mention.end());
        ExperienceNeeded needed = years != null
                ? years >= 2 ? ExperienceNeeded.SEVERAL_YEARS : firstOrSome(before, after)
                : neededByPhrase(before, after);
        boolean isOneTool = ONE_TOOL.matcher(after).find() && !isJobExperience(mention.group());
        if (isOneTool && needed.compareTo(ExperienceNeeded.SEVERAL_YEARS) < 0) {
            return null;
        }
        return new RequiredExperience(needed, years, Evidence.around(text, mention.start()));
    }

    private static boolean isAskedOfTheApplicant(Statement statement, String before, String mention) {
        if (ADDRESSED.matcher(statement.text()).find() || AT_LEAST.matcher(statement.text()).find()) {
            return true;
        }
        if (OFFER_HEADING.matcher(statement.heading()).find()) {
            return false;
        }
        if (TASKS_HEADING.matcher(statement.heading()).find()) {
            return STARTS_WITH_EXPERIENCE.matcher(statement.text()).find();
        }
        return statement.isBullet() || PROFILE_HEADING.matcher(statement.heading()).find() || isJobExperience(mention)
                || DEMANDED_BEFORE.matcher(before).find();
    }

    private static boolean isJobExperience(String mention) {
        String word = mention.toLowerCase(Locale.ROOT);
        return word.startsWith("berufserfahrung") || word.startsWith("praxiserfahrung");
    }

    private static boolean isOnlyAWish(String before, String after) {
        if (WITHOUT.matcher(before).find() || LABEL.matcher(after).find() && WISH_BEFORE.matcher(after).find()) {
            return true;
        }
        return WISH_BEFORE.matcher(before).find() || WISH_AFTER.matcher(after).find()
                || TRAINING_OR.matcher(before).find() || OR_TRAINING.matcher(after).find() || ONE_WAY_IN.matcher(before).find();
    }

    private static ExperienceNeeded neededByPhrase(String before, String after) {
        if (FIRST_OR_MORE.matcher(before).find()) {
            return ExperienceNeeded.FIRST_EXPERIENCE;
        }
        if (MANY_YEARS.matcher(before).find()) {
            return ExperienceNeeded.MANY_YEARS;
        }
        return SEVERAL_YEARS.matcher(before).find() ? ExperienceNeeded.SEVERAL_YEARS : firstOrSome(before, after);
    }

    private static ExperienceNeeded firstOrSome(String before, String after) {
        boolean isFirst = FIRST.matcher(before).find() || FROM_STUDIES.matcher(before).find() || FROM_STUDIES.matcher(after).find();
        return isFirst ? ExperienceNeeded.FIRST_EXPERIENCE : ExperienceNeeded.SOME_EXPERIENCE;
    }

    // Of a range the lower number, within a few words of the mention.
    private static @Nullable Integer yearsNear(String text, int mentionStart, int mentionEnd) {
        Matcher matcher = YEARS.matcher(text);
        while (matcher.find()) {
            boolean isNear = matcher.end() <= mentionStart ? mentionStart - matcher.end() <= 60
                    : matcher.start() - mentionEnd <= 60;
            int years = toNumber(matcher.group(1));
            if (isNear && years <= MAX_YEARS) {
                return years;
            }
        }
        return null;
    }

    private static int toNumber(String text) {
        Integer word = NUMBER_WORDS.get(text.toLowerCase(Locale.ROOT));
        return word != null ? word : Integer.parseInt(text);
    }
}
