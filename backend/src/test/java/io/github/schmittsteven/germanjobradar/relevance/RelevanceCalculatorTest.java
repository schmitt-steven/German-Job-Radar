package io.github.schmittsteven.germanjobradar.relevance;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import io.github.schmittsteven.germanjobradar.profile.CareerLevel;

class RelevanceCalculatorTest {

    @Test
    void aSearchTermInTheTitleCountsOnce() {
        var calculator = calculator(List.of("java", "java entwickler"), List.of(), null);

        assertThat(calculator.points("Java Entwickler (m/w/d)", null)).isEqualTo(3);
        assertThat(calculator.points("Koch (m/w/d)", null)).isZero();
    }

    @Test
    void matchesWholeWordsOnly() {
        var calculator = calculator(List.of(), List.of("java", "c"), null);

        assertThat(calculator.points("Java-Entwickler", null)).isEqualTo(2);
        assertThat(calculator.points("JavaScript Entwickler", null)).isZero();
        assertThat(calculator.points("C++ Entwickler", null)).isZero();
        assertThat(calculator.points("Embedded C Entwickler", null)).isEqualTo(2);
    }

    @Test
    void matchesSkillsWithSignsAsWritten() {
        var calculator = calculator(List.of(), List.of("c++", "c#", ".net"), null);

        assertThat(calculator.points("C++/Qt Entwickler", null)).isEqualTo(2);
        assertThat(calculator.points("C# .NET Developer", null)).isEqualTo(4);
        assertThat(calculator.points("C Entwickler", null)).isZero();
    }

    @Test
    void aSpaceInATermAlsoMatchesAHyphen() {
        var calculator = calculator(List.of("java entwickler"), List.of(), null);

        assertThat(calculator.points("Senior Java-Entwickler", null)).isEqualTo(3);
    }

    @Test
    void countsEverySkillInTheTitleAndInTheDescription() {
        var calculator = calculator(List.of(), List.of("java", "spring", "kotlin"), null);

        assertThat(calculator.points("Java / Spring Entwickler", "Wir nutzen Java, Spring Boot und Kotlin. Java!"))
                .isEqualTo(2 + 2 + 3);
    }

    @Test
    void theProfilesLevelInTheTitleAddsAPoint() {
        var calculator = calculator(List.of(), List.of(), CareerLevel.SENIOR);

        assertThat(calculator.points("Senior Entwickler", null)).isEqualTo(1);
        assertThat(calculator.points("Lead Entwickler", null)).isZero();
        assertThat(calculator.points("Entwickler", null)).isZero();
    }

    @Test
    void aLevelMoreThanOneStepAwayCostsTwoPoints() {
        var calculator = calculator(List.of(), List.of(), CareerLevel.SENIOR);

        assertThat(calculator.points("Junior Entwickler", null)).isEqualTo(-2);
        assertThat(calculator.points("Werkstudent Softwareentwicklung", null)).isEqualTo(-2);
        assertThat(calculator.points("Junior / Senior Entwickler", null)).isEqualTo(1 - 2);
    }

    @Test
    void principalCountsAsLead() {
        var calculator = calculator(List.of(), List.of(), CareerLevel.PRINCIPAL);

        assertThat(calculator.points("Lead Engineer", null)).isEqualTo(1);
        assertThat(calculator.points("Mid-Level Engineer", null)).isEqualTo(-2);
    }

    @Test
    void withoutALevelTheTitleLevelGivesNoPoints() {
        var calculator = calculator(List.of(), List.of(), null);

        assertThat(calculator.points("Junior Entwickler", null)).isZero();
    }

    @Test
    void addsAllParts() {
        var calculator = calculator(List.of("java entwickler"), List.of("java", "spring"), CareerLevel.SENIOR);

        assertThat(calculator.points("Senior Java-Entwickler (m/w/d)", "Java 21 und Spring Boot")).isEqualTo(3 + 2 + 1 + 2);
    }

    private static RelevanceCalculator calculator(List<String> searchTerms, List<String> skills, CareerLevel level) {
        return new RelevanceCalculator(new RelevanceInputs(searchTerms, skills, level));
    }
}
