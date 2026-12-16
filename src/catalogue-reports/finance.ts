// All amounts in a settlement group use the order currency.
export const money = (v: number) =>
  Math.round((v + Number.EPSILON) * 100) / 100;
export function position(
  status: string,
  billed: number,
  charge: number,
  amounts: any = {},
  held = false,
) {
  const collected = Number(amounts.collected || 0),
    refund = Number(amounts.refunded || 0);
  const logistics = money(
    Number(amounts.outbound_fee || 0) + Number(amounts.return_fee || 0),
  );
  const delivered = ['DELIVERED', 'HAND_OVER'].includes(status);
  const realized = [
    'DELIVERED',
    'HAND_OVER',
    'RETURNED',
    'FAILED_TO_DELIVER',
  ].includes(status);
  const store = delivered ? charge : 0;
  const earning =
    delivered && amounts.collected == null
      ? 0
      : realized
        ? money(collected - refund - store - logistics)
        : 0;
  const remitted =
    amounts.remitted != null &&
    money(Number(amounts.remitted) + Number(amounts.fee_offset || 0)) >=
      collected;
  const bucket = !realized
    ? status === 'CANCELED'
      ? 'Cancelled'
      : 'Estimated'
    : status === 'RETURNED' && refund < collected
      ? 'Awaiting refund'
      : earning < 0
        ? 'Return / failure deduction'
        : held
          ? 'On hold'
          : !remitted
            ? 'Awaiting remittance'
            : 'Available';
  return {
    collected,
    refund,
    store,
    logistics,
    earning,
    bucket,
    available: ['Available', 'Return / failure deduction'].includes(bucket)
      ? earning
      : 0,
    held: ['On hold', 'Awaiting refund'].includes(bucket) ? earning : 0,
    awaiting: bucket === 'Awaiting remittance' ? earning : 0,
    estimated: bucket === 'Estimated' ? money(billed - charge - logistics) : 0,
  };
}
