# Frontend API guide — COD orders and reports

**Base path** `/api/v1`. Paths below are relative to it. Send JSON with `Content-Type: application/json` and the appropriate session's `Authorization: Bearer <token>`. Examples use fictional data. Where a response is marked “excerpt”, the server returns additional fields.

## Which endpoint should the screen call?

| Screen or action | Method and path | Result |
|---|---|---|
| Vendor report table | POST /vendor-report/preview | Paginated JSON rows for one vendor |
| Vendor report KPI cards | POST /vendor-report/summary | Totals for the selected report and filters |
| Vendor report download | POST /vendor-report/generate | Excel file |
| Main-store report table or download | POST /admin-report/preview or /admin-report/generate | Paginated JSON or Excel |
| Checkout | POST /order/quote then POST /order/create | Price token, then customer order reference |
| Fulfillment queue | GET /order/fulfillment | Orders, items, shop, address, status history and shipment identifiers |
| Vendor filter options | GET /order/fulfillment/vendors | Vendors with orders, for central admin |
| Confirm, cancel, process or record a delivery outcome | POST /order/status/update | Updated order. Processing creates the delivery automatically |
| Record actual COD, fees, refunds or remittance | PATCH /order/:id/delivery/amounts | Updated delivery amounts |

The **[full report catalogue](README-report-catalogue.md)** documents all 22 role-specific views, report ledger writes, and complete sample requests and responses. The routes below remain available for existing clients.

## 1. Read a report

### Vendor preview, summary and Excel

Send the selected **vendor ID**, including when the caller is admin. A vendor session must request its own vendor. Supported `type` values are `ORDER_DETAILS`, `PRODUCT_SALES`, `STOCK_INVENTORY`, and `SALES`. Use `page` and `limit` for preview. Filters include `date_from`, `date_to`, `order_status`, and report-specific customer or product filters.

**POST /vendor-report/preview** — example request

```json
{"type":"ORDER_DETAILS","vendor_id":7,"order_status":"PROCESSING","date_from":"2026-12-01","date_to":"2026-12-08","page":1,"limit":25}
```

Example response. The table rows are at `body.data.data`. The report's `order_code` is the customer-facing order reference. Its `delivery_date` is an estimate calculated from product shipping days. Use fulfillment status history for an actual delivery timestamp.

```json
{
  "status":200,"message":"Report preview generated successfully",
  "data":{
    "currency":"LKR","currentPage":1,"totalPages":1,"total":1,
    "data":[{
      "index":1,"order_code":"MXYZ-AB1234","status":"PROCESSING",
      "created_date":"08/12/2026 09.30AM","delivery_date":"10/12/2026 09.30AM",
      "buyer_name":"Sample Buyer","buyer_phone":"0770000000","buyer_email":"buyer@example.test",
      "shipping_address":"10 Sample Road","billing_address":"10 Sample Road","total_quantity":1,
      "products":[{"product_name":"Sample bag","variant":"Default","quantity":1,"delivery_date":"10/12/2026 09.30AM"}]
    }]
  }
}
```

**POST /vendor-report/summary** — send the same type, vendor and filters. Example response for the request above:

```json
{"status":200,"message":"Report summary generated successfully","data":{"total_orders":1,"total_units":1,"pending_orders":0,"delivered_completed_orders":0,"currency":"LKR"}}
```

**POST /vendor-report/generate** — send the same type, vendor and filters. On success read the response as a binary Excel file, for example with Axios `responseType: "blob"`. Preview pagination applies to the table. Use the selected report currency for money displays.

### Main-store reports

Supported types are `TOTAL_SALES`, `VENDOR_SALES`, `BEST_SELLING_PRODUCTS`, `LOW_PERFORMING_PRODUCTS`, `TOP_VENDORS_BY_SALES_VOLUME`, and `TOP_VENDORS_BY_ORDER_COUNT`. Filters include `vendor_id`, `sub_admin_id`, `order_status`, date range, and `top_count` for rankings. These routes are intended for the main-store UI. These routes require an authenticated admin role.

**POST /admin-report/preview** — example request and response excerpt

```json
{"type":"TOTAL_SALES","vendor_id":7,"order_status":"PROCESSING","page":1,"limit":25}
```

```json
{"status":200,"message":"Report preview generated successfully","data":{"currentPage":1,"totalPages":1,"total":1,"data":[{"index":1,"created_datetime":"08/12/2026 09.30AM","order_id":"MXYZ-AB1234","total":2500,"shop_name":"Sample Shop","status":"PROCESSING"}]}}
```

**POST /admin-report/generate** accepts the same report selection and returns an Excel file. An order total on a sales preview does not establish that COD was collected or remitted.

## 2. Create a COD order

**POST /order/quote** first. Send the same items, shipping method and offer code that checkout will use.

```json
{"product":[{"product_id":"example-product-id","qty":1}],"shipping_method":"DELIVERY"}
```

Response excerpt (raw JSON): `{"currency":"LKR","total":"2500.00","quote_token":"<server-issued-token>"}`. Copy the actual token into checkout. For a variant include its numeric `variation_id` on the item in both calls.

**POST /order/create** — signed-in customer example. Use IDs from the local delivery dropdowns; the city must belong to the district.

```json
{
  "quote_token":"<server-issued-token>","checkout_source":"BUY_NOW","payment_method":"CASH","shipping_method":"DELIVERY",
  "product":[{"product_id":"example-product-id","qty":1}],
  "shipping":{"contact_name":"Sample Buyer","contact_phone":"0770000000","email":"buyer@example.test","address_type":"HOME","country":"LK","city":"Akkaraipattu","district_id":1,"city_id":1,"zip_code":"32400","address":"10 Sample Road"},
  "billing":{"contact_name":"Sample Buyer","contact_phone":"0770000000","email":"buyer@example.test","address_type":"HOME","country":"LK","city":"Akkaraipattu","zip_code":"32400","address":"10 Sample Road"}
}
```

```json
{"status":201,"message":"Order created successfully","data":{"order_id":"MXYZ-AB1234","order_number":"MXYZ-AB1234","checkout_type":"USER","payment_method":"CASH","tracking_id":null,"confirmation_token":null,"account":{"status":"ACTIVE"},"payment_id":82,"gatewayUrl":null,"payment":{"required":false,"gateway_url":null}}}
```

Checkout creates a Pending order and reserves its units immediately. The create response's **string** `order_id` is for the customer. For updates use the **numeric** `id` from the fulfillment queue. Never substitute the payment ID.

## 3. Read and update fulfillment

**GET /order/fulfillment/vendors** — central admin, no body. Example: `[{"id":7,"name":"Sample Shop"}]`.

**GET /order/fulfillment?page=1&vendor=7&status=CONFIRMED** — no body. Page size is 25. Filters are optional. Vendors see their own orders. The response has no marketplace envelope.

```json
{"orders":[{"id":42,"order_id":"MXYZ-AB1234","status":"CONFIRMED","total":2500,"currency":"LKR","tracking_id":null,"waybill_number":null,"shop":{"id":3,"name":"Sample Shop"},"status_history":[{"status":"PENDING","at":"2026-12-08T04:00:00.000Z"},{"status":"CONFIRMED","at":"2026-12-08T04:15:00.000Z"}]}],"total":1}
```

Queue response excerpt. Rows also include `created_datetime`, `shippingAddress`, and `orderProducts`. The filter takes vendor ID 7, not shop ID 3.

**POST /order/status/update** — one whole-order transition per request.

| From | Send as status | Caller |
|---|---|---|
| PENDING | CONFIRMED | Owning vendor after the call |
| PENDING or CONFIRMED | CANCELED | Owning vendor or central admin; include a nonblank note of up to 2,000 characters |
| CONFIRMED | PROCESSING | Central admin |
| PROCESSING | DISPATCHED | Central admin |
| DISPATCHED | DELIVERED, DELIVERY_NOT_COMPLETE, or FAILED_TO_DELIVER | Central admin |
| DELIVERED | HAND_OVER or RETURNED | Central admin |
| DELIVERY_NOT_COMPLETE | DISPATCHED for a retry or FAILED_TO_DELIVER for a final failure | Central admin |
| HAND_OVER or FAILED_TO_DELIVER | RETURNED | Central admin |

`HAND_OVER` records courier cash handover after delivery. It counts as a delivered sale. `DELIVERY_NOT_COMPLETE` is a temporary exception and stays in the dispatch queue. A retry keeps the existing waybill and adds a new dispatch to the history.

**POST /order/payment/status/update** requires a central admin. Send `{"order_id":42,"status":"PAID"}` after HAND_OVER to confirm receipt of the full COD amount. This records collection and remittance, updates the COD payment and order, and records the admin in the financial history in one transaction. A conflicting collection, remittance, refund or fee offset requires reconciliation first. Repeating the same confirmation is safe. A paid order cannot be reset through this endpoint.

**POST /order/list** and **POST /order/export** accept the same exact status filter. Omit it or send an empty string for all orders, including historical statuses. **POST /order/count** returns one count per active status. `packagingCount` means PROCESSING and `outOfDeliveryCount` means DISPATCHED. `completedCount` is the aggregate of delivered and handed-over orders.

Example processing request:

```json
{"order_id":42,"status":"PROCESSING"}
```

Response excerpt:

```json
{"status":200,"message":"Order updated","data":{"id":42,"order_id":"MXYZ-AB1234","status":"PROCESSING","tracking_id":"TRK-A12B-34CD-56EF","waybill_number":"WB-2026-00000042","status_history":[{"status":"PENDING","at":"2026-12-08T04:00:00.000Z"},{"status":"CONFIRMED","at":"2026-12-08T04:15:00.000Z"},{"status":"PROCESSING","at":"2026-12-08T04:30:00.000Z"}]}}
```

For cancellation send `{"order_id":42,"status":"CANCELED","note":"Customer declined during the call"}` while Pending or Confirmed. The note is stored on the history event. Cancellation releases the hold once. Processing consumes it and generates both shipment identifiers on the backend. Retrying the current Processing status reuses them.

## 4. Record money for later reporting

**PATCH /order/42/delivery/amounts** — central admin only, after Processing creates the delivery. Send one or more of the six writable fields. Amounts are **absolute totals** in the order currency. Send JSON numbers, nonnegative, below 10 trillion, with at most two decimal places. Omit fields that should keep their previous values.

Example first update after collection:

```json
{"collected":2500,"outbound_fee":450}
```

Raw response. MySQL decimal values can arrive as strings. A null represents an unrecorded amount, whereas zero is an explicitly recorded amount.

```json
{"order_id":42,"cod_due":"2500.00","collected":"2500.00","outbound_fee":"450.00","return_fee":null,"remitted":null,"refunded":null}
```

For a later remittance send, for example, `{"remitted":2050}`. On a return, enter the actual `return_fee` and `refunded` amounts when known. Neither Delivered nor Returned automatically fills monetary amounts. This PATCH also records a dated financial position. Use `fee_offset` for fees withheld from the bank remittance. See the [full catalogue](README-report-catalogue.md) for reconciliation, payout and settlement reads.

## Error handling

Check the HTTP status and read the response body's message. A status conflict (409) requires refreshing the order. A stale checkout quote requires reviewing the revised totals. Missing orders or delivery records return 404, and a caller without the required role or shop ownership receives 401 or 403.
