package io.github.schmittsteven.germanjobradar.jobs;

import org.jspecify.annotations.Nullable;

/** What the relevance reads of a job: its main posting's title and description, and its stored points. */
public record MainPostingText(long jobId, int relevancePoints, String title, @Nullable String description) {
}
