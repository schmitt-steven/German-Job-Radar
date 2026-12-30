package io.github.schmittsteven.germanjobradar.relevance;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import io.github.schmittsteven.germanjobradar.facts.PostingFact;
import io.github.schmittsteven.germanjobradar.facts.PostingFactRepository;
import io.github.schmittsteven.germanjobradar.jobs.JobRepository;
import io.github.schmittsteven.germanjobradar.jobs.MainPostingText;
import io.github.schmittsteven.germanjobradar.profile.UserProfileRepository;

/** Stores the relevance points of jobs, computed against the current profile. Writes only the points that changed. */
@Service
public class RelevanceUpdater {

    private static final Logger log = LoggerFactory.getLogger(RelevanceUpdater.class);

    private final JobRepository jobs;
    private final UserProfileRepository profiles;
    private final PostingFactRepository facts;

    public RelevanceUpdater(JobRepository jobs, UserProfileRepository profiles, PostingFactRepository facts) {
        this.jobs = jobs;
        this.profiles = profiles;
        this.facts = facts;
    }

    // At app start, which also fills new columns and applies changed rules.
    @Order(1)
    @EventListener(ApplicationReadyEvent.class)
    void updateAllAtStart() {
        long startedAt = System.nanoTime();
        int changedCount = updateAll();
        log.info("Relevance of all jobs updated in {} ms, {} changed", (System.nanoTime() - startedAt) / 1_000_000,
                changedCount);
    }

    /** Recomputes every job, returns how many changed. */
    @Transactional
    public int updateAll() {
        return update(jobs.findMainPostingTexts(), facts.findAll());
    }

    /** Recomputes the jobs these postings belong to, returns how many changed. */
    @Transactional
    public int updateJobsOfPostings(Collection<Long> postingIds) {
        List<MainPostingText> texts = jobs.findMainPostingTextsOfPostings(postingIds);
        return update(texts, facts.findByPostingIds(texts.stream().map(MainPostingText::postingId).toList()));
    }

    private int update(List<MainPostingText> texts, Map<Long, List<PostingFact>> factsByPostingId) {
        RelevanceCalculator calculator = new RelevanceCalculator(RelevanceInputs.of(profiles.get()));
        Map<Long, Integer> changed = new HashMap<>();
        for (MainPostingText text : texts) {
            int points = calculator.points(text.title(), text.description(),
                    factsByPostingId.getOrDefault(text.postingId(), List.of()));
            if (points != text.relevancePoints()) {
                changed.put(text.jobId(), points);
            }
        }
        jobs.updateRelevancePoints(changed);
        return changed.size();
    }
}
