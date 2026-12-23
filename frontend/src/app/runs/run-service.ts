import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Page } from '../page';
import { Run } from '../status/status-types';

/** A job of a run's details, by its main posting as it is now. */
export interface RunJob {
  jobId: number;
  title: string;
  company: string | null;
}

/** What a run did to jobs, each list ordered like the job list's date sort. */
export interface RunJobs {
  newJobs: RunJob[];
  sortedOutJobs: RunJob[];
  goneJobs: RunJob[];
}

@Injectable({ providedIn: 'root' })
export class RunService {
  private readonly http = inject(HttpClient);

  /** The newest runs first. */
  getPage(page: number, size: number): Observable<Page<Run>> {
    return this.http.get<Page<Run>>('/api/runs', { params: { page, size } });
  }

  getRun(id: number): Observable<Run> {
    return this.http.get<Run>(`/api/runs/${id}`);
  }

  getRunJobs(id: number): Observable<RunJobs> {
    return this.http.get<RunJobs>(`/api/runs/${id}/jobs`);
  }

  start(): Observable<Run> {
    return this.http.post<Run>('/api/runs', null);
  }

  cancel(runId: number): Observable<void> {
    return this.http.post<void>(`/api/runs/${runId}/cancel`, null);
  }
}
