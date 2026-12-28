package io.github.schmittsteven.germanjobradar.facts;

/**
 * FIRST_EXPERIENCE is "erste Erfahrung", which an internship can cover. SOME_EXPERIENCE names no time. SEVERAL_YEARS is "mehrjährig" or a stated number from 2, MANY_YEARS is
 * "langjährig".
 */
public enum ExperienceNeeded {
    FIRST_EXPERIENCE(0), SOME_EXPERIENCE(1), SEVERAL_YEARS(2), MANY_YEARS(5);

    private final int minYears;

    ExperienceNeeded(int minYears) {
        this.minYears = minYears;
    }

    /** What it counts as if the posting states no number. */
    int minYears() {
        return minYears;
    }
}
