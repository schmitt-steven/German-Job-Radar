package io.github.schmittsteven.germanjobradar.jobs;

import java.util.Set;

import org.jspecify.annotations.Nullable;

/** What the source's own fields say about the job, unchecked. Null, empty or false if they don't say. */
public record SourceFacts(
        @Nullable JobKind jobKind,
        @Nullable Salary salary,
        @Nullable ContractType contractType,
        @Nullable Integer contractMonths,
        boolean isHomeOfficePossible,
        @Nullable Integer homeOfficePercent,
        Set<WorkingTime> workingTimes,
        boolean isCareerChangerWelcome) {

    public static final SourceFacts NONE = new SourceFacts(null, null, null, null, false, null, Set.of(), false);

    public SourceFacts {
        workingTimes = Set.copyOf(workingTimes);
    }
}
