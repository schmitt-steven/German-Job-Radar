package io.github.schmittsteven.germanjobradar.settings;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** The body of {@code PUT /api/settings}. */
public record SettingsRequest(
    @NotNull(message = "Der Zoom fehlt.")
    @Min(value = 50, message = "Der Zoom muss zwischen 50 und 200 % liegen.")
    @Max(value = 200, message = "Der Zoom muss zwischen 50 und 200 % liegen.")
    Integer zoomLevel) {

    @AssertTrue(message = "Der Zoom geht in Schritten von 10 %.")
    public boolean isZoomLevelInSteps() {
        return zoomLevel == null || zoomLevel % 10 == 0;
    }

    Settings toSettings() {
        return new Settings(zoomLevel);
    }
}
