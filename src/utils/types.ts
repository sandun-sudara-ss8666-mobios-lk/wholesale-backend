export interface AccessToken {
  access_token: string;
}

export interface AdminAccessTokenPayload {
  email: string;
  role: string;
  id: number;
  iat: number;
  exp: number;
}

export const PERMISSIONS = [
  'dashboard',
  'pos_management',
  'order_management',
  'product_management',
  'Promotion_management',
  'help_&_support_section',
  'reports_&_analytics',
  'user_management',
  'system_settings',
] as const;

export enum STATUS {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum EXTERNAL_TYPE {
  BIZZBUDDY = 'BIZZBUDDY',
}

export enum VENDOR_SUBSCRIPTION_STATUS {
  ACTIVE = 'ACTIVE',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
  SUSPENDED = 'SUSPENDED',
}

export type IMAGETYPE =
  | 'chat-document'
  | 'quatation-document'
  | 'profile'
  | 'banner'
  | 'home'
  | 'brand'
  | 'category'
  | 'product'
  | 'payment'
  | 'br_document'
  | 'logo'
  | 'hero'
  | 'promotion'
  | 'template';

export enum CLICKACTION {
  NEW_TAB = 'NEW_TAB',
  SAME_TAB = 'SAME_TAB',
}

export enum DISCOUNTMETHOD {
  FLAT = 'FLAT',
  PERCENT = 'PERCENT',
  NONE = 'NONE',
}

export enum TAXMODEL {
  INCLUDE = 'INCLUDE',
  EXCLUDE = 'EXCLUDE',
}

export enum BANNER_TYPE {
  VENDOR = 'VENDOR',
  ADMIN = 'ADMIN',
}

export enum PAYMENT_STATUS {
  PENDING = 'PENDING',
  PAID = 'PAID',
  UNPAID = 'UNPAID',
}
export enum ADDRESS_TYPE {
  BILLING = 'BILLING',
  SHIPPING = 'SHIPPING',
}
export enum ORDER_STATUS {
  CONFIRMED = 'CONFIRMED',
  PROCESSING = 'PROCESSING',
  DISPATCHED = 'DISPATCHED',
  PENDING = 'PENDING',
  PACKAGING = 'PACKAGING',
  OUT_OF_DELIVERY = 'OUT_OF_DELIVERY',
  RETURNED = 'RETURNED',
  FAILED_TO_DELIVER = 'FAILED_TO_DELIVER',
  DELIVERY_NOT_COMPLETE = 'DELIVERY_NOT_COMPLETE',
  CANCELED = 'CANCELED',
  DELIVERED = 'DELIVERED',
  HAND_OVER = 'HAND_OVER',
  COMPLETED = 'COMPLETED',
}

export enum EMAIL_CONFIG_TYPE {
  DEFAULT = 'DEFAULT',
  NOTIFICATION = 'NOTIFICATION',
  REGISTRATION = 'REGISTRATION',
  OTP = 'OTP',
}

export enum BOOLEAN_TYPE {
  Y = 'Y',
  N = 'N',
}

export enum CATEGORY_BANNER_TYPE {
  CATEGORY = 'CATEGORY',
  SUB_CATEGORY = 'SUB_CATEGORY',
  SUB_SUB_CATEGORY = 'SUB_SUB_CATEGORY',
  SUB_SUB_SUB_CATEGORY = 'SUB_SUB_SUB_CATEGORY',
}

export enum REFUND_REQUEST_STATUS {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum QUOTATION_PRODUCT_STATUS {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
}

export enum BUNDLE_TYPE {
  PRODUCT = 'PRODUCT',
  BANNER = 'BANNER',
}

export enum SHIPPING_METHOD {
  DELIVERY = 'DELIVERY',
  PICK_UP = 'PICK_UP',
  DELIVERY_AND_PICK_UP = 'DELIVERY_AND_PICK_UP',
}

export enum IS_APPROVED_METHOD {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum PAYMENT_STATUS_METHOD {
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export enum PAYMENT_METHOD {
  CASH = 'CASH',
  CARD = 'CARD',
  CARD_AND_CASH = 'CARD_AND_CASH',
  BANK_TRANSFER = 'BANK_TRANSFER',
}

export enum DATA_TYPE {
  ORDER_PAYMENT = 'ORDER_PAYMENT',
  SUBSCRIPTION_PAYMENT = 'SUBSCRIPTION_PAYMENT',
  SUBSCRIPTION_UPGRADE = 'SUBSCRIPTION_UPGRADE',
  BUNDLE_BUY = 'BUNDLE_BUY',
}
export enum TXN_TYPE {
  ADMIN = 'ADMIN',
  CUSTOMER = 'CUSTOMER',
}

export enum ROLE_TYPE {
  VENDOR_ADMIN = 'VENDOR_ADMIN',
  ACCOUNT_MANAGER = 'ACCOUNT_MANAGER',
  PRODUCT_MANAGER = 'PRODUCT_MANAGER',
  DATA_ENTRY_OPERATOR = 'DATA_ENTRY_OPERATOR',
}

export enum USER_TYPE {
  CORPORATE = 'CORPORATE',
  NON_CORPORATE = 'NON_CORPORATE',
  GUEST = 'GUEST',
}

export enum REPORT_TYPE {
  TOTAL_SALES = 'TOTAL_SALES',
  VENDOR_SALES = 'VENDOR_SALES',
  BEST_SELLING_PRODUCTS = 'BEST_SELLING_PRODUCTS',
  LOW_PERFORMING_PRODUCTS = 'LOW_PERFORMING_PRODUCTS',
  TOP_VENDORS_BY_SALES_VOLUME = 'TOP_VENDORS_BY_SALES_VOLUME',
  TOP_VENDORS_BY_ORDER_COUNT = 'TOP_VENDORS_BY_ORDER_COUNT',
}

export enum VENDOR_REPORT_TYPE {
  ORDER_DETAILS = 'ORDER_DETAILS',
  PRODUCT_SALES = 'PRODUCT_SALES',
  STOCK_INVENTORY = 'STOCK_INVENTORY',
  SALES = 'SALES',
}

export type PermissionType = (typeof PERMISSIONS)[number];

export enum ACCOUNT_STATUS {
  NONE = 'NONE',
  ACTIVATION_REQUIRED = 'ACTIVATION_REQUIRED',
  ACTIVE = 'ACTIVE',
}

export enum CHECKOUT_SOURCE {
  CART = 'CART',
  BUY_NOW = 'BUY_NOW',
}

export enum CHECKOUT_TYPE {
  GUEST = 'GUEST',
  USER = 'USER',
}
