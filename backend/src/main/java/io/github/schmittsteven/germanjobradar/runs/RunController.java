package io.github.schmittsteven.germanjobradar.runs;

import java.util.Objects;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.github.schmittsteven.germanjobradar.jobs.JobRepository;
import io.github.schmittsteven.germanjobradar.web.NotFoundException;

@RestController
public class RunController {

    private final JobSearchService jobSearchService;
    private final RunRepository runRepository;
    private final JobRepository jobRepository;

    public RunController(JobSearchService jobSearchService, RunRepository runRepository, JobRepository jobRepository) {
        this.jobSearchService = jobSearchService;
        this.runRepository = runRepository;
        this.jobRepository = jobRepository;
    }
    
    @PostMapping("/api/runs")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public RunResponse startRun() {
        return this.toResponse(jobSearchService.start());
    }

    @GetMapping("/api/runs")
    public Page<RunResponse> getRunHistory(Pageable pageable) {
        return this.runRepository.findPage(pageable).map(this::toResponse);
    }

    @GetMapping("/api/runs/{id}")
    public RunResponse getRun(@PathVariable long id) {
        return this.toResponse(findRun(id));
    }

    // Empty while the run is going, nothing is saved before it finishes.
    @GetMapping("/api/runs/{id}/jobs")
    public RunJobsResponse getRunJobs(@PathVariable long id) {
        findRun(id);
        return new RunJobsResponse(
                this.jobRepository.findTitles(this.runRepository.findRunJobIds(id, RunJobOutcome.NEW)),
                this.jobRepository.findTitles(this.runRepository.findRunJobIds(id, RunJobOutcome.SORTED_OUT)),
                this.jobRepository.findTitles(this.runRepository.findRunJobIds(id, RunJobOutcome.GONE)));
    }

    @PostMapping("/api/runs/{id}/cancel")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void cancelRun(@PathVariable long id) {
        this.jobSearchService.cancel(id);
    } 
    
    private Run findRun(long id) {
        return this.runRepository.findById(id).orElseThrow(() -> new NotFoundException("Run " + id + " does not exist"));
    }

    private RunResponse toResponse(Run run) {
        RunProgress progress = jobSearchService.findProgress(Objects.requireNonNull(run.getId())).orElse(null);
        return RunResponse.from(run, progress);
    }
}
