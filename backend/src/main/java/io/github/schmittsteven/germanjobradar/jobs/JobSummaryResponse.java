package io.github.schmittsteven.germanjobradar.jobs;

import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

import org.jspecify.annotations.Nullable;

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
    boolean isTemporaryAgencyWork) {

    /**
     * {@code isNew} depends on the latest run and {@code origin} is the profile's place
     */
    public static JobSummaryResponse from(Job job, boolean isNew, @Nullable GeoPoint origin) {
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
                job.getPostings().stream().anyMatch(JobPosting::isTemporaryAgencyWork));
    }

    /** Null when either side has no coordinates. */
    static @Nullable Integer distanceKm(@Nullable GeoPoint origin, @Nullable GeoPoint coordinates) {
        return origin == null || coordinates == null ? null : origin.distanceKmTo(coordinates);
    }
}
