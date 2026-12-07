import {
  validateFieldNames,
  validateNumberRanges,
  validateChoiceOptions,
  validateDateRanges,
  validatePatterns,
} from './custom-validator';

describe('validateFieldNames', () => {
  it('allows unique field names', () => {
    expect(() =>
      validateFieldNames([{ name: 'id' }, { name: 'email' }]),
    ).not.toThrow();
  });

  it.each(['email', 'EMAIL', ' email '])(
    'rejects duplicate field name: "%s"',
    (name) => {
      expect(() => validateFieldNames([{ name: 'email' }, { name }])).toThrow(
        'Field names must be unique.',
      );
    },
  );
});

describe('validateNumberRanges', () => {
  it.each([
    [1, 100],
    [7, 7],
    [-10, 10],
  ])('allows range %s to %s', (min, max) => {
    expect(() =>
      validateNumberRanges([{ type: 'number', min, max }]),
    ).not.toThrow();
  });

  it.each([
    [100, 1],
    [1.5, 100],
    [1, 100.5],
    [1, Number.MAX_SAFE_INTEGER + 1],
  ])('rejects range %s to %s', (min, max) => {
    expect(() => validateNumberRanges([{ type: 'number', min, max }])).toThrow(
      'Invalid number range.',
    );
  });

  it('allows default number ranges', () => {
    expect(() => validateNumberRanges([{ type: 'number' }])).not.toThrow();
  });
});

describe('validateChoiceOptions', () => {
  it('allows valid choice options', () => {
    expect(() =>
      validateChoiceOptions([
        { type: 'choice', options: ['Active', 'Inactive'] },
      ]),
    ).not.toThrow();
  });

  it.each([undefined, [], [''], ['   '], ['Active', '']])(
    'rejects invalid choice options: %j',
    (options) => {
      expect(() =>
        validateChoiceOptions([{ type: 'choice', options }]),
      ).toThrow('Invalid choice options.');
    },
  );
});

describe('validateDateRanges', () => {
  it.each([
    ['2024-01-01', '2024-12-31'],
    ['2024-01-01', '2024-01-01'],
    ['2024-02-29', '2024-03-01'],
  ])('allows date range %s to %s', (startDate, endDate) => {
    expect(() =>
      validateDateRanges([{ type: 'date', startDate, endDate }]),
    ).not.toThrow();
  });

  it.each([
    [undefined, '2024-12-31'],
    ['2024-01-01', undefined],
    ['invalid', '2024-12-31'],
    ['2024-01-01', 'invalid'],
    ['2024-12-31', '2024-01-01'],
  ])('rejects date range %s to %s', (startDate, endDate) => {
    expect(() =>
      validateDateRanges([{ type: 'date', startDate, endDate }]),
    ).toThrow('Invalid date range.');
  });
});

describe('validatePatterns', () => {
  it('allows a non-empty pattern', () => {
    expect(() =>
      validatePatterns([{ type: 'pattern', pattern: 'ORD-{digits:6}' }]),
    ).not.toThrow();
  });

  it.each([undefined, '', '   '])('rejects invalid pattern: %j', (pattern) => {
    expect(() => validatePatterns([{ type: 'pattern', pattern }])).toThrow(
      'Invalid pattern.',
    );
  });
});

it('rejects numeric-only field names', () => {
  expect(() => validateFieldNames([{ name: '2024' }])).toThrow(
    'Field names must not contain only digits.',
  );
});

it('allows field names containing letters and digits', () => {
  expect(() => validateFieldNames([{ name: 'player1' }])).not.toThrow();
});
