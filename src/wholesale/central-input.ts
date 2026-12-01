import { BadRequestException } from '@nestjs/common';

interface Prices {
  wholesale?: number;
  retail?: number;
  stock?: number;
}
interface Variant extends Prices {
  id?: number;
  variation?: string;
  sku?: string;
  image?: string;
}
interface CentralInput extends Prices {
  replaceVariants?: boolean;
  attributeValues?: { attributeId: number; values: string[] }[];
  relations?: Record<string, number | null>;
  specifications?: { name: string; value: string }[];
  productFields?: Record<string, string | number | boolean>;
  categoryId?: number;
  title?: string;
  description?: string;
  images?: string[];
  variants?: Variant[];
  currency?: 'LKR';
}

function invalid(field: string): never {
  throw new BadRequestException('Invalid ' + field);
}

function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    !Object.keys(value).length ||
    Object.keys(value).some((key) => !keys.includes(key))
  )
    invalid('catalog fields');
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number, required = false) {
  if (
    typeof value !== 'string' ||
    Buffer.byteLength(value) > max ||
    (required && !value.trim())
  )
    invalid('text');
}

export function checkPrices(wholesale: number, retail: number) {
  if (retail < wholesale) invalid('retail price below wholesale price');
}

function prices(row: Record<string, unknown>, create: boolean) {
  for (const key of ['wholesale', 'retail']) {
    const value = row[key];
    if (!create && value === undefined) continue;
    if (
      typeof value !== 'number' ||
      !/^\d{1,12}(\.\d{1,2})?$/.test(String(value))
    )
      invalid(key);
  }
  if (create || row.stock !== undefined) {
    if (
      !Number.isInteger(row.stock) ||
      Number(row.stock) < 0 ||
      Number(row.stock) > 2147483647
    )
      invalid('stock');
  }
  if (row.wholesale !== undefined && row.retail !== undefined)
    checkPrices(Number(row.wholesale), Number(row.retail));
}

export function centralInput(value: unknown, create: boolean): CentralInput {
  const common = ['stock', 'wholesale', 'retail'];
  const row = object(value, [
    ...common,
    'title',
    'description',
    'images',
    'variants',
    'currency',
    'categoryId',
    'productFields',
    'relations',
    'specifications',
    'replaceVariants',
    'attributeValues',
  ]);
  if (row.replaceVariants !== undefined && (typeof row.replaceVariants !== 'boolean' || !Array.isArray(row.variants)))
    invalid('variant replacement');
  if (row.attributeValues !== undefined) {
    if (!Array.isArray(row.attributeValues) || row.attributeValues.length > 100) invalid('attributes');
    for (const entry of row.attributeValues) {
      const attribute = object(entry, ['attributeId', 'values']);
      if (!Number.isSafeInteger(attribute.attributeId) || Number(attribute.attributeId) < 1 ||
          !Array.isArray(attribute.values) || attribute.values.length > 200) invalid('attribute values');
      attribute.values.forEach(value => text(value, 255, true));
    }
  }
  if (row.relations !== undefined) {
    const values = object(row.relations, ['brand', 'product_type', 'sub_category', 'sub_sub_category', 'sub_sub_sub_category']);
    for (const value of Object.values(values)) {
      if (value !== null && (!Number.isSafeInteger(value) || Number(value) < 1)) invalid('product relation');
    }
  }
  if (row.specifications !== undefined) {
    if (!Array.isArray(row.specifications) || row.specifications.length > 200) invalid('specifications');
    for (const entry of row.specifications) {
      const spec = object(entry, ['name', 'value']);
      text(spec.name, 255, true);
      text(spec.value, 65535);
    }
  }
  if (row.productFields !== undefined) {
    const fields = object(row.productFields, [
      'short_description', 'sku', 'unit', 'video_url', 'video_provider',
      'minimum_order_qty', 'tax', 'tax_type', 'tax_model', 'discount',
      'discount_type', 'shipping_cost', 'shipping_days', 'is_multiply_qty',
      'free_shipping', 'is_shipping_available', 'is_pickup_available',
      'is_processing_fee', 'processing_fee',
      'is_buy_enabled', 'is_show_stock', 'is_featured', 'is_stock_clearance',
      'is_new_product', 'badge_label', 'status', 'search_tag',
    ]);
    for (const value of Object.values(fields)) {
      if (!['string', 'number', 'boolean'].includes(typeof value) ||
          (typeof value === 'number' && !Number.isFinite(value))) invalid('product field');
    }
  }
  if (
    row.categoryId !== undefined &&
    (!Number.isSafeInteger(row.categoryId) || Number(row.categoryId) < 1)
  )
    invalid('categoryId');
  prices(row, create);
  if (row.currency !== undefined && row.currency !== 'LKR') invalid('currency');
  if (create || row.title !== undefined) text(row.title, 200, true);
  if (row.description !== undefined) text(row.description, 65535);
  if (row.images !== undefined) {
    if (!Array.isArray(row.images)) invalid('images');
    row.images.forEach((image) => text(image, 255, true));
  }
  if (row.variants !== undefined) {
    if (!Array.isArray(row.variants)) invalid('variants');
    const ids = new Set<number>();
    for (const item of row.variants) {
      const v = object(item, [...common, 'variation', 'id', 'sku', 'image']);
      if (v.id !== undefined) {
        if (
          create ||
          !Number.isInteger(v.id) ||
          Number(v.id) < 1 ||
          ids.has(Number(v.id))
        )
          invalid('variant id');
        ids.add(Number(v.id));
      }
      const adding = v.id === undefined;
      prices(v, adding);
      if (adding || v.variation !== undefined) text(v.variation, 255, true);
      if (v.sku !== undefined) text(v.sku, 150);
      if (v.image !== undefined) text(v.image, 255);
    }
  }
  return row as CentralInput;
}
