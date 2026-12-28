package io.github.schmittsteven.germanjobradar.jobs;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.facts.FactType;
import io.github.schmittsteven.germanjobradar.facts.PostingFact;

/** A fact with its comparison to the current profile. */
public record JobFactResponse(
    FactType type,
    @Nullable String value,
    @Nullable Double amount,
    @Nullable Double amountTo,
    boolean isConflict,
    @Nullable String evidence) {

    public static JobFactResponse from(PostingFact fact, @Nullable Integer yearsExperience) {
        return new JobFactResponse(fact.type(), fact.value(), fact.amount(), fact.amountTo(),
                fact.isMoreExperienceThan(yearsExperience), fact.evidence());
    }
}
