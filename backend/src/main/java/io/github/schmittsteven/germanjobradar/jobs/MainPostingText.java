package io.github.schmittsteven.germanjobradar.jobs;

import org.jspecify.annotations.Nullable;

/** What the relevance reads of a job: its main posting's id, title and description, and its stored points. */
public record MainPostingText(long jobId, long postingId, int relevancePoints, String title, @Nullable String description) {
}
