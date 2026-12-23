package io.github.schmittsteven.germanjobradar.runs;

import java.util.List;

import io.github.schmittsteven.germanjobradar.jobs.JobTitle;

// The jobs a run added, sorted out and found gone. Each list ordered like the job list's date sort.
public record RunJobsResponse(List<JobTitle> newJobs, List<JobTitle> sortedOutJobs, List<JobTitle> goneJobs) {
}
