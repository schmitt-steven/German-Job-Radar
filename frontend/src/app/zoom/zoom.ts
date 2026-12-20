import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SettingsService } from '../settings/settings-service';

export const ZOOM_MIN = 50;
export const ZOOM_MAX = 200;
export const ZOOM_STEP = 10;
export const ZOOM_DEFAULT = 100;

export type ZoomCommand = 'in' | 'out' | 'reset';

// By `event.key`, so it works on any keyboard layout. `=` is the US key for zooming in.
const SHORTCUT_COMMANDS: Record<string, ZoomCommand> = {
  '+': 'in',
  '=': 'in',
  '-': 'out',
  '0': 'reset',
};

export type ZoomSaveState = 'ALL_SAVED' | 'SAVING' | 'FAILED';

/**
 * The UI zoom: CSS `zoom` on the root element, saved in the settings.
 * The settings control and the shortcuts Ctrl/Cmd + `+`, `-` and `0` change the same level.
 */
@Injectable({ providedIn: 'root' })
export class Zoom {
  private readonly settingsService = inject(SettingsService);
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly destroyRef = inject(DestroyRef);

  readonly level = signal(ZOOM_DEFAULT);
  readonly saveState = signal<ZoomSaveState>('ALL_SAVED');

  private savedLevel = ZOOM_DEFAULT;
  private isSaving = false;

  /** Runs before the UI first shows, so it doesn't jump. A failed load keeps 100 %. */
  async load(): Promise<void> {
    const document = this.root.ownerDocument;
    const onKeydown = (event: KeyboardEvent) => this.onKeydown(event);
    document.addEventListener('keydown', onKeydown);
    this.destroyRef.onDestroy(() => document.removeEventListener('keydown', onKeydown));
    try {
      const settings = await firstValueFrom(this.settingsService.getSettings());
      this.savedLevel = settings.zoomLevel;
      this.apply(settings.zoomLevel);
    } catch {
      // The UI still works at 100 %, the next change saves again.
    }
  }

  run(command: ZoomCommand): void {
    switch (command) {
      case 'in':
        return this.set(this.level() + ZOOM_STEP);
      case 'out':
        return this.set(this.level() - ZOOM_STEP);
      case 'reset':
        return this.set(ZOOM_DEFAULT);
    }
  }

  // Reacts only to these exact shortcuts, every other key passes through untouched.
  private onKeydown(event: KeyboardEvent): void {
    const command = SHORTCUT_COMMANDS[event.key];
    if (!command || !(event.ctrlKey || event.metaKey) || event.altKey) {
      return;
    }
    event.preventDefault();
    this.run(command);
  }

  /** Applies at once and saves, clamped to 50 to 200 %. */
  set(level: number): void {
    const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, level));
    if (clamped === this.level()) {
      return;
    }
    this.apply(clamped);
    this.save();
  }

  private apply(level: number): void {
    this.level.set(level);
    const factor = String(level / 100);
    this.root.style.setProperty('zoom', factor);
    // For sizes in vh, which zoom scales as well.
    this.root.style.setProperty('--zoom', factor);
  }

  // One PUT at a time, the newest level follows once it is back.
  private save(): void {
    if (this.isSaving) {
      return;
    }
    const level = this.level();
    if (level === this.savedLevel) {
      this.saveState.set('ALL_SAVED');
      return;
    }
    this.isSaving = true;
    this.saveState.set('SAVING');
    this.settingsService.saveSettings({ zoomLevel: level }).subscribe({
      next: (saved) => {
        this.savedLevel = saved.zoomLevel;
        this.isSaving = false;
        this.save();
      },
      error: () => {
        this.isSaving = false;
        this.saveState.set('FAILED');
      },
    });
  }
}
