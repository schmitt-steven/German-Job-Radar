package io.github.schmittsteven.germanjobradar.jobs;

import org.jspecify.annotations.Nullable;

/** A job by the title and company of its main posting, for short lists. */
public record JobTitle(long jobId, String title, @Nullable String company) {
}
