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
  ]);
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
