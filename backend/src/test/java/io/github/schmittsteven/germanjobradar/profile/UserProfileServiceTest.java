package io.github.schmittsteven.germanjobradar.profile;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import io.github.schmittsteven.germanjobradar.facts.FactType;
import io.github.schmittsteven.germanjobradar.facts.PostingFact;
import io.github.schmittsteven.germanjobradar.facts.PostingFactRepository;
import io.github.schmittsteven.germanjobradar.job_sources.SourceConfigRepository;
import io.github.schmittsteven.germanjobradar.jobs.Job;
import io.github.schmittsteven.germanjobradar.jobs.JobPosting;
import io.github.schmittsteven.germanjobradar.jobs.JobRepository;
import io.github.schmittsteven.germanjobradar.persistence.RepositoryTest;
import io.github.schmittsteven.germanjobradar.relevance.RelevanceUpdater;

@Import({ UserProfileRepository.class, UserProfileService.class, RelevanceUpdater.class, JobRepository.class, PostingFactRepository.class,
        SourceConfigRepository.class })
class UserProfileServiceTest extends RepositoryTest {

    @Autowired
    private UserProfileService service;

    @Autowired
    private UserProfileRepository repository;

    @Autowired
    private JobRepository jobs;

    @Autowired
    private SourceConfigRepository sourceConfigs;

    @Autowired
    private PostingFactRepository facts;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    @AfterEach
    void storeAnEmptyProfile() {
        repository.save(new UserProfile());
    }

    @Test
    void savingTheSameProfileTwiceCountsUpOnce() {
        service.save(javaMid());
        service.save(javaMid());

        UserProfile stored = repository.get();
        assertThat(stored.getVersion()).isEqualTo(1);
        assertThat(stored.getSearchTermsVersion()).isEqualTo(1);
    }

    @Test
    void aChangeOfSearchTermsSkillsOrLevelRecomputesTheRelevance() {
        long jobId = insertJob("Senior Java Entwickler");

        service.save(javaMid());
        assertThat(relevanceOf(jobId)).isEqualTo(3);

        UserProfile senior = javaMid();
        senior.setLevel(CareerLevel.SENIOR);
        senior.setSkills(List.of(new Skill("Java", SkillLevel.EXPERT)));
        service.save(senior);
        assertThat(relevanceOf(jobId)).isEqualTo(3 + 2 + 1);
    }

    @Test
    void aChangeOfTheYearsOfExperienceRecomputesTheRelevance() {
        long jobId = insertJob("Java Entwickler");
        long postingId = jobs.findById(jobId).orElseThrow().getMainPosting().id();
        facts.replace(postingId, List.of(new PostingFact(FactType.EXPERIENCE, "SEVERAL_YEARS", 3.0, null, "Satz")));

        UserProfile beginner = javaMid();
        beginner.setYearsExperience(0);
        service.save(beginner);
        assertThat(relevanceOf(jobId)).isEqualTo(3 - 3);

        UserProfile experienced = javaMid();
        experienced.setYearsExperience(2);
        service.save(experienced);
        assertThat(relevanceOf(jobId)).isEqualTo(3 - 1);
    }

    @Test
    void otherChangesLeaveTheRelevanceAlone() {
        service.save(javaMid());
        long jobId = insertJob("Java Entwickler");
        jdbc.sql("UPDATE job SET relevance_points = 99 WHERE id = :id").param("id", jobId).update();

        UserProfile moved = javaMid();
        moved.setLocation("50667", "Köln");
        moved.setSkills(List.of(new Skill("Java", SkillLevel.MISSING)));
        service.save(moved);

        assertThat(relevanceOf(jobId)).isEqualTo(99);
    }

    private long insertJob(String title) {
        Job job = new Job(Instant.now(), new JobPosting(null, sourceConfigs.findAll().getFirst(), title,
                "https://example.test/" + title, title, "ACME", "Köln", null, null, false, Instant.now(), null));
        jobs.insert(job);
        return job.getId();
    }

    private int relevanceOf(long jobId) {
        return jdbc.sql("SELECT relevance_points FROM job WHERE id = :id").param("id", jobId).query(Integer.class).single();
    }

    private static UserProfile javaMid() {
        var profile = new UserProfile();
        profile.setSearchTerms(List.of("Java"));
        profile.setLevel(CareerLevel.MID);
        return profile;
    }
}
