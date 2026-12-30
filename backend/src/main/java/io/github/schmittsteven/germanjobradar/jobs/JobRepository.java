package io.github.schmittsteven.germanjobradar.jobs;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.text.Collator;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import io.github.schmittsteven.germanjobradar.facts.JobKindTag;
import io.github.schmittsteven.germanjobradar.facts.PostingFact;
import io.github.schmittsteven.germanjobradar.facts.PostingFactRepository;
import io.github.schmittsteven.germanjobradar.job_sources.SourceConfig;
import io.github.schmittsteven.germanjobradar.job_sources.SourceConfigRepository;
import io.github.schmittsteven.germanjobradar.job_sources.SourceType;
import io.github.schmittsteven.germanjobradar.persistence.SqliteTimestamps;
import io.github.schmittsteven.germanjobradar.places.GeoPoint;

@Repository
public class JobRepository {

    // Every job with its online and new state, the base of the job list and the counts.
    private static final String JOB_STATE = """
            job_state AS (
                SELECT job.*,
                       EXISTS (SELECT 1 FROM job_posting posting
                               WHERE posting.job_id = job.id AND posting.gone_at IS NULL) AS is_online,
                       job.found_at >= (SELECT started_at FROM run
                                      WHERE new_job_count > 0 AND is_initial_search = 0
                                      ORDER BY started_at DESC, id DESC LIMIT 1) AS is_new
                FROM job
            )""";

    // The posting with the longest description, the first saved on a tie.
    private static final String MAIN_POSTING_ID = """
            (SELECT posting.id FROM job_posting posting WHERE posting.job_id = job.id
             ORDER BY COALESCE(LENGTH(posting.description), 0) DESC, posting.id LIMIT 1)""";

    private static final String FROM_JOBS_WITH_MAIN_POSTING = "FROM job_state job JOIN job_posting main_posting ON main_posting.id = "
            + MAIN_POSTING_ID + "\n";

    private static final String MAIN_POSTING_TEXTS =
            "SELECT job.id, main_posting.id AS posting_id, job.relevance_points, main_posting.title, main_posting.description "
            + "FROM job JOIN job_posting main_posting ON main_posting.id = " + MAIN_POSTING_ID;

    private static final Collator GERMAN_ORDER = Collator.getInstance(Locale.GERMAN);

    private final JdbcClient jdbc;
    private final SourceConfigRepository sourceConfigs;
    private final PostingFactRepository postingFacts;

    public JobRepository(JdbcClient jdbc, SourceConfigRepository sourceConfigs, PostingFactRepository postingFacts) {
        this.jdbc = jdbc;
        this.sourceConfigs = sourceConfigs;
        this.postingFacts = postingFacts;
    }

    /** Saves the job with its postings. */
    @Transactional
    public void insert(Job job) {
        long id = jdbc.sql("""
                INSERT INTO job (found_at, opened_at, reaction, status)
                VALUES (:foundAt, :openedAt, :reaction, :status)
                RETURNING id""")
                .param("foundAt", SqliteTimestamps.format(job.getFoundAt()))
                .param("openedAt", SqliteTimestamps.format(job.getOpenedAt()))
                .param("reaction", job.getReaction().name())
                .param("status", job.getStatus().name())
                .query(Long.class)
                .single();
        job.setId(id);
        job.setPostings(job.getPostings().stream().map(posting -> insertPosting(job, posting)).toList());
    }

    /** Saves the job's own fields, not its postings. */
    @Transactional
    public void update(Job job) {
        jdbc.sql("UPDATE job SET opened_at = :openedAt, reaction = :reaction, status = :status WHERE id = :id")
                .param("openedAt", SqliteTimestamps.format(job.getOpenedAt()))
                .param("reaction", job.getReaction().name())
                .param("status", job.getStatus().name())
                .param("id", job.getId())
                .update();
    }

    /** Saves a new posting and adds it to the job. */
    @Transactional
    public void addPosting(Job job, JobPosting posting) {
        job.addPosting(insertPosting(job, posting));
    }

    /** Saves the changed posting and replaces it in the job. */
    @Transactional
    public void updatePosting(Job job, JobPosting posting) {
        job.replacePosting(posting);
        updatePosting(posting);
    }

    /** Saves the changed posting, for callers that don't hold its job. */
    @Transactional
    public void updatePosting(JobPosting posting) {
        jdbc.sql("""
                UPDATE job_posting
                SET url = :url, title = :title, company = :company, location = :location, description = :description,
                    published_at = :publishedAt, is_temporary_agency_work = :isTemporaryAgencyWork,
                    last_seen_at = :lastSeenAt, gone_at = :goneAt, changed_at = :changedAt,
                    latitude = :latitude, longitude = :longitude,
                    job_kind = :jobKind, salary_from = :salaryFrom, salary_to = :salaryTo, salary_period = :salaryPeriod,
                    contract_type = :contractType, contract_months = :contractMonths,
                    is_home_office_possible = :isHomeOfficePossible, home_office_percent = :homeOfficePercent,
                    working_times = :workingTimes, is_career_changer_welcome = :isCareerChangerWelcome
                WHERE id = :id""")
                .params(coordinateParams(posting))
                .params(sourceFactParams(posting.sourceFacts()))
                .param("url", posting.url())
                .param("title", posting.title())
                .param("company", posting.company())
                .param("location", posting.location())
                .param("description", posting.description())
                .param("publishedAt", toText(posting.publishedAt()))
                .param("isTemporaryAgencyWork", posting.isTemporaryAgencyWork())
                .param("lastSeenAt", SqliteTimestamps.format(posting.lastSeenAt()))
                .param("goneAt", SqliteTimestamps.format(posting.goneAt()))
                .param("changedAt", SqliteTimestamps.format(posting.changedAt()))
                .param("id", posting.id())
                .update();
    }

    public Optional<Job> findById(long id) {
        Map<Long, SourceConfig> sources = sourceConfigs.findAllById();
        List<JobPosting> postings = jdbc.sql("SELECT * FROM job_posting WHERE job_id = :jobId ORDER BY id")
                .param("jobId", id)
                .query((rs, rowNum) -> mapPosting(rs, sources))
                .list();
        return jdbc.sql("SELECT * FROM job WHERE id = :id")
                .param("id", id)
                .query((rs, rowNum) -> mapJob(rs, postings))
                .optional();
    }

    /** Whether the job was found by the latest run that found any, as in the job list. */
    public boolean isNew(long jobId) {
        return jdbc.sql("WITH " + JOB_STATE + " SELECT COALESCE(is_new, 0) FROM job_state WHERE id = :id")
                .param("id", jobId)
                .query(Boolean.class)
                .optional()
                .orElse(false);
    }

    public Optional<Job> findByPosting(SourceConfig sourceConfig, String externalId) {
        List<Long> jobIds = jdbc.sql(
                "SELECT job_id FROM job_posting WHERE source_config_id = :sourceConfigId AND external_id = :externalId")
                .param("sourceConfigId", sourceConfig.getId())
                .param("externalId", externalId)
                .query(Long.class)
                .list();
        return jobIds.isEmpty() ? Optional.empty() : findById(jobIds.getFirst());
    }

    public boolean isEmpty() {
        return !jdbc.sql("SELECT EXISTS (SELECT 1 FROM job)").query(Boolean.class).single();
    }

    /** The number of jobs per view, with the rules of the job list. {@code SORTED_OUT} is not counted yet. */
    public Map<JobView, Long> countByView() {
        String columns = Arrays.stream(JobView.values())
                .filter(view -> view != JobView.SORTED_OUT)
                .map(view -> "COUNT(*) FILTER (WHERE " + viewCondition(view) + ") AS \"" + view.name() + "\"")
                .collect(Collectors.joining(", "));
        return jdbc.sql("WITH " + JOB_STATE + " SELECT " + columns + " FROM job_state")
                .query(rs -> {
                    Map<JobView, Long> counts = new EnumMap<>(JobView.class);
                    rs.next();
                    for (JobView view : JobView.values()) {
                        if (view != JobView.SORTED_OUT) {
                            counts.put(view, rs.getLong(view.name()));
                        }
                    }
                    return counts;
                });
    }

    /** One page of the job list. Nothing is sorted out before triage exists, so that view is empty. */
    public Page<JobSummaryResponse> findSummaries(JobFilter filter, JobSorting sort, Pageable pageable, @Nullable GeoPoint origin,
            @Nullable Integer yearsExperience) {
        Map<String, Object> params = new HashMap<>();
        String from = FROM_JOBS_WITH_MAIN_POSTING + " WHERE " + viewCondition(filter.view())
                + filterConditions(filter, params);

        long total = jdbc.sql("WITH " + JOB_STATE + " SELECT COUNT(*) " + from)
                .params(params)
                .query(Long.class)
                .single();
        params.put("limit", pageable.getPageSize());
        params.put("offset", pageable.getOffset());
        List<SummaryRow> rows = jdbc.sql("WITH " + JOB_STATE + """
                SELECT job.id, job.opened_at, job.reaction, job.status, job.is_online, job.is_new,
                       main_posting.id AS main_posting_id, main_posting.job_kind,
                       main_posting.title, main_posting.company, main_posting.location,
                       main_posting.latitude, main_posting.longitude, main_posting.published_at,
                       EXISTS (SELECT 1 FROM job_posting posting
                               WHERE posting.job_id = job.id AND posting.is_temporary_agency_work = 1)
                           AS is_temporary_agency_work,
                       (SELECT group_concat(DISTINCT source_config.type) FROM job_posting posting
                        JOIN source_config ON source_config.id = posting.source_config_id
                        WHERE posting.job_id = job.id) AS sources
                """ + from + """

                ORDER BY\s""" + orderBy(sort, origin, params) + """

                LIMIT :limit OFFSET :offset""")
                .params(params)
                .query((rs, rowNum) -> new SummaryRow(rs.getLong("main_posting_id"), mapSummary(rs, origin)))
                .list();
        Map<Long, List<PostingFact>> factsByPosting = postingFacts.findByPostingIds(
                rows.stream().map(SummaryRow::mainPostingId).toList());
        List<JobSummaryResponse> summaries = rows.stream()
                .map(row -> row.summary().withFacts(factsByPosting.getOrDefault(row.mainPostingId(), List.of()).stream()
                        .map(fact -> JobFactResponse.from(fact, yearsExperience))
                        .toList()))
                .toList();
        return new PageImpl<>(summaries, pageable, total);
    }

    private record SummaryRow(long mainPostingId, JobSummaryResponse summary) {
    }

    /** The jobs among those of the given postings that have no online posting left. */
    public List<Long> findOfflineJobIdsOfPostings(Collection<Long> postingIds) {
        if (postingIds.isEmpty()) {
            return List.of();
        }
        return jdbc.sql("""
                SELECT job_id FROM job_posting
                WHERE job_id IN (SELECT job_id FROM job_posting WHERE id IN (:postingIds))
                GROUP BY job_id
                HAVING COUNT(*) FILTER (WHERE gone_at IS NULL) = 0
                ORDER BY job_id""")
                .param("postingIds", postingIds)
                .query(Long.class)
                .list();
    }

    /** The title and company of these jobs' main postings, ordered like the job list's date sort. */
    public List<JobTitle> findTitles(Collection<Long> jobIds) {
        if (jobIds.isEmpty()) {
            return List.of();
        }
        Map<String, Object> params = new HashMap<>();
        params.put("jobIds", jobIds);
        return jdbc.sql("SELECT job.id, main_posting.title, main_posting.company FROM job JOIN job_posting main_posting"
                + " ON main_posting.id = " + MAIN_POSTING_ID
                + " WHERE job.id IN (:jobIds) ORDER BY " + orderBy(JobSorting.DATE, null, params))
                .params(params)
                .query((rs, rowNum) -> new JobTitle(rs.getLong("id"), rs.getString("title"), rs.getString("company")))
                .list();
    }

    /** The title and description of every job's main posting, for the relevance. */
    public List<MainPostingText> findMainPostingTexts() {
        return jdbc.sql(MAIN_POSTING_TEXTS).query((rs, rowNum) -> mapMainPostingText(rs)).list();
    }

    /** As {@link #findMainPostingTexts()}, only for the jobs of the given postings. */
    public List<MainPostingText> findMainPostingTextsOfPostings(Collection<Long> postingIds) {
        if (postingIds.isEmpty()) {
            return List.of();
        }
        return jdbc.sql(MAIN_POSTING_TEXTS
                + " WHERE job.id IN (SELECT job_id FROM job_posting WHERE id IN (:postingIds))")
                .param("postingIds", postingIds)
                .query((rs, rowNum) -> mapMainPostingText(rs))
                .list();
    }

    @Transactional
    public void updateRelevancePoints(Map<Long, Integer> pointsByJobId) {
        pointsByJobId.forEach((jobId, points) -> jdbc.sql("UPDATE job SET relevance_points = :points WHERE id = :id")
                .param("points", points)
                .param("id", jobId)
                .update());
    }

    /** The distinct locations and companies of the main postings of all jobs in this view, in German order. */
    public LocationAndCompanyValuesResponse findLocationAndCompanyValues(JobView view) {
        String where = " WHERE " + viewCondition(view);
        return new LocationAndCompanyValuesResponse(
                distinctMainPostingValues("location", where),
                distinctMainPostingValues("company", where));
    }

    private List<String> distinctMainPostingValues(String column, String where) {
        return jdbc.sql("WITH " + JOB_STATE + " SELECT DISTINCT main_posting." + column + " "
                + FROM_JOBS_WITH_MAIN_POSTING + where + " AND TRIM(main_posting." + column + ") <> ''")
                .query(String.class)
                .list().stream()
                .sorted(GERMAN_ORDER)
                .toList();
    }

    public List<JobPosting> findAllPostings() {
        Map<Long, SourceConfig> sources = sourceConfigs.findAllById();
        return jdbc.sql("SELECT * FROM job_posting ORDER BY id").query((rs, rowNum) -> mapPosting(rs, sources)).list();
    }

    /** What the job's main posting says, compared with the profile's years of experience. */
    public List<JobFactResponse> findFacts(Job job, @Nullable Integer yearsExperience) {
        Long mainPostingId = job.getMainPosting().id();
        return postingFacts.findByPostingIds(List.of(mainPostingId)).getOrDefault(mainPostingId, List.of()).stream()
                .map(fact -> JobFactResponse.from(fact, yearsExperience))
                .toList();
    }

    /**
     * The saved postings of this source with one of the given external IDs, by external ID.
     */
    public Map<String, JobPosting> findPostings(SourceConfig sourceConfig, Collection<String> externalIds) {
        if (externalIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, SourceConfig> sources = sourceConfigs.findAllById();
        return jdbc.sql(
                "SELECT * FROM job_posting WHERE source_config_id = :sourceConfigId AND external_id IN (:externalIds)")
                .param("sourceConfigId", sourceConfig.getId())
                .param("externalIds", externalIds)
                .query((rs, rowNum) -> mapPosting(rs, sources))
                .list().stream()
                .collect(Collectors.toMap(JobPosting::externalId, Function.identity()));
    }

    /** The ids among the given posting ids whose job is excluded. */
    public Set<Long> findPostingIdsOfExcludedJobs(Collection<Long> postingIds) {
        if (postingIds.isEmpty()) {
            return Set.of();
        }
        return Set.copyOf(jdbc.sql("""
                SELECT posting.id FROM job_posting posting JOIN job ON job.id = posting.job_id
                WHERE job.reaction = 'EXCLUDED' AND posting.id IN (:postingIds)""")
                .param("postingIds", postingIds)
                .query(Long.class)
                .list());
    }

    /**
     * Postings of this source that are not gone, were last seen before the given
     * moment and belong to a job that is not excluded.
     */
    public List<JobPosting> findDuePostings(SourceConfig sourceConfig, Instant lastSeenBefore) {
        Map<Long, SourceConfig> sources = sourceConfigs.findAllById();
        return jdbc.sql("""
                SELECT posting.* FROM job_posting posting JOIN job ON job.id = posting.job_id
                WHERE posting.source_config_id = :sourceConfigId AND posting.gone_at IS NULL
                  AND posting.last_seen_at < :lastSeenBefore AND job.reaction <> 'EXCLUDED'
                ORDER BY posting.id""")
                .param("sourceConfigId", sourceConfig.getId())
                .param("lastSeenBefore", SqliteTimestamps.format(lastSeenBefore))
                .query((rs, rowNum) -> mapPosting(rs, sources))
                .list();
    }

    private JobPosting insertPosting(Job job, JobPosting posting) {
        SourceConfig sourceConfig = posting.sourceConfig();
        if (sourceConfig == null || sourceConfig.getId() == null) {
            throw new IllegalArgumentException("Posting " + posting.externalId() + " has no saved source config");
        }
        long id = jdbc
                .sql("""
                        INSERT INTO job_posting (job_id, source_config_id, external_id, url, title, company, location, description,
                                                 published_at, is_temporary_agency_work, last_seen_at, gone_at, changed_at,
                                                 latitude, longitude,
                                                 job_kind, salary_from, salary_to, salary_period, contract_type, contract_months,
                                                 is_home_office_possible, home_office_percent, working_times,
                                                 is_career_changer_welcome)
                        VALUES (:jobId, :sourceConfigId, :externalId, :url, :title, :company, :location, :description,
                                :publishedAt, :isTemporaryAgencyWork, :lastSeenAt, :goneAt, :changedAt, :latitude, :longitude,
                                :jobKind, :salaryFrom, :salaryTo, :salaryPeriod, :contractType, :contractMonths,
                                :isHomeOfficePossible, :homeOfficePercent, :workingTimes, :isCareerChangerWelcome)
                        RETURNING id""")
                .params(coordinateParams(posting))
                .params(sourceFactParams(posting.sourceFacts()))
                .param("jobId", job.getId())
                .param("sourceConfigId", sourceConfig.getId())
                .param("externalId", posting.externalId())
                .param("url", posting.url())
                .param("title", posting.title())
                .param("company", posting.company())
                .param("location", posting.location())
                .param("description", posting.description())
                .param("publishedAt", toText(posting.publishedAt()))
                .param("isTemporaryAgencyWork", posting.isTemporaryAgencyWork())
                .param("lastSeenAt", SqliteTimestamps.format(posting.lastSeenAt()))
                .param("goneAt", SqliteTimestamps.format(posting.goneAt()))
                .param("changedAt", SqliteTimestamps.format(posting.changedAt()))
                .query(Long.class)
                .single();
        return posting.withId(id);
    }

    // The rules of the job list, shared by the list and the counts.
    private static String viewCondition(JobView view) {
        return switch (view) {
            case ALL -> "reaction <> 'EXCLUDED' AND is_online";
            case NEW -> "reaction <> 'EXCLUDED' AND is_online AND is_new";
            case UNSEEN -> "reaction <> 'EXCLUDED' AND is_online AND opened_at IS NULL";
            case HEARTED -> "reaction = 'HEARTED'";
            case APPLIED -> "reaction <> 'EXCLUDED' AND status IN ('APPLIED', 'OFFERED', 'REJECTED')";
            case OFFERED -> "reaction <> 'EXCLUDED' AND status = 'OFFERED'";
            case REJECTED -> "reaction <> 'EXCLUDED' AND status = 'REJECTED'";
            case EXCLUDED -> "reaction = 'EXCLUDED'";
            case OFFLINE -> "reaction <> 'EXCLUDED' AND NOT is_online";
            case SORTED_OUT -> "0 = 1";
        };
    }

    // Newest first by the main posting's date, falling back to the found date. RELEVANCE puts the points first.
    // Puts the origin's parameters into params when the sort needs them.
    private static String orderBy(JobSorting sort, @Nullable GeoPoint origin, Map<String, Object> params) {
        String byDate = "COALESCE(main_posting.published_at, SUBSTR(job.found_at, 1, 10)) DESC, "
                + "job.found_at DESC, job.id DESC";
        return switch (sort) {
            case DATE -> byDate;
            case RELEVANCE -> "job.relevance_points DESC, " + byDate;
            case DISTANCE -> origin == null ? byDate : byDistance(origin, params) + ", " + byDate;
        };
    }

    // Nearest first, jobs without coordinates last. SQLite has no trigonometry, so this orders by the
    // flat-map distance with the longitude scaled at the origin, which ranks like the real one at these distances.
    private static String byDistance(GeoPoint origin, Map<String, Object> params) {
        params.put("originLatitude", origin.latitude());
        params.put("originLongitude", origin.longitude());
        params.put("longitudeScale", Math.cos(Math.toRadians(origin.latitude())));
        return """
                main_posting.latitude IS NULL,
                (main_posting.latitude - :originLatitude) * (main_posting.latitude - :originLatitude)
                    + (main_posting.longitude - :originLongitude) * :longitudeScale
                      * (main_posting.longitude - :originLongitude) * :longitudeScale""";
    }

    // Adds the " AND ..." conditions of the filter and puts their parameters into params.
    private static String filterConditions(JobFilter filter, Map<String, Object> params) {
        StringBuilder conditions = new StringBuilder();
        if (filter.query() != null && !filter.query().isBlank()) {
            params.put("query", "%" + escapeLike(filter.query().strip()) + "%");
            conditions.append(" ").append("""
                    AND EXISTS (SELECT 1 FROM job_posting posting WHERE posting.job_id = job.id
                                AND (posting.title LIKE :query ESCAPE '\\' OR posting.company LIKE :query ESCAPE '\\'
                                     OR posting.description LIKE :query ESCAPE '\\'))""");
        }
        if (filter.company() != null && !filter.company().isBlank()) {
            params.put("company", filter.company());
            conditions.append(" AND main_posting.company = :company");
        }
        if (filter.location() != null && !filter.location().isBlank()) {
            params.put("location", filter.location());
            conditions.append(" AND main_posting.location = :location");
        }
        if (!filter.sources().isEmpty()) {
            params.put("sources", filter.sources().stream().map(Enum::name).toList());
            conditions.append(" ").append("""
                    AND EXISTS (SELECT 1 FROM job_posting posting
                                JOIN source_config ON source_config.id = posting.source_config_id
                                WHERE posting.job_id = job.id AND source_config.type IN (:sources))""");
        }
        return conditions.toString();
    }

    private static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static JobSummaryResponse mapSummary(ResultSet rs, @Nullable GeoPoint origin) throws SQLException {
        String publishedAt = rs.getString("published_at");
        List<SourceType> sources = Arrays.stream(rs.getString("sources").split(",")).map(SourceType::valueOf).toList();
        return new JobSummaryResponse(
                rs.getLong("id"),
                rs.getString("title"),
                rs.getString("company"),
                rs.getString("location"),
                JobSummaryResponse.distanceKm(origin, mapCoordinates(rs)),
                sources,
                publishedAt == null ? null : LocalDate.parse(publishedAt),
                JobStatus.valueOf(rs.getString("status")),
                Reaction.valueOf(rs.getString("reaction")),
                rs.getBoolean("is_new"),
                rs.getString("opened_at") != null,
                rs.getBoolean("is_online"),
                rs.getBoolean("is_temporary_agency_work"),
                JobKindTag.of(toEnum(JobKind.class, rs.getString("job_kind")), rs.getString("title")),
                List.of());
    }

    private static MainPostingText mapMainPostingText(ResultSet rs) throws SQLException {
        return new MainPostingText(rs.getLong("id"), rs.getLong("posting_id"), rs.getInt("relevance_points"),
                rs.getString("title"), rs.getString("description"));
    }

    private static Job mapJob(ResultSet rs, List<JobPosting> postings) throws SQLException {
        return new Job(
                rs.getLong("id"),
                SqliteTimestamps.parse(rs.getString("found_at")),
                SqliteTimestamps.parse(rs.getString("opened_at")),
                Reaction.valueOf(rs.getString("reaction")),
                JobStatus.valueOf(rs.getString("status")),
                postings);
    }

    private static JobPosting mapPosting(ResultSet rs, Map<Long, SourceConfig> sources) throws SQLException {
        String publishedAt = rs.getString("published_at");
        return new JobPosting(
                rs.getLong("id"),
                sources.get(rs.getLong("source_config_id")),
                rs.getString("external_id"),
                rs.getString("url"),
                rs.getString("title"),
                rs.getString("company"),
                rs.getString("location"),
                rs.getString("description"),
                publishedAt == null ? null : LocalDate.parse(publishedAt),
                rs.getBoolean("is_temporary_agency_work"),
                SqliteTimestamps.parse(rs.getString("last_seen_at")),
                SqliteTimestamps.parse(rs.getString("gone_at")),
                SqliteTimestamps.parse(rs.getString("changed_at")),
                mapCoordinates(rs),
                mapSourceFacts(rs));
    }

    // Both or neither, a posting without coordinates has no distance.
    private static @Nullable GeoPoint mapCoordinates(ResultSet rs) throws SQLException {
        double latitude = rs.getDouble("latitude");
        boolean isLatitudeNull = rs.wasNull();
        double longitude = rs.getDouble("longitude");
        return isLatitudeNull || rs.wasNull() ? null : new GeoPoint(latitude, longitude);
    }

    private static Map<String, @Nullable Object> coordinateParams(JobPosting posting) {
        GeoPoint coordinates = posting.coordinates();
        Map<String, @Nullable Object> params = new HashMap<>();
        params.put("latitude", coordinates == null ? null : coordinates.latitude());
        params.put("longitude", coordinates == null ? null : coordinates.longitude());
        return params;
    }

    private static SourceFacts mapSourceFacts(ResultSet rs) throws SQLException {
        String workingTimes = rs.getString("working_times");
        return new SourceFacts(
                toEnum(JobKind.class, rs.getString("job_kind")),
                mapSalary(rs),
                toEnum(ContractType.class, rs.getString("contract_type")),
                toInteger(rs, "contract_months"),
                rs.getBoolean("is_home_office_possible"),
                toInteger(rs, "home_office_percent"),
                workingTimes.isEmpty() ? Set.of()
                        : Arrays.stream(workingTimes.split(",")).map(WorkingTime::valueOf).collect(Collectors.toSet()),
                rs.getBoolean("is_career_changer_welcome"));
    }

    private static @Nullable Salary mapSalary(ResultSet rs) throws SQLException {
        SalaryPeriod period = toEnum(SalaryPeriod.class, rs.getString("salary_period"));
        if (period == null) {
            return null;
        }
        double to = rs.getDouble("salary_to");
        boolean isFixed = rs.wasNull();
        return new Salary(rs.getDouble("salary_from"), isFixed ? null : to, period);
    }

    private static Map<String, @Nullable Object> sourceFactParams(SourceFacts facts) {
        Salary salary = facts.salary();
        Map<String, @Nullable Object> params = new HashMap<>();
        params.put("jobKind", toText(facts.jobKind()));
        params.put("salaryFrom", salary == null ? null : salary.from());
        params.put("salaryTo", salary == null ? null : salary.to());
        params.put("salaryPeriod", salary == null ? null : toText(salary.period()));
        params.put("contractType", toText(facts.contractType()));
        params.put("contractMonths", facts.contractMonths());
        params.put("isHomeOfficePossible", facts.isHomeOfficePossible());
        params.put("homeOfficePercent", facts.homeOfficePercent());
        params.put("workingTimes", facts.workingTimes().stream().sorted().map(Enum::name).collect(Collectors.joining(",")));
        params.put("isCareerChangerWelcome", facts.isCareerChangerWelcome());
        return params;
    }

    private static @Nullable Integer toInteger(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }

    private static <E extends Enum<E>> @Nullable E toEnum(Class<E> type, @Nullable String name) {
        return name == null ? null : Enum.valueOf(type, name);
    }

    private static @Nullable String toText(@Nullable Enum<?> value) {
        return value == null ? null : value.name();
    }

    private static String toText(LocalDate date) {
        return date == null ? null : date.toString();
    }
}
