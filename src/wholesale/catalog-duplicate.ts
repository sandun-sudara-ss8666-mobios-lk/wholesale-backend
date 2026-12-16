import { CatalogProduct } from './catalog.entity';

function normalizeSpecs(specs: any): Array<{ k: string; v: string }> {
  if (!Array.isArray(specs)) return [];
  return specs
    .map((s) => ({
      k: String(s?.specification ?? s?.name ?? s?.key ?? '').trim().toLowerCase(),
      v: String(s?.details ?? s?.value ?? '').trim().toLowerCase(),
    }))
    .filter((s) => s.k && s.v)
    .sort((a, b) => a.k.localeCompare(b.k) || a.v.localeCompare(b.v));
}

function normalizeDetails(details: any): Record<string, any> | null {
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    return null;
  }
  const discountType = String(details.DiscountType || 'NONE').trim().toUpperCase();
  const freeShipping = Boolean(details.freeShipping);
  const processingFeeEnabled = Boolean(details.processingFeeEnabled);
  const newBadge = String(details.NewProductBadge || 'N').trim().toUpperCase();

  return {
    subCategoryId: details.subCategory?.value != null ? String(details.subCategory.value) : '',
    subSubCategoryId: details.subSubCategory?.value != null ? String(details.subSubCategory.value) : '',
    subSubSubCategoryId: details.subSubSubCategory?.value != null ? String(details.subSubSubCategory.value) : '',
    brandId: details.brand?.value != null ? String(details.brand.value) : '',
    sku: String(details.productSKU || '').trim().toLowerCase(),
    unit: String(details.unit || '').trim().toLowerCase(),
    searchtags: (Array.isArray(details.searchtags) ? details.searchtags : [])
      .map((t) => String(t).trim().toLowerCase())
      .filter(Boolean)
      .sort(),
    priceCurrency: String(details.price_currency || '').trim().toUpperCase(),
    comparePrice: String(details.comparePrice || '').trim(),
    minimumOrderQty: Number(details.MinimumOrderQty || 1),
    discountType,
    discountAmount: discountType !== 'NONE' ? Number(details.DiscountAmount || 0) : 0,
    taxCalculation: String(details.TaxCalculation || 'INCLUDE').trim().toUpperCase(),
    taxAmount: Number(details.TaxAmount || 0),
    shippingMethod: (Array.isArray(details.ShippingMethod) ? details.ShippingMethod : [])
      .map((m) => String(m).trim())
      .filter(Boolean)
      .sort(),
    freeShipping,
    shippingCost: freeShipping ? 0 : Number(details.ShippingCost || 0),
    shippingDays: Number(details.ShippingDays || 0),
    shippingCostMultiply: Boolean(details.shippingCostMultiply),
    processingFeeEnabled,
    processingFeeName: processingFeeEnabled ? String(details.processingFeeName || '').trim().toLowerCase() : '',
    processingFee: processingFeeEnabled ? Number(details.processingFee || 0) : 0,
    enableBuyNow: Boolean(details.enableBuyNow ?? true),
    showStocks: Boolean(details.showStocks ?? true),
    enableQuotation: Boolean(details.enableQuotation ?? false),
    specifications: normalizeSpecs(details.specifications),
    videoUrl: String(details.link || details.youtubeLink || '').trim(),
    newProductBadge: newBadge,
    badgeLabel: newBadge === 'Y' ? String(details.BadgeLabel || '').trim().toUpperCase() : '',
    featureProduct: String(details.FeatureProduct || 'N').trim().toUpperCase(),
    clearanceSale: String(details.ClearanceSale || 'N').trim().toUpperCase(),
  };
}

/**
 * Builds a canonical JSON fingerprint for a catalog product's name and details
 * so duplicate uploads with identical name and details can be detected reliably.
 */
export function buildCatalogFingerprint(product: Partial<CatalogProduct>): string {
  const details = product.details && typeof product.details === 'object' ? product.details : null;
  const variants = (Array.isArray(product.variants) ? product.variants : [])
    .map((v) => String(v?.name || '').trim().toLowerCase())
    .filter(Boolean)
    .sort();

  const images = (Array.isArray(product.images) ? product.images : [])
    .map((img) => String(img || '').trim())
    .filter(Boolean);

  return JSON.stringify({
    title: String(product.title || '').trim().toLowerCase(),
    shortDescription: String(product.shortDescription ?? details?.shortDescription ?? '').trim(),
    description: String(product.description ?? '').trim(),
    categoryId: product.categoryId != null ? Number(product.categoryId) : null,
    wholesale: Number(product.wholesale ?? 0),
    retail: Number(product.retail ?? 0),
    images,
    variants,
    details: normalizeDetails(details),
  });
}

export function isSameCatalogProduct(
  existing: Partial<CatalogProduct>,
  candidate: Partial<CatalogProduct>,
): boolean {
  return buildCatalogFingerprint(existing) === buildCatalogFingerprint(candidate);
}
