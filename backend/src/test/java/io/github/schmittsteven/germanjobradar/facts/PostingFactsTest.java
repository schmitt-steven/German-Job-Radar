package io.github.schmittsteven.germanjobradar.facts;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import io.github.schmittsteven.germanjobradar.jobs.ContractType;
import io.github.schmittsteven.germanjobradar.jobs.JobKind;
import io.github.schmittsteven.germanjobradar.jobs.JobPosting;
import io.github.schmittsteven.germanjobradar.jobs.Salary;
import io.github.schmittsteven.germanjobradar.jobs.SalaryPeriod;
import io.github.schmittsteven.germanjobradar.jobs.SourceFacts;
import io.github.schmittsteven.germanjobradar.jobs.WorkingTime;

/** The excerpts are short pieces of real postings. */
class PostingFactsTest {

    private static final String PROFILE = "Ihr Profil:\n";

    // Source fields

    @Test
    void nothingStatedGivesNoFacts() {
        assertThat(PostingFacts.of(posting("Koch (m/w/d)", null, SourceFacts.NONE))).isEmpty();
        assertThat(PostingFacts.of(posting("Koch (m/w/d)", "Wir suchen Sie.", SourceFacts.NONE))).isEmpty();
    }

    @Test
    void factsComeInDisplayOrder() {
        SourceFacts fields = new SourceFacts(JobKind.NORMAL, new Salary(15, 18.0, SalaryPeriod.HOUR), ContractType.FIXED_TERM, 12,
                true, null, Set.of(WorkingTime.PART_TIME, WorkingTime.FULL_TIME), false);

        List<PostingFact> facts = PostingFacts.of(posting("Koch", PROFILE + "- Mindestens 3 Jahre Berufserfahrung", fields));

        assertThat(facts).containsExactly(
                new PostingFact(FactType.WORKING_TIME, "FULL_TIME", null, null, null),
                new PostingFact(FactType.WORKING_TIME, "PART_TIME", null, null, null),
                new PostingFact(FactType.EXPERIENCE, "SEVERAL_YEARS", 3.0, null, "Mindestens 3 Jahre Berufserfahrung"),
                new PostingFact(FactType.SALARY, "HOUR", 15.0, 18.0, null),
                new PostingFact(FactType.HOME_OFFICE, "POSSIBLE", null, null, null),
                new PostingFact(FactType.CONTRACT, "FIXED_TERM", 12.0, null, null));
    }

    @ParameterizedTest
    @CsvSource({ "10, 200, HOUR, true", "0.01, , HOUR, false", "15, 1500, HOUR, false", "42000, 55000, YEAR, true",
            "1700, , YEAR, false", "48000, 480000, YEAR, false", "1150, , MONTH, true", "50, 1150, MONTH, false",
            "55000, 42000, YEAR, false" })
    void aSalaryThatMakesNoSenseIsSkipped(double from, @Nullable Double to, SalaryPeriod period, boolean isShown) {
        SourceFacts fields = new SourceFacts(null, new Salary(from, to, period), null, null, false, null, Set.of(), false);

        assertThat(find(FactType.SALARY, posting("Koch", null, fields)).isPresent()).isEqualTo(isShown);
    }

    // Experience

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            Mindestens 3 Jahre Erfahrung im Vertrieb                              | SEVERAL_YEARS    | 3
            Mindestens 7-10 Jahre Berufserfahrung in der Entwicklung              | SEVERAL_YEARS    | 7
            ≥ 5 Jahre nachweisbare Berufs- und Projekterfahrung                   | SEVERAL_YEARS    | 5
            zwei bis drei Jahre Berufserfahrung                                   | SEVERAL_YEARS    | 2
            drei Jahre einschlägige Kommunikationserfahrung                       | SEVERAL_YEARS    | 3
            Eine dreijährige Berufserfahrung im Vertrieb                          | SEVERAL_YEARS    | 3
            Mehrjährige Berufserfahrung (mind. 4 Jahre) als Koch                  | SEVERAL_YEARS    | 4
            Mehrjährige Berufserfahrung in der Pflege                             | SEVERAL_YEARS    |
            Mehrere Jahre Berufserfahrung in der Pflege                           | SEVERAL_YEARS    |
            Langjährige Erfahrung im Verkauf                                      | MANY_YEARS       |
            Erste Berufserfahrung (ca. 1–2 Jahre) im Verkauf                      | FIRST_EXPERIENCE | 1
            Erste oder mehrjährige Erfahrungen in der Bauleitung                  | FIRST_EXPERIENCE |
            Gefragt sind eine Ausbildung, Erfahrung im Materialmanagement         | SOME_EXPERIENCE  |
            Zudem setzen wir Erfahrung im Rettungswesen voraus                    | SOME_EXPERIENCE  |
            Mehrjährige Berufserfahrung in der Werbetechnik:                      | SEVERAL_YEARS    |
            Sie haben im Rahmen Ihres Studiums Erfahrung in der Analyse gesammelt | FIRST_EXPERIENCE |
            Erste praktische Erfahrungen im Verkauf                               | FIRST_EXPERIENCE |
            Als Entwickler konntest du mindestens zwei Jahre Berufserfahrung sammeln. | SEVERAL_YEARS | 2
            Du konntest erste praktische Erfahrungen im Webdevelopment sammeln    | FIRST_EXPERIENCE |
            Sie haben drei Jahre Berufserfahrung sammeln können                   | SEVERAL_YEARS    | 3
            Mindestens 1 Jahr Berufserfahrung im Verkauf                          | SOME_EXPERIENCE  | 1
            Fundierte Berufserfahrung in der Pflege                               | SOME_EXPERIENCE  |
            Erfahrung im Kundenservice, idealerweise im technischen Bereich       | SOME_EXPERIENCE  |
            Abgeschlossene Ausbildung oder Studium sowie Erfahrung im Verkauf     | SOME_EXPERIENCE  |
            Berufserfahrung als Koch oder mehrjährige Erfahrung in der Küche      | SOME_EXPERIENCE  |
            """)
    void requiredExperience(String line, ExperienceNeeded needed, @Nullable Double years) {
        assertThat(experience(PROFILE + "- " + line))
                .contains(new PostingFact(FactType.EXPERIENCE, needed.name(), years, null, line));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "Erste Erfahrungen im Verkauf sind wünschenswert",
            "Idealerweise 1–2 Jahre Berufserfahrung",
            "Bestenfalls mehrjährige Berufserfahrung",
            "Du hast im besten Fall bereits Berufserfahrung in einem Ingenieurbüro",
            "Berufserfahrung ist von Vorteil, aber nicht zwingend erforderlich",
            "Berufserfahrung ist kein Muss",
            "Berufserfahrung ist willkommen",
            "Kenntnisse und gegebenenfalls berufliche Erfahrungen",
            "Du begleitest Menschen mit Behinderungserfahrung",
            "Keine Berufserfahrung im Bereich Wartung erforderlich",
            "Einschlägige Berufserfahrung ist dabei ein klares Plus!",
            "Gastronomie: 1 Jahr Berufserfahrung (Wünschenswert)",
            "Wir freuen uns besonders, wenn Sie Berufserfahrung mitbringen",
            "Abgeschlossene Ausbildung oder Erfahrung im Verkauf",
            "Studium oder Meister oder Ausbildung mit mehrjähriger Berufserfahrung",
            "Erste Erfahrungen mit Kassensystemen",
            "Du konntest idealerweise bereits erste Erfahrung im Verkauf sammeln",
            "Du kannst erste Berufserfahrung sammeln",
            "Senior-Positionen erfordern mehrjährige Berufserfahrung" })
    void experienceThatIsNotRequiredIsNoFact(String line) {
        assertThat(experience(PROFILE + "- " + line)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "Wir sind ein Unternehmen mit langjähriger Erfahrung in der Logistik.",
            "Die Muster GmbH ist ein Unternehmen mit langjähriger Erfahrung in der Logistik.",
            "Mit mehr als 33 Jahren Erfahrung als IT-Distributor sind wir Marktführer.",
            "Mit wachsender Erfahrung übernehmen Sie größere Arbeitspakete.",
            "Das Gehalt ist abhängig von Ihrer Berufserfahrung.",
            "Die Vergütung richtet sich nach objektiven Kriterien, insbesondere nach Berufserfahrung.",
            "Die Kanzlei greift auf ein Team mit langjähriger Berufserfahrung zurück.",
            "Erfahrene Kollegen arbeiten dich ein.",
            "Ausbildungsdauer: 3 Jahre" })
    void otherExperienceAndOtherYearsAreNoFact(String text) {
        assertThat(experience(text)).isEmpty();
    }

    @Test
    void aWishInTheHeadingCoversTheLinesBelow() {
        assertThat(experience("ERWÜNSCHT\n- Mehrjährige Berufserfahrung")).isEmpty();
        assertThat(experience("Nice to have\n\n- Mehrjährige Berufserfahrung")).isEmpty();
    }

    @Test
    void theHighestOfSeveralRequirementsCounts() {
        assertThat(experience(PROFILE + "- Erste Berufserfahrung\n- Mindestens 4 Jahre Berufserfahrung als Koch"))
                .map(PostingFact::amount).contains(4.0);
    }

    @Test
    void theEvidenceOfALongSentenceShowsTheWordsItWasFoundBy() {
        String text = PROFILE + "- " + "Sie arbeiten im Team und ".repeat(20) + "haben mindestens 3 Jahre Berufserfahrung als Koch";

        String evidence = experience(text).orElseThrow().evidence();

        assertThat(evidence).startsWith("… ").contains("mindestens 3 Jahre Berufserfahrung").hasSizeLessThan(310);
    }

    @Test
    void firstExperienceWinsOverExperienceWithoutATime() {
        assertThat(experience(PROFILE + "- Berufserfahrung im Verkauf\n- Erste Erfahrung im Kundenkontakt"))
                .map(PostingFact::value).contains("FIRST_EXPERIENCE");
    }

    // Home office

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            Diese Position kann zu 100% aus dem Home-Office ausgeübt werden. | FULL
            Full remote                                                      | FULL
            Bis zu 80 % mobiles Arbeiten                                     | POSSIBLE
            Bis zu 60 Prozent mobiles Arbeiten                               | POSSIBLE
            Bis zu zwei Tage mobil arbeiten                                  | POSSIBLE
            Wahlweise im Büro oder 100 % remote                              | POSSIBLE
            Hybrid oder full remote                                          | POSSIBLE
            Hybrides Arbeiten                                                | POSSIBLE
            Bis zu drei Tage Homeoffice                                      | POSSIBLE
            Regelung mit tageweise mobilem Arbeiten                          | POSSIBLE
            35h-Woche, 30 Tage Urlaub, anteiliges Homeoffice                 | POSSIBLE
            Möglichkeiten zum mobilen Arbeiten                               | POSSIBLE
            Mobile Arbeitsregelung                                           | POSSIBLE
            Einsatzort Köln, ggf. remote                                     | POSSIBLE
            """)
    void homeOfficeInTheText(String line, HomeOffice homeOffice) {
        assertThat(find(FactType.HOME_OFFICE, posting("Koch", "- " + line, SourceFacts.NONE)))
                .contains(new PostingFact(FactType.HOME_OFFICE, homeOffice.name(), null, null, line));
    }

    @ParameterizedTest
    @ValueSource(strings = { "Du verbringst deine Abende zuhause", "Pflege im vertrauten Zuhause", "Ein mobiles Endgerät",
            "Kein Homeoffice möglich", "Homeoffice ist nicht möglich", "Wir suchen deutschlandweit", "Remote-Support für Kunden" })
    void noHomeOffice(String line) {
        assertThat(find(FactType.HOME_OFFICE, posting("Koch", "- " + line, SourceFacts.NONE))).isEmpty();
    }

    @Test
    void theHomeOfficeFieldWinsUnlessTheTextSaysMore() {
        SourceFacts half = new SourceFacts(null, null, null, null, true, 50, Set.of(), false);

        SourceFacts full = new SourceFacts(null, null, null, null, true, 100, Set.of(), false);

        assertThat(find(FactType.HOME_OFFICE, posting("Koch", "- 100 % Homeoffice", half)))
                .contains(new PostingFact(FactType.HOME_OFFICE, "FULL", null, null, "100 % Homeoffice"));
        assertThat(find(FactType.HOME_OFFICE, posting("Koch", "- Homeoffice möglich", full)))
                .contains(new PostingFact(FactType.HOME_OFFICE, "FULL", null, null, null));
        assertThat(find(FactType.HOME_OFFICE, posting("Koch", "- Obstkorb", half)))
                .contains(new PostingFact(FactType.HOME_OFFICE, "POSSIBLE", null, null, null));
    }

    @Test
    void homeOfficeKeepsTheSentenceIfFieldAndTextSayTheSame() {
        SourceFacts half = new SourceFacts(null, null, null, null, true, 50, Set.of(), false);
        SourceFacts full = new SourceFacts(null, null, null, null, true, 100, Set.of(), false);

        assertThat(find(FactType.HOME_OFFICE, posting("Koch", "- Homeoffice möglich", half)))
                .contains(new PostingFact(FactType.HOME_OFFICE, "POSSIBLE", null, null, "Homeoffice möglich"));
        assertThat(find(FactType.HOME_OFFICE, posting("Koch", "- 100 % Homeoffice", full)))
                .contains(new PostingFact(FactType.HOME_OFFICE, "FULL", null, null, "100 % Homeoffice"));
    }

    // Beginner-friendly

    @ParameterizedTest
    @ValueSource(strings = { "Gerne auch Berufseinsteiger", "Quereinsteiger:innen willkommen", "QuereinsteigerInnen sind willkommen",
            "Gerne auch Anfänger oder branchenunerfahrene Bewerber", "Wir geben auch Fachfremden eine Chance",
            "Mit und ohne Berufserfahrung willkommen", "Quereinstieg möglich", "Auch ohne Vorkenntnisse",
            "Berufserfahrung ist kein Muss", "Berufserfahrung von Vorteil, aber nicht zwingend erforderlich",
            "Erfahrung im Schaltschrankbau, sie ist aber nicht zwingend erforderlich", "Vorkenntnisse brauchst du nicht",
            "Kenntnisse in der Reinigung wären wünschenswert, aber nicht zwingend notwendig",
            "Keine Berufserfahrung im Bereich Wartung erforderlich" })
    void beginnersAreWelcome(String line) {
        assertThat(find(FactType.BEGINNER_FRIENDLY, posting("Koch", "- " + line, SourceFacts.NONE)))
                .contains(new PostingFact(FactType.BEGINNER_FRIENDLY, null, null, null, line));
    }

    @ParameterizedTest
    @ValueSource(strings = { "MS-Office-Kenntnisse sind nicht zwingend notwendig",
            "Erfahrung im Lager (eine Ausbildung ist nicht unbedingt erforderlich)", "Berufserfahrung wünschenswert", "Für Quereinsteiger ist die Stelle nicht geeignet",
            "Leider keine Quereinsteiger" })
    void beginnersAreNotInvited(String line) {
        assertThat(find(FactType.BEGINNER_FRIENDLY, posting("Koch", "- " + line, SourceFacts.NONE))).isEmpty();
    }

    @Test
    void someExperienceIsOnlyAPlusWhereBeginnersAreWelcome() {
        String text = PROFILE + "- Berufserfahrung als Koch\n- Gerne auch Berufseinsteiger";

        assertThat(PostingFacts.of(posting("Koch", text, SourceFacts.NONE))).extracting(PostingFact::type)
                .containsExactly(FactType.BEGINNER_FRIENDLY);
    }

    @Test
    void experienceThatIsNotNeededCancelsNoOtherRequirement() {
        String text = PROFILE + "- Berufserfahrung im Lager\n- Erfahrung mit Schläuchen ist nicht erforderlich";

        assertThat(PostingFacts.of(posting("Lagerist", text, SourceFacts.NONE))).extracting(PostingFact::type)
                .containsExactly(FactType.EXPERIENCE);
    }

    @Test
    void aStatedYearBeatsTheWelcome() {
        String text = "Quereinsteiger sind willkommen.\n" + PROFILE + "- Berufserfahrung: Arbeiten in einer Arztpraxis: 1 Jahr";

        assertThat(PostingFacts.of(posting("MFA", text, SourceFacts.NONE))).extracting(PostingFact::type, PostingFact::amount)
                .containsExactly(tuple(FactType.EXPERIENCE, 1.0));
    }

    @Test
    void severalYearsBeatTheWelcome() {
        String text = PROFILE + "- Mindestens 3 Jahre Berufserfahrung";

        assertThat(PostingFacts.of(posting("Koch", text, careerChangers(null)))).extracting(PostingFact::type)
                .containsExactly(FactType.EXPERIENCE);
    }

    @ParameterizedTest
    @CsvSource({ "Koch, true", "(Senior) Berater, true", "Senior Berater, false", "Ausbildung zum Koch, false",
            "Azubi Koch, false" })
    void theTitleCanRuleOutBeginnerFriendly(String title, boolean isShown) {
        assertThat(find(FactType.BEGINNER_FRIENDLY, posting(title, null, careerChangers(null))).isPresent()).isEqualTo(isShown);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            Junior Entwickler                    | Teamgeist                            | BEGINNER_FRIENDLY
            (Junior) Projektmanager              | Teamgeist                            | BEGINNER_FRIENDLY
            Junior Entwickler                    | Erste Berufserfahrung als Entwickler | BEGINNER_FRIENDLY
            Junior Entwickler                    | Berufserfahrung als Entwickler       | EXPERIENCE
            Junior Entwickler                    | Mindestens 2 Jahre Berufserfahrung   | EXPERIENCE
            Junior / Senior Entwickler           | Teamgeist                            |
            Entwickler                           | Teamgeist                            |
            """)
    void aJuniorTitleIsBeginnerFriendlyUnlessExperienceIsRequired(String title, String line, @Nullable FactType type) {
        assertThat(PostingFacts.of(posting(title, PROFILE + "- " + line, SourceFacts.NONE))).extracting(PostingFact::type)
                .isEqualTo(type == null ? List.of() : List.of(type));
    }

    @Test
    void anAusbildungIsNeverMarkedBeginnerFriendly() {
        assertThat(PostingFacts.of(posting("Fachlagerist*in", null, careerChangers(JobKind.APPRENTICESHIP)))).isEmpty();
    }

    @Test
    void aPraktikumIsNeverMarkedBeginnerFriendly() {
        SourceFacts fields = careerChangers(JobKind.INTERNSHIP_OR_TRAINEE);

        assertThat(PostingFacts.of(posting("Praktikum im Marketing", null, fields))).isEmpty();
        assertThat(PostingFacts.of(posting("Trainee im Marketing", null, fields))).extracting(PostingFact::type)
                .containsExactly(FactType.BEGINNER_FRIENDLY);
    }

    private static SourceFacts careerChangers(@Nullable JobKind kind) {
        return new SourceFacts(kind, null, null, null, false, null, Set.of(), true);
    }

    private static Optional<PostingFact> experience(String description) {
        return find(FactType.EXPERIENCE, posting("Koch (m/w/d)", description, SourceFacts.NONE));
    }

    private static Optional<PostingFact> find(FactType type, JobPosting posting) {
        return PostingFacts.of(posting).stream().filter(fact -> fact.type() == type).findFirst();
    }

    private static JobPosting posting(String title, @Nullable String description, SourceFacts fields) {
        return new JobPosting("a", "https://example.test/a", title, "Muster GmbH", "Köln", description, null, false,
                Instant.parse("2026-10-01T08:00:00Z"), null).withSourceFacts(fields);
    }
}
