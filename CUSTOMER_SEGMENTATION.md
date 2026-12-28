# Customer segmentation

The vendor admin page at `/customers/segments` uses the `customer-segments` API. Run migration `1797984000000-CustomerSegmentation` before deploying the backend.

## Rules

Each shop has exactly four editable rules: Bronze, Silver, Gold, and Platinum. The default order ranges for the current calendar month are 1–2, 3–5, 6–10, and 10 or more. Platinum wins at 10 because ties are resolved from highest to lowest. A rule may use an order count range, a minimum total spend, or both. Each metric independently selects `MONTH` or `ALL_TIME`. Enabled metrics are combined with AND. Customers matching no rule are `UNSEGMENTED`.

`MONTH` uses UTC calendar boundaries. Counts and spend use orders currently in `DELIVERED`, `HAND_OVER`, or `COMPLETED` status, assigned to the month of order creation. Pending, canceled, and returned orders do not count. Results are computed on request, so status, rule, and month changes do not require a background job. The vendor screen refreshes while open and whenever it becomes visible.

Accounts are scoped by vendor, which has one shop. Checkout tokens carry that vendor ID, and order creation verifies it against the quoted shop. Checkout guest email reuse and registered login lookup are scoped to the vendor. Only orders with both `shopId` and `userId` contribute to the metrics. A legacy guest account without a vendor is adopted on checkout when all its linked orders belong to this one shop. Historical guest accounts linked to more than one shop stay untouched and require separate reconciliation.

## Vendor API

- `GET /customer-segments?search=&segment=ALL&page=1&limit=10`: rules, counts, and a paginated customer list.
- `PUT /customer-segments/rules`: `{ "rules": [{ "segment": "BRONZE", "frequencyMin": 1, "frequencyMax": 2, "frequencyPeriod": "MONTH", "spendMin": null, "spendPeriod": "MONTH" }, ...] }`. Send all four rules. Saving is transactional.
- `GET /customer-segments/export?search=&segment=ALL`: CSV for the same filter.
- `GET /customer-segments/:id`: one shop customer and up to 50 recent orders.

All routes require a shop owner vendor session. The shop is resolved from the authenticated vendor, not from a client supplied shop ID.
