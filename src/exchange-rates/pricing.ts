import { BadRequestException } from '@nestjs/common';
import { D, rateFor, roundMoney } from './money';

export function priceLine(
  product: any,
  variation: any,
  qty: number,
  target: string,
  rates: Record<string, string>,
  delivery: boolean,
) {
  if (!Number.isSafeInteger(qty) || qty < 1)
    throw new BadRequestException('Quantity must be a positive integer.');
  const source = product.price_currency || target;
  const rate = rateFor(source, target, rates);
  const raw = new D(variation?.price ?? product.unit_price);
  if (!raw.isFinite() || raw.lt(0))
    throw new BadRequestException('Invalid product price.');
  const sourceDiscount =
    product.discount_type === 'FLAT'
      ? new D(product.discount || 0)
      : product.discount_type === 'PERCENT'
        ? raw.mul(product.discount || 0).div(100)
        : new D(0);
  const sourceTax =
    product.tax_model !== 'EXCLUDE'
      ? new D(0)
      : product.tax_type === 'FLAT'
        ? new D(product.tax || 0)
        : product.tax_type === 'PERCENT'
          ? raw.mul(product.tax || 0).div(100)
          : new D(0);
  if (sourceDiscount.lt(0) || sourceDiscount.gt(raw) || sourceTax.lt(0))
    throw new BadRequestException('Invalid product discount or tax.');
  const price = roundMoney(raw.mul(rate), target);
  const discount = roundMoney(sourceDiscount.mul(rate), target);
  const tax = roundMoney(sourceTax.mul(rate), target);
  const shipping = roundMoney(
    delivery && !product.free_shipping ? product.shipping_cost || 0 : 0,
    target,
  );
  const processing = roundMoney(
    product.is_processing_fee ? product.processing_fee || 0 : 0,
    target,
  );
  if (new D(shipping).lt(0) || new D(processing).lt(0))
    throw new BadRequestException(
      'Invalid product shipping or processing fee.',
    );
  return {
    product_id: product.id,
    variation_id: variation?.id ?? null,
    qty,
    source_currency: source,
    source_unit_price: raw.toString(),
    source_subtotal: raw.mul(qty).toString(),
    rate,
    purchase_price: price,
    discount_amount: discount,
    tax_amount: tax,
    shipping_cost: shipping,
    is_shipping_multiply_qty: Boolean(product.is_multiply_qty),
    processing_fee: processing,
    subtotal: roundMoney(new D(price).mul(qty), target),
    discount: roundMoney(new D(discount).mul(qty), target),
    tax: roundMoney(new D(tax).mul(qty), target),
    shipping: roundMoney(
      new D(shipping).mul(product.is_multiply_qty ? qty : 1),
      target,
    ),
  };
}
