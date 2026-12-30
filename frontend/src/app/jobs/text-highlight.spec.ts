import { parseDescription } from './description-format';
import { Highlight, highlightText } from './text-highlight';

const sentence = (text: string): Highlight => ({
  label: 'Fakt',
  tone: 'neutral',
  kind: 'sentence',
  text,
});
const word = (text: string): Highlight => ({ label: text, tone: 'match', kind: 'word', text });

/** The marked texts of the title and the description. */
function marks(title: string, description: string, highlight: Highlight | null) {
  const { title: titleParts, blocks } = highlightText(
    title,
    parseDescription(description),
    highlight,
  );
  const spans = blocks.flatMap((block) =>
    block.kind === 'list' ? block.items.flat() : block.spans,
  );
  const marked = (parts: typeof titleParts) =>
    parts.filter((part) => part.mark).map((part) => part.text);
  return { title: marked(titleParts), text: spans.flatMap((span) => marked(span.parts)) };
}

describe('highlightText', () => {
  it('marks nothing without a highlight', () => {
    expect(marks('Java', 'Java', null)).toEqual({ title: [], text: [] });
  });

  it('keeps the whole text', () => {
    const { blocks } = highlightText(
      '',
      parseDescription('Wir nutzen Java täglich.'),
      word('Java'),
    );
    const [block] = blocks;

    expect(block.kind === 'paragraph' && block.spans[0].parts.map((part) => part.text)).toEqual([
      'Wir nutzen ',
      'Java',
      ' täglich.',
    ]);
  });

  describe('of a word', () => {
    it('marks every mention in the title and the text, whatever the case', () => {
      expect(marks('JAVA-Entwickler', '- Java\n- mit java und **Java**', word('Java'))).toEqual({
        title: ['JAVA'],
        text: ['Java', 'java', 'Java'],
      });
    });

    it.each([
      ['Java', 'JavaScript und Java', ['Java']],
      ['C', 'C++, C# und C', ['C']],
      ['C++', 'C++/Qt', ['C++']],
      ['.NET', 'C# .NET Core', ['.NET']],
      ['Spring Boot', 'Spring-Boot, Spring Boot und SpringBoot', ['Spring-Boot', 'Spring Boot']],
      ['Java', 'Java8 und Überjava', []],
    ])('marks %s in "%s" as whole words', (skill, text, expected) => {
      expect(marks('', text, word(skill)).text).toEqual(expected);
    });

    it('marks a phrase that is only partly bold', () => {
      expect(marks('', 'Mit **Spring** Boot', word('Spring Boot')).text).toEqual([
        'Spring',
        ' Boot',
      ]);
    });
  });

  describe('of a sentence', () => {
    it('marks it once', () => {
      expect(marks('', '- Homeoffice\n- Homeoffice', sentence('Homeoffice')).text).toEqual([
        'Homeoffice',
      ]);
    });

    it('marks the title if it is the sentence', () => {
      const title = 'Junior Entwickler (m/w/d)';

      expect(marks(title, 'Wir suchen dich.', sentence(title))).toEqual({
        title: [title],
        text: [],
      });
    });

    it('leaves the title alone if it only contains the sentence', () => {
      expect(marks('Koch, Homeoffice', '- Homeoffice', sentence('Homeoffice'))).toEqual({
        title: [],
        text: ['Homeoffice'],
      });
    });

    it.each(['… drei Jahre Erfahrung', 'drei Jahre Erfahrung …', '… drei Jahre Erfahrung …'])(
      'finds the cut sentence "%s"',
      (evidence) => {
        const text = 'Du bringst drei Jahre Erfahrung in der Küche mit.';

        expect(marks('', text, sentence(evidence)).text).toEqual(['drei Jahre Erfahrung']);
      },
    );

    it('finds a sentence that the text breaks into two lines', () => {
      const text = 'Du hast mindestens drei Jahre\nErfahrung in der Küche.';

      expect(marks('', text, sentence('drei Jahre Erfahrung')).text).toEqual([
        'drei Jahre\nErfahrung',
      ]);
    });

    it('says when it is not in the text', () => {
      const blocks = parseDescription('Wir suchen dich.');

      expect(highlightText('Koch', blocks, sentence('Homeoffice')).isFound).toBe(false);
      expect(highlightText('Koch', blocks, sentence('')).isFound).toBe(false);
      expect(highlightText('Koch', blocks, sentence('Wir suchen dich.')).isFound).toBe(true);
    });
  });
});
