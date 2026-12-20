package io.github.schmittsteven.germanjobradar.profile;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A degree the user holds. */
public record Education(
    @NotNull(message = "Bei einem Abschluss fehlt die Art.")
    DegreeType degreeType,
    @NotBlank(message = "Bei einem Abschluss fehlt das Fach.")
    @Size(max = 100, message = "Ein Fach darf höchstens 100 Zeichen lang sein.")
    String fieldOfStudy) {

    public Education {
        fieldOfStudy = fieldOfStudy == null ? null : fieldOfStudy.strip();
    }
}
