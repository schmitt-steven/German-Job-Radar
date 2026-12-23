package io.github.schmittsteven.germanjobradar.runs;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.job_sources.SourceType;

public record RunResponse(
    long id,
    Instant startedAt,
    @Nullable Instant finishedAt,
    RunStatus overallStatus,
    @Nullable RunPhase phase,
    @Nullable Integer remainingCount,
    int newJobCount,
    int goneJobCount,
    boolean isInitialSearch,
    int sourceCount,
    @Nullable List<String> searchTerms,
    @Nullable String locationPlz,
    @Nullable String locationName,
    @Nullable Integer searchRadius,
    int finishedSourceCount,
    int failedSourceCount,
    int checkedJobCount,
    List<SourceResultResponse> sourceResults) {

    /** {@code progress} is the in-memory state of a running run, null for a finished one. */
    public static RunResponse from(Run run, @Nullable RunProgress progress) {
        List<SourceResultResponse> sourceResults = run.getSourceResults().stream()
                .map(SourceResultResponse::from)
                .toList();
        RunSearch search = run.getSearch();
        return new RunResponse(
                Objects.requireNonNull(run.getId()), run.getStartedAt(), run.getFinishedAt(), run.getOverallStatus(),
                progress == null ? null : progress.phase(),
                progress == null ? null : progress.remainingCount(),
                run.getNewJobCount(), run.getGoneJobCount(), run.isInitialSearch(), run.getSourceCount(),
                search == null ? null : search.searchTerms(),
                search == null ? null : search.locationPlz(),
                search == null ? null : search.locationName(),
                search == null ? null : search.searchRadius(),
                progress == null ? run.getFinishedSourceCount() : progress.finishedSourceCount(),
                progress == null ? run.getFailedSourceCount() : progress.failedSourceCount(),
                progress == null ? run.getCheckedJobCount() : progress.checkedJobCount(),
                sourceResults);
    }

    public record SourceResultResponse(
        long sourceConfigId,
        SourceType sourceType,
        @Nullable String companySlug,
        int rawCount,
        @Nullable String error) {

        static SourceResultResponse from(RunSourceResult result) {
            return new SourceResultResponse(
                    Objects.requireNonNull(result.sourceConfig().getId()),
                    result.sourceConfig().getType(),
                    result.sourceConfig().getCompanySlug(),
                    result.rawCount(),
                    result.error());
        }
    }
}
