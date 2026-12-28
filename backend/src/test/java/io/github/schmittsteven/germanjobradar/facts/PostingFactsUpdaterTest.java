package io.github.schmittsteven.germanjobradar.facts;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;

import io.github.schmittsteven.germanjobradar.job_sources.SourceConfigRepository;
import io.github.schmittsteven.germanjobradar.job_sources.SourceType;
import io.github.schmittsteven.germanjobradar.jobs.Job;
import io.github.schmittsteven.germanjobradar.jobs.JobFactResponse;
import io.github.schmittsteven.germanjobradar.jobs.JobFilter;
import io.github.schmittsteven.germanjobradar.jobs.JobPosting;
import io.github.schmittsteven.germanjobradar.jobs.JobRepository;
import io.github.schmittsteven.germanjobradar.jobs.JobSorting;
import io.github.schmittsteven.germanjobradar.jobs.JobSummaryResponse;
import io.github.schmittsteven.germanjobradar.jobs.JobView;
import io.github.schmittsteven.germanjobradar.jobs.Salary;
import io.github.schmittsteven.germanjobradar.jobs.SalaryPeriod;
import io.github.schmittsteven.germanjobradar.jobs.SourceFacts;
import io.github.schmittsteven.germanjobradar.persistence.RepositoryTest;

@Import({ JobRepository.class, SourceConfigRepository.class, PostingFactRepository.class, PostingFactsUpdater.class })
class PostingFactsUpdaterTest extends RepositoryTest {

    private static final SourceFacts HOURLY = new SourceFacts(null, new Salary(15.5, 18.0, SalaryPeriod.HOUR), null, null, false,
            null, Set.of(), false);

    @Autowired
    private PostingFactsUpdater updater;

    @Autowired
    private PostingFactRepository facts;

    @Autowired
    private JobRepository jobs;

    @Autowired
    private SourceConfigRepository sourceConfigs;

    @Autowired
    private JdbcClient jdbc;

    @Test
    void storesTheFactsInOrderAndOnlyWritesChanges() {
        JobPosting posting = save("a", "Mindestens 3 Jahre Berufserfahrung").getMainPosting();

        assertThat(updater.updateAll()).isEqualTo(1);
        assertThat(updater.updateAll()).isZero();

        assertThat(facts.findByPostingIds(List.of(posting.id())).get(posting.id())).containsExactly(
                new PostingFact(FactType.EXPERIENCE, "SEVERAL_YEARS", 3.0, null, "Mindestens 3 Jahre Berufserfahrung"),
                new PostingFact(FactType.SALARY, "HOUR", 15.5, 18.0, null));
    }

    @Test
    void replacesTheFactsOfAChangedPosting() {
        JobPosting posting = save("a", "Mindestens 3 Jahre Berufserfahrung").getMainPosting();
        updater.updateAll();
        JobPosting changed = posting.withDetails("Homeoffice möglich", false, null).withSourceFacts(SourceFacts.NONE);
        jobs.updatePosting(changed);

        assertThat(updater.update(List.of(changed))).isEqualTo(1);

        assertThat(facts.findAll().get(posting.id())).extracting(PostingFact::type).containsExactly(FactType.HOME_OFFICE);
    }

    @Test
    void theListShowsTheFactsOfTheMainPostingWithTheirConflict() {
        Job job = save("a", "Kurz");
        jobs.addPosting(job, posting("b", "Mindestens 3 Jahre Berufserfahrung").withSourceFacts(SourceFacts.NONE));
        updater.updateAll();

        JobFilter all = new JobFilter(JobView.ALL, null, null, null, List.<SourceType>of());
        List<JobSummaryResponse> summaries = jobs.findSummaries(all, JobSorting.DATE, PageRequest.of(0, 50), null, 1).getContent();

        assertThat(summaries).singleElement().extracting(JobSummaryResponse::facts).isEqualTo(List.of(
                new JobFactResponse(FactType.EXPERIENCE, "SEVERAL_YEARS", 3.0, null, true, "Mindestens 3 Jahre Berufserfahrung")));
    }

    @Test
    void factsAreDeletedWithTheirJob() {
        save("a", "Homeoffice möglich");
        updater.updateAll();

        jdbc.sql("DELETE FROM job").update();

        assertThat(facts.findAll()).isEmpty();
    }

    private Job save(String externalId, @Nullable String description) {
        Job job = new Job(Instant.now(), posting(externalId, description).withSourceFacts(HOURLY));
        jobs.insert(job);
        return job;
    }

    private JobPosting posting(String externalId, @Nullable String description) {
        return new JobPosting(externalId, "https://example.test/" + externalId, "Koch", "Muster GmbH", "Köln", description, null,
                false, Instant.now(), null).withSourceConfig(sourceConfigs.findAll().getFirst());
    }
}
