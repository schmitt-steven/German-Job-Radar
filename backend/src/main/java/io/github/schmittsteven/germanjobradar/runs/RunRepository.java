package io.github.schmittsteven.germanjobradar.runs;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import io.github.schmittsteven.germanjobradar.job_sources.SourceConfig;
import io.github.schmittsteven.germanjobradar.job_sources.SourceConfigRepository;
import io.github.schmittsteven.germanjobradar.persistence.SqliteTimestamps;

@Repository
public class RunRepository {

    private final JdbcClient jdbc;
    private final SourceConfigRepository sourceConfigs;

    public RunRepository(JdbcClient jdbc, SourceConfigRepository sourceConfigs) {
        this.jdbc = jdbc;
        this.sourceConfigs = sourceConfigs;
    }

    /** Saves a run that has just started, with what it searches for. */
    @Transactional
    public void insert(Run run) {
        RunSearch search = run.getSearch();
        long id = jdbc.sql("""
                INSERT INTO run (started_at, overall_status, new_job_count, is_initial_search, source_count,
                                 location_plz, location_name, search_radius)
                VALUES (:startedAt, :overallStatus, :newJobCount, :isInitialSearch, :sourceCount,
                        :locationPlz, :locationName, :searchRadius)
                RETURNING id""")
                .param("startedAt", SqliteTimestamps.format(run.getStartedAt()))
                .param("overallStatus", run.getOverallStatus().name())
                .param("newJobCount", run.getNewJobCount())
                .param("isInitialSearch", run.isInitialSearch())
                .param("sourceCount", run.getSourceCount())
                .param("locationPlz", search == null ? null : search.locationPlz())
                .param("locationName", search == null ? null : search.locationName())
                .param("searchRadius", search == null ? null : search.searchRadius())
                .query(Long.class)
                .single();
        run.setId(id);
        if (search != null) {
            search.searchTerms().forEach(term -> jdbc.sql("INSERT INTO run_search_term (run_id, term) VALUES (:runId, :term)")
                    .param("runId", id)
                    .param("term", term)
                    .update());
        }
    }

    /** Records what the run did to these jobs. Called in the run's save transaction. */
    public void insertRunJobs(long runId, RunJobOutcome outcome, Collection<Long> jobIds) {
        jobIds.forEach(jobId -> jdbc.sql("INSERT INTO run_job (run_id, job_id, outcome) VALUES (:runId, :jobId, :outcome)")
                .param("runId", runId)
                .param("jobId", jobId)
                .param("outcome", outcome.name())
                .update());
    }

    /** The ids of the jobs the run recorded with this outcome */
    public List<Long> findRunJobIds(long runId, RunJobOutcome outcome) {
        return jdbc.sql("SELECT job_id FROM run_job WHERE run_id = :runId AND outcome = :outcome")
                .param("runId", runId)
                .param("outcome", outcome.name())
                .query(Long.class)
                .list();
    }

    /** Saves the end state of the run and its source results. */
    @Transactional
    public void finish(Run run) {
        jdbc.sql("UPDATE run SET finished_at = :finishedAt, overall_status = :overallStatus, new_job_count = :newJobCount WHERE id = :id")
                .param("finishedAt", SqliteTimestamps.format(run.getFinishedAt()))
                .param("overallStatus", run.getOverallStatus().name())
                .param("newJobCount", run.getNewJobCount())
                .param("id", run.getId())
                .update();
        List<RunSourceResult> saved = run.getSourceResults().stream().map(result -> {
            long id = jdbc.sql("""
                    INSERT INTO run_source_result (run_id, source_config_id, raw_count, error)
                    VALUES (:runId, :sourceConfigId, :rawCount, :error)
                    RETURNING id""")
                    .param("runId", run.getId())
                    .param("sourceConfigId", result.sourceConfig().getId())
                    .param("rawCount", result.rawCount())
                    .param("error", result.error())
                    .query(Long.class)
                    .single();
            return result.withId(id);
        }).toList();
        run.setSourceResults(saved);
    }

    /** Ends every run still marked as running, for runs that crashed. */
    public int failRunning(Instant finishedAt) {
        return jdbc.sql("UPDATE run SET finished_at = :finishedAt, overall_status = 'FAILED' WHERE overall_status = 'RUNNING'")
                .param("finishedAt", SqliteTimestamps.format(finishedAt))
                .update();
    }

    public Optional<Run> findById(long id) {
        return loadRuns("WHERE id = :id", Map.of("id", id)).stream().findFirst();
    }

    /** The newest run, empty before the first search. */
    public Optional<Run> findLatest() {
        return findLatest(1).stream().findFirst();
    }

    /** The newest runs. */
    public List<Run> findLatest(int limit) {
        return loadRuns("ORDER BY started_at DESC, id DESC LIMIT :limit", Map.of("limit", limit));
    }

    /** Newest first. The sort of the pageable is ignored. */
    public Page<Run> findPage(Pageable pageable) {
        List<Run> content = loadRuns("ORDER BY started_at DESC, id DESC LIMIT :limit OFFSET :offset",
                Map.of("limit", pageable.getPageSize(), "offset", pageable.getOffset()));
        long total = jdbc.sql("SELECT COUNT(*) FROM run").query(Long.class).single();
        return new PageImpl<>(content, pageable, total);
    }

    private List<Run> loadRuns(String clause, Map<String, Object> params) {
        Map<Long, SourceConfig> sources = sourceConfigs.findAllById();
        List<Run> runs = jdbc.sql("""
                SELECT run.*,
                       (SELECT COUNT(*) FROM run_job WHERE run_job.run_id = run.id AND run_job.outcome = 'GONE')
                           AS gone_job_count
                FROM run\s""" + clause)
                .params(params)
                .query((rs, rowNum) -> new Run(
                        rs.getLong("id"),
                        SqliteTimestamps.parse(rs.getString("started_at")),
                        SqliteTimestamps.parse(rs.getString("finished_at")),
                        RunStatus.valueOf(rs.getString("overall_status")),
                        rs.getInt("new_job_count"),
                        rs.getInt("gone_job_count"),
                        rs.getBoolean("is_initial_search"),
                        rs.getInt("source_count"),
                        rs.getString("location_plz") == null ? null : new RunSearch(
                                List.of(),
                                rs.getString("location_plz"),
                                rs.getString("location_name"),
                                rs.getInt("search_radius")),
                        List.of()))
                .list();
        if (runs.isEmpty()) {
            return runs;
        }
        List<Long> runIds = runs.stream().map(Run::getId).toList();
        Map<Long, List<String>> termsByRun = jdbc
                .sql("SELECT run_id, term FROM run_search_term WHERE run_id IN (:runIds) ORDER BY id")
                .param("runIds", runIds)
                .query((rs, rowNum) -> Map.entry(rs.getLong("run_id"), rs.getString("term")))
                .list().stream()
                .collect(Collectors.groupingBy(Map.Entry::getKey, Collectors.mapping(Map.Entry::getValue, Collectors.toList())));
        Map<Long, List<RunSourceResult>> resultsByRun = jdbc
                .sql("SELECT * FROM run_source_result WHERE run_id IN (:runIds) ORDER BY id")
                .param("runIds", runIds)
                .query((rs, rowNum) -> Map.entry(
                        rs.getLong("run_id"),
                        new RunSourceResult(
                                rs.getLong("id"),
                                sources.get(rs.getLong("source_config_id")),
                                rs.getInt("raw_count"),
                                rs.getString("error"))))
                .list().stream()
                .collect(Collectors.groupingBy(Map.Entry::getKey, Collectors.mapping(Map.Entry::getValue, Collectors.toList())));
        return runs.stream()
                .map(run -> new Run(run.getId(), run.getStartedAt(), run.getFinishedAt(), run.getOverallStatus(),
                        run.getNewJobCount(), run.getGoneJobCount(), run.isInitialSearch(), run.getSourceCount(),
                        withTerms(run.getSearch(), termsByRun.getOrDefault(run.getId(), List.of())),
                        resultsByRun.getOrDefault(run.getId(), List.of())))
                .toList();
    }

    @Nullable
    private static RunSearch withTerms(@Nullable RunSearch search, List<String> terms) {
        return search == null ? null
                : new RunSearch(terms, search.locationPlz(), search.locationName(), search.searchRadius());
    }
}
