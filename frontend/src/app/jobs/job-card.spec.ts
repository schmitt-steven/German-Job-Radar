import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JobCard } from './job-card';
import { JobSummary } from './job-types';

function job(overrides: Partial<JobSummary> = {}): JobSummary {
  return {
    id: 1,
    title: 'Java-Entwickler',
    company: 'Acme GmbH',
    location: 'Köln',
    distanceKm: null,
    sources: ['ARBEITSAGENTUR'],
    publishedAt: null,
    status: 'NOT_APPLIED',
    reaction: 'NONE',
    isNew: false,
    isSeen: false,
    isOnline: true,
    isTemporaryAgencyWork: false,
    jobKinds: [],
    facts: [],
    ...overrides,
  };
}

describe('JobCard', () => {
  let fixture: ComponentFixture<JobCard>;

  async function render(summary: JobSummary, isOfflineBadgeShown = false): Promise<HTMLElement> {
    fixture = TestBed.createComponent(JobCard);
    fixture.componentRef.setInput('job', summary);
    fixture.componentRef.setInput('isOfflineBadgeShown', isOfflineBadgeShown);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  /** Joins the innermost spans with spaces, since Angular drops the whitespace between them. */
  function text(element: HTMLElement): string {
    return [...element.querySelectorAll('span, button')]
      .filter((span) => span.children.length === 0)
      .map((span) => span.textContent?.trim())
      .join(' ');
  }

  it('shows title, company and location', async () => {
    expect(text(await render(job()))).toBe('Java-Entwickler Acme GmbH Köln');
  });

  it('shows the facts in one line and leaves it out without any', async () => {
    const element = await render(
      job({
        facts: [
          {
            type: 'EXPERIENCE',
            value: 'SEVERAL_YEARS',
            amount: null,
            amountTo: null,
            isConflict: true,
            evidence: 'Mehrjährige Berufserfahrung',
          },
          {
            type: 'HOME_OFFICE',
            value: 'POSSIBLE',
            amount: null,
            amountTo: null,
            isConflict: false,
            evidence: null,
          },
        ],
      }),
    );

    const conflicts = element.querySelectorAll('.conflict');
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].getAttribute('title')).toBe('Verlangt mehrjährige Erfahrung');
    expect(text(element)).toContain(
      'Mehrjährige Erfahrung (Verlangt mehrjährige Erfahrung) Homeoffice möglich',
    );
    expect((await render(job())).querySelector('.facts')).toBeNull();
  });

  it('adds the distance to the location once it is known', async () => {
    expect(text(await render(job({ distanceKm: 12 })))).toContain('Köln (12 km)');
  });

  it('shows the date without the year for this year', async () => {
    const year = new Date().getFullYear();
    const element = await render(job({ publishedAt: `${year}-03-01` }));

    expect(text(element)).toContain('01.03.');
    expect(text(element)).not.toContain(`01.03.${year}`);
  });

  it('shows the year for older dates', async () => {
    expect(text(await render(job({ publishedAt: '2020-03-01' })))).toContain('01.03.2020');
  });

  it('tags the status beside the title once applied', async () => {
    const tag = (element: HTMLElement) => element.querySelector('.title-row .badge-tag');

    expect(tag(await render(job()))).toBeNull();
    expect(tag(await render(job({ status: 'APPLIED' })))?.textContent).toBe('Beworben');

    const offered = tag(await render(job({ status: 'OFFERED' })));
    expect(offered?.textContent).toBe('Zusage');
    expect(offered?.classList).toContain('status-offered');

    const rejected = tag(await render(job({ status: 'REJECTED' })));
    expect(rejected?.textContent).toBe('Absage');
    expect(rejected?.classList).toContain('status-rejected');
  });

  it('marks new jobs', async () => {
    expect(text(await render(job()))).not.toContain('NEU');
    expect(text(await render(job({ isNew: true })))).toContain('NEU');
  });

  it('tags the kind of job beside the title, a normal one gets no tag', async () => {
    const tags = (element: HTMLElement) =>
      [...element.querySelectorAll('.title-row .badge')].map((tag) => tag.textContent?.trim());

    expect(tags(await render(job()))).toEqual([]);
    expect(tags(await render(job({ jobKinds: ['APPRENTICESHIP'] })))).toEqual(['Ausbildung']);
    expect(tags(await render(job({ jobKinds: ['SELF_EMPLOYED'] })))).toEqual(['Selbstständig']);
    expect(
      tags(await render(job({ isNew: true, jobKinds: ['INTERNSHIP', 'WORKING_STUDENT'] }))),
    ).toEqual(['NEU', 'Praktikum', 'Werkstudent']);
  });

  it('marks temporary agency work with an explaining tooltip', async () => {
    const element = await render(job({ isTemporaryAgencyWork: true }));
    const badge = [...element.querySelectorAll('span')].find(
      (span) => span.textContent?.trim() === 'Zeitarbeit',
    );

    expect(badge?.title).toMatch(/^Arbeitnehmerüberlassung: .*Zeitarbeitsfirma/);
  });

  it('shows the reaction as the pressed button', async () => {
    const pressed = (element: HTMLElement) =>
      [...element.querySelectorAll('[aria-pressed="true"]')].map((button) => button.getAttribute('title'));

    expect(pressed(await render(job()))).toEqual([]);
    expect(pressed(await render(job({ reaction: 'HEARTED' })))).toEqual(['Merken']);
    expect(pressed(await render(job({ reaction: 'EXCLUDED' })))).toEqual(['Ausschließen']);
  });

  it('dims excluded jobs', async () => {
    expect((await render(job())).classList).not.toContain('dimmed');
    expect((await render(job({ reaction: 'EXCLUDED' }))).classList).toContain('dimmed');
  });

  it('dims offline jobs and shows the badge only when asked', async () => {
    const offline = job({ isOnline: false });

    const element = await render(offline);
    expect(element.classList).toContain('dimmed');
    expect(text(element)).not.toContain('Nicht mehr online');

    expect(text(await render(offline, true))).toContain('Nicht mehr online');
    expect(text(await render(job(), true))).not.toContain('Nicht mehr online');
  });
});
