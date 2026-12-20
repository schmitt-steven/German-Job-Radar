import { DOCUMENT } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { Zoom } from '../zoom/zoom';
import { OtherPanel } from './other-panel';
import { Settings, SettingsService } from './settings-service';

describe('OtherPanel', () => {
  const saveSettings = vi.fn<(settings: Settings) => Observable<Settings>>();
  let fixture: ComponentFixture<OtherPanel>;

  beforeEach(() => {
    saveSettings.mockReset().mockImplementation((settings) => of(settings));
    TestBed.configureTestingModule({
      imports: [OtherPanel],
      providers: [
        {
          provide: SettingsService,
          useValue: { getSettings: () => of({ zoomLevel: 100 }), saveSettings },
        },
      ],
    });
  });

  afterEach(() => {
    const root = TestBed.inject(DOCUMENT).documentElement;
    root.style.removeProperty('zoom');
    root.style.removeProperty('--zoom');
  });

  async function render(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(OtherPanel);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function button(element: HTMLElement, name: string): HTMLButtonElement | undefined {
    return [...element.querySelectorAll('button')].find(
      (each) => (each.getAttribute('aria-label') ?? each.textContent?.trim()) === name,
    );
  }

  async function click(element: HTMLElement, name: string): Promise<void> {
    button(element, name)!.click();
    await fixture.whenStable();
  }

  function level(element: HTMLElement): string | undefined {
    return element.querySelector('.level')?.textContent?.trim();
  }

  it('zooms in and out, and offers "Zurücksetzen" only away from 100 %', async () => {
    const element = await render();
    expect(level(element)).toBe('100 %');
    expect(button(element, 'Zurücksetzen')).toBeUndefined();

    await click(element, 'Vergrößern');
    expect(level(element)).toBe('110 %');
    expect(saveSettings).toHaveBeenLastCalledWith({ zoomLevel: 110 });

    await click(element, 'Zurücksetzen');
    expect(level(element)).toBe('100 %');

    await click(element, 'Verkleinern');
    expect(level(element)).toBe('90 %');
  });

  it('disables a step at the limit', async () => {
    TestBed.inject(Zoom).set(200);
    const element = await render();

    expect(button(element, 'Vergrößern')!.disabled).toBe(true);
    expect(button(element, 'Verkleinern')!.disabled).toBe(false);
  });

  it('shows a level the shell menu set', async () => {
    const element = await render();

    TestBed.inject(Zoom).run('in');
    await fixture.whenStable();

    expect(level(element)).toBe('110 %');
  });

  it('says when the zoom could not be saved', async () => {
    saveSettings.mockReturnValue(throwError(() => new Error('backend down')));
    const element = await render();

    await click(element, 'Vergrößern');

    expect(element.querySelector('app-save-bar')?.textContent).toContain('Nicht gespeichert');
  });

  it('shows the OpenStreetMap notice with both links', async () => {
    const element = await render();
    const links = [...element.querySelectorAll('.osm-notice a')].map((link) =>
      link.getAttribute('href'),
    );

    expect(element.querySelector('.osm-notice')?.textContent).toContain(
      '© OpenStreetMap-Mitwirkende',
    );
    expect(links).toEqual([
      'https://www.openstreetmap.org/copyright',
      'https://opendatacommons.org/licenses/odbl/1-0/',
    ]);
  });
});
