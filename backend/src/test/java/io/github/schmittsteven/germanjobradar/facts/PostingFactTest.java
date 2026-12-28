package io.github.schmittsteven.germanjobradar.facts;

import static org.assertj.core.api.Assertions.assertThat;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PostingFactTest {

    @ParameterizedTest
    @CsvSource({ "SEVERAL_YEARS, 3, 2, true", "SEVERAL_YEARS, 3, 3, false", "SEVERAL_YEARS, , 1, true", "SEVERAL_YEARS, , 2, false",
            "MANY_YEARS, , 4, true", "MANY_YEARS, , 5, false", "FIRST_EXPERIENCE, 1, 0, false", "FIRST_EXPERIENCE, , 0, false",
            "SOME_EXPERIENCE, , 0, true", "SOME_EXPERIENCE, , 1, false", "SOME_EXPERIENCE, 1, 0, true", "SOME_EXPERIENCE, , , false",
            "SEVERAL_YEARS, 3, , false" })
    void experienceIsComparedWithTheProfile(ExperienceNeeded needed, @Nullable Integer years, @Nullable Integer yearsExperience,
            boolean isMore) {
        PostingFact fact = PostingFact.ofText(FactType.EXPERIENCE, needed, years, "Satz");

        assertThat(fact.isMoreExperienceThan(yearsExperience)).isEqualTo(isMore);
    }

    @Test
    void otherFactsNeverConflict() {
        assertThat(PostingFact.ofField(FactType.SALARY, null, 50_000.0, null).isMoreExperienceThan(0)).isFalse();
    }
}
