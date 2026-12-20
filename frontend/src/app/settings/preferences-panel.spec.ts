import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { StatusService } from '../status/status-service';
import { negationIn } from './preference-group';
import { PreferencesPanel } from './preferences-panel';
import { ProfileService } from './profile-service';
import { UserProfile } from './profile-types';

const PROFILE: UserProfile = {
  searchTerms: ['Software-Entwickler'],
  locationPlz: '50667',
  locationName: 'Köln',
  searchRadius: 30,
  isTemporaryAgencyWorkExcluded: false,
  level: 'MID',
  yearsExperience: 3,
  languages: [{ name: 'GERMAN', level: 'NATIVE' }],
  educations: [],
  careerStations: [],
  skills: [{ name: 'Java', level: 'EXPERT' }],
  preferences: [
    { kind: 'NICE_TO_HAVE', text: '4-Tage-Woche' },
    { kind: 'NO_GO', text: 'Reine Remote-Stelle' },
    { kind: 'NICE_TO_HAVE', text: 'Weiterbildungsbudget' },
  ],
};

describe('negationIn', () => {
  it.each([
    ['Kein Büro', 'Kein'],
    ['keine Reisen', 'keine'],
    ['Arbeit ohne Überstunden', 'ohne'],
    ['Remote, nicht nur Büro', 'nicht'],
  ])('finds the negation in "%s"', (text, word) => {
    expect(negationIn(text)).toBe(word);
  });

  it.each(['Reine Remote-Stelle', 'Nichtraucherbüro', 'Keinesfalls Consulting', 'Homeoffice'])(
    'finds none in "%s"',
    (text) => {
      expect(negationIn(text)).toBeNull();
    },
  );
});

describe('PreferencesPanel', () => {
  let getProfile: () => Observable<UserProfile>;
  let saves: Subject<UserProfile>[];
  let saveProfile: ReturnType<typeof vi.fn<(profile: UserProfile) => Observable<UserProfile>>>;
  let refresh: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getProfile = () => of(structuredClone(PROFILE));
    saves = [];
    saveProfile = vi.fn(() => {
      const answer = new Subject<UserProfile>();
      saves.push(answer);
      return answer;
    });
    refresh = vi.fn();
    TestBed.configureTestingModule({
      imports: [PreferencesPanel],
      providers: [
        {
          provide: ProfileService,
          useValue: {
            getProfile: () => getProfile(),
            saveProfile: (profile: UserProfile) => saveProfile(profile),
          },
        },
        { provide: StatusService, useValue: { refresh } },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(PreferencesPanel);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const stable = () => fixture.whenStable();
    const group = (title: string) =>
      [...element.querySelectorAll<HTMLElement>('app-preference-group')].find(
        (item) => item.querySelector('h3')?.textContent === title,
      )!;

    return {
      fixture,
      element,
      group,
      input: (title: string) => group(title).querySelector<HTMLInputElement>('input')!,
      addButton: (title: string) =>
        group(title).querySelector<HTMLButtonElement>('.list-row button')!,
      hint: (title: string) => group(title).querySelector('.field-hint')?.textContent?.trim(),
      chips: (title: string) =>
        [...group(title).querySelectorAll('.chip-text')].map((chip) => chip.textContent?.trim()),
      switch: () => element.querySelector<HTMLButtonElement>('[role="switch"]')!,
      bar: () => ({
        title: element.querySelector('app-save-bar .title')?.textContent?.trim(),
        reason: element.querySelector('app-save-bar .reason')?.textContent?.trim() ?? null,
      }),
      async type(title: string, value: string) {
        const input = group(title).querySelector<HTMLInputElement>('input')!;
        input.value = value;
        input.dispatchEvent(new Event('input'));
        await stable();
      },
      async click(button: HTMLButtonElement) {
        button.click();
        await stable();
      },
    };
  }

  type View = Awaited<ReturnType<typeof render>>;

  async function addTo(view: View, title: string, text: string) {
    await view.type(title, text);
    await view.click(view.addButton(title));
  }

  const lastSaved = () => saveProfile.mock.lastCall![0];

  it('shows Nice-to-haves first, then Must-haves and No-Gos, each with its entries', async () => {
    const view = await render();

    expect(
      [...view.element.querySelectorAll('app-preference-group h3')].map((h) => h.textContent),
    ).toEqual(['Nice-to-haves', 'Must-haves', 'No-Gos']);
    expect(view.chips('Nice-to-haves')).toEqual(['4-Tage-Woche', 'Weiterbildungsbudget']);
    expect(view.chips('Must-haves')).toEqual([]);
    expect(view.chips('No-Gos')).toEqual(['Reine Remote-Stelle']);
  });

  it('says "Alles gespeichert" once loaded and saves nothing on load', async () => {
    const view = await render();

    expect(view.bar().title).toBe('Alles gespeichert');
    expect(saveProfile).not.toHaveBeenCalled();
  });

  it('adds an entry, trimmed, at the end and saves at once', async () => {
    const view = await render();
    await addTo(view, 'Must-haves', '  Homeoffice möglich ');

    expect(view.chips('Must-haves')).toEqual(['Homeoffice möglich']);
    expect(view.input('Must-haves').value).toBe('');
    expect(saveProfile).toHaveBeenCalledWith({
      ...PROFILE,
      preferences: [...PROFILE.preferences, { kind: 'MUST_HAVE', text: 'Homeoffice möglich' }],
    });
    expect(view.bar().title).toBe('Speichere…');

    saves[0].next(lastSaved());
    saves[0].complete();
    await view.fixture.whenStable();

    expect(view.bar().title).toBe('Alles gespeichert');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('adds an entry with Enter', async () => {
    const view = await render();
    await view.type('No-Gos', 'Consulting');
    view.input('No-Gos').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await view.fixture.whenStable();

    expect(lastSaved().preferences.at(-1)).toEqual({ kind: 'NO_GO', text: 'Consulting' });
  });

  it('sends back the other fields as loaded, without the versions', async () => {
    getProfile = () => of({ ...structuredClone(PROFILE), version: 4, searchTermsVersion: 2 });
    const view = await render();
    await addTo(view, 'No-Gos', 'Consulting');

    expect(lastSaved()).not.toHaveProperty('version');
    expect(lastSaved()).not.toHaveProperty('searchTermsVersion');
    expect(lastSaved().skills).toEqual(PROFILE.skills);
  });

  it('does not add a text another kind has, regardless of case', async () => {
    const view = await render();
    await view.type('Must-haves', 'reine remote-stelle');

    expect(view.addButton('Must-haves').disabled).toBe(true);
    expect(view.hint('Must-haves')).toBe('Diesen Eintrag gibt es schon bei No-Gos.');
  });

  it('stops a kind at 10 entries, the others stay open', async () => {
    getProfile = () =>
      of({
        ...structuredClone(PROFILE),
        preferences: Array.from({ length: 10 }, (_, i) => ({
          kind: 'MUST_HAVE' as const,
          text: `Punkt ${i}`,
        })),
      });
    const view = await render();
    await view.type('Must-haves', 'Noch einer');
    await view.type('No-Gos', 'Noch einer');

    expect(view.addButton('Must-haves').disabled).toBe(true);
    expect(view.hint('Must-haves')).toBe('Es sind höchstens 10 Einträge möglich.');
    expect(view.addButton('No-Gos').disabled).toBe(false);
  });

  it('says once at the top how to phrase entries, with no hint below the fields', async () => {
    const view = await render();

    expect(view.element.querySelector('header')?.textContent).toContain(
      'Formuliere positiv: „Remote möglich“ statt „Kein Büro“.',
    );
    for (const title of ['Nice-to-haves', 'Must-haves', 'No-Gos']) {
      expect(view.hint(title)).toBe('');
    }
  });

  it('nudges when an entry is negated', async () => {
    const view = await render();
    await view.type('Must-haves', 'Kein Büro');

    expect(view.hint('Must-haves')).toBe(
      '„Kein“ liest die KI wörtlich, besser positiv formulieren.',
    );
    expect(view.group('Must-haves').querySelector('.field-hint')?.classList).toContain('is-nudge');
  });

  it('still adds a negated entry, the backend accepts it', async () => {
    const view = await render();
    await addTo(view, 'Must-haves', 'Kein Büro');

    expect(lastSaved().preferences.at(-1)).toEqual({ kind: 'MUST_HAVE', text: 'Kein Büro' });
  });

  it('removes an entry at once and moves the focus to the add field', async () => {
    const view = await render();
    const remove = view
      .group('Nice-to-haves')
      .querySelector<HTMLButtonElement>('[aria-label="Entfernen: 4-Tage-Woche"]')!;
    await view.click(remove);

    expect(view.chips('Nice-to-haves')).toEqual(['Weiterbildungsbudget']);
    expect(lastSaved().preferences).toEqual([
      { kind: 'NO_GO', text: 'Reine Remote-Stelle' },
      { kind: 'NICE_TO_HAVE', text: 'Weiterbildungsbudget' },
    ]);
    expect(document.activeElement).toBe(view.input('Nice-to-haves'));
  });

  it('switches "Zeitarbeit ausblenden" and saves at once', async () => {
    const view = await render();
    const toggle = view.switch();

    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(
      view.element.querySelector(`#${toggle.getAttribute('aria-labelledby')}`)?.textContent,
    ).toBe('Zeitarbeit ausblenden');
    expect(
      view.element.querySelector(`#${toggle.getAttribute('aria-describedby')}`)?.textContent,
    ).toContain('Gilt ab der nächsten Suche.');

    await view.click(toggle);

    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(lastSaved()).toEqual({ ...PROFILE, isTemporaryAgencyWorkExcluded: true });
  });

  it('runs one save at a time and sends only the newest change after it', async () => {
    const view = await render();
    await view.click(view.switch());
    await addTo(view, 'No-Gos', 'Consulting');
    await addTo(view, 'No-Gos', 'Reisen über 20 %');

    expect(saveProfile).toHaveBeenCalledTimes(1);

    saves[0].next(lastSaved());
    saves[0].complete();
    await view.fixture.whenStable();

    expect(saveProfile).toHaveBeenCalledTimes(2);
    expect(lastSaved().preferences.map((preference) => preference.text)).toEqual([
      '4-Tage-Woche',
      'Reine Remote-Stelle',
      'Weiterbildungsbudget',
      'Consulting',
      'Reisen über 20 %',
    ]);
  });

  it('shows the server reason when a save is rejected', async () => {
    const view = await render();
    await view.click(view.switch());
    saves[0].error(
      new HttpErrorResponse({
        status: 400,
        error: { detail: 'Es sind höchstens 10 Präferenzen je Art erlaubt.' },
      }),
    );
    await view.fixture.whenStable();

    expect(view.bar()).toEqual({
      title: 'Nicht gespeichert',
      reason: 'Es sind höchstens 10 Präferenzen je Art erlaubt.',
    });
  });

  it('disables the fields until the profile is loaded', async () => {
    const answer = new Subject<UserProfile>();
    getProfile = () => answer;
    const view = await render();

    expect(view.input('No-Gos').disabled).toBe(true);
    expect(view.switch().disabled).toBe(true);
    expect(view.element.querySelector('app-save-bar')).toBeNull();

    answer.next(structuredClone(PROFILE));
    await view.fixture.whenStable();

    expect(view.input('No-Gos').disabled).toBe(false);
    expect(view.switch().disabled).toBe(false);
  });

  it('offers a retry when the profile fails to load', async () => {
    getProfile = () => throwError(() => new Error('offline'));
    const view = await render();

    expect(view.element.querySelector('[role="alert"]')?.textContent).toContain(
      'Die Präferenzen konnten nicht geladen werden.',
    );

    getProfile = () => of(structuredClone(PROFILE));
    await view.click(view.element.querySelector<HTMLButtonElement>('[role="alert"] button')!);

    expect(view.element.querySelector('[role="alert"]')).toBeNull();
    expect(view.chips('No-Gos')).toEqual(['Reine Remote-Stelle']);
  });
});
