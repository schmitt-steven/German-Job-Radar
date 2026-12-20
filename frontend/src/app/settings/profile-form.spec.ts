import { firstProblem, formatMonth, parseMonth, stationGroup, toStation } from './profile-form';

describe('profile form', () => {
  it.each([
    ['03/2022', '2022-03'],
    ['3/2022', '2022-03'],
    ['03.2022', '2022-03'],
    [' 12/1999 ', '1999-12'],
  ])('reads "%s" as %s', (text, date) => {
    expect(parseMonth(text)).toBe(date);
  });

  it.each(['', '2022-03', '13/2022', '00/2022', '03/22', 'März 2022'])(
    'reads nothing from "%s"',
    (text) => {
      expect(parseMonth(text)).toBeNull();
    },
  );

  it('writes a date as MM/JJJJ and no date as empty', () => {
    expect(formatMonth('2022-03')).toBe('03/2022');
    expect(formatMonth(null)).toBe('');
  });

  it('turns a station row back into a station, trimmed, with empty fields as null', () => {
    const row = stationGroup(null);
    row.setValue({
      employer: ' Beispiel AG ',
      role: 'Entwickler',
      startDate: '3/2022',
      endDate: ' ',
      description: '  ',
    });

    expect(toStation(row.value)).toEqual({
      employer: 'Beispiel AG',
      role: 'Entwickler',
      startDate: '2022-03',
      endDate: null,
      description: null,
    });
  });

  it('round-trips a loaded station', () => {
    const station = {
      employer: 'Beispiel AG',
      role: 'Entwickler',
      startDate: '2020-01',
      endDate: '2022-02',
      description: 'Java',
    };

    expect(toStation(stationGroup(station).value)).toEqual(station);
  });

  it('names the first missing field of a new station as incomplete', () => {
    expect(firstProblem(stationGroup(null))).toEqual({
      kind: 'incomplete',
      reason: 'Bei einer Station fehlt der Arbeitgeber.',
    });
  });

  it.each([
    ['03/2022', '02/2022', 'Eine Station darf nicht enden, bevor sie beginnt.'],
    ['12/1949', '', 'Die Daten einer Station müssen zwischen 1950 und dem aktuellen Jahr liegen.'],
    [
      '01/2020',
      `01/${new Date().getFullYear() + 1}`,
      'Die Daten einer Station müssen zwischen 1950 und dem aktuellen Jahr liegen.',
    ],
    ['2022-03', '', 'Bitte das Datum als MM/JJJJ eingeben, z. B. 03/2022.'],
  ])('rejects the dates %s to "%s"', (startDate, endDate, reason) => {
    const row = stationGroup(null);
    row.setValue({ employer: 'A', role: 'B', startDate, endDate, description: '' });

    expect(firstProblem(row)).toEqual({ kind: 'invalid', reason });
  });

  it('accepts a station that ends in its start month, or in December of this year', () => {
    const year = new Date().getFullYear();
    const row = stationGroup(null);
    row.setValue({
      employer: 'A',
      role: 'B',
      startDate: '03/2022',
      endDate: '03/2022',
      description: '',
    });
    expect(firstProblem(row)).toBeNull();

    row.controls.endDate.setValue(`12/${year}`);
    expect(firstProblem(row)).toBeNull();
  });
});
