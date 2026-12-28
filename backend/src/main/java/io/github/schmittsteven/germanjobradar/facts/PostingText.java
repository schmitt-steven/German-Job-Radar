package io.github.schmittsteven.germanjobradar.facts;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.web.util.HtmlUtils;

/** Cuts a description into its sentences and bullets. The sources send plain text or Markdown, with or without line breaks. */
final class PostingText {

    private static final int MAX_HEADING_LENGTH = 80;
    private static final int MAX_PLAIN_HEADING_LENGTH = 60;
    private static final int MIN_WRAPPED_LENGTH = 40;
    // Some texts arrive broken at about 70 characters, wherever that falls
    private static final int WRAP_WIDTH = 85;
    private static final int MIN_FULL_LINE_LENGTH = 50;
    private static final int MIN_WRAPPED_LINES = 8;
    private static final int MIN_LABELLED_WORDS = 4;

    private static final Pattern BULLET = Pattern.compile("^(?:[-*•·✓✔>–]\\s*)+(?=\\S)");
    private static final Pattern OPEN_END = Pattern.compile(
            "(?:[,-]|\\b(?:im|in|und|oder|mit|der|die|das|den|dem|des|von|vom|zur|zum|für|als|sowie|auf|bei|einer?|einem|einen))$");
    private static final Pattern INNER_BULLET = Pattern.compile("\\s+[•·✓✔]\\s*|[•·✓✔]\\s+|(?<=[.:!])-\\s+(?=\\p{Lu})");
    private static final Pattern ESCAPE = Pattern.compile("\\\\([\\p{Punct}])");
    private static final Pattern EMPHASIS = Pattern.compile("\\*\\*|__");
    // Not after abbreviations like "z. B.", "mind." or "5."
    private static final Pattern SENTENCE_END = Pattern.compile(
            "(?<=[.!?])(?<!\\b\\p{L}\\.)(?<!\\d\\.)(?<!\\b(?:bzw|ca|inkl|min|mind|max|evtl|ggf|Dr|Nr|Str|usw|etc|o\\.g)\\.)\\s+(?=[\\p{Lu}\\d])");

    // Bullets glued together without a mark. What starts a new one, some only after a noun or a bracket
    private static final Pattern GLUED_START = Pattern.compile("\\s+(?:(?=(?:Mehrjährige|Langjährige|Erste|Praktische|Berufliche"
            + "|Fundierte|Einschlägige|Umfassende|Mindestens|Idealerweise|Abgeschlossene|Sehr gute|Gute|Hohe|Sicherer?"
            + "|Ausgeprägte[sr]?)\\s)|(?=(Berufserfahrung|(?:Sie|Du) (?:bringen|bringst|verfügen|verfügst|haben|hast|besitzen|besitzt))\\b))");
    // Ends in none of the endings of an adjective, so "Mehrjährige Berufserfahrung" stays whole
    private static final Pattern NOUN_OR_BRACKET = Pattern.compile("\\p{Lu}\\p{L}+[dfghklmt]|.*\\)");

    private PostingText() {
    }

    static List<Statement> statements(String description) {
        List<Statement> statements = new ArrayList<>();
        String heading = "";
        List<String> lines = joinWrappedLines(normalize(description));
        for (int i = 0; i < lines.size(); i++) {
            String line = lines.get(i);
            boolean isBullet = BULLET.matcher(line).find();
            String text = EMPHASIS.matcher(BULLET.matcher(line).replaceFirst("")).replaceAll("").strip();
            if (text.chars().noneMatch(Character::isLetterOrDigit)) {
                continue;
            }
            boolean isBeforeBullet = i + 1 < lines.size() && BULLET.matcher(lines.get(i + 1)).find();
            if (isHeading(line, text) || !isBullet && isBeforeBullet && isShortWithoutEnd(text)) {
                heading = text.replaceFirst("^#+\\s*", "");
                // "- Mehrjährige Berufserfahrung in der Werbetechnik:" says something itself
                if (isBullet && text.split("\\s+").length >= MIN_LABELLED_WORDS) {
                    statements.add(new Statement(text, "", true));
                }
                continue;
            }
            for (String part : INNER_BULLET.split(text)) {
                for (String sentence : SENTENCE_END.split(part)) {
                    for (String piece : splitGluedBullets(sentence)) {
                        if (!piece.isBlank()) {
                            statements.add(new Statement(piece.strip(), heading, isBullet));
                        }
                    }
                }
            }
        }
        return statements;
    }

    private static List<String> splitGluedBullets(String sentence) {
        List<String> pieces = new ArrayList<>();
        int pieceStart = 0;
        Matcher start = GLUED_START.matcher(sentence);
        while (start.find()) {
            String before = sentence.substring(pieceStart, start.start());
            String lastWord = before.substring(before.lastIndexOf(' ') + 1);
            boolean isNewBullet = start.group(1) != null ? NOUN_OR_BRACKET.matcher(lastWord).matches()
                    : !lastWord.isEmpty() && (Character.isLetter(lastWord.charAt(lastWord.length() - 1)) || lastWord.endsWith(")")
                            || lastWord.endsWith("/"));
            if (isNewBullet) {
                pieces.add(before);
                pieceStart = start.end();
            }
        }
        pieces.add(sentence.substring(pieceStart));
        return pieces;
    }

    private static String normalize(String description) {
        String text = HtmlUtils.htmlUnescape(description)
                .replace('\u00A0', ' ').replace('\u2011', '-').replace("\u200B", "").replace("\u00AD", "");
        return ESCAPE.matcher(text).replaceAll("$1");
    }

    // A line goes on if the next one starts in lower case, or if it ends in the middle of a phrase.
    private static List<String> joinWrappedLines(String text) {
        List<String> lines = new ArrayList<>();
        boolean isHardWrapped = isHardWrapped(text);
        boolean isAfterBlank = true;
        for (String rawLine : text.split("\\R")) {
            String line = rawLine.strip();
            if (line.isEmpty()) {
                isAfterBlank = true;
                continue;
            }
            String previous = lines.isEmpty() ? "" : lines.getLast();
            boolean isContinued = !isAfterBlank && previous.length() >= MIN_WRAPPED_LENGTH
                    && !BULLET.matcher(line).find() && ".:!?".indexOf(previous.charAt(previous.length() - 1)) < 0
                    && (isHardWrapped || Character.isLowerCase(line.charAt(0)) || OPEN_END.matcher(previous).find());
            if (isContinued) {
                lines.set(lines.size() - 1, previous + " " + line);
            } else {
                lines.add(line);
            }
            isAfterBlank = false;
        }
        return lines;
    }

    private static boolean isHardWrapped(String text) {
        List<String> lines = text.lines().map(String::strip).filter(line -> !line.isEmpty()).toList();
        long fullCount = lines.stream().filter(line -> line.length() >= MIN_FULL_LINE_LENGTH).count();
        return lines.size() >= MIN_WRAPPED_LINES && lines.stream().allMatch(line -> line.length() <= WRAP_WIDTH)
                && fullCount * 10 >= lines.size() * 7;
    }

    // "Das bringst Du mit" above a list
    private static boolean isShortWithoutEnd(String text) {
        return text.length() <= MAX_PLAIN_HEADING_LENGTH && ".,;!".indexOf(text.charAt(text.length() - 1)) < 0;
    }

    private static boolean isHeading(String line, String text) {
        if (line.startsWith("#")) {
            return true;
        }
        if (text.length() > MAX_HEADING_LENGTH) {
            return false;
        }
        boolean isBold = line.startsWith("**") && line.endsWith("**");
        boolean isUpperCase = text.length() > 3 && text.equals(text.toUpperCase()) && text.chars().anyMatch(Character::isLetter);
        return text.endsWith(":") || text.endsWith("?") || isBold && !text.endsWith(".") && !text.endsWith("!") || isUpperCase;
    }
}
