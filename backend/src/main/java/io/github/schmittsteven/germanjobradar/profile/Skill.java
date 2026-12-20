package io.github.schmittsteven.germanjobradar.profile;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A skill the user has, or lacks. The name is free text. */
public record Skill(
    @NotBlank(message = "Bei einem Skill fehlt der Name.")
    @Size(max = 50, message = "Ein Skill darf höchstens 50 Zeichen lang sein.")
    String name,
    @NotNull(message = "Bei einem Skill fehlt das Level.")
    SkillLevel level) {

    // " Java " and "Java" are the same skill.
    public Skill {
        name = name == null ? null : name.strip();
    }
}
