package io.github.schmittsteven.germanjobradar.jobs;

import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.facts.JobKindTag;
import io.github.schmittsteven.germanjobradar.job_sources.SourceType;
import io.github.schmittsteven.germanjobradar.places.GeoPoint;

public record JobSummaryResponse(
    long id,
    String title,
    String company,
    String location,
    @Nullable Integer distanceKm,
    List<SourceType> sources,
    @Nullable LocalDate publishedAt,
    JobStatus status,
    Reaction reaction,
    boolean isNew,
    boolean isSeen,
    boolean isOnline,
    boolean isTemporaryAgencyWork,
    List<JobKindTag> jobKinds,
    List<JobFactResponse> facts) {

    /**
     * {@code isNew} depends on the latest run, {@code origin} is the profile's place and {@code facts} are the main posting's
     */
    public static JobSummaryResponse from(Job job, boolean isNew, @Nullable GeoPoint origin, List<JobFactResponse> facts) {
        JobPosting mainPosting = job.getMainPosting();
        List<SourceType> sources = job.getPostings().stream()
                .map(posting -> Objects.requireNonNull(posting.sourceConfig()).getType())
                .distinct()
                .toList();
        return new JobSummaryResponse(
                Objects.requireNonNull(job.getId()),
                mainPosting.title(),
                mainPosting.company(),
                mainPosting.location(),
                distanceKm(origin, mainPosting.coordinates()),
                sources,
                mainPosting.publishedAt(),
                job.getStatus(),
                job.getReaction(),
                isNew,
                job.getOpenedAt() != null,
                !job.isOffline(),
                job.getPostings().stream().anyMatch(JobPosting::isTemporaryAgencyWork),
                JobKindTag.of(mainPosting.sourceFacts().jobKind(), mainPosting.title()),
                facts);
    }

    JobSummaryResponse withFacts(List<JobFactResponse> facts) {
        return new JobSummaryResponse(id, title, company, location, distanceKm, sources, publishedAt, status, reaction, isNew, isSeen,
                isOnline, isTemporaryAgencyWork, jobKinds, facts);
    }

    /** Null when either side has no coordinates. */
    static @Nullable Integer distanceKm(@Nullable GeoPoint origin, @Nullable GeoPoint coordinates) {
        return origin == null || coordinates == null ? null : origin.distanceKmTo(coordinates);
    }
}
