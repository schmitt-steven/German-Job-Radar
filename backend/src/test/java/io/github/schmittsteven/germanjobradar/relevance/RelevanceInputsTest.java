package io.github.schmittsteven.germanjobradar.relevance;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import io.github.schmittsteven.germanjobradar.profile.CareerLevel;
import io.github.schmittsteven.germanjobradar.profile.Skill;
import io.github.schmittsteven.germanjobradar.profile.SkillLevel;
import io.github.schmittsteven.germanjobradar.profile.UserProfile;

class RelevanceInputsTest {

    @Test
    void leavesOutMissingSkillsAndIgnoresOrderCaseAndSkillLevel() {
        var first = profile(List.of("Java", "Kotlin"), List.of(new Skill("Java", SkillLevel.EXPERT),
                new Skill("Go", SkillLevel.MISSING), new Skill("Spring", SkillLevel.BASICS)));
        var second = profile(List.of("kotlin", "java"), List.of(new Skill("spring", SkillLevel.EXPERT),
                new Skill("JAVA", SkillLevel.BASICS)));

        assertThat(RelevanceInputs.of(first)).isEqualTo(RelevanceInputs.of(second));
        assertThat(RelevanceInputs.of(first).skills()).containsExactly("java", "spring");
    }

    @Test
    void aSkillMarkedMissingIsAChange() {
        var before = profile(List.of(), List.of(new Skill("Java", SkillLevel.BASICS)));
        var after = profile(List.of(), List.of(new Skill("Java", SkillLevel.MISSING)));

        assertThat(RelevanceInputs.of(before)).isNotEqualTo(RelevanceInputs.of(after));
    }

    private static UserProfile profile(List<String> searchTerms, List<Skill> skills) {
        var profile = new UserProfile();
        profile.setSearchTerms(searchTerms);
        profile.setSkills(skills);
        profile.setLevel(CareerLevel.MID);
        return profile;
    }
}
