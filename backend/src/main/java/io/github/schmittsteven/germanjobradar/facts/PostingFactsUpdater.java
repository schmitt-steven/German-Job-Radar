package io.github.schmittsteven.germanjobradar.facts;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import io.github.schmittsteven.germanjobradar.jobs.JobPosting;
import io.github.schmittsteven.germanjobradar.jobs.JobRepository;

/** Stores the facts of saved postings. Writes only the ones that changed. */
@Service
public class PostingFactsUpdater {

    private static final Logger log = LoggerFactory.getLogger(PostingFactsUpdater.class);

    private final JobRepository jobs;
    private final PostingFactRepository facts;

    public PostingFactsUpdater(JobRepository jobs, PostingFactRepository facts) {
        this.jobs = jobs;
        this.facts = facts;
    }

    // At app start, so changed rules apply at once. Before the relevance, which will read the experience.
    @Order(0)
    @EventListener(ApplicationReadyEvent.class)
    void updateAllAtStart() {
        long startedAt = System.nanoTime();
        int changedCount = updateAll();
        log.info("Facts of all postings updated in {} ms, {} changed", (System.nanoTime() - startedAt) / 1_000_000,
                changedCount);
    }

    /** Finds the facts of every posting again, returns how many postings changed. */
    @Transactional
    public int updateAll() {
        return update(jobs.findAllPostings(), facts.findAll());
    }

    /** Finds the facts of these saved postings again, returns how many changed. */
    @Transactional
    public int update(Collection<JobPosting> postings) {
        return update(postings, facts.findByPostingIds(postings.stream().map(JobPosting::id).toList()));
    }

    private int update(Collection<JobPosting> postings, Map<Long, List<PostingFact>> storedFacts) {
        // About 1 ms per posting, and the app start waits for all of them. Only the writing needs the transaction's thread.
        Map<Long, List<PostingFact>> changed = postings.parallelStream()
                .map(posting -> Map.entry(posting.id(), PostingFacts.of(posting)))
                .filter(found -> !found.getValue().equals(storedFacts.getOrDefault(found.getKey(), List.of())))
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue, (first, second) -> second));
        changed.forEach(facts::replace);
        return changed.size();
    }
}
