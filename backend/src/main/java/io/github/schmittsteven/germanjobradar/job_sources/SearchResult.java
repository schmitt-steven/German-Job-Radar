package io.github.schmittsteven.germanjobradar.job_sources;

import java.util.List;

import org.jspecify.annotations.Nullable;

import io.github.schmittsteven.germanjobradar.jobs.JobPosting;
import io.github.schmittsteven.germanjobradar.places.GeoPoint;

/** What a source found. */
public record SearchResult(List<JobPosting> postings, @Nullable GeoPoint center) {

    public static SearchResult of(List<JobPosting> postings) {
        return new SearchResult(postings, null);
    }
}
