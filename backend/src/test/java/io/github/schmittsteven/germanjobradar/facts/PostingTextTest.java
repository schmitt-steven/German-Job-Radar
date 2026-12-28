package io.github.schmittsteven.germanjobradar.facts;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PostingTextTest {

    @Test
    void removesMarkdownAndEntities() {
        assertThat(PostingText.statements("- **Mehrjährige** Berufserfahrung &amp; Freude\n****\n-"))
                .containsExactly(new Statement("Mehrjährige Berufserfahrung & Freude", "", true));
    }

    @Test
    void aShortQuestionIsAHeading() {
        assertThat(PostingText.statements("Welche Erfahrungen sollten Sie mitbringen?&#160;\n- Humor"))
                .containsExactly(new Statement("Humor", "Welche Erfahrungen sollten Sie mitbringen?", true));
    }

    @Test
    void remembersTheHeading() {
        assertThat(PostingText.statements("## Ihr Profil\n- Kochen\n\nDas bringst Du mit\n\n- Backen\n\n**Benefits**\n- Obst"))
                .extracting(Statement::heading).containsExactly("Ihr Profil", "Das bringst Du mit", "Benefits");
    }

    @Test
    void joinsLinesBrokenInTheMiddleOfASentence() {
        assertThat(PostingText.statements("Sie bringen eine mehrjährige Berufserfahrung in\nder Buchhaltung und Mindestens Erfahrung im\nMarketing mit"))
                .extracting(Statement::text).first().asString().startsWith("Sie bringen eine mehrjährige Berufserfahrung in der Buchhaltung");
    }

    @Test
    void cutsBulletsGluedIntoOneLine() {
        assertThat(PostingText.statements("✓ Berufserfahrung als Koch ✓ Teamgeist· Humor"))
                .extracting(Statement::text).containsExactly("Berufserfahrung als Koch", "Teamgeist", "Humor");
    }

    @Test
    void joinsATextBrokenAtAFixedWidth() {
        String line = "Sie arbeiten in einem netten Team und betreuen dort viele Kunden im\n";
        String text = line.repeat(8) + "Sie verfügen heute schon über mindestens drei ganze Jahre\nVertriebserfahrung im Außendienst.";

        assertThat(PostingText.statements(text)).extracting(Statement::text).last().asString()
                .endsWith("mindestens drei ganze Jahre Vertriebserfahrung im Außendienst.");
    }

    @Test
    void cutsBulletsGluedToAFullStopAndAfterANoun() {
        assertThat(PostingText.statements("Studium abgeschlossen.- Du bringst Erfahrung mit")).extracting(Statement::text)
                .containsExactly("Studium abgeschlossen.", "Du bringst Erfahrung mit");
        assertThat(PostingText.statements("Studium oder Ausbildung im Personalbereich Berufserfahrung im Bereich"))
                .extracting(Statement::text).containsExactly("Studium oder Ausbildung im Personalbereich", "Berufserfahrung im Bereich");
    }

    @Test
    void doesNotCutAfterAbbreviations() {
        assertThat(PostingText.statements("Erfahrung (mind. 3 Jahre) in der Pflege, z. B. Altenpflege. Sie sind freundlich."))
                .extracting(Statement::text)
                .containsExactly("Erfahrung (mind. 3 Jahre) in der Pflege, z. B. Altenpflege.", "Sie sind freundlich.");
    }
}
