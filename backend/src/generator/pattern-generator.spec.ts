import { generatePattern } from './pattern-generator';

describe('digit patterns', () => {
  it.each([1, 6, 100])('generates %i digits', (length) => {
    const result = generatePattern(`{digits:${length}}`);

    expect(result).toMatch(new RegExp(`^\\d{${length}}$`));
  });

  it.each([0, 101])('rejects digit length %i', (length) => {
    expect(() => generatePattern(`{digits:${length}}`)).toThrow(
      'Invalid digits length.',
    );
  });
});

describe('letter patterns', () => {
  it.each([1, 6, 100])('generates %i uppercase letters', (length) => {
    const result = generatePattern(`{letters:${length}}`);

    expect(result).toMatch(new RegExp(`^[A-Z]{${length}}$`));
  });

  it.each([0, 101])('rejects letter length %i', (length) => {
    expect(() => generatePattern(`{letters:${length}}`)).toThrow(
      'Invalid letters length.',
    );
  });
});

describe('choice patterns', () => {
  it('selects an option and trims whitespace', () => {
    const result = generatePattern('{choice: Active | Inactive }');

    expect(['Active', 'Inactive']).toContain(result);
  });

  it.each(['{choice:Active}', '{choice:Active|}', '{choice:Active|   }'])(
    'rejects invalid choice %s',
    (pattern) => {
      expect(() => generatePattern(pattern)).toThrow('Invalid pattern choice.');
    },
  );
});

describe('combined and unsupported patterns', () => {
  it('preserves literal text', () => {
    expect(generatePattern('ORDER')).toBe('ORDER');
  });

  it('supports multiple token types', () => {
    expect(generatePattern('USR-{letters:3}-{digits:4}-{choice:A|B}')).toMatch(
      /^USR-[A-Z]{3}-\d{4}-[AB]$/,
    );
  });

  it('supports repeated tokens', () => {
    expect(generatePattern('{digits:2}-{digits:3}')).toMatch(/^\d{2}-\d{3}$/);
  });

  it.each([
    '{unknown:5}',
    '{digits:-1}',
    '{letters:1.5}',
    '{choice:}',
    '{digits:5',
  ])('rejects unsupported pattern %s', (pattern) => {
    expect(() => generatePattern(pattern)).toThrow(
      'Invalid or unsupported pattern.',
    );
  });
});
