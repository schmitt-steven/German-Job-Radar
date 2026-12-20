import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER } from 'rxjs';
import { routes } from '../app.routes';
import { StatusService } from '../status/status-service';
import { ProfileService } from './profile-service';

describe('SettingsPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: ProfileService, useValue: { getProfile: () => NEVER } },
        { provide: StatusService, useValue: { refresh: vi.fn() } },
      ],
    });
  });

  async function open(url: string) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await harness.fixture.whenStable();
    const element = harness.routeNativeElement!;
    return {
      harness,
      element,
      cards: () => [...element.querySelectorAll('nav[aria-label="Einstellungen"] a')],
      current: () =>
        element
          .querySelector('nav[aria-label="Einstellungen"] [aria-current="page"]')
          ?.textContent?.trim(),
      panelTitle: () => {
        const panel = element.querySelector('section.panel');
        return element
          .querySelector(`#${panel?.getAttribute('aria-labelledby')}`)
          ?.textContent?.trim();
      },
    };
  }

  it('lists the Profil, Präferenzen and Sonstiges sections', async () => {
    const view = await open('/settings');

    expect(view.element.querySelector('h1')?.textContent).toBe('Einstellungen');
    expect(view.cards().map((card) => card.textContent?.trim())).toEqual(['Profil', 'Präferenzen', 'Sonstiges']);
  });

  it('opens the Profil panel by default, marked current and naming the panel', async () => {
    const view = await open('/settings');

    expect(view.current()).toBe('Profil');
    expect(view.panelTitle()).toBe('Profil');
  });

  it('opens the Präferenzen panel from its card', async () => {
    const view = await open('/settings');
    (view.cards()[1] as HTMLAnchorElement).click();
    await view.harness.fixture.whenStable();

    expect(view.current()).toBe('Präferenzen');
    expect(view.panelTitle()).toBe('Präferenzen');
  });

  it('falls back to the Profil panel for an unknown section', async () => {
    const view = await open('/settings/gibt-es-nicht');

    expect(view.current()).toBe('Profil');
  });
});
