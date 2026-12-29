import { DEFAULT_RULES, matchingSegment, validateRules } from './segment-rules';

describe('customer segmentation rules', () => {
  it('uses the highest matching 30-day tier and leaves zero orders unsegmented', () => {
    const metrics = (last30Count: number) => ({ last30Count, allCount: last30Count, last30Spend: 0, monthCount: 0, monthSpend: 0, allSpend: 0 });
    expect(matchingSegment(metrics(0), DEFAULT_RULES)).toBe('UNSEGMENTED');
    expect(matchingSegment(metrics(1), DEFAULT_RULES)).toBe('BRONZE');
    expect(matchingSegment(metrics(5), DEFAULT_RULES)).toBe('SILVER');
    expect(matchingSegment(metrics(10), DEFAULT_RULES)).toBe('PLATINUM');
  });

  it('requires both enabled criteria and evaluates their periods independently', () => {
    const rules = validateRules(DEFAULT_RULES.map((rule) => rule.segment === 'GOLD'
      ? { ...rule, frequencyMin: 2, frequencyMax: null, spendMin: 15000, spendPeriod: 'ALL_TIME' }
      : rule));
    expect(matchingSegment({ last30Count: 2, allCount: 12, last30Spend: 100, monthCount: 0, monthSpend: 0, allSpend: 15000 }, rules)).toBe('GOLD');
    expect(matchingSegment({ last30Count: 1, allCount: 12, last30Spend: 100, monthCount: 0, monthSpend: 0, allSpend: 15000 }, rules)).toBe('BRONZE');
  });

  it('uses 30-day spend rather than calendar-month spend', () => {
    const rules = validateRules(DEFAULT_RULES.map((rule) => rule.segment === 'GOLD'
      ? { ...rule, frequencyMin: null, frequencyMax: null, spendMin: 500 }
      : rule));
    expect(matchingSegment({ last30Count: 2, allCount: 2, last30Spend: 500, monthCount: 0, monthSpend: 0, allSpend: 500 }, rules)).toBe('GOLD');
  });

  it('rejects missing, malformed, or empty rules', () => {
    expect(() => validateRules(DEFAULT_RULES.slice(1))).toThrow();
    expect(() => validateRules(DEFAULT_RULES.map((rule) => ({ ...rule, frequencyMin: null, frequencyMax: null, spendMin: null })))).toThrow();
    expect(() => validateRules(DEFAULT_RULES.map((rule) => ({ ...rule, frequencyMin: -1 })))).toThrow();
    expect(() => validateRules(DEFAULT_RULES.map((rule) => ({ ...rule, spendMin: 0.29 })))).not.toThrow();
    expect(() => validateRules(DEFAULT_RULES.map((rule) => ({ ...rule, spendMin: 0.291 })))).toThrow();
  });
});
