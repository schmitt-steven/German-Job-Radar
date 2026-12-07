package io.github.schmittsteven.germanjobradar.profile;

import jakarta.validation.constraints.NotNull;

/** A language the user speaks, and how well. */
public record Language(
    @NotNull(message = "Bei einer Sprache fehlt der Name.")
    LanguageName name,
    @NotNull(message = "Bei einer Sprache fehlt das Level.")
    LanguageLevel level) {
}
