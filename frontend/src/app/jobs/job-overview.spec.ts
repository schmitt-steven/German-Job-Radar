import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JobOverview } from './job-overview';
import { OverviewChip, OverviewGroup } from './overview-groups';

function skillChip(label: string): OverviewChip {
  return {
    label,
    icon: null,
    tooltip: 'Im Text zeigen',
    note: null,
    highlight: { label, tone: 'match', kind: 'word', text: label },
  };
}

function skills(count: number): OverviewGroup {
  const chips = Array.from({ length: count }, (_, index) => skillChip(`Skill ${index + 1}`));
  return { tone: 'match', name: 'Deine Skills im Text', chips };
}

const FIELD_FACT: OverviewChip = {
  label: 'Teilzeit möglich',
  icon: 'time',
  tooltip: 'Angabe von Arbeitsagentur',
  note: 'Angabe von Arbeitsagentur',
  highlight: null,
};

describe('JobOverview', () => {
  let fixture: ComponentFixture<JobOverview>;
  let element: HTMLElement;

  async function render(...groups: OverviewGroup[]): Promise<void> {
    fixture = TestBed.createComponent(JobOverview);
    element = fixture.nativeElement as HTMLElement;
    document.body.append(element);
    fixture.componentRef.setInput('groups', groups);
    await fixture.whenStable();
  }

  afterEach(() => element.remove());

  const picked = () => fixture.componentInstance.highlight()?.label ?? null;
  const more = () => element.querySelector<HTMLButtonElement>('.more')!;
  const popover = () => element.querySelector('.popover');
  const labels = (selector: string) =>
    [...element.querySelectorAll(selector)].map((chip) => chip.textContent?.trim());

  async function click(button: HTMLElement): Promise<void> {
    button.click();
    await fixture.whenStable();
  }

  async function press(key: string): Promise<void> {
    document.dispatchEvent(new KeyboardEvent('keydown', { key }));
    await fixture.whenStable();
  }

  it('shows each group with its name and count', async () => {
    await render(skills(3), { tone: 'neutral', name: 'Eckdaten', chips: [FIELD_FACT] });

    expect(labels('h4')).toEqual(['Deine Skills im Text', 'Eckdaten']);
    expect(labels('.count')).toEqual(['3', '1']);
    expect(element.querySelectorAll('.neutral app-icon')).toHaveLength(1);
  });

  it('makes only chips with something to show buttons', async () => {
    await render(skills(1), { tone: 'neutral', name: 'Eckdaten', chips: [FIELD_FACT] });

    expect(element.querySelector('.match button.chip')?.getAttribute('title')).toBe(
      'Im Text zeigen',
    );
    expect(element.querySelector('.neutral button')).toBeNull();
    expect(element.querySelector('.neutral .chip')?.getAttribute('title')).toBe(
      'Angabe von Arbeitsagentur',
    );
  });

  it('highlights one chip at a time and clears it with a second click', async () => {
    await render(skills(2));
    const [first, second] = element.querySelectorAll<HTMLButtonElement>('.chip');

    await click(first);
    expect(picked()).toBe('Skill 1');
    expect(first.getAttribute('aria-pressed')).toBe('true');

    await click(second);
    expect(picked()).toBe('Skill 2');
    expect(first.getAttribute('aria-pressed')).toBe('false');

    await click(second);
    expect(picked()).toBeNull();
  });

  it('shows ten chips without "+n"', async () => {
    await render(skills(10));

    expect(element.querySelectorAll('.chip')).toHaveLength(10);
    expect(more()).toBeNull();
  });

  it('shows nine of eleven chips and "+2", with the full count', async () => {
    await render(skills(11));

    expect(element.querySelectorAll('.chip')).toHaveLength(10);
    expect(more().textContent?.trim()).toBe('+2');
    expect(more().getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('.count')?.textContent).toBe('11');
  });

  it('opens the rest on click', async () => {
    await render(skills(11));

    await click(more());

    expect(more().getAttribute('aria-expanded')).toBe('true');
    expect(labels('.popover .chip')).toEqual(['Skill 10', 'Skill 11']);
  });

  it('opens the rest while the pointer is on it', async () => {
    await render(skills(11));
    const rest = element.querySelector('.rest')!;

    rest.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();
    expect(popover()).not.toBeNull();

    rest.dispatchEvent(new MouseEvent('mouseleave'));
    await fixture.whenStable();
    expect(popover()).toBeNull();
  });

  it('closes the rest once the focus moves on', async () => {
    await render(skills(11));
    more().focus();
    await click(more());

    element.querySelector<HTMLButtonElement>('.popover .chip')!.focus();
    await fixture.whenStable();
    expect(popover()).not.toBeNull();

    element.querySelector<HTMLButtonElement>('.chip')!.focus();
    await fixture.whenStable();
    expect(popover()).toBeNull();
  });

  it('closes the rest and names the chip picked from it', async () => {
    await render(skills(11));
    await click(more());

    await click(element.querySelector<HTMLButtonElement>('.popover .chip')!);

    expect(picked()).toBe('Skill 10');
    expect(popover()).toBeNull();
    expect(more().textContent?.trim()).toBe('+2 · Skill 10');
    expect(more().getAttribute('aria-label')).toBe('2 weitere anzeigen, Skill 10 ausgewählt');
    expect(document.activeElement).toBe(more());
  });

  it('closes the rest with Esc first, then clears the highlight', async () => {
    await render(skills(11));
    await click(element.querySelector<HTMLButtonElement>('.chip')!);
    await click(more());
    element.querySelector<HTMLButtonElement>('.popover .chip')!.focus();

    await press('Escape');
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(more());
    expect(picked()).toBe('Skill 1');

    await press('Escape');
    expect(picked()).toBeNull();
  });
});
