import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Settings, SettingsService } from '../settings/settings-service';
import { Zoom } from './zoom';

describe('Zoom', () => {
  // Stand in for the backend, each test sets what they answer.
  const getSettings = vi.fn<() => Observable<Settings>>();
  const saveSettings = vi.fn<(settings: Settings) => Observable<Settings>>();
  let zoom: Zoom;
  let root: HTMLElement;

  beforeEach(() => {
    getSettings.mockReset().mockReturnValue(of({ zoomLevel: 120 }));
    saveSettings.mockReset().mockImplementation((settings) => of(settings));
    TestBed.configureTestingModule({
      providers: [{ provide: SettingsService, useValue: { getSettings, saveSettings } }],
    });
    zoom = TestBed.inject(Zoom);
    root = TestBed.inject(DOCUMENT).documentElement;
  });

  afterEach(() => {
    root.style.removeProperty('zoom');
    root.style.removeProperty('--zoom');
  });

  it('applies the saved level on load', async () => {
    await zoom.load();

    expect(zoom.level()).toBe(120);
    expect(root.style.getPropertyValue('--zoom')).toBe('1.2');
    expect(saveSettings).not.toHaveBeenCalled();
  });

  it('keeps 100 % when the settings fail to load', async () => {
    getSettings.mockReturnValue(throwError(() => new Error('backend down')));

    await zoom.load();

    expect(zoom.level()).toBe(100);
  });

  it('steps by 10 within 50 to 200 % and saves each level', async () => {
    getSettings.mockReturnValue(of({ zoomLevel: 190 }));
    await zoom.load();

    zoom.run('in');
    zoom.run('in');
    expect(zoom.level()).toBe(200);

    zoom.run('reset');
    expect(zoom.level()).toBe(100);
    expect(saveSettings.mock.calls.map(([settings]) => settings.zoomLevel)).toEqual([200, 100]);
    expect(zoom.saveState()).toBe('ALL_SAVED');
  });

  it('sends only the newest level while a save is going', async () => {
    await zoom.load();
    const firstSave = new Subject<Settings>();
    saveSettings.mockReturnValueOnce(firstSave);

    zoom.run('in');
    zoom.run('in');
    zoom.run('in');
    expect(zoom.saveState()).toBe('SAVING');

    firstSave.next({ zoomLevel: 130 });
    expect(saveSettings.mock.calls.map(([settings]) => settings.zoomLevel)).toEqual([130, 150]);
    expect(zoom.saveState()).toBe('ALL_SAVED');
  });

  it('says so when a save fails', async () => {
    await zoom.load();
    saveSettings.mockReturnValue(throwError(() => new Error('backend down')));

    zoom.run('out');

    expect(zoom.level()).toBe(110);
    expect(zoom.saveState()).toBe('FAILED');
  });

  it('zooms with Ctrl or Cmd plus +, - and 0', async () => {
    await zoom.load();
    const press = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { ...init, cancelable: true });
      document.dispatchEvent(event);
      return event;
    };

    expect(press({ key: '+', ctrlKey: true }).defaultPrevented).toBe(true);
    expect(zoom.level()).toBe(130);
    press({ key: '=', metaKey: true });
    expect(zoom.level()).toBe(140);
    press({ key: '-', ctrlKey: true });
    expect(zoom.level()).toBe(130);
    press({ key: '0', metaKey: true });
    expect(zoom.level()).toBe(100);
  });

  it('ignores other keys and the shortcut keys without Ctrl or Cmd', async () => {
    await zoom.load();

    const plain = new KeyboardEvent('keydown', { key: '+', cancelable: true });
    document.dispatchEvent(plain);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '-', ctrlKey: true, altKey: true }));

    expect(plain.defaultPrevented).toBe(false);
    expect(zoom.level()).toBe(120);
  });
});
