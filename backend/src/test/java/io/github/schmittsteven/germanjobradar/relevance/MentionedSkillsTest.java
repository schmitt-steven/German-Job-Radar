package io.github.schmittsteven.germanjobradar.relevance;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import io.github.schmittsteven.germanjobradar.profile.Skill;
import io.github.schmittsteven.germanjobradar.profile.SkillLevel;

class MentionedSkillsTest {

    @Test
    void findsSkillsInTheTitleAndInTheDescriptionAsTheProfileWritesThem() {
        var skills = List.of(basics("java"), basics("KOTLIN"), basics("Go"));

        assertThat(MentionedSkills.of(skills, "Java-Entwickler", "Du schreibst Kotlin.")).containsExactly("java", "KOTLIN");
    }

    @Test
    void findsWholeWordsOnly() {
        var skills = List.of(basics("Java"), basics("C"), basics("C++"), basics("Spring Boot"));

        assertThat(MentionedSkills.of(skills, "Entwickler", "JavaScript, C++ und Spring-Boot")).containsExactly("C++", "Spring Boot");
    }

    @Test
    void leavesOutMissingSkills() {
        var skills = List.of(new Skill("Java", SkillLevel.MISSING));

        assertThat(MentionedSkills.of(skills, "Java-Entwickler", "Java")).isEmpty();
    }

    @Test
    void sortsByTitleThenLevelThenProfileOrder() {
        var skills = List.of(basics("Git"), basics("Docker"), new Skill("Java", SkillLevel.EXPERIENCED),
                new Skill("SQL", SkillLevel.EXPERT), basics("Angular"), new Skill("Spring", SkillLevel.EXPERIENCED));

        assertThat(MentionedSkills.of(skills, "Angular und Spring", "Git, Docker, Java, SQL, Angular, Spring"))
                .containsExactly("Spring", "Angular", "SQL", "Java", "Git", "Docker");
    }

    @Test
    void readsOnlyTheTitleBeforeTheDescriptionIsLoaded() {
        assertThat(MentionedSkills.of(List.of(basics("Java"), basics("Git")), "Java-Entwickler", null)).containsExactly("Java");
    }

    private static Skill basics(String name) {
        return new Skill(name, SkillLevel.BASICS);
    }
}
