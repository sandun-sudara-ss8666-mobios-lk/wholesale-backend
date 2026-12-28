export const schemas = {
  overview: [
    {
      key: 'status',
      label: 'Order Status',
      format: 'status',
    },
    {
      key: 'orders',
      label: 'Orders',
      format: 'number',
    },
    {
      key: 'units',
      label: 'Units',
      format: 'number',
    },
    {
      key: 'collected',
      label: 'Cash Collected',
      format: 'money',
    },
    {
      key: 'refund',
      label: 'Customer Refunds',
      format: 'money',
    },
    {
      key: 'netcash',
      label: 'Net Customer Cash',
      format: 'money',
    },
    {
      key: 'store',
      label: 'Store Product Charges',
      format: 'money',
    },
    {
      key: 'logistics',
      label: 'Logistics Cost',
      format: 'money',
    },
    {
      key: 'earning',
      label: 'Realized Earnings',
      format: 'money',
    },
  ],
  performance: [
    {
      key: 'shop',
      label: 'Dropshipper Shop',
      format: 'text',
    },
    {
      key: 'orders',
      label: 'Orders',
      format: 'number',
    },
    {
      key: 'confirmed',
      label: 'Confirmed',
      format: 'number',
    },
    {
      key: 'confirmrate',
      label: 'Confirmation Rate',
      format: 'percent',
    },
    {
      key: 'delivered',
      label: 'Delivered',
      format: 'number',
    },
    {
      key: 'attempted',
      label: 'Completed Outcomes',
      format: 'number',
    },
    {
      key: 'success',
      label: 'Delivery Success',
      format: 'percent',
    },
    {
      key: 'returns',
      label: 'Returned',
      format: 'number',
    },
    {
      key: 'cancelled',
      label: 'Cancelled',
      format: 'number',
    },
    {
      key: 'earning',
      label: 'Realized Earnings',
      format: 'money',
    },
  ],
  inventory: [
    {
      key: 'sku',
      label: 'SKU',
      format: 'text',
    },
    {
      key: 'product',
      label: 'Product',
      format: 'text',
    },
    {
      key: 'opening',
      label: 'Opening Units',
      format: 'number',
    },
    {
      key: 'receipts',
      label: 'Receipts',
      format: 'number',
    },
    {
      key: 'sent',
      label: 'Sent Out',
      format: 'number',
    },
    {
      key: 'restocked',
      label: 'Restocked',
      format: 'number',
    },
    {
      key: 'onhand',
      label: 'On Hand',
      format: 'number',
    },
    {
      key: 'reserved',
      label: 'Reserved',
      format: 'number',
    },
    {
      key: 'available',
      label: 'Available',
      format: 'number',
    },
    {
      key: 'reorder',
      label: 'Reorder Level',
      format: 'number',
    },
    {
      key: 'flag',
      label: 'Stock Status',
      format: 'status',
    },
  ],
  dispatch: [
    {
      key: 'id',
      label: 'Order ID',
      format: 'text',
    },
    {
      key: 'shop',
      label: 'Shop',
      format: 'text',
    },
    {
      key: 'product',
      label: 'Product',
      format: 'text',
    },
    {
      key: 'qty',
      label: 'Total Qty',
      format: 'number',
    },
    {
      key: 'status',
      label: 'Status',
      format: 'status',
    },
    {
      key: 'courier',
      label: 'Courier',
      format: 'text',
    },
    {
      key: 'tracking',
      label: 'Tracking Number',
      format: 'text',
    },
    {
      key: 'date',
      label: 'Dispatch Date',
      format: 'date',
    },
    {
      key: 'action',
      label: 'Next Action',
      format: 'text',
    },
  ],
  courier: [
    {
      key: 'courier',
      label: 'Courier',
      format: 'text',
    },
    {
      key: 'collected',
      label: 'Customer COD Collected',
      format: 'money',
    },
    {
      key: 'remitted',
      label: 'Gross COD Remitted',
      format: 'money',
    },
    {
      key: 'fees',
      label: 'Fee Offsets',
      format: 'money',
    },
    {
      key: 'deposit',
      label: 'Net Bank Deposit',
      format: 'money',
    },
    {
      key: 'outstanding',
      label: 'Collected Not Remitted',
      format: 'money',
    },
    {
      key: 'expected',
      label: 'Dispatched COD Expected',
      format: 'money',
    },
  ],
  profit: [
    {
      key: 'sku',
      label: 'SKU',
      format: 'text',
    },
    {
      key: 'product',
      label: 'Product',
      format: 'text',
    },
    {
      key: 'units',
      label: 'Retained Units',
      format: 'number',
    },
    {
      key: 'store',
      label: 'Store Product Charges',
      format: 'money',
    },
    {
      key: 'acquisition',
      label: 'Acquisition Cost',
      format: 'money',
    },
    {
      key: 'contribution',
      label: 'Product Contribution',
      format: 'money',
    },
    {
      key: 'margin',
      label: 'Margin',
      format: 'percent',
    },
  ],
  audit: [
    {
      key: 'date',
      label: 'Event Date',
      format: 'date',
    },
    {
      key: 'time',
      label: 'Time',
      format: 'text',
    },
    {
      key: 'actor',
      label: 'Staff Member',
      format: 'text',
    },
    {
      key: 'entity',
      label: 'Entity',
      format: 'text',
    },
    {
      key: 'action',
      label: 'Action',
      format: 'text',
    },
    {
      key: 'before',
      label: 'Before',
      format: 'text',
    },
    {
      key: 'after',
      label: 'After',
      format: 'status',
    },
    {
      key: 'reason',
      label: 'Reason / Evidence',
      format: 'text',
    },
  ],
  confirmation: [
    {
      key: 'id',
      label: 'Order ID',
      format: 'text',
    },
    {
      key: 'customer',
      label: 'Customer',
      format: 'text',
    },
    {
      key: 'phone',
      label: 'Masked Phone',
      format: 'text',
    },
    {
      key: 'status',
      label: 'Outcome',
      format: 'status',
    },
    {
      key: 'calls',
      label: 'Call Attempts',
      format: 'number',
    },
    {
      key: 'lastcall',
      label: 'Last Call',
      format: 'text',
    },
    {
      key: 'followup',
      label: 'Follow-up Due',
      format: 'text',
    },
    {
      key: 'note',
      label: 'Note',
      format: 'text',
    },
  ],
  customers: [
    {
      key: 'customer',
      label: 'Customer',
      format: 'text',
    },
    {
      key: 'city',
      label: 'City',
      format: 'text',
    },
    {
      key: 'orders',
      label: 'Orders',
      format: 'number',
    },
    {
      key: 'delivered',
      label: 'Delivered',
      format: 'number',
    },
    {
      key: 'exceptions',
      label: 'Return / Failed / Cancelled',
      format: 'number',
    },
    {
      key: 'spend',
      label: 'Retained Product Spend',
      format: 'money',
    },
    {
      key: 'date',
      label: 'Last Order Date',
      format: 'date',
    },
  ],
  orders: [
    {
      key: 'id',
      label: 'Order ID',
      format: 'text',
    },
    {
      key: 'shop',
      label: 'Shop',
      format: 'text',
    },
    {
      key: 'product',
      label: 'Product & Variant',
      format: 'text',
    },
    {
      key: 'qty',
      label: 'Total Qty',
      format: 'number',
    },
    {
      key: 'status',
      label: 'Order Status',
      format: 'status',
    },
    {
      key: 'date',
      label: 'Created Date',
      format: 'date',
    },
    {
      key: 'delivery',
      label: 'Delivery Date',
      format: 'date',
    },
    {
      key: 'customer',
      label: 'Buyer',
      format: 'text',
    },
    {
      key: 'city',
      label: 'City',
      format: 'text',
    },
    {
      key: 'billed',
      label: 'Order Value',
      format: 'money',
    },
    {
      key: 'tracking',
      label: 'Tracking Number',
      format: 'text',
    },
  ],
  sales: [
    {
      key: 'sku',
      label: 'SKU',
      format: 'text',
    },
    {
      key: 'product',
      label: 'Product & Variant',
      format: 'text',
    },
    {
      key: 'orders',
      label: 'Orders',
      format: 'number',
    },
    {
      key: 'units',
      label: 'Units Retained',
      format: 'number',
    },
    {
      key: 'returns',
      label: 'Returned Units',
      format: 'number',
    },
    {
      key: 'gross',
      label: 'Gross Product Sales',
      format: 'money',
    },
    {
      key: 'discount',
      label: 'Discounts',
      format: 'money',
    },
    {
      key: 'refund',
      label: 'Product Refunds',
      format: 'money',
    },
    {
      key: 'net',
      label: 'Net Product Sales',
      format: 'money',
    },
    {
      key: 'store',
      label: 'Store Product Charges',
      format: 'money',
    },
    {
      key: 'margin',
      label: 'Product Margin',
      format: 'money',
    },
  ],
  financial: [
    {
      key: 'id',
      label: 'Order ID',
      format: 'text',
    },
    {
      key: 'shop',
      label: 'Shop',
      format: 'text',
    },
    {
      key: 'status',
      label: 'Outcome',
      format: 'status',
    },
    {
      key: 'collected',
      label: 'Customer Collected',
      format: 'money',
    },
    {
      key: 'refund',
      label: 'Refunded',
      format: 'money',
    },
    {
      key: 'store',
      label: 'Store Product Charges',
      format: 'money',
    },
    {
      key: 'logistics',
      label: 'Logistics Cost',
      format: 'money',
    },
    {
      key: 'earning',
      label: 'Final Earnings',
      format: 'money',
    },
    {
      key: 'bucket',
      label: 'Earnings Status',
      format: 'status',
    },
  ],
  settlement: [
    {
      key: 'shop',
      label: 'Shop',
      format: 'text',
    },
    {
      key: 'opening',
      label: 'Opening Balance',
      format: 'money',
    },
    {
      key: 'released',
      label: 'Released Credits',
      format: 'money',
    },
    {
      key: 'loss',
      label: 'Return / Failure Debits',
      format: 'money',
    },
    {
      key: 'paid',
      label: 'Payouts Completed',
      format: 'money',
    },
    {
      key: 'available',
      label: 'Available Closing',
      format: 'money',
    },
    {
      key: 'held',
      label: 'Held Earnings',
      format: 'money',
    },
    {
      key: 'awaiting',
      label: 'Awaiting Remittance',
      format: 'money',
    },
    {
      key: 'estimated',
      label: 'Estimated Earnings',
      format: 'money',
    },
  ],
  payout: [
    {
      key: 'batch',
      label: 'Payout Batch',
      format: 'text',
    },
    {
      key: 'shop',
      label: 'Shop',
      format: 'text',
    },
    {
      key: 'date',
      label: 'Payout Date',
      format: 'date',
    },
    {
      key: 'id',
      label: 'Orders Included',
      format: 'text',
    },
    {
      key: 'released',
      label: 'Released Credit',
      format: 'money',
    },
    {
      key: 'deductions',
      label: 'Batch Deductions',
      format: 'money',
    },
    {
      key: 'paid',
      label: 'Amount Transferred',
      format: 'money',
    },
    {
      key: 'reference',
      label: 'Bank Reference',
      format: 'text',
    },
    {
      key: 'status',
      label: 'Status',
      format: 'status',
    },
  ],
  returns: [
    {
      key: 'id',
      label: 'Order ID',
      format: 'text',
    },
    {
      key: 'shop',
      label: 'Shop',
      format: 'text',
    },
    {
      key: 'status',
      label: 'Outcome',
      format: 'status',
    },
    {
      key: 'reason',
      label: 'Reason',
      format: 'text',
    },
    {
      key: 'refund',
      label: 'Customer Refund',
      format: 'money',
    },
    {
      key: 'reversed',
      label: 'Product Charge Reversed',
      format: 'money',
    },
    {
      key: 'logistics',
      label: 'Logistics Charged',
      format: 'money',
    },
    {
      key: 'earning',
      label: 'Earnings Impact',
      format: 'money',
    },
    {
      key: 'stock',
      label: 'Stock Action',
      format: 'text',
    },
  ],
};
export enum ReportId {
  MAIN_STORE_BUSINESS_OVERVIEW = 'MAIN_STORE_BUSINESS_OVERVIEW',
  MAIN_STORE_DROPSHIPPER_PERFORMANCE = 'MAIN_STORE_DROPSHIPPER_PERFORMANCE',
  MAIN_STORE_INVENTORY_AND_STOCK_MOVEMENT = 'MAIN_STORE_INVENTORY_AND_STOCK_MOVEMENT',
  MAIN_STORE_DISPATCH_AND_DELIVERY_OPERATIONS = 'MAIN_STORE_DISPATCH_AND_DELIVERY_OPERATIONS',
  MAIN_STORE_CASH_AND_COURIER_RECONCILIATION = 'MAIN_STORE_CASH_AND_COURIER_RECONCILIATION',
  MAIN_STORE_PROFITABILITY = 'MAIN_STORE_PROFITABILITY',
  MAIN_STORE_ADJUSTMENTS_AND_AUDIT_TRAIL = 'MAIN_STORE_ADJUSTMENTS_AND_AUDIT_TRAIL',
  DROPSHIPPER_SHOP_OVERVIEW = 'DROPSHIPPER_SHOP_OVERVIEW',
  DROPSHIPPER_CUSTOMER_CONFIRMATION_AND_FOLLOW_UP = 'DROPSHIPPER_CUSTOMER_CONFIRMATION_AND_FOLLOW_UP',
  DROPSHIPPER_CUSTOMER_HISTORY = 'DROPSHIPPER_CUSTOMER_HISTORY',
  MAIN_STORE_ORDER_DETAILS = 'MAIN_STORE_ORDER_DETAILS',
  MAIN_STORE_SALES = 'MAIN_STORE_SALES',
  MAIN_STORE_ORDER_EARNINGS = 'MAIN_STORE_ORDER_EARNINGS',
  MAIN_STORE_SETTLEMENT_AND_BALANCE = 'MAIN_STORE_SETTLEMENT_AND_BALANCE',
  MAIN_STORE_PAYOUT_HISTORY = 'MAIN_STORE_PAYOUT_HISTORY',
  MAIN_STORE_RETURNS_AND_FAILED_DELIVERIES = 'MAIN_STORE_RETURNS_AND_FAILED_DELIVERIES',
  DROPSHIPPER_ORDER_DETAILS = 'DROPSHIPPER_ORDER_DETAILS',
  DROPSHIPPER_SALES = 'DROPSHIPPER_SALES',
  DROPSHIPPER_PRODUCT_REPORT = 'DROPSHIPPER_PRODUCT_REPORT',
  DROPSHIPPER_ORDER_EARNINGS = 'DROPSHIPPER_ORDER_EARNINGS',
  DROPSHIPPER_SETTLEMENT_AND_BALANCE = 'DROPSHIPPER_SETTLEMENT_AND_BALANCE',
  DROPSHIPPER_PAYOUT_HISTORY = 'DROPSHIPPER_PAYOUT_HISTORY',
  DROPSHIPPER_RETURNS_AND_FAILED_DELIVERIES = 'DROPSHIPPER_RETURNS_AND_FAILED_DELIVERIES',
}

export const catalogue = {
  [ReportId.MAIN_STORE_BUSINESS_OVERVIEW]: 'overview',
  [ReportId.MAIN_STORE_DROPSHIPPER_PERFORMANCE]: 'performance',
  [ReportId.MAIN_STORE_INVENTORY_AND_STOCK_MOVEMENT]: 'inventory',
  [ReportId.MAIN_STORE_DISPATCH_AND_DELIVERY_OPERATIONS]: 'dispatch',
  [ReportId.MAIN_STORE_CASH_AND_COURIER_RECONCILIATION]: 'courier',
  [ReportId.MAIN_STORE_PROFITABILITY]: 'profit',
  [ReportId.MAIN_STORE_ADJUSTMENTS_AND_AUDIT_TRAIL]: 'audit',
  [ReportId.DROPSHIPPER_SHOP_OVERVIEW]: 'overview',
  [ReportId.DROPSHIPPER_CUSTOMER_CONFIRMATION_AND_FOLLOW_UP]: 'confirmation',
  [ReportId.DROPSHIPPER_CUSTOMER_HISTORY]: 'customers',
  [ReportId.MAIN_STORE_ORDER_DETAILS]: 'orders',
  [ReportId.MAIN_STORE_SALES]: 'sales',
  [ReportId.MAIN_STORE_ORDER_EARNINGS]: 'financial',
  [ReportId.MAIN_STORE_SETTLEMENT_AND_BALANCE]: 'settlement',
  [ReportId.MAIN_STORE_PAYOUT_HISTORY]: 'payout',
  [ReportId.MAIN_STORE_RETURNS_AND_FAILED_DELIVERIES]: 'returns',
  [ReportId.DROPSHIPPER_ORDER_DETAILS]: 'orders',
  [ReportId.DROPSHIPPER_SALES]: 'sales',
  [ReportId.DROPSHIPPER_PRODUCT_REPORT]: 'sales',
  [ReportId.DROPSHIPPER_ORDER_EARNINGS]: 'financial',
  [ReportId.DROPSHIPPER_SETTLEMENT_AND_BALANCE]: 'settlement',
  [ReportId.DROPSHIPPER_PAYOUT_HISTORY]: 'payout',
  [ReportId.DROPSHIPPER_RETURNS_AND_FAILED_DELIVERIES]: 'returns',
} as const;

export const metrics = {
  overview: [
    ['Orders', 'orders', 'sum', 'number'],
    ['Net Customer Cash', 'netcash', 'sum', 'money'],
    ['Realized Earnings', 'earning', 'sum', 'money'],
    ['Units Ordered', 'units', 'sum', 'number'],
  ],
  performance: [
    ['Dropshippers', '', 'count', 'number'],
    ['Total Orders', 'orders', 'sum', 'number'],
    ['Delivered Orders', 'delivered', 'sum', 'number'],
    ['Realized Earnings', 'earning', 'sum', 'money'],
  ],
  inventory: [
    ['Products', '', 'count', 'number'],
    ['Available Units', 'available', 'sum', 'number'],
    ['Reserved Units', 'reserved', 'sum', 'number'],
    ['Low Stock Items', 'flag', 'low', 'number'],
  ],
  dispatch: [
    ['Orders in Queue', '', 'count', 'number'],
    ['Total Units', 'qty', 'sum', 'number'],
    ['With Courier', 'status', 'dispatched', 'number'],
    ['Failed Deliveries', 'status', 'failed', 'number'],
  ],
  courier: [
    ['Customer COD', 'collected', 'sum', 'money'],
    ['Gross Remitted', 'remitted', 'sum', 'money'],
    ['Net Bank Deposits', 'deposit', 'sum', 'money'],
    ['Awaiting Remittance', 'outstanding', 'sum', 'money'],
  ],
  profit: [
    ['Store Product Charges', 'store', 'sum', 'money'],
    ['Acquisition Cost', 'acquisition', 'sum', 'money'],
    ['Product Contribution', 'contribution', 'sum', 'money'],
    ['Units Retained', 'units', 'sum', 'number'],
  ],
  audit: [
    ['Audit Events', '', 'count', 'number'],
    ['Return Adjustments', 'action', 'returnevents', 'number'],
    ['Holds Applied', 'action', 'holds', 'number'],
    ['Payout Events', 'action', 'payevents', 'number'],
  ],
  confirmation: [
    ['Orders to Review', '', 'count', 'number'],
    ['Awaiting Confirmation', 'status', 'pending', 'number'],
    ['Call Attempts', 'calls', 'sum', 'number'],
    ['Confirmed', 'status', 'confirmed', 'number'],
  ],
  customers: [
    ['Customers', '', 'count', 'number'],
    ['Orders', 'orders', 'sum', 'number'],
    ['Delivered Orders', 'delivered', 'sum', 'number'],
    ['Retained Product Spend', 'spend', 'sum', 'money'],
  ],
  orders: [
    ['Total Orders', '', 'count', 'number'],
    ['Total Units', 'qty', 'sum', 'number'],
    ['Awaiting Confirmation', 'status', 'pending', 'number'],
    ['Delivered', 'status', 'delivered', 'number'],
  ],
  sales: [
    ['Gross Product Sales', 'gross', 'sum', 'money'],
    ['Units Retained', 'units', 'sum', 'number'],
    ['Net Product Sales', 'net', 'sum', 'money'],
    ['Product Margin', 'margin', 'sum', 'money'],
  ],
  financial: [
    ['Customer Collected', 'collected', 'sum', 'money'],
    ['Customer Refunds', 'refund', 'sum', 'money'],
    ['Logistics Cost', 'logistics', 'sum', 'money'],
    ['Final Earnings', 'earning', 'sum', 'money'],
  ],
  settlement: [
    ['Available for Payout', 'available', 'sum', 'money'],
    ['Already Paid', 'paid', 'sum', 'money'],
    ['On Hold', 'held', 'sum', 'money'],
    ['Awaiting Remittance', 'awaiting', 'sum', 'money'],
  ],
  payout: [
    ['Payout Batches', '', 'count', 'number'],
    ['Released Credits', 'released', 'sum', 'money'],
    ['Batch Deductions', 'deductions', 'sum', 'money'],
    ['Transferred', 'paid', 'sum', 'money'],
  ],
  returns: [
    ['Exception Orders', '', 'count', 'number'],
    ['Customer Refunds', 'refund', 'sum', 'money'],
    ['Logistics Charged', 'logistics', 'sum', 'money'],
    ['Earnings Impact', 'earning', 'sum', 'money'],
  ],
};
