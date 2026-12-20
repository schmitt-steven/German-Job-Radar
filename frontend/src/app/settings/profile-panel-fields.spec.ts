import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of } from 'rxjs';
import { StatusService } from '../status/status-service';
import { ProfilePanel, TEXT_SAVE_DEBOUNCE_MS } from './profile-panel';
import { ProfileService } from './profile-service';
import { UserProfile } from './profile-types';

/** The fields beyond search term, place and radius: experience and the lists. */
const PROFILE: UserProfile = {
  searchTerms: ['Software-Entwickler'],
  locationPlz: '50667',
  locationName: 'Köln',
  searchRadius: 30,
  isTemporaryAgencyWorkExcluded: true,
  level: 'MID',
  yearsExperience: 3,
  languages: [{ name: 'GERMAN', level: 'NATIVE' }],
  educations: [{ degreeType: 'BACHELOR', fieldOfStudy: 'Informatik' }],
  careerStations: [
    {
      employer: 'Beispiel AG',
      role: 'Backend-Entwickler',
      startDate: '2022-03',
      endDate: null,
      description: 'Java und Spring',
    },
  ],
  skills: [{ name: 'Java', level: 'EXPERT' }],
  preferences: [{ kind: 'NO_GO', text: 'Reine Remote-Stelle' }],
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('ProfilePanel fields', () => {
  let profile: UserProfile;
  let saveProfile: ReturnType<typeof vi.fn<(profile: UserProfile) => Observable<UserProfile>>>;

  beforeEach(() => {
    profile = structuredClone(PROFILE);
    saveProfile = vi.fn(() => new Subject<UserProfile>());
    TestBed.configureTestingModule({
      imports: [ProfilePanel],
      providers: [
        {
          provide: ProfileService,
          useValue: {
            getProfile: () => of(profile),
            saveProfile: (saved: UserProfile) => saveProfile(saved),
            getPlaces: () => of([]),
          },
        },
        { provide: StatusService, useValue: { refresh: vi.fn() } },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(ProfilePanel);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const query = <T extends Element>(selector: string) => element.querySelector<T>(selector)!;
    const queryAll = <T extends Element>(selector: string) => [
      ...element.querySelectorAll<T>(selector),
    ];
    const stable = () => fixture.whenStable();

    return {
      fixture,
      element,
      query,
      queryAll,
      async type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
        input.value = value;
        input.dispatchEvent(new Event('input'));
        await stable();
      },
      async leave(input: HTMLElement) {
        input.dispatchEvent(new Event('blur'));
        await stable();
      },
      async pick(select: HTMLSelectElement, value: string) {
        select.value = value;
        select.dispatchEvent(new Event('change'));
        await stable();
      },
      async click(button: HTMLButtonElement) {
        button.click();
        await stable();
      },
      async settle() {
        await wait(TEXT_SAVE_DEBOUNCE_MS + 30);
        await stable();
      },
      bar: () => ({
        title: element.querySelector('app-save-bar .title')?.textContent?.trim(),
        reason: element.querySelector('app-save-bar .reason')?.textContent?.trim() ?? null,
      }),
      button: (host: string, text: string) =>
        queryAll<HTMLButtonElement>(`${host} button`).find((button) =>
          button.textContent?.includes(text),
        )!,
      byLabel: <T extends HTMLElement>(host: string, label: string) =>
        query<T>(`${host} [aria-label="${label}"]`),
    };
  }

  type View = Awaited<ReturnType<typeof render>>;
  const lastSaved = () => saveProfile.mock.lastCall![0];
  const optionTexts = (select: HTMLSelectElement) =>
    [...select.options].map((option) => option.textContent?.trim());

  describe('level and experience', () => {
    it('shows the loaded level and years', async () => {
      const view = await render();

      expect(view.query<HTMLSelectElement>('#career-level').selectedOptions[0].textContent).toBe(
        'Mid',
      );
      expect(view.query<HTMLInputElement>('#years-experience').value).toBe('3');
    });

    it('saves a picked level at once', async () => {
      const view = await render();
      const select = view.query<HTMLSelectElement>('#career-level');
      select.selectedIndex = 4;
      select.dispatchEvent(new Event('change'));
      await view.fixture.whenStable();

      expect(lastSaved()).toEqual({ ...PROFILE, level: 'LEAD' });
    });

    it('saves "Nicht angegeben" as no level', async () => {
      const view = await render();
      const select = view.query<HTMLSelectElement>('#career-level');
      select.selectedIndex = 0;
      select.dispatchEvent(new Event('change'));
      await view.fixture.whenStable();

      expect(lastSaved()).toEqual({ ...PROFILE, level: null });
    });

    it('saves typed years after the debounce', async () => {
      const view = await render();
      await view.type(view.query('#years-experience'), '7');

      expect(saveProfile).not.toHaveBeenCalled();
      await view.settle();
      expect(lastSaved()).toEqual({ ...PROFILE, yearsExperience: 7 });
    });

    it.each([
      ['51', 'Die Berufserfahrung muss zwischen 0 und 50 Jahren liegen.'],
      ['-1', 'Die Berufserfahrung muss zwischen 0 und 50 Jahren liegen.'],
      ['2.5', 'Bitte eine ganze Zahl eingeben, ohne Komma.'],
    ])('saves no %s years and says why', async (value, reason) => {
      const view = await render();
      const years = view.query<HTMLInputElement>('#years-experience');
      await view.type(years, value);
      await view.settle();

      expect(saveProfile).not.toHaveBeenCalled();
      expect(years.getAttribute('aria-invalid')).toBe('true');
      expect(view.query('#years-experience-error').textContent?.trim()).toBe(reason);
      expect(view.bar()).toEqual({ title: 'Nicht gespeichert', reason });
    });

    it('saves empty years as null', async () => {
      const view = await render();
      await view.type(view.query('#years-experience'), '');
      await view.settle();

      expect(lastSaved()).toEqual({ ...PROFILE, yearsExperience: null });
    });
  });

  describe('languages', () => {
    const host = 'app-language-list';

    it('saves a changed level at once', async () => {
      const view = await render();
      await view.pick(view.byLabel(host, 'Niveau für Deutsch'), 'VERY_GOOD');

      expect(lastSaved().languages).toEqual([{ name: 'GERMAN', level: 'VERY_GOOD' }]);
    });

    it('offers only the languages not added yet', async () => {
      const view = await render();
      const add = view.byLabel<HTMLSelectElement>(host, 'Sprache hinzufügen');

      expect(optionTexts(add)).not.toContain('Deutsch');
      expect(optionTexts(add)).toContain('Englisch');
      expect(view.button(host, 'Hinzufügen').disabled).toBe(true);
    });

    it('adds a language with the picked level and saves at once', async () => {
      const view = await render();
      await view.pick(view.byLabel(host, 'Sprache hinzufügen'), 'ENGLISH');
      await view.pick(view.byLabel(host, 'Niveau der neuen Sprache'), 'VERY_GOOD');
      await view.click(view.button(host, 'Hinzufügen'));

      expect(lastSaved().languages).toEqual([
        { name: 'GERMAN', level: 'NATIVE' },
        { name: 'ENGLISH', level: 'VERY_GOOD' },
      ]);
      expect(view.byLabel<HTMLSelectElement>(host, 'Sprache hinzufügen').value).toBe('');
    });

    it('removes a language at once and moves the focus to the add field', async () => {
      const view = await render();
      await view.click(view.byLabel(host, 'Sprache entfernen: Deutsch'));

      expect(lastSaved().languages).toEqual([]);
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Sprache hinzufügen');
    });
  });

  describe('educations', () => {
    const host = 'app-education-list';

    it('adds a degree, trimmed, and saves at once', async () => {
      const view = await render();
      await view.pick(view.byLabel(host, 'Abschluss des neuen Eintrags'), 'MASTER');
      await view.type(view.byLabel(host, 'Fach hinzufügen'), ' Data Science ');
      await view.click(view.button(host, 'Hinzufügen'));

      expect(lastSaved().educations).toEqual([
        { degreeType: 'BACHELOR', fieldOfStudy: 'Informatik' },
        { degreeType: 'MASTER', fieldOfStudy: 'Data Science' },
      ]);
    });

    it('does not add a degree twice, regardless of case', async () => {
      const view = await render();
      await view.type(view.byLabel(host, 'Fach hinzufügen'), 'informatik');

      expect(view.button(host, 'Hinzufügen').disabled).toBe(true);
      expect(view.query('#education-add-hint').textContent?.trim()).toBe(
        'Diesen Abschluss gibt es schon.',
      );
    });

    it('allows the same subject with another degree', async () => {
      const view = await render();
      await view.pick(view.byLabel(host, 'Abschluss des neuen Eintrags'), 'MASTER');
      await view.type(view.byLabel(host, 'Fach hinzufügen'), 'Informatik');

      expect(view.button(host, 'Hinzufügen').disabled).toBe(false);
    });

    it('stops at 10 degrees', async () => {
      profile.educations = Array.from({ length: 10 }, (_, i) => ({
        degreeType: 'OTHER' as const,
        fieldOfStudy: `Fach ${i}`,
      }));
      const view = await render();
      await view.type(view.byLabel(host, 'Fach hinzufügen'), 'Noch eins');

      expect(view.button(host, 'Hinzufügen').disabled).toBe(true);
      expect(view.query('#education-add-hint').textContent?.trim()).toBe(
        'Es sind höchstens 10 Abschlüsse möglich.',
      );
    });

    it('saves no empty subject and says why', async () => {
      const view = await render();
      const subject = view.byLabel<HTMLInputElement>(host, 'Fach');
      await view.type(subject, ' ');
      await view.leave(subject);
      await view.settle();

      expect(saveProfile).not.toHaveBeenCalled();
      expect(subject.getAttribute('aria-invalid')).toBe('true');
      expect(view.bar()).toEqual({
        title: 'Änderung offen',
        reason: 'Bei einem Abschluss fehlt das Fach.',
      });
    });
  });

  describe('career stations', () => {
    const host = 'app-station-list';
    const field = (view: View, index: number, label: string) =>
      [
        ...view
          .queryAll<HTMLElement>(`${host} .station`)
          [index].querySelectorAll<HTMLLabelElement>('label'),
      ]
        .find((item) => item.querySelector('.label')?.textContent === label)!
        .querySelector<HTMLInputElement>('input, textarea')!;

    it('shows the loaded dates as MM/JJJJ and an empty end as "Aktuell"', async () => {
      const view = await render();

      expect(field(view, 0, 'Beginn').value).toBe('03/2022');
      expect(field(view, 0, 'Ende').value).toBe('');
      expect(view.query(`${host} .current`).textContent?.trim()).toBe('Aktuell');
    });

    it('waits with "Änderung offen" while a new station is empty, and focuses it', async () => {
      const view = await render();
      await view.click(view.button(host, 'Station hinzufügen'));
      await view.settle();

      expect(saveProfile).not.toHaveBeenCalled();
      expect(view.bar()).toEqual({
        title: 'Änderung offen',
        reason: 'Bei einer Station fehlt der Arbeitgeber.',
      });
      expect(document.activeElement).toBe(field(view, 1, 'Arbeitgeber'));
    });

    it('saves a new station once filled in, with the dates as YYYY-MM', async () => {
      const view = await render();
      await view.click(view.button(host, 'Station hinzufügen'));
      await view.type(field(view, 1, 'Arbeitgeber'), 'Muster GmbH');
      await view.type(field(view, 1, 'Rolle'), 'Junior Entwickler');
      await view.type(field(view, 1, 'Beginn'), '09/2019');
      await view.type(field(view, 1, 'Ende'), '02.2022');
      await view.settle();

      expect(lastSaved().careerStations).toEqual([
        PROFILE.careerStations[0],
        {
          employer: 'Muster GmbH',
          role: 'Junior Entwickler',
          startDate: '2019-09',
          endDate: '2022-02',
          description: null,
        },
      ]);
    });

    it('saves no station that ends before it begins and marks the dates', async () => {
      const view = await render();
      const end = field(view, 0, 'Ende');
      await view.type(end, '01/2022');
      await view.leave(end);
      await view.settle();

      expect(saveProfile).not.toHaveBeenCalled();
      expect(end.getAttribute('aria-invalid')).toBe('true');
      expect(view.bar()).toEqual({
        title: 'Nicht gespeichert',
        reason: 'Eine Station darf nicht enden, bevor sie beginnt.',
      });
    });

    it('does not mark a date while it is being typed', async () => {
      const view = await render();
      const start = field(view, 0, 'Beginn');
      await view.type(start, '03/20');

      expect(start.getAttribute('aria-invalid')).toBe('false');
      expect(view.bar().reason).toBe('Bitte das Datum als MM/JJJJ eingeben, z. B. 03/2022.');
    });

    it('removes a station at once', async () => {
      const view = await render();
      await view.click(view.byLabel(host, 'Station 1 entfernen: Beispiel AG'));

      expect(lastSaved().careerStations).toEqual([]);
    });

    it('stops at 10 stations', async () => {
      profile.careerStations = Array.from({ length: 10 }, () => PROFILE.careerStations[0]);
      const view = await render();

      expect(view.button(host, 'Station hinzufügen').disabled).toBe(true);
      expect(view.query('#station-add-hint').textContent?.trim()).toBe(
        'Es sind höchstens 10 Stationen möglich.',
      );
    });
  });

  describe('skills', () => {
    const host = 'app-skill-list';

    it('adds a skill as Grundkenntnisse by default and saves at once', async () => {
      const view = await render();
      await view.type(view.byLabel(host, 'Skill hinzufügen'), ' Docker ');
      await view.click(view.button(host, 'Hinzufügen'));

      expect(lastSaved().skills).toEqual([
        { name: 'Java', level: 'EXPERT' },
        { name: 'Docker', level: 'BASICS' },
      ]);
      expect(view.byLabel<HTMLInputElement>(host, 'Skill hinzufügen').value).toBe('');
    });

    it('adds a skill with Enter', async () => {
      const view = await render();
      const input = view.byLabel<HTMLInputElement>(host, 'Skill hinzufügen');
      await view.type(input, 'Go');
      await view.pick(view.byLabel(host, 'Level des neuen Skills'), 'MISSING');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      await view.fixture.whenStable();

      expect(lastSaved().skills.at(-1)).toEqual({ name: 'Go', level: 'MISSING' });
    });

    it('saves a changed level at once', async () => {
      const view = await render();
      await view.pick(view.byLabel(host, 'Level für Java'), 'MISSING');

      expect(lastSaved().skills).toEqual([{ name: 'Java', level: 'MISSING' }]);
    });

    it('does not add a skill twice, regardless of case', async () => {
      const view = await render();
      await view.type(view.byLabel(host, 'Skill hinzufügen'), 'JAVA');

      expect(view.button(host, 'Hinzufügen').disabled).toBe(true);
      expect(view.query('#skill-add-hint').textContent?.trim()).toBe('Diesen Skill gibt es schon.');
    });

    it('saves no skill renamed to a repeat and marks it', async () => {
      profile.skills = [
        { name: 'Java', level: 'EXPERT' },
        { name: 'Kotlin', level: 'BASICS' },
      ];
      const view = await render();
      const second = view.queryAll<HTMLInputElement>(`${host} [aria-label="Skill"]`)[1];
      await view.type(second, 'java');
      await view.settle();

      expect(saveProfile).not.toHaveBeenCalled();
      expect(second.getAttribute('aria-invalid')).toBe('true');
      expect(view.bar()).toEqual({
        title: 'Nicht gespeichert',
        reason: 'Jeder Skill darf nur einmal vorkommen.',
      });
    });
  });

  it('keeps the Zeitarbeit switch and the preferences, which have no controls here', async () => {
    const view = await render();
    await view.type(view.query('#years-experience'), '4');
    await view.settle();

    expect(lastSaved()).toEqual({ ...PROFILE, yearsExperience: 4 });
  });

  it('disables the lists until the profile is loaded', async () => {
    const answer = new Subject<UserProfile>();
    TestBed.overrideProvider(ProfileService, {
      useValue: { getProfile: () => answer, saveProfile, getPlaces: () => of([]) },
    });
    const view = await render();

    expect(view.byLabel<HTMLInputElement>('app-skill-list', 'Skill hinzufügen').disabled).toBe(
      true,
    );
    expect(view.button('app-station-list', 'Station hinzufügen').disabled).toBe(true);

    answer.next(PROFILE);
    await view.fixture.whenStable();

    expect(view.byLabel<HTMLInputElement>('app-skill-list', 'Skill hinzufügen').disabled).toBe(
      false,
    );
  });
});
