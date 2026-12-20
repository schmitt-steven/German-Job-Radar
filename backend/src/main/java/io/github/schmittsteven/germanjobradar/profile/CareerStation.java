package io.github.schmittsteven.germanjobradar.profile;

import java.time.Year;
import java.time.YearMonth;

import org.jspecify.annotations.Nullable;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A job the user held. A null endDate marks the current job. */
public record CareerStation(
    @NotBlank(message = "Bei einer Station fehlt der Arbeitgeber.")
    @Size(max = 100, message = "Ein Arbeitgeber darf höchstens 100 Zeichen lang sein.")
    String employer,
    @NotBlank(message = "Bei einer Station fehlt die Rolle.")
    @Size(max = 100, message = "Eine Rolle darf höchstens 100 Zeichen lang sein.")
    String role,
    @NotNull(message = "Bei einer Station fehlt der Beginn.")
    YearMonth startDate,
    @Nullable YearMonth endDate,
    @Nullable
    @Size(max = 2000, message = "Eine Beschreibung darf höchstens 2000 Zeichen lang sein.")
    String description) {

    public CareerStation {
        employer = employer == null ? null : employer.strip();
        role = role == null ? null : role.strip();
        description = description == null || description.isBlank() ? null : description.strip();
    }

    @JsonIgnore
    @AssertTrue(message = "Eine Station darf nicht enden, bevor sie beginnt.")
    public boolean isEndNotBeforeStart() {
        return startDate == null || endDate == null || !endDate.isBefore(startDate);
    }

    @JsonIgnore
    @AssertTrue(message = "Die Daten einer Station müssen zwischen 1950 und dem aktuellen Jahr liegen.")
    public boolean isInPlausibleYears() {
        return isPlausible(startDate) && isPlausible(endDate);
    }

    private static boolean isPlausible(@Nullable YearMonth date) {
        return date == null || (date.getYear() >= 1950 && date.getYear() <= Year.now().getValue());
    }
}
