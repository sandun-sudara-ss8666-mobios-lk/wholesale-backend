import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { mergeMap } from 'rxjs/operators';
import { ExchangeRatesService } from './exchange-rates.service';
import { convertMoney, currency } from './money';

// Only current customer catalog/cart responses opt in. Never adapt historical order data.
@Injectable()
export class StorefrontPricingInterceptor implements NestInterceptor {
  constructor(private readonly rates: ExchangeRatesService) {}
  intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest();
    const target = req.headers['x-storefront-currency'];
    const path = req.path.replace(/^\/api\/v1\//, '');
    if (
      !target ||
      !/^(product\/|cart\/|wish-list\/|search-data\/|quotation-cart\/|quotation-requests\/)/.test(
        path,
      )
    )
      return next.handle();
    currency(target);
    return next.handle().pipe(
      mergeMap(async (response) => {
        const { rates } = await this.rates.snapshot();
        return adaptCatalogPrices(response, target, rates);
      }),
    );
  }
}

export function adaptCatalogPrices(
  value: any,
  target: string,
  rates: Record<string, string>,
  inheritedSource?: string,
): any {
  if (Array.isArray(value))
    return value.map((row) =>
      adaptCatalogPrices(row, target, rates, inheritedSource),
    );
  if (!value || typeof value !== 'object' || value instanceof Date)
    return value;
  const isProduct =
    Object.prototype.hasOwnProperty.call(value, 'unit_price') &&
    Object.prototype.hasOwnProperty.call(value, 'price_currency');
  const source =
    value.price_currency ||
    value.product?.price_currency ||
    inheritedSource ||
    target;
  const context =
    isProduct || value.product?.unit_price !== undefined
      ? source
      : inheritedSource;
  const result = Object.fromEntries(
    Object.entries(value).map(([key, row]) => [
      key,
      adaptCatalogPrices(row, target, rates, context),
    ]),
  );
  if (isProduct) {
    result.source_pricing = {
      currency: source,
      amount: String(value.unit_price),
      discount: String(value.discount || 0),
      discount_type: value.discount_type,
    };
    result.unit_price = Number(
      convertMoney(value.unit_price, source, target, rates),
    );
    if (value.discount_type === 'FLAT')
      result.discount = Number(
        convertMoney(value.discount || 0, source, target, rates),
      );
    if (value.tax_type === 'FLAT')
      result.tax = Number(convertMoney(value.tax || 0, source, target, rates));
  } else if (
    inheritedSource &&
    Object.prototype.hasOwnProperty.call(value, 'price') &&
    value.variation !== undefined
  ) {
    result.source_pricing = { currency: source, amount: String(value.price) };
    result.price = Number(convertMoney(value.price, source, target, rates));
  }
  return result;
}
