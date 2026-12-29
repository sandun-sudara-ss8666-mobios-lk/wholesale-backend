import { BadRequestException } from '@nestjs/common';

export const SEGMENTS = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'] as const;
export type Segment = (typeof SEGMENTS)[number];
export type Period = 'LAST_30_DAYS' | 'ALL_TIME';

export type SegmentRule = {
  segment: Segment;
  frequencyMin: number | null;
  frequencyMax: number | null;
  frequencyPeriod: Period;
  spendMin: number | null;
  spendPeriod: Period;
};

export const DEFAULT_RULES: SegmentRule[] = [
  { segment: 'BRONZE', frequencyMin: 1, frequencyMax: 2, frequencyPeriod: 'LAST_30_DAYS', spendMin: null, spendPeriod: 'LAST_30_DAYS' },
  { segment: 'SILVER', frequencyMin: 3, frequencyMax: 5, frequencyPeriod: 'LAST_30_DAYS', spendMin: null, spendPeriod: 'LAST_30_DAYS' },
  { segment: 'GOLD', frequencyMin: 6, frequencyMax: 10, frequencyPeriod: 'LAST_30_DAYS', spendMin: null, spendPeriod: 'LAST_30_DAYS' },
  { segment: 'PLATINUM', frequencyMin: 10, frequencyMax: null, frequencyPeriod: 'LAST_30_DAYS', spendMin: null, spendPeriod: 'LAST_30_DAYS' },
];

export type SegmentMetrics = {
  last30Count: number;
  last30Spend: number;
  monthCount: number;
  allCount: number;
  monthSpend: number;
  allSpend: number;
};

export function matchingSegment(metrics: SegmentMetrics, rules: SegmentRule[]): Segment | 'UNSEGMENTED' {
  for (const segment of [...SEGMENTS].reverse()) {
    const rule = rules.find((item) => item.segment === segment);
    if (!rule) continue;
    const count = rule.frequencyPeriod === 'LAST_30_DAYS' ? metrics.last30Count : metrics.allCount;
    const spend = rule.spendPeriod === 'LAST_30_DAYS' ? metrics.last30Spend : metrics.allSpend;
    if (rule.frequencyMin !== null && count < rule.frequencyMin) continue;
    if (rule.frequencyMax !== null && count > rule.frequencyMax) continue;
    if (rule.spendMin !== null && spend < rule.spendMin) continue;
    return segment;
  }
  return 'UNSEGMENTED';
}

export function validateRules(input: unknown): SegmentRule[] {
  if (!Array.isArray(input) || input.length !== 4) {
    throw new BadRequestException('Provide exactly four segment rules');
  }
  const validNumber = (value: unknown, whole: boolean) =>
    value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 &&
      (whole ? Number.isSafeInteger(value) && value <= 2147483647
        : value <= 9999999999999.99 && Number(value.toFixed(2)) === value));
  const rules = input as SegmentRule[];
  if (new Set(rules.map((rule) => rule?.segment)).size !== 4 ||
    rules.some((rule) =>
      !SEGMENTS.includes(rule?.segment) ||
      !['LAST_30_DAYS', 'ALL_TIME'].includes(rule?.frequencyPeriod) ||
      !['LAST_30_DAYS', 'ALL_TIME'].includes(rule?.spendPeriod) ||
      !validNumber(rule?.frequencyMin, true) ||
      !validNumber(rule?.frequencyMax, true) ||
      !validNumber(rule?.spendMin, false) ||
      (rule.frequencyMin === null && rule.frequencyMax === null && rule.spendMin === null) ||
      (rule.frequencyMin !== null && rule.frequencyMax !== null && rule.frequencyMin > rule.frequencyMax),
    )) {
    throw new BadRequestException('Invalid segment criteria');
  }
  return SEGMENTS.map((segment) => {
    const rule = rules.find((item) => item.segment === segment);
    return {
      segment,
      frequencyMin: rule.frequencyMin,
      frequencyMax: rule.frequencyMax,
      frequencyPeriod: rule.frequencyPeriod,
      spendMin: rule.spendMin,
      spendPeriod: rule.spendPeriod,
    };
  });
}
