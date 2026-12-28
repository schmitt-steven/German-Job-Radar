package io.github.schmittsteven.germanjobradar.facts;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.List;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import io.github.schmittsteven.germanjobradar.jobs.JobKind;

class JobKindTagTest {

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            NORMAL                | Koch (m/w/d)                        |
            NORMAL                | Reinigungskraft auch ohne Ausbildung |
            NORMAL                | Ausbildung zum Koch                 | APPRENTICESHIP
                                  | Azubi Koch                          | APPRENTICESHIP
            APPRENTICESHIP        | Fachlagerist*in                     | APPRENTICESHIP
            INTERNSHIP_OR_TRAINEE | Praktikant Marketing                | INTERNSHIP
            INTERNSHIP_OR_TRAINEE | Trainee Vertrieb                    |
            INTERNSHIP_OR_TRAINEE | Praktikum / Werkstudent Marketing   | INTERNSHIP WORKING_STUDENT
            NORMAL                | Werksstudent IT                     | WORKING_STUDENT
            NORMAL                | Leitung Praktikumsbüro              |
            SELF_EMPLOYED         | Werkstudent Vertrieb                | SELF_EMPLOYED
            """)
    void tagsOfAJob(@Nullable JobKind kind, String title, @Nullable String tags) {
        List<JobKindTag> expected = tags == null ? List.of()
                : Arrays.stream(tags.split(" ")).map(JobKindTag::valueOf).toList();

        assertThat(JobKindTag.of(kind, title)).isEqualTo(expected);
    }
}
