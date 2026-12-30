package io.github.schmittsteven.germanjobradar.facts;

import org.jspecify.annotations.Nullable;

/**
 * Something the posting says about the job. {@code value} is the name of the type's own enum, null if there is none.
 * {@code evidence} is the sentence it was found in, null if it comes from a field of the source.
 */
public record PostingFact(
        FactType type,
        @Nullable String value,
        @Nullable Double amount,
        @Nullable Double amountTo,
        @Nullable String evidence) {

    /** True if it asks for more experience than these years. Never for "erste Erfahrung", another type or no profile value. */
    public boolean isMoreExperienceThan(@Nullable Integer yearsExperience) {
        return missingYears(yearsExperience) > 0;
    }

    /** How many years more it asks for than these, 0 if none. See {@link #isMoreExperienceThan} for what never counts. */
    public double missingYears(@Nullable Integer yearsExperience) {
        if (type != FactType.EXPERIENCE || value == null || yearsExperience == null) {
            return 0;
        }
        ExperienceNeeded needed = ExperienceNeeded.valueOf(value);
        if (needed == ExperienceNeeded.FIRST_EXPERIENCE) {
            return 0;
        }
        double minYears = amount != null ? amount : needed.minYears();
        return Math.max(0, minYears - yearsExperience);
    }

    static PostingFact ofField(FactType type, @Nullable Enum<?> value) {
        return ofField(type, value, null, null);
    }

    static PostingFact ofField(FactType type, @Nullable Enum<?> value, @Nullable Double amount, @Nullable Double amountTo) {
        return new PostingFact(type, value == null ? null : value.name(), amount, amountTo, null);
    }

    static PostingFact ofText(FactType type, @Nullable Enum<?> value, @Nullable Integer amount,
            @Nullable String evidence) {
        return new PostingFact(type, value == null ? null : value.name(), amount == null ? null : amount.doubleValue(), null,
                evidence);
    }
}
