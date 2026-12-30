package io.github.schmittsteven.germanjobradar.jobs;

import java.time.LocalDate;
import java.util.List;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.facts.JobKindTag;
import io.github.schmittsteven.germanjobradar.job_sources.SourceType;
import io.github.schmittsteven.germanjobradar.places.GeoPoint;

/** The fields of {@link JobSummaryResponse} plus the postings and the profile skills the main one mentions. */
public record JobDetailResponse(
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
    List<JobFactResponse> facts,
    List<String> mentionedSkills,
    @Nullable String descriptionError,
    List<JobPostingResponse> postings) {

    public static JobDetailResponse from(Job job, boolean isNew, @Nullable GeoPoint origin, List<JobFactResponse> facts,
            List<String> mentionedSkills) {
        return from(job, isNew, origin, facts, mentionedSkills, null);
    }

    /** {@code descriptionError} is only set by opening the job. */
    public static JobDetailResponse from(Job job, boolean isNew, @Nullable GeoPoint origin, List<JobFactResponse> facts,
            List<String> mentionedSkills, @Nullable String descriptionError) {
        JobSummaryResponse summary = JobSummaryResponse.from(job, isNew, origin, facts);
        JobPosting mainPosting = job.getMainPosting();
        List<JobPostingResponse> postings = job.getPostings().stream()
                .map(posting -> JobPostingResponse.from(posting, posting == mainPosting))
                .toList();
        return new JobDetailResponse(
                summary.id(),
                summary.title(),
                summary.company(),
                summary.location(),
                summary.distanceKm(),
                summary.sources(),
                summary.publishedAt(),
                summary.status(),
                summary.reaction(),
                summary.isNew(),
                summary.isSeen(),
                summary.isOnline(),
                summary.isTemporaryAgencyWork(),
                summary.jobKinds(),
                summary.facts(),
                mentionedSkills,
                descriptionError,
                postings);
    }
}
