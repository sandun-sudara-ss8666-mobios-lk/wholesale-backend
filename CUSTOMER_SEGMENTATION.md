# Customer segmentation

The vendor admin page at `/customers/segments` uses the `customer-segments` API. Run migrations `1797984000000-CustomerSegmentation` and `1798070400000-SegmentRollingThirtyDays` before deploying the backend.

## Rules

Each shop has exactly four editable rules: Bronze, Silver, Gold, and Platinum. The default order ranges for the rolling last 30×24 hours are 1–2, 3–5, 6–10, and 10 or more. Platinum wins at 10 because ties are resolved from highest to lowest. A rule may use an order count range, a minimum total spend, or both. Each metric independently selects `LAST_30_DAYS` or `ALL_TIME`. Enabled metrics are combined with AND. Customers matching no rule are `UNSEGMENTED`. The migration carries saved `MONTH` frequency and spend thresholds over to `LAST_30_DAYS`.

`LAST_30_DAYS` uses a rolling 30×24-hour window ending at the API request time. Counts and spend use orders currently in `DELIVERED`, `HAND_OVER`, or `COMPLETED` status, based on order creation time. Pending, canceled, and returned orders do not count. Results are computed on request, so status and rule changes do not require a background job. The vendor screen refreshes while open and whenever it becomes visible. The API retains `monthCount` and `monthSpend` for existing consumers; the segmentation page and CSV use `last30Count` and `last30Spend`.

Accounts are scoped by vendor, which has one shop. Checkout tokens carry that vendor ID, and order creation verifies it against the quoted shop. Checkout guest email reuse and registered login lookup are scoped to the vendor. Only orders with both `shopId` and `userId` contribute to the metrics. A legacy guest account without a vendor is adopted on checkout when all its linked orders belong to this one shop. Historical guest accounts linked to more than one shop stay untouched and require separate reconciliation.

## Vendor API

- `GET /customer-segments?search=&segment=ALL&page=1&limit=10`: rules, counts, and a paginated customer list.
- `PUT /customer-segments/rules`: `{ "rules": [{ "segment": "BRONZE", "frequencyMin": 1, "frequencyMax": 2, "frequencyPeriod": "LAST_30_DAYS", "spendMin": null, "spendPeriod": "LAST_30_DAYS" }, ...] }`. Send all four rules. Saving is transactional.
- `GET /customer-segments/export?search=&segment=ALL`: CSV for the same filter.
- `GET /customer-segments/:id`: one shop customer and up to 50 recent orders.

All routes require a shop owner vendor session. The shop is resolved from the authenticated vendor, not from a client supplied shop ID.
