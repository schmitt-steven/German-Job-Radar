package io.github.schmittsteven.germanjobradar.profile;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** What the user wishes the job has or doesn't have. */
public record Preference(
    @NotNull(message = "Bei einer Präferenz fehlt die Art.")
    PreferenceKind kind,
    @NotBlank(message = "Bei einer Präferenz fehlt der Text.")
    @Size(max = 100, message = "Eine Präferenz darf höchstens 100 Zeichen lang sein.")
    String text) {

    public Preference {
        text = text == null ? null : text.strip();
    }
}
