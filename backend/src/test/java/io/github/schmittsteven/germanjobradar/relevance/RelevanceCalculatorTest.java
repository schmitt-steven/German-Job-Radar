package io.github.schmittsteven.germanjobradar.relevance;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import io.github.schmittsteven.germanjobradar.facts.FactType;
import io.github.schmittsteven.germanjobradar.facts.PostingFact;
import io.github.schmittsteven.germanjobradar.profile.CareerLevel;

class RelevanceCalculatorTest {

    @Test
    void aSearchTermInTheTitleCountsOnce() {
        var calculator = calculator(List.of("java", "java entwickler"), List.of(), null);

        assertThat(calculator.points("Java Entwickler (m/w/d)", null, List.of())).isEqualTo(3);
        assertThat(calculator.points("Koch (m/w/d)", null, List.of())).isZero();
    }

    @Test
    void matchesWholeWordsOnly() {
        var calculator = calculator(List.of(), List.of("java", "c"), null);

        assertThat(calculator.points("Java-Entwickler", null, List.of())).isEqualTo(2);
        assertThat(calculator.points("JavaScript Entwickler", null, List.of())).isZero();
        assertThat(calculator.points("C++ Entwickler", null, List.of())).isZero();
        assertThat(calculator.points("Embedded C Entwickler", null, List.of())).isEqualTo(2);
    }

    @Test
    void matchesSkillsWithSignsAsWritten() {
        var calculator = calculator(List.of(), List.of("c++", "c#", ".net"), null);

        assertThat(calculator.points("C++/Qt Entwickler", null, List.of())).isEqualTo(2);
        assertThat(calculator.points("C# .NET Developer", null, List.of())).isEqualTo(4);
        assertThat(calculator.points("C Entwickler", null, List.of())).isZero();
    }

    @Test
    void aSpaceInATermAlsoMatchesAHyphen() {
        var calculator = calculator(List.of("java entwickler"), List.of(), null);

        assertThat(calculator.points("Senior Java-Entwickler", null, List.of())).isEqualTo(3);
    }

    @Test
    void countsEverySkillInTheTitleAndInTheDescription() {
        var calculator = calculator(List.of(), List.of("java", "spring", "kotlin"), null);

        assertThat(calculator.points("Java / Spring Entwickler", "Wir nutzen Java, Spring Boot und Kotlin. Java!", List.of()))
                .isEqualTo(2 + 2 + 3);
    }

    @Test
    void theProfilesLevelInTheTitleAddsAPoint() {
        var calculator = calculator(List.of(), List.of(), CareerLevel.SENIOR);

        assertThat(calculator.points("Senior Entwickler", null, List.of())).isEqualTo(1);
        assertThat(calculator.points("Lead Entwickler", null, List.of())).isZero();
        assertThat(calculator.points("Entwickler", null, List.of())).isZero();
    }

    @Test
    void aLevelMoreThanOneStepAwayCostsTwoPoints() {
        var calculator = calculator(List.of(), List.of(), CareerLevel.SENIOR);

        assertThat(calculator.points("Junior Entwickler", null, List.of())).isEqualTo(-2);
        assertThat(calculator.points("Werkstudent Softwareentwicklung", null, List.of())).isEqualTo(-2);
        assertThat(calculator.points("Junior / Senior Entwickler", null, List.of())).isEqualTo(1 - 2);
    }

    @Test
    void principalCountsAsLead() {
        var calculator = calculator(List.of(), List.of(), CareerLevel.PRINCIPAL);

        assertThat(calculator.points("Lead Engineer", null, List.of())).isEqualTo(1);
        assertThat(calculator.points("Mid-Level Engineer", null, List.of())).isEqualTo(-2);
    }

    @Test
    void withoutALevelTheTitleLevelGivesNoPoints() {
        var calculator = calculator(List.of(), List.of(), null);

        assertThat(calculator.points("Junior Entwickler", null, List.of())).isZero();
    }

    @Test
    void addsAllParts() {
        var calculator = calculator(List.of("java entwickler"), List.of("java", "spring"), CareerLevel.SENIOR);

        assertThat(calculator.points("Senior Java-Entwickler (m/w/d)", "Java 21 und Spring Boot", List.of())).isEqualTo(3 + 2 + 1 + 2);
    }

    @ParameterizedTest
    @CsvSource({ "SOME_EXPERIENCE, , 0, -1", "SEVERAL_YEARS, , 0, -2", "SEVERAL_YEARS, 3, 0, -3", "MANY_YEARS, , 0, -3",
            "SEVERAL_YEARS, 10, 0, -3", "SEVERAL_YEARS, 3, 2, -1", "SEVERAL_YEARS, 3, 3, 0", "FIRST_EXPERIENCE, 1, 0, 0",
            "SEVERAL_YEARS, 3, , 0" })
    void everyMissingYearOfExperienceCostsAPointUpToThree(String needed, @Nullable Double years, @Nullable Integer yearsExperience,
            int points) {
        var calculator = new RelevanceCalculator(new RelevanceInputs(List.of(), List.of(), null, yearsExperience));
        var experience = new PostingFact(FactType.EXPERIENCE, needed, years, null, "Satz");

        assertThat(calculator.points("Entwickler", null, List.of(experience))).isEqualTo(points);
    }

    @ParameterizedTest
    @ValueSource(strings = { "Leitung Einkauf", "Teamleiter (m/w/d)", "Pflegedienstleitung", "Kita-Leitung", "Küchenleiterin",
            "Abteilungsleiter:in", "Stellvertretende Filialleitung" })
    void leitungCountsAsLead(String title) {
        assertThat(calculator(List.of(), List.of(), CareerLevel.LEAD).points(title, null, List.of())).isEqualTo(1);
        assertThat(calculator(List.of(), List.of(), CareerLevel.JUNIOR).points(title, null, List.of())).isEqualTo(-2);
    }

    @ParameterizedTest
    @ValueSource(strings = { "Schulbegleitung", "Praxisanleiter", "Bauleitung", "Projektleiter", "Assistenz der Bereichsleitung",
            "Assistent (m/w/d) der Abteilungsleitung", "Assistent:in Teamleitung" })
    void otherWordsEndingInLeitungAndAssistantsAreNoLead(String title) {
        assertThat(calculator(List.of(), List.of(), CareerLevel.LEAD).points(title, null, List.of())).isZero();
    }

    private static RelevanceCalculator calculator(List<String> searchTerms, List<String> skills, CareerLevel level) {
        return new RelevanceCalculator(new RelevanceInputs(searchTerms, skills, level, null));
    }
}
