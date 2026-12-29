# Frontend README — Full report catalogue

Use this guide for the main-store and dropshipper report views. The numbered examples below include request and preview responses captured using fictional records in an isolated MySQL database. Each example uses a one-row page so that row fields, KPI totals and pagination are visible together.

## Connect a report screen

Base URL: `/api/v1`. Send the session's bearer token and `Content-Type: application/json`. These endpoints return raw JSON bodies. With Axios, the preview rows are at `response.data.rows`.

| Action | Request | Successful response |
|---|---|---|
| Discover reports for the current role | GET /reports/catalogue | Array of report IDs and types |
| Load table and summary cards | POST /reports/preview | JSON with rows, summary, total, page, limit and currency |
| Download the filtered report | POST /reports/export | XLSX file named after the report ID. Includes a data sheet and a Summary sheet |
| Expand an order row | GET /reports/orders/{order_pk} | Order items, fulfillment history, actual delivery amounts, calls and dated financial positions |
| Open a product row | POST /reports/products/detail | Product sales, pending and canceled order counts, daily retained sales, and paginated orders with customer details |

Define table labels and formatting in the frontend using the row keys shown for each report. A percentage value of 0.75 means 75%. A null margin or acquisition cost means the underlying information is unavailable. A null follow-up means no appointment is recorded. For order-level reports, `id` is the displayed order reference and `order_pk` is the numeric drill-down ID. Payout rows include the underlying credit and debit allocations.

Both POST routes require the uppercase `report_id` returned by discovery, at the top level alongside the filters. Omit unused fields. Unknown selectors, unsupported filters and invalid status values return HTTP 400. Role and shop permissions still apply.

### Filters

| Field | Meaning |
|---|---|
| page, limit | JSON integers. Pages start at 1; limit defaults to 25 and supports 1 through 200. Summary cards and total cover all matching rows. Export includes every matching row. |
| date_from, date_to | Inclusive YYYY-MM-DD dates in Asia/Colombo. Operational reports select orders by placement date, with status and amounts as of the end date. The settlement statement includes the opening balance before the range. Payout and audit use event dates. Inventory uses movement dates. |
| currency | One three-letter currency per monetary report. Central defaults to LKR. Dropshipper defaults to shop display currency. Inventory counts shared physical units across currencies. |
| shop_id | Numeric shop ID for main-store reports except inventory. A dropshipper's shop scope comes from the authenticated vendor. |
| status, sku | Operational report filters. Supply API status values such as CONFIRMED, PROCESSING, DISPATCHED, HAND_OVER or DELIVERY_NOT_COMPLETE. Inventory accepts sku. Settlement, payouts and audit use dates and search. An SKU filter selects matching orders; sales and profitability also filter individual lines. |
| search | Case-insensitive substring against projected row values. Applied before KPI calculation and pagination. |

Status filters are limited to the outcomes covered by the report. Dispatch accepts CONFIRMED, PROCESSING, DISPATCHED, FAILED_TO_DELIVER and DELIVERY_NOT_COMPLETE. Confirmation accepts PENDING, CONFIRMED and CANCELED. Returns accepts CANCELED, FAILED_TO_DELIVER and RETURNED. Earnings accepts DELIVERED, HAND_OVER, RETURNED and FAILED_TO_DELIVER. Sales and profitability accept DELIVERED, HAND_OVER and RETURNED.

For downloads use the **same JSON request body** as the corresponding preview and set Axios `responseType: "blob"`. The first worksheet contains the columns in the documented order, and its first data row corresponds to the sample preview row. JSON is used for an error response even when the client requested a blob.

```javascript
const path = "/api/v1/reports";
const body = { ...filters, report_id: reportId };
const headers = { Authorization: `Bearer ${token}` };
const { data: report } = await axios.post(`${path}/preview`, body, { headers });
const { data: file } = await axios.post(`${path}/export`, body, {
  headers, responseType: "blob"
});
```

### Report definitions used by these examples

- Checkout reserves inventory. Processing consumes the hold. Inventory receipts include signed adjustments, and inspected returns require an explicit restock. Available equals opening plus receipts and adjustments minus processed units plus restocked units minus active reservations.
- A delivered order earns collected COD less customer refunds, the historical wholesale product charge, and actual outbound and return fees. A full return reverses the wholesale charge. Failed delivery can produce negative earnings. Customer collection and wholesaler remittance are separate records.
- In cash reconciliation, `remitted` on a report row is gross remittance. The delivery write records the **net bank deposit** in `remitted` and the fee withheld in `fee_offset`. Gross equals the sum of those two values. Recording an outbound fee alone does not establish a fee offset.
- A positive credit becomes available after full remittance, subject to holds. Unpaid refunds on returned orders hold the residual positive amount. Payouts consume order credits. Returns and fees after a payout can produce a negative closing balance. In the sample, two transfers of 350 are followed by a return reversing a paid credit of 350 and recording 80 in fees. Closing available is −430.
- Main-store profitability uses private unit acquisition cost captured at checkout. Missing cost stays null. Product sales represent retained product value and exclude delivery from margin. Dropshipper reports expose the store charge but exclude the wholesaler's acquisition cost.
- The migration seeds opening catalog availability. Financial and call history accumulate from captured events. For a deployment with pre-existing orders or payouts, reconcile opening balances before relying on historical statements.

## Catalogue index

| ID | Report | Audience |
|---|---|---|
| MAIN_STORE_BUSINESS_OVERVIEW | [Business Overview](#example-main_store_business_overview) | Main store |
| MAIN_STORE_DROPSHIPPER_PERFORMANCE | [Dropshipper Performance](#example-main_store_dropshipper_performance) | Main store |
| MAIN_STORE_INVENTORY_AND_STOCK_MOVEMENT | [Inventory & Stock Movement](#example-main_store_inventory_and_stock_movement) | Main store |
| MAIN_STORE_DISPATCH_AND_DELIVERY_OPERATIONS | [Dispatch & Delivery Operations](#example-main_store_dispatch_and_delivery_operations) | Main store |
| MAIN_STORE_CASH_AND_COURIER_RECONCILIATION | [Cash & Courier Reconciliation](#example-main_store_cash_and_courier_reconciliation) | Main store |
| MAIN_STORE_PROFITABILITY | [Main Store Profitability](#example-main_store_profitability) | Main store |
| MAIN_STORE_ADJUSTMENTS_AND_AUDIT_TRAIL | [Adjustments & Audit Trail](#example-main_store_adjustments_and_audit_trail) | Main store |
| DROPSHIPPER_SHOP_OVERVIEW | [Shop Overview](#example-dropshipper_shop_overview) | Dropshipper |
| DROPSHIPPER_CUSTOMER_CONFIRMATION_AND_FOLLOW_UP | [Customer Confirmation & Follow-up](#example-dropshipper_customer_confirmation_and_follow_up) | Dropshipper |
| DROPSHIPPER_CUSTOMER_HISTORY | [Customer History](#example-dropshipper_customer_history) | Dropshipper |
| MAIN_STORE_ORDER_DETAILS | [Order Details Report](#example-main_store_order_details) | Main store |
| MAIN_STORE_SALES | [Sales Report](#example-main_store_sales) | Main store |
| MAIN_STORE_ORDER_EARNINGS | [Order Earnings Report](#example-main_store_order_earnings) | Main store |
| MAIN_STORE_SETTLEMENT_AND_BALANCE | [Settlement & Balance Statement](#example-main_store_settlement_and_balance) | Main store |
| MAIN_STORE_PAYOUT_HISTORY | [Payout History](#example-main_store_payout_history) | Main store |
| MAIN_STORE_RETURNS_AND_FAILED_DELIVERIES | [Returns & Failed Deliveries](#example-main_store_returns_and_failed_deliveries) | Main store |
| DROPSHIPPER_ORDER_DETAILS | [Order Details Report](#example-dropshipper_order_details) | Dropshipper |
| DROPSHIPPER_SALES | [Sales Report](#example-dropshipper_sales) | Dropshipper |
| DROPSHIPPER_PRODUCT_REPORT | Product Report | Dropshipper |
| DROPSHIPPER_ORDER_EARNINGS | [Order Earnings Report](#example-dropshipper_order_earnings) | Dropshipper |
| DROPSHIPPER_SETTLEMENT_AND_BALANCE | [Settlement & Balance Statement](#example-dropshipper_settlement_and_balance) | Dropshipper |
| DROPSHIPPER_PAYOUT_HISTORY | [Payout History](#example-dropshipper_payout_history) | Dropshipper |
| DROPSHIPPER_RETURNS_AND_FAILED_DELIVERIES | [Returns & Failed Deliveries](#example-dropshipper_returns_and_failed_deliveries) | Dropshipper |

## Supporting writes and order detail

### Product detail drawer

`POST /api/v1/reports/products/detail` accepts `report_id` (`MAIN_STORE_SALES`, `DROPSHIPPER_SALES`, or `DROPSHIPPER_PRODUCT_REPORT`), `product_key` from a sales preview row, optional `date_from`, `date_to`, `shop_id` (central admin only), `currency`, and `page`/`limit`. The response includes `sales`, `pending_orders`, `rejected_orders`, `status_counts`, `daily_sales`, `total`, and paginated `orders`. Each order includes its status, quantity, and customer contact/address details. Vendor requests are limited to that vendor's shop. `rejected_orders` counts orders whose status is `CANCELED`; the order model has no `REJECTED` status. Status and search filters are excluded so drawer counts cover all outcomes in the selected date range.

All references below are relative to `/api/v1`. Stock, payout, cost, hold and delivery amount writes require central admin. Call logs require the owning vendor and a Pending order. Posting a call records an attempt; the separate order-status API performs confirmation or cancellation.

| Action | Accepted fields and behavior |
|---|---|
| Record call | outcome (NO_ANSWER, CALL_BACK, REACHED, DECLINED), note, optional follow_up_at with explicit time zone. |
| Set or release hold | held boolean and reason. The update creates a dated settlement position. |
| Set acquisition cost | unit_cost in LKR per unit, optional nonnegative integer reorder_level, reason. Applies to future checkout snapshots. |
| Receive or adjust inventory | kind RECEIPT, ADJUSTMENT or RESTOCK; integer quantity, unique reference, reason, optional variant name. RESTOCK also requires the returned order_id. An adjustment can be negative within available stock. |
| Record money | Numeric absolute totals: collected, refunded, outbound_fee, return_fee, remitted, fee_offset. Omit unchanged fields. This creates a new dated financial position. |
| Record completed payout | shop_id, currency, unique bank_reference, credits array with order_id and positive amount. Optional debits array uses the same shape for outstanding losses. Net paid = allocated credits − deductions; the transfer must fit the available balance. This records a transfer already made by the wholesaler. |

### PATCH /reports/products/bag/cost

Request body

```json
{
  "unit_cost": 350,
  "reorder_level": 3,
  "reason": "Supplier invoice INV-01"
}
```

Response body

```json
{
  "catalog_id": "bag",
  "unit_cost": 350,
  "reorder_level": 3
}
```

### POST /reports/products/bag/movements

Request body

```json
{
  "kind": "RECEIPT",
  "quantity": 20,
  "reference": "RCPT-01",
  "reason": "Supplier delivery"
}
```

Response body

```json
{
  "event_id": 2,
  "available": 20
}
```

### POST /reports/orders/1/calls

Request body

```json
{
  "outcome": "CALL_BACK",
  "note": "Customer requested another call",
  "follow_up_at": "2026-12-09T18:39:24.031Z"
}
```

Response body

```json
{
  "event_id": 5,
  "order_id": 1
}
```

### PATCH /order/3/delivery/amounts

Request body

```json
{
  "collected": 1000,
  "outbound_fee": 50,
  "remitted": 950,
  "fee_offset": 50
}
```

Response body

```json
{
  "order_id": 3,
  "cod_due": "1000.00",
  "collected": "1000.00",
  "outbound_fee": "50.00",
  "return_fee": null,
  "remitted": "950.00",
  "refunded": null,
  "fee_offset": "50.00"
}
```

### PATCH /reports/orders/3/hold

Request body

```json
{
  "held": true,
  "reason": "Awaiting review"
}
```

Response body

```json
{
  "event_id": 17,
  "held": true
}
```

### POST /reports/payouts

Request body

```json
{
  "bank_reference": "BANK-01",
  "shop_id": 7,
  "currency": "LKR",
  "credits": [
    {
      "order_id": 3,
      "amount": 350
    }
  ]
}
```

Response body

```json
{
  "batch": 19,
  "paid": 350,
  "currency": "LKR",
  "available": 0
}
```

### POST /reports/products/bag/movements

Request body

```json
{
  "kind": "RESTOCK",
  "quantity": 1,
  "reference": "RET-01",
  "order_id": 4,
  "reason": "Inspected and returned to shelf"
}
```

Response body

```json
{
  "event_id": 30,
  "available": 17
}
```

### GET /reports/orders/3

Send without a request body.

Response body

```json
{
  "id": 3,
  "order_number": "MXF1MTGI-Q0LPHS",
  "status": "DELIVERED",
  "history": [
    {
      "at": "2026-12-08T18:39:24.066Z",
      "status": "PENDING"
    },
    {
      "at": "2026-12-08T18:39:24.080Z",
      "status": "CONFIRMED"
    },
    {
      "at": "2026-12-08T18:39:24.084Z",
      "status": "PROCESSING"
    },
    {
      "at": "2026-12-08T18:39:24.089Z",
      "status": "DISPATCHED"
    },
    {
      "at": "2026-12-08T18:39:24.093Z",
      "status": "DELIVERED"
    }
  ],
  "currency": "LKR",
  "total": 1000,
  "tracking": "TRK-69A9-B5E7-00B6",
  "waybill": "WB-2026-00000003",
  "amounts": {
    "order_id": 3,
    "cod_due": "1000.00",
    "collected": "1000.00",
    "outbound_fee": "50.00",
    "return_fee": null,
    "remitted": "950.00",
    "refunded": null,
    "fee_offset": "50.00"
  },
  "calls": [],
  "ledger": [
    {
      "at": "2026-12-08T18:39:24.077Z",
      "reason": "Checkout",
      "status": "PENDING",
      "position": {
        "held": 0,
        "store": 0,
        "bucket": "Estimated",
        "refund": 0,
        "earning": 0,
        "awaiting": 0,
        "available": 0,
        "collected": 0,
        "estimated": 400,
        "logistics": 0
      },
      "amounts": null
    },
    {
      "at": "2026-12-08T18:39:24.082Z",
      "reason": "CONFIRMED",
      "status": "CONFIRMED",
      "position": {
        "held": 0,
        "store": 0,
        "bucket": "Estimated",
        "refund": 0,
        "earning": 0,
        "awaiting": 0,
        "available": 0,
        "collected": 0,
        "estimated": 400,
        "logistics": 0
      },
      "amounts": null
    },
    {
      "at": "2026-12-08T18:39:24.086Z",
      "reason": "PROCESSING",
      "status": "PROCESSING",
      "position": {
        "held": 0,
        "store": 0,
        "bucket": "Estimated",
        "refund": 0,
        "earning": 0,
        "awaiting": 0,
        "available": 0,
        "collected": 0,
        "estimated": 400,
        "logistics": 0
      },
      "amounts": {
        "cod_due": "1000.00",
        "order_id": 3,
        "refunded": null,
        "remitted": null,
        "collected": null,
        "fee_offset": null,
        "return_fee": null,
        "outbound_fee": null
      }
    },
    {
      "at": "2026-12-08T18:39:24.090Z",
      "reason": "DISPATCHED",
      "status": "DISPATCHED",
      "position": {
        "held": 0,
        "store": 0,
        "bucket": "Estimated",
        "refund": 0,
        "earning": 0,
        "awaiting": 0,
        "available": 0,
        "collected": 0,
        "estimated": 400,
        "logistics": 0
      },
      "amounts": {
        "cod_due": "1000.00",
        "order_id": 3,
        "refunded": null,
        "remitted": null,
        "collected": null,
        "fee_offset": null,
        "return_fee": null,
        "outbound_fee": null
      }
    },
    {
      "at": "2026-12-08T18:39:24.095Z",
      "reason": "DELIVERED",
      "status": "DELIVERED",
      "position": {
        "held": 0,
        "store": 600,
        "bucket": "Awaiting remittance",
        "refund": 0,
        "earning": 0,
        "awaiting": 0,
        "available": 0,
        "collected": 0,
        "estimated": 0,
        "logistics": 0
      },
      "amounts": {
        "cod_due": "1000.00",
        "order_id": 3,
        "refunded": null,
        "remitted": null,
        "collected": null,
        "fee_offset": null,
        "return_fee": null,
        "outbound_fee": null
      }
    },
    {
      "at": "2026-12-08T18:39:24.097Z",
      "reason": "Delivery amounts",
      "status": "DELIVERED",
      "position": {
        "held": 0,
        "store": 600,
        "bucket": "Available",
        "refund": 0,
        "earning": 350,
        "awaiting": 0,
        "available": 350,
        "collected": 1000,
        "estimated": 0,
        "logistics": 50
      },
      "amounts": {
        "cod_due": "1000.00",
        "order_id": 3,
        "refunded": null,
        "remitted": "950.00",
        "collected": "1000.00",
        "fee_offset": "50.00",
        "return_fee": null,
        "outbound_fee": "50.00"
      }
    },
    {
      "at": "2026-12-08T18:39:24.098Z",
      "reason": "Hold applied",
      "status": "DELIVERED",
      "position": {
        "held": 350,
        "store": 600,
        "bucket": "On hold",
        "refund": 0,
        "earning": 350,
        "awaiting": 0,
        "available": 0,
        "collected": 1000,
        "estimated": 0,
        "logistics": 50
      },
      "amounts": {
        "cod_due": "1000.00",
        "order_id": 3,
        "refunded": null,
        "remitted": "950.00",
        "collected": "1000.00",
        "fee_offset": "50.00",
        "return_fee": null,
        "outbound_fee": "50.00"
      }
    },
    {
      "at": "2026-12-08T18:39:24.101Z",
      "reason": "Hold released",
      "status": "DELIVERED",
      "position": {
        "held": 0,
        "store": 600,
        "bucket": "Available",
        "refund": 0,
        "earning": 350,
        "awaiting": 0,
        "available": 350,
        "collected": 1000,
        "estimated": 0,
        "logistics": 50
      },
      "amounts": {
        "cod_due": "1000.00",
        "order_id": 3,
        "refunded": null,
        "remitted": "950.00",
        "collected": "1000.00",
        "fee_offset": "50.00",
        "return_fee": null,
        "outbound_fee": "50.00"
      }
    }
  ],
  "items": [
    {
      "product": "Canvas bag",
      "qty": 1,
      "held": 0,
      "unit_price": 1000,
      "wholesale_unit_charge": "600.00"
    }
  ]
}
```


### Errors

Handle HTTP 400 for malformed filters, dates, amounts or allocations; 401/403 for session or role failures; 400 for an unknown report ID; 404 for an unavailable order; and 409 for stock, hold, duplicate-reference or payout-balance conflicts. After a write conflict reload the affected view before retrying. A report with no matches returns an empty rows array and total zero, except that a settlement statement can include a zero balance for an existing shop.

## Complete request and response examples

<a id="example-main_store_business_overview"></a>

### MAIN_STORE_BUSINESS_OVERVIEW · Business Overview

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_BUSINESS_OVERVIEW",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_BUSINESS_OVERVIEW",
  "currency": "LKR",
  "summary": [
    {
      "label": "Orders",
      "format": "number",
      "value": 4
    },
    {
      "label": "Net Customer Cash",
      "format": "money",
      "value": 1000
    },
    {
      "label": "Realized Earnings",
      "format": "money",
      "value": 270
    },
    {
      "label": "Units Ordered",
      "format": "number",
      "value": 4
    }
  ],
  "total": 4,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "status": "PENDING",
      "orders": 1,
      "units": 1,
      "collected": 0,
      "refund": 0,
      "netcash": 0,
      "store": 0,
      "logistics": 0,
      "earning": 0
    }
  ]
}
```

<a id="example-main_store_dropshipper_performance"></a>

### MAIN_STORE_DROPSHIPPER_PERFORMANCE · Dropshipper Performance

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_DROPSHIPPER_PERFORMANCE",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_DROPSHIPPER_PERFORMANCE",
  "currency": "LKR",
  "summary": [
    {
      "label": "Dropshippers",
      "format": "number",
      "value": 1
    },
    {
      "label": "Total Orders",
      "format": "number",
      "value": 4
    },
    {
      "label": "Delivered Orders",
      "format": "number",
      "value": 1
    },
    {
      "label": "Realized Earnings",
      "format": "money",
      "value": 270
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "shop": "Sample Shop",
      "orders": 4,
      "confirmed": 3,
      "confirmrate": 0.75,
      "delivered": 1,
      "attempted": 2,
      "success": 0.5,
      "returns": 1,
      "cancelled": 0,
      "earning": 270
    }
  ]
}
```

<a id="example-main_store_inventory_and_stock_movement"></a>

### MAIN_STORE_INVENTORY_AND_STOCK_MOVEMENT · Inventory & Stock Movement

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_INVENTORY_AND_STOCK_MOVEMENT",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_INVENTORY_AND_STOCK_MOVEMENT",
  "currency": "LKR",
  "summary": [
    {
      "label": "Products",
      "format": "number",
      "value": 1
    },
    {
      "label": "Available Units",
      "format": "number",
      "value": 16
    },
    {
      "label": "Reserved Units",
      "format": "number",
      "value": 2
    },
    {
      "label": "Low Stock Items",
      "format": "number",
      "value": 0
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "sku": "BAG-01",
      "product": "Canvas bag",
      "opening": 0,
      "receipts": 20,
      "sent": 3,
      "restocked": 1,
      "onhand": 18,
      "reserved": 2,
      "available": 16,
      "reorder": 3,
      "flag": "OK"
    }
  ]
}
```

<a id="example-main_store_dispatch_and_delivery_operations"></a>

### MAIN_STORE_DISPATCH_AND_DELIVERY_OPERATIONS · Dispatch & Delivery Operations

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_DISPATCH_AND_DELIVERY_OPERATIONS",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_DISPATCH_AND_DELIVERY_OPERATIONS",
  "currency": "LKR",
  "summary": [
    {
      "label": "Orders in Queue",
      "format": "number",
      "value": 1
    },
    {
      "label": "Total Units",
      "format": "number",
      "value": 1
    },
    {
      "label": "With Courier",
      "format": "number",
      "value": 0
    },
    {
      "label": "Failed Deliveries",
      "format": "number",
      "value": 0
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "id": "MXF1MTFP-FC39EQ",
      "shop": "Sample Shop",
      "product": "Canvas bag",
      "qty": 1,
      "status": "PROCESSING",
      "courier": "Internal delivery",
      "tracking": "TRK-5CF8-63EE-E040",
      "date": null,
      "action": "Dispatch",
      "order_pk": 2
    }
  ]
}
```

<a id="example-main_store_cash_and_courier_reconciliation"></a>

### MAIN_STORE_CASH_AND_COURIER_RECONCILIATION · Cash & Courier Reconciliation

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_CASH_AND_COURIER_RECONCILIATION",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_CASH_AND_COURIER_RECONCILIATION",
  "currency": "LKR",
  "summary": [
    {
      "label": "Customer COD",
      "format": "money",
      "value": 2000
    },
    {
      "label": "Gross Remitted",
      "format": "money",
      "value": 2000
    },
    {
      "label": "Net Bank Deposits",
      "format": "money",
      "value": 1900
    },
    {
      "label": "Awaiting Remittance",
      "format": "money",
      "value": 0
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "courier": "Internal delivery",
      "collected": 2000,
      "remitted": 2000,
      "fees": 100,
      "deposit": 1900,
      "outstanding": 0,
      "expected": 0
    }
  ]
}
```

<a id="example-main_store_profitability"></a>

### MAIN_STORE_PROFITABILITY · Main Store Profitability

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_PROFITABILITY",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_PROFITABILITY",
  "currency": "LKR",
  "summary": [
    {
      "label": "Store Product Charges",
      "format": "money",
      "value": 600
    },
    {
      "label": "Acquisition Cost",
      "format": "money",
      "value": 350
    },
    {
      "label": "Product Contribution",
      "format": "money",
      "value": 250
    },
    {
      "label": "Units Retained",
      "format": "number",
      "value": 1
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "sku": "BAG-01",
      "product": "Canvas bag",
      "units": 1,
      "store": 600,
      "acquisition": 350,
      "contribution": 250,
      "margin": 0.4166666666666667
    }
  ]
}
```

<a id="example-main_store_adjustments_and_audit_trail"></a>

### MAIN_STORE_ADJUSTMENTS_AND_AUDIT_TRAIL · Adjustments & Audit Trail

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_ADJUSTMENTS_AND_AUDIT_TRAIL",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_ADJUSTMENTS_AND_AUDIT_TRAIL",
  "currency": "LKR",
  "summary": [
    {
      "label": "Audit Events",
      "format": "number",
      "value": 27
    },
    {
      "label": "Return Adjustments",
      "format": "number",
      "value": 1
    },
    {
      "label": "Holds Applied",
      "format": "number",
      "value": 1
    },
    {
      "label": "Payout Events",
      "format": "number",
      "value": 2
    }
  ],
  "total": 27,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "date": "2026-12-09",
      "time": "00:09:23",
      "actor": 1,
      "entity": "bag",
      "action": "COST",
      "before": null,
      "after": 350,
      "reason": "Supplier invoice INV-01"
    }
  ]
}
```

<a id="example-dropshipper_shop_overview"></a>

### DROPSHIPPER_SHOP_OVERVIEW · Shop Overview

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_SHOP_OVERVIEW",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_SHOP_OVERVIEW",
  "currency": "LKR",
  "summary": [
    {
      "label": "Orders",
      "format": "number",
      "value": 4
    },
    {
      "label": "Net Customer Cash",
      "format": "money",
      "value": 1000
    },
    {
      "label": "Realized Earnings",
      "format": "money",
      "value": 270
    },
    {
      "label": "Units Ordered",
      "format": "number",
      "value": 4
    }
  ],
  "total": 4,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "status": "PENDING",
      "orders": 1,
      "units": 1,
      "collected": 0,
      "refund": 0,
      "netcash": 0,
      "store": 0,
      "logistics": 0,
      "earning": 0
    }
  ]
}
```

<a id="example-dropshipper_customer_confirmation_and_follow_up"></a>

### DROPSHIPPER_CUSTOMER_CONFIRMATION_AND_FOLLOW_UP · Customer Confirmation & Follow-up

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_CUSTOMER_CONFIRMATION_AND_FOLLOW_UP",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_CUSTOMER_CONFIRMATION_AND_FOLLOW_UP",
  "currency": "LKR",
  "summary": [
    {
      "label": "Orders to Review",
      "format": "number",
      "value": 1
    },
    {
      "label": "Awaiting Confirmation",
      "format": "number",
      "value": 1
    },
    {
      "label": "Call Attempts",
      "format": "number",
      "value": 1
    },
    {
      "label": "Confirmed",
      "format": "number",
      "value": 0
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "id": "MXF1MTES-NS3NR8",
      "customer": "Sample Buyer",
      "phone": "***0000",
      "status": "PENDING",
      "calls": 1,
      "lastcall": "2026-12-08T18:39:24.034Z",
      "followup": "2026-12-09T18:39:24.031Z",
      "note": "Customer requested another call",
      "order_pk": 1
    }
  ]
}
```

<a id="example-dropshipper_customer_history"></a>

### DROPSHIPPER_CUSTOMER_HISTORY · Customer History

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_CUSTOMER_HISTORY",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_CUSTOMER_HISTORY",
  "currency": "LKR",
  "summary": [
    {
      "label": "Customers",
      "format": "number",
      "value": 1
    },
    {
      "label": "Orders",
      "format": "number",
      "value": 4
    },
    {
      "label": "Delivered Orders",
      "format": "number",
      "value": 1
    },
    {
      "label": "Retained Product Spend",
      "format": "money",
      "value": 1000
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "customer": "Sample Buyer",
      "city": "Akkaraipattu",
      "orders": 4,
      "delivered": 1,
      "exceptions": 1,
      "spend": 1000,
      "date": "2026-12-09"
    }
  ]
}
```

<a id="example-main_store_order_details"></a>

### MAIN_STORE_ORDER_DETAILS · Order Details Report

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_ORDER_DETAILS",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_ORDER_DETAILS",
  "currency": "LKR",
  "summary": [
    {
      "label": "Total Orders",
      "format": "number",
      "value": 4
    },
    {
      "label": "Total Units",
      "format": "number",
      "value": 4
    },
    {
      "label": "Awaiting Confirmation",
      "format": "number",
      "value": 1
    },
    {
      "label": "Delivered",
      "format": "number",
      "value": 1
    }
  ],
  "total": 4,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "id": "MXF1MTES-NS3NR8",
      "shop": "Sample Shop",
      "product": "Canvas bag",
      "qty": 1,
      "status": "PENDING",
      "date": "2026-12-09",
      "delivery": null,
      "customer": "Sample Buyer",
      "city": "Akkaraipattu",
      "billed": 1000,
      "tracking": null,
      "order_pk": 1
    }
  ]
}
```

<a id="example-main_store_sales"></a>

### MAIN_STORE_SALES · Sales Report

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_SALES",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_SALES",
  "currency": "LKR",
  "summary": [
    {
      "label": "Gross Product Sales",
      "format": "money",
      "value": 2000
    },
    {
      "label": "Units Retained",
      "format": "number",
      "value": 1
    },
    {
      "label": "Net Product Sales",
      "format": "money",
      "value": 1000
    },
    {
      "label": "Product Margin",
      "format": "money",
      "value": 400
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "sku": "BAG-01",
      "product": "Canvas bag",
      "orders": 2,
      "units": 1,
      "returns": 1,
      "gross": 2000,
      "discount": 0,
      "refund": 1000,
      "net": 1000,
      "store": 600,
      "margin": 400
    }
  ]
}
```

<a id="example-main_store_order_earnings"></a>

### MAIN_STORE_ORDER_EARNINGS · Order Earnings Report

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_ORDER_EARNINGS",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_ORDER_EARNINGS",
  "currency": "LKR",
  "summary": [
    {
      "label": "Customer Collected",
      "format": "money",
      "value": 2000
    },
    {
      "label": "Customer Refunds",
      "format": "money",
      "value": 1000
    },
    {
      "label": "Logistics Cost",
      "format": "money",
      "value": 130
    },
    {
      "label": "Final Earnings",
      "format": "money",
      "value": 270
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "id": "MXF1MTGI-Q0LPHS",
      "shop": "Sample Shop",
      "status": "DELIVERED",
      "collected": 1000,
      "refund": 0,
      "store": 600,
      "logistics": 50,
      "earning": 350,
      "bucket": "Paid",
      "order_pk": 3
    }
  ]
}
```

<a id="example-main_store_settlement_and_balance"></a>

### MAIN_STORE_SETTLEMENT_AND_BALANCE · Settlement & Balance Statement

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_SETTLEMENT_AND_BALANCE",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_SETTLEMENT_AND_BALANCE",
  "currency": "LKR",
  "summary": [
    {
      "label": "Available for Payout",
      "format": "money",
      "value": -430
    },
    {
      "label": "Already Paid",
      "format": "money",
      "value": 700
    },
    {
      "label": "On Hold",
      "format": "money",
      "value": 0
    },
    {
      "label": "Awaiting Remittance",
      "format": "money",
      "value": 0
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "shop": "Sample Shop",
      "opening": 0,
      "released": 1050,
      "loss": -780,
      "paid": 700,
      "available": -430,
      "held": 0,
      "awaiting": 0,
      "estimated": 800
    }
  ]
}
```

<a id="example-main_store_payout_history"></a>

### MAIN_STORE_PAYOUT_HISTORY · Payout History

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_PAYOUT_HISTORY",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_PAYOUT_HISTORY",
  "currency": "LKR",
  "summary": [
    {
      "label": "Payout Batches",
      "format": "number",
      "value": 2
    },
    {
      "label": "Released Credits",
      "format": "money",
      "value": 700
    },
    {
      "label": "Batch Deductions",
      "format": "money",
      "value": 0
    },
    {
      "label": "Transferred",
      "format": "money",
      "value": 700
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "batch": 19,
      "shop": "Sample Shop",
      "date": "2026-12-09",
      "id": "MXF1MTGI-Q0LPHS",
      "released": 350,
      "deductions": 0,
      "paid": 350,
      "reference": "BANK-01",
      "status": "Paid",
      "credits": [
        {
          "amount": 350,
          "order_id": 3
        }
      ],
      "debits": []
    }
  ]
}
```

<a id="example-main_store_returns_and_failed_deliveries"></a>

### MAIN_STORE_RETURNS_AND_FAILED_DELIVERIES · Returns & Failed Deliveries

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "MAIN_STORE_RETURNS_AND_FAILED_DELIVERIES",
  "page": 1,
  "limit": 1,
  "shop_id": 7,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "MAIN_STORE_RETURNS_AND_FAILED_DELIVERIES",
  "currency": "LKR",
  "summary": [
    {
      "label": "Exception Orders",
      "format": "number",
      "value": 1
    },
    {
      "label": "Customer Refunds",
      "format": "money",
      "value": 1000
    },
    {
      "label": "Logistics Charged",
      "format": "money",
      "value": 80
    },
    {
      "label": "Earnings Impact",
      "format": "money",
      "value": -80
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "id": "MXF1MTHM-STUIM5",
      "shop": "Sample Shop",
      "status": "RETURNED",
      "reason": null,
      "refund": 1000,
      "reversed": 600,
      "logistics": 80,
      "earning": -80,
      "stock": "Restock recorded",
      "order_pk": 4
    }
  ]
}
```

<a id="example-dropshipper_order_details"></a>

### DROPSHIPPER_ORDER_DETAILS · Order Details Report

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_ORDER_DETAILS",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_ORDER_DETAILS",
  "currency": "LKR",
  "summary": [
    {
      "label": "Total Orders",
      "format": "number",
      "value": 4
    },
    {
      "label": "Total Units",
      "format": "number",
      "value": 4
    },
    {
      "label": "Awaiting Confirmation",
      "format": "number",
      "value": 1
    },
    {
      "label": "Delivered",
      "format": "number",
      "value": 1
    }
  ],
  "total": 4,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "id": "MXF1MTES-NS3NR8",
      "shop": "Sample Shop",
      "product": "Canvas bag",
      "qty": 1,
      "status": "PENDING",
      "date": "2026-12-09",
      "delivery": null,
      "customer": "Sample Buyer",
      "city": "Akkaraipattu",
      "billed": 1000,
      "tracking": null,
      "order_pk": 1
    }
  ]
}
```

<a id="example-dropshipper_sales"></a>

### DROPSHIPPER_SALES · Sales Report

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_SALES",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_SALES",
  "currency": "LKR",
  "summary": [
    {
      "label": "Gross Product Sales",
      "format": "money",
      "value": 2000
    },
    {
      "label": "Units Retained",
      "format": "number",
      "value": 1
    },
    {
      "label": "Net Product Sales",
      "format": "money",
      "value": 1000
    },
    {
      "label": "Product Margin",
      "format": "money",
      "value": 400
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "sku": "BAG-01",
      "product": "Canvas bag",
      "orders": 2,
      "units": 1,
      "returns": 1,
      "gross": 2000,
      "discount": 0,
      "refund": 1000,
      "net": 1000,
      "store": 600,
      "margin": 400
    }
  ]
}
```

<a id="example-dropshipper_order_earnings"></a>

### DROPSHIPPER_ORDER_EARNINGS · Order Earnings Report

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_ORDER_EARNINGS",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_ORDER_EARNINGS",
  "currency": "LKR",
  "summary": [
    {
      "label": "Customer Collected",
      "format": "money",
      "value": 2000
    },
    {
      "label": "Customer Refunds",
      "format": "money",
      "value": 1000
    },
    {
      "label": "Logistics Cost",
      "format": "money",
      "value": 130
    },
    {
      "label": "Final Earnings",
      "format": "money",
      "value": 270
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "id": "MXF1MTGI-Q0LPHS",
      "shop": "Sample Shop",
      "status": "DELIVERED",
      "collected": 1000,
      "refund": 0,
      "store": 600,
      "logistics": 50,
      "earning": 350,
      "bucket": "Paid",
      "order_pk": 3
    }
  ]
}
```

<a id="example-dropshipper_settlement_and_balance"></a>

### DROPSHIPPER_SETTLEMENT_AND_BALANCE · Settlement & Balance Statement

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_SETTLEMENT_AND_BALANCE",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_SETTLEMENT_AND_BALANCE",
  "currency": "LKR",
  "summary": [
    {
      "label": "Available for Payout",
      "format": "money",
      "value": -430
    },
    {
      "label": "Already Paid",
      "format": "money",
      "value": 700
    },
    {
      "label": "On Hold",
      "format": "money",
      "value": 0
    },
    {
      "label": "Awaiting Remittance",
      "format": "money",
      "value": 0
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "shop": "Sample Shop",
      "opening": 0,
      "released": 1050,
      "loss": -780,
      "paid": 700,
      "available": -430,
      "held": 0,
      "awaiting": 0,
      "estimated": 800
    }
  ]
}
```

<a id="example-dropshipper_payout_history"></a>

### DROPSHIPPER_PAYOUT_HISTORY · Payout History

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_PAYOUT_HISTORY",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_PAYOUT_HISTORY",
  "currency": "LKR",
  "summary": [
    {
      "label": "Payout Batches",
      "format": "number",
      "value": 2
    },
    {
      "label": "Released Credits",
      "format": "money",
      "value": 700
    },
    {
      "label": "Batch Deductions",
      "format": "money",
      "value": 0
    },
    {
      "label": "Transferred",
      "format": "money",
      "value": 700
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "batch": 19,
      "shop": "Sample Shop",
      "date": "2026-12-09",
      "id": "MXF1MTGI-Q0LPHS",
      "released": 350,
      "deductions": 0,
      "paid": 350,
      "reference": "BANK-01",
      "status": "Paid",
      "credits": [
        {
          "amount": 350,
          "order_id": 3
        }
      ],
      "debits": []
    }
  ]
}
```

<a id="example-dropshipper_returns_and_failed_deliveries"></a>

### DROPSHIPPER_RETURNS_AND_FAILED_DELIVERIES · Returns & Failed Deliveries

**Preview** `POST /api/v1/reports/preview`  
**Excel** `POST /api/v1/reports/export`

Request body for either operation

```json
{
  "report_id": "DROPSHIPPER_RETURNS_AND_FAILED_DELIVERIES",
  "page": 1,
  "limit": 1,
  "currency": "LKR"
}
```

Preview response body

```json
{
  "report_id": "DROPSHIPPER_RETURNS_AND_FAILED_DELIVERIES",
  "currency": "LKR",
  "summary": [
    {
      "label": "Exception Orders",
      "format": "number",
      "value": 1
    },
    {
      "label": "Customer Refunds",
      "format": "money",
      "value": 1000
    },
    {
      "label": "Logistics Charged",
      "format": "money",
      "value": 80
    },
    {
      "label": "Earnings Impact",
      "format": "money",
      "value": -80
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 1,
  "rows": [
    {
      "id": "MXF1MTHM-STUIM5",
      "shop": "Sample Shop",
      "status": "RETURNED",
      "reason": null,
      "refund": 1000,
      "reversed": 600,
      "logistics": 80,
      "earning": -80,
      "stock": "Restock recorded",
      "order_pk": 4
    }
  ]
}
```

