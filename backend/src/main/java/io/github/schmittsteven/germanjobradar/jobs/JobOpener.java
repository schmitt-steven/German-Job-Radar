package io.github.schmittsteven.germanjobradar.jobs;

import java.time.Clock;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;

import io.github.schmittsteven.germanjobradar.facts.PostingFactsUpdater;
import io.github.schmittsteven.germanjobradar.job_sources.JobDescriptionLoader;
import io.github.schmittsteven.germanjobradar.relevance.RelevanceUpdater;

/** Opening a job. Queuing it for scoring follows in milestone 4. */
@Service
public class JobOpener {

    private final JobRepository jobRepository;
    private final JobDescriptionLoader descriptionLoader;
    private final PostingFactsUpdater factsUpdater;
    private final RelevanceUpdater relevanceUpdater;
    private final Clock clock;

    @Autowired
    public JobOpener(JobRepository jobRepository, JobDescriptionLoader descriptionLoader, PostingFactsUpdater factsUpdater,
            RelevanceUpdater relevanceUpdater) {
        this(jobRepository, descriptionLoader, factsUpdater, relevanceUpdater, Clock.systemUTC());
    }

    JobOpener(JobRepository jobRepository, JobDescriptionLoader descriptionLoader, PostingFactsUpdater factsUpdater,
            RelevanceUpdater relevanceUpdater, Clock clock) {
        this.jobRepository = jobRepository;
        this.descriptionLoader = descriptionLoader;
        this.factsUpdater = factsUpdater;
        this.relevanceUpdater = relevanceUpdater;
        this.clock = clock;
    }

    /** Marks the job seen and loads the main posting's description if it has none. */
    public OpenedJob open(Job job) {
        // Saved before the description loads, so the counts drop right away even with a slow source.
        job.markOpened(clock.instant());
        jobRepository.update(job);

        JobPosting mainPosting = job.getMainPosting();
        if (mainPosting.description() != null) {
            return new OpenedJob(job, null);
        }
        // Loaded outside a transaction, so a slow source doesn't hold the database.
        try {
            JobPosting loaded = this.descriptionLoader.load(mainPosting);
            jobRepository.updatePosting(job, loaded);
            factsUpdater.update(List.of(loaded));
            relevanceUpdater.updateJobsOfPostings(List.of(loaded.id()));
            return new OpenedJob(job, null);
        } catch (RestClientException e) {
            return new OpenedJob(job, e.getMessage());
        }
    }
}
