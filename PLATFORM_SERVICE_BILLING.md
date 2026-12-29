# Platform Service & Credit-Based SMS Billing

SMS settings are edited within **Plan features**, below Banner count. Enabling SMS reveals credit count and optional customer display text (up to 255 characters). Text and count use the existing `sms_credits` feature assignment and appear in the plan's feature list. The subscription drawer no longer collects a per-SMS price or warning threshold. Existing prices are retained on update. The backend warning default is 20%; migration `1798510000000-SmsWarningDefault` updates the database default and existing 50% defaults while preserving other configured percentages. Restart the API to register the SMS feature definition.

The reseller dashboard now shows live subscription capacity and SMS credit usage below its summary cards. Subscription plans support SMS enablement, included credits, per-SMS pricing, warning thresholds and bundle top-ups. Bundles support an `SMS Credits` option.

## APIs

- `GET /sms-credits/dashboard` returns the reseller's enabled state, price, balance, allocated/consumed credits, warning threshold and unexpired FEFO allocations.
- `GET /sms-credits/ledger?page=1&limit=50` returns the reseller credit audit history.
- `POST /sms-credits/allocate/:vendorId` accepts `{ credits, reason }` for an authorized admin allocation.
- Existing subscription and bundle create/update APIs accept `sms_notifications_enabled`, `sms_included_credits`, `sms_price_cents`, `sms_warning_threshold`, `sms_bundle_topups_enabled`, and `sms_credit_count`. The existing capacity response now also returns `productLimit` and `usedProducts` for the dashboard.

## Credit lifecycle

Migration `1798500000000-SmsCredits` adds the plan and bundle fields and creates `sms_credit_allocation` and `sms_credit_transaction`. Credits are independent allocations with source, purchase reference, remaining balance and expiry. Consumption is FEFO and reserved atomically. A gateway-accepted catalogue digest consumes one credit. A definitive delivery failure restores it. Allocation and event references are idempotent, and all allocation, deduction and refund events are auditable.

The existing gateway configuration remains authoritative: `SMS_ENABLED`, `SMS_URL`, `SMS_USERNAME`, `SMS_PASSWORD`, `SMS_SRC`, and optional `SMS_TIMEOUT_MS`. No successful delivery is simulated when the gateway is unavailable.

## Bundle checkout and payment verification

- Existing `/bundle-payment` and `/payment` routes now reload the selected package from the existing listing APIs using `?package=<id>`. Refresh and direct links retain the selection. Missing, hidden or invalid packages show an actionable error.
- The reseller bundle and subscription lists use shared responsive package cards. Checkout shows API pricing, actual validity, included benefits and the total due. Bundles have no monthly or setup fee label.
- `POST /payments/create` uses the existing request fields (`vendor_id`, `data_id`, `data_type`, `payment_method`, `remark`, `ref_image`, `return_url_base`) and optionally accepts a UUID `requestId`. Bank transfer retries with the same reseller and request ID return the original `{ payment }` instead of creating another record. Prices always come from the backend.
- Bank transfer requires a receipt and stays `PENDING` until approval. SMS bundles offer bank transfer; online payment is visibly disabled. The API also enforces SMS top-up eligibility and rejects online SMS bundle payments.
- `POST /payments/approve` retains its existing `paymeni_id`, `status` and `payment_reject_note` request fields. Bundle decisions require Super Admin. Approval locks the payment and reseller, adds the purchased bundle and SMS credits, and updates payment status in one transaction. A repeated identical decision returns the settled record; a conflicting decision is rejected. Card purchases require a confirmed gateway callback.
- Migration `1798520000000-BundlePaymentSnapshot` adds nullable `payments.bundle_snapshot`. Purchased bundle metadata, SMS quantity and duration are captured before payment. Approval uses those SMS/validity values even when the bundle definition changes while verification is pending. Other product/banner capacity calculations continue to use the existing bundle relationship.
- Active bundle cards use the purchase's `expire_date`, rather than the bundle definition's creation date.

## Verification

Frontend build, targeted frontend lint and backend TypeScript checks passed. Focused tests cover checkout details, missing/hidden packages, receipt requirements, eligibility, reseller ownership, pending bank transfers, retry handling, approval/rejection, repeated callbacks and allocation failure. Browser checks with intercepted API fixtures cover selection, checkout refresh, receipt upload, submitted request fields, pending confirmation, missing selection and responsive layouts at 1440, 1024 and 390 pixels.

Run the database migrations before starting the updated backend. Live bank settlement and external card/SMS providers were not exercised; automated checks use fixtures and mocks.
