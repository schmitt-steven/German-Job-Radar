import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { parseDescription } from './description-format';
import { DescriptionText } from './description-text';
import { Highlight, highlightText } from './text-highlight';

function render(text: string, highlight: Highlight | null = null): HTMLElement {
  const fixture = TestBed.createComponent(DescriptionText);
  fixture.componentRef.setInput(
    'blocks',
    highlightText('', parseDescription(text), highlight).blocks,
  );
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('DescriptionText', () => {
  it('renders headings, lists, bold text and links', () => {
    const element = render(
      '## Deine Aufgaben\n\n- Java\n- **Spring** Boot\n\nMehr unter [Karriere](https://example.test/jobs)',
    );
    expect(element.querySelector('h4.level-2')?.textContent?.trim()).toBe('Deine Aufgaben');
    expect([...element.querySelectorAll('li')].map((item) => item.textContent?.trim())).toEqual([
      'Java',
      'Spring Boot',
    ]);
    expect(element.querySelector('li strong')?.textContent).toBe('Spring');
    const link = element.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.test/jobs');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('adds no spaces around bold text and links', () => {
    const element = render('a**b**c');
    expect(element.querySelector('p')?.textContent).toBe('abc');
  });

  it('marks a sentence across bold text and links without changing the text', () => {
    const element = render('Du hast **5 Jahre** Erfahrung mit [Java](https://example.test).', {
      label: '5+ Jahre Erfahrung',
      tone: 'conflict',
      kind: 'sentence',
      text: '5 Jahre Erfahrung mit Java',
    });
    const marks = [...element.querySelectorAll('mark')];
    expect(marks.map((mark) => mark.textContent)).toEqual(['5 Jahre', ' Erfahrung mit ', 'Java']);
    expect(marks.map((mark) => mark.className)).toEqual([
      'conflict is-start',
      'conflict',
      'conflict is-end',
    ]);
    expect(element.querySelector('strong mark')).not.toBeNull();
    expect(element.querySelector('a mark')).not.toBeNull();
    expect(element.querySelector('p')?.textContent).toBe('Du hast 5 Jahre Erfahrung mit Java.');
  });

  it('marks a detected subheading without a size', () => {
    const element = render('DEINE AUFGABEN\n- Java');
    expect(element.querySelector('h4.subheading')?.textContent?.trim()).toBe('DEINE AUFGABEN');
  });
});
