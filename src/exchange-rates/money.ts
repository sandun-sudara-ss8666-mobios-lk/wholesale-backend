import { BadRequestException } from '@nestjs/common';
import Decimal from 'decimal.js';

export const D = Decimal.clone({
  precision: 36,
  rounding: Decimal.ROUND_HALF_UP,
});
export const currencyCodes: string[] = (
  Intl as typeof Intl & { supportedValuesOf(key: string): string[] }
).supportedValuesOf('currency');
export function currency(code: string): string {
  if (!currencyCodes.includes(code))
    throw new BadRequestException(
      `Unsupported currency code "${String(code).slice(0, 12)}". Select a supported currency code.`,
    );
  return code;
}
export function roundMoney(amount: Decimal.Value, code: string): string {
  currency(code);
  const digits = new Intl.NumberFormat('en', {
    style: 'currency',
    currency: code,
  }).resolvedOptions().maximumFractionDigits;
  return new D(amount).toFixed(digits, Decimal.ROUND_HALF_UP);
}
export function rateFor(
  source: string,
  target: string,
  rates: Record<string, string>,
): string {
  currency(source);
  currency(target);
  if (source === target) return '1';
  if (!rates[source] || !rates[target])
    throw new BadRequestException(
      `No saved exchange rate for ${source} → ${target}. Contact the shop.`,
    );
  return new D(rates[source]).div(rates[target]).toString();
}
export function convertMoney(
  amount: Decimal.Value,
  source: string,
  target: string,
  rates: Record<string, string>,
): string {
  return roundMoney(new D(amount).mul(rateFor(source, target, rates)), target);
}

export function allocateMoney(
  amount: string,
  weights: string[],
  code: string,
): string[] {
  const total = weights.reduce((sum, weight) => sum.add(weight), new D(0));
  if (!weights.length || total.eq(0))
    return weights.map(() => roundMoney(0, code));
  const digits = new Intl.NumberFormat('en', {
    style: 'currency',
    currency: code,
  }).resolvedOptions().maximumFractionDigits;
  const factor = new D(10).pow(digits);
  const units = new D(roundMoney(amount, code)).mul(factor);
  const parts = weights.map((weight) => units.mul(weight).div(total).floor());
  let remaining = units
    .minus(parts.reduce((sum, part) => sum.add(part), new D(0)))
    .toNumber();
  for (let i = 0; remaining > 0; i++, remaining--)
    parts[i % parts.length] = parts[i % parts.length].add(1);
  return parts.map((part) => roundMoney(part.div(factor), code));
}
