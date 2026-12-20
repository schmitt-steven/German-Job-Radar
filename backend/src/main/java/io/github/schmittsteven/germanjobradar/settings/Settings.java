package io.github.schmittsteven.germanjobradar.settings;

/** The app config, not part of the (user) profile. {@code zoomLevel} is the UI zoom in percent. */
public record Settings(int zoomLevel) {
}
