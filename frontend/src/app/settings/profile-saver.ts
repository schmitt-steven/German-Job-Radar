import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { StatusService } from '../status/status-service';
import { ProfileService } from './profile-service';
import { UserProfile } from './profile-types';

/** Typed text waits this long, a pick is saved at once. */
export const TEXT_SAVE_DEBOUNCE_MS = 300;

/**
 * The autosave of a settings panel that edits the profile: one `PUT` at a time,
 * only the newest change waits behind it, an unchanged profile sends nothing.
 * Provided per panel, it sends what still waits when the panel is left.
 */
@Injectable()
export class ProfileSaver {
  private readonly profileService = inject(ProfileService);
  private readonly statusService = inject(StatusService);

  /** A debounced save is waiting. */
  private readonly isPending = signal(false);
  private readonly isSaving = signal(false);
  /** Why the last save failed, null after one went through. */
  readonly failure = signal<string | null>(null);
  readonly isBusy = computed(() => this.isPending() || this.isSaving());

  /** Builds the profile to send, null while a field isn't valid yet. */
  private build: () => UserProfile | null = () => null;
  /** The last profile the backend confirmed. */
  private lastSaved: UserProfile | null = null;
  private inFlight: UserProfile | null = null;
  private queued: UserProfile | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.debounceTimer !== undefined) {
        this.flush();
      }
    });
  }

  /** Starts after a load, with the loaded profile as saved. */
  start(loaded: UserProfile, build: () => UserProfile | null): void {
    this.lastSaved = loaded;
    this.build = build;
  }

  /** A change: typed text waits for the debounce, anything else saves at once. */
  change(isTyped: boolean): void {
    clearTimeout(this.debounceTimer);
    if (!isTyped) {
      this.flush();
      return;
    }
    this.isPending.set(true);
    this.debounceTimer = setTimeout(() => this.flush(), TEXT_SAVE_DEBOUNCE_MS);
  }

  private flush(): void {
    clearTimeout(this.debounceTimer);
    this.debounceTimer = undefined;
    this.isPending.set(false);
    const profile = this.build();
    if (profile !== null) {
      this.send(profile);
    }
  }

  private send(profile: UserProfile): void {
    if (this.inFlight !== null) {
      this.queued = isSameProfile(profile, this.inFlight) ? null : profile;
      return;
    }
    if (isSameProfile(profile, this.lastSaved) && this.failure() === null) {
      return;
    }
    this.inFlight = profile;
    this.isSaving.set(true);
    this.failure.set(null);
    this.profileService.saveProfile(profile).subscribe({
      next: () => {
        this.lastSaved = profile;
        this.statusService.refresh();
        this.sendQueued();
      },
      error: (error: unknown) => {
        this.failure.set(failureReason(error));
        this.sendQueued();
      },
    });
  }

  private sendQueued(): void {
    this.inFlight = null;
    this.isSaving.set(false);
    const queued = this.queued;
    this.queued = null;
    if (queued !== null) {
      this.send(queued);
    }
  }
}

function isSameProfile(a: UserProfile, b: UserProfile | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The backend's 400 detail is German, it names the field it rejected. */
function failureReason(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 400 && typeof error.error?.detail === 'string') {
      return error.error.detail;
    }
    if (error.status === 0) {
      return 'Der Server ist nicht erreichbar. Die nächste Änderung wird erneut gesendet.';
    }
  }
  return 'Das Profil konnte nicht gespeichert werden. Die nächste Änderung wird erneut gesendet.';
}
