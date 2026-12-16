# Subscription Plans, Dynamic Features, and External Synchronization

## Overview

This document summarizes the backend implementation for subscription-plan pricing,
dynamic plan features, external service-provider synchronization, external vendor
registration, and subscription-status updates.

The implementation adds the following capabilities:

- Separate monthly and one-time setup prices for subscription plans.
- Active/inactive subscription-plan lifecycle management.
- Reusable dynamic feature definitions with strongly typed plan-specific values.
- Customer-facing display text for every feature assigned to a plan.
- API-key-protected subscription-plan APIs for external service providers.
- Reliable webhook delivery records with retry and stale-job recovery.
- External vendor registration using a unique external reference.
- External subscription status updates.
- Removal of feature `sort_order` from the UI, requests, storage model, and API
  response. Feature arrays are consumed in the order returned by the API.

The application base path is:

```text
/api/v1
```

## Architecture

The implementation is divided into four areas:

1. `subscription-plan` owns plans, feature definitions, typed feature values, and
   plan lifecycle rules.
2. `subscription-sync` creates synchronization events and delivers webhook
   notifications to enabled service providers.
3. `service-provider` authenticates external integrations with `x-api-key` and
   exposes the external plan read API.
4. `vendor` stores external references and subscription states for vendors created
   or managed by an external service.

## Data Model

### `subscription_plan`

Important fields include:

| Field | Purpose |
| --- | --- |
| `price` | Recurring monthly price. Internal responses also expose it as `monthly_price`. |
| `setup_price` | One-time setup price, stored as `DECIMAL(18,2)`. |
| `subscription_days` | Duration of the plan. |
| `is_default` | Existing `Y`/`N` default-plan flag. |
| `is_active` | Controls whether the plan can be selected for new active subscriptions. |
| `version` | Optimistic version inherited from `Auditable`; used by synchronization consumers. |
| `grace_period_days` | Additional days of access after the billing term. |
| `payment_reminder_days` | Days before the term ends to send the renewal reminder. |

New plans are active by default. A default plan cannot be inactivated, and an
inactive plan cannot be selected as the default.

### `subscription_feature`

Stores reusable feature definitions:

| Field | Purpose |
| --- | --- |
| `feature_key` | Unique lowercase snake-case integration key. |
| `name` | Human-readable feature name. |
| `value_type` | One of `boolean`, `integer`, `decimal`, `string`, or `enum`. |

The value type cannot be changed after the feature has been assigned to a plan.

### `subscription_plan_feature`

Joins a feature definition to a subscription plan and stores the plan-specific
value. The combination of `plan_id` and `feature_id` is unique.

Typed values are stored in exactly one of these columns:

- `value_boolean`
- `value_integer`
- `value_decimal`
- `value_string`

The database check constraint ensures exactly one typed value is populated.
`display_text` stores the customer-facing sentence for that plan and feature.

There is no `sort_order` field. Clients should keep the feature order returned by
the API unless they apply their own presentation rule.

### `service_providers`

Synchronization-related fields:

| Field | Purpose |
| --- | --- |
| `api_key` | Authenticates calls made by the external provider. |
| `webhook_url` | HTTPS endpoint that receives plan-change notifications. |
| `webhook_enabled` | Enables delivery creation for this provider. |

### `subscription_sync_event`

Stores one immutable plan-change event:

- UUID `event_id`
- `subscription_plan_id`
- `plan_version`
- event type
- UTC occurrence time

Supported event types are:

- `subscription-plan.created`
- `subscription-plan.updated`
- `subscription-plan.inactivated`

### `subscription_sync_delivery`

Stores one delivery for each event/provider pair. Its lifecycle is:

```text
PENDING -> PROCESSING -> DELIVERED
                    \-> FAILED -> PROCESSING
```

It records attempt count, retry time, processing start, delivery time, the last
HTTP response status, and the last error.

### `vendor`

External subscription integration uses:

| Field | Purpose |
| --- | --- |
| `externalRefId` | Unique identifier supplied by the external system. |
| `externalType` | Source system, currently `BIZZBUDDY`. |
| `subscription_status` | `ACTIVE`, `CANCELLED`, `EXPIRED`, or `SUSPENDED`. |
| `subscriptionPlan` | Current Marketplace subscription plan. |
| `is_subscription_expired` | Updated from the external subscription status. |

## Subscription features and limits

The plan editor assigns `product_limit` and `banner_limit` in
`subscription_plan_feature`. The integer is the enforced limit. The same row
stores editable customer-facing display text. An unassigned limit contributes
zero slots. Active purchased bundles add capacity. Featured and New Arrival
are product labels.

A catalog product takes one slot when added to a shop, including when saved
unpublished. Restoring it takes a slot again. An active shop banner takes one
banner slot. Reducing a limit preserves existing listings. Operations consuming
capacity lock the shop and check usage in the same transaction as the write.

Startup ensures all five predefined definitions exist. If no default plan
exists, it creates a free Default plan with 10 products, 5 active banners,
quotations, storefront access, and the verified badge enabled. Existing defaults
retain their assignments. Run the quota migration before starting updated code
against an existing database, with TypeORM schema synchronization disabled.

## Internal Subscription APIs

These routes use the existing application response wrapper. Their access control
follows the authentication middleware and guards configured by the application.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/subscription-plan/create` | Create a plan and its feature values. |
| `POST` | `/api/v1/subscription-plan/update` | Update a plan and upsert its feature values. |
| `POST` | `/api/v1/subscription-plan/list` | Return the internal paginated plan list. |
| `POST` | `/api/v1/subscription-plan/update/default` | Select the default active plan. |
| `POST` | `/api/v1/subscription-plan/inactivate` | Inactivate a non-default plan. |
| `POST` | `/api/v1/subscription-plan/feature/create` | Create a feature definition. |
| `POST` | `/api/v1/subscription-plan/feature/update` | Update a feature definition. |
| `POST` | `/api/v1/subscription-plan/feature/list` | List feature definitions. |
| `POST` | `/api/v1/subscription-plan/feature/assign` | Assign one feature to one plan. |
| `POST` | `/api/v1/subscription-plan/feature/value/update` | Update a plan-specific feature value. |
| `POST` | `/api/v1/subscription-plan/features` | List the features assigned to one plan. |

### Create a feature definition

```json
{
  "feature_key": "analytics_enabled",
  "name": "Analytics",
  "value_type": "boolean"
}
```

### Assign or update a plan feature

```json
{
  "plan_id": 4,
  "feature_id": 12,
  "value": true,
  "display_text": "Advanced analytics included"
}
```

The runtime value must match the feature definition:

- `boolean`: JavaScript boolean
- `integer`: whole number
- `decimal`: finite number
- `string`: string
- `enum`: string (currently stored and validated as a string)

### Create or update a plan with features

```json
{
  "subscription_name": "Glow-Up",
  "price": 5000,
  "setup_price": 50000,
  "subscription_days": 30,
  "grace_period_days": 5,
  "payment_reminder_days": 3,
  "is_quotation_enabled": true,
  "is_store_enabled": true,
  "is_verified_badge_enabled": true,
  "features": [
    {
      "feature_key": "product_limit",
      "value": 100,
      "display_text": "Up to 100 products"
    }
  ]
}
```

## External Service-Provider APIs

All external routes require:

```http
x-api-key: <service-provider-api-key>
```

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/service-provider/subscription-plans` | Paginated plan display model. Supports `page`, `limit`, and `updated_after`. |
| `GET` | `/api/v1/service-provider/subscription-plans/:id` | Fetch one plan display model. |
| `POST` | `/api/v1/service-provider/vendor/register` | Register an external vendor after purchase. |
| `POST` | `/api/v1/service-provider/vendor/subscription/status` | Update the vendor's external subscription status. |

`limit` must be between 1 and 500. `updated_after` must be a valid ISO-8601 date.

### External plan response

```json
{
  "id": 4,
  "subscription_name": "Glow-Up",
  "monthly_price": 5000,
  "setup_price": 50000,
  "subscription_days": 30,
  "is_default": "N",
  "is_active": true,
  "version": 3,
  "features": [
    {
      "id": 12,
      "key": "analytics_enabled",
      "name": "Analytics",
      "type": "boolean",
      "value": true,
      "display_text": "Advanced analytics included"
    }
  ]
}
```

The external response intentionally excludes internal audit fields and legacy
entitlement storage details.

### Update an external vendor subscription

```json
{
  "externalRefId": 90421,
  "subscription_status": "ACTIVE",
  "subscription_plan_id": 4
}
```

An `ACTIVE` status requires an active plan. Non-active statuses set
`is_subscription_expired` to `Y`; `ACTIVE` sets it to `N`.

## Plan Lifecycle and Synchronization

The main lifecycle is:

```text
Admin change
  -> database transaction
  -> plan/version update
  -> synchronization event
  -> one delivery per enabled provider with a webhook URL
  -> immediate worker attempt
  -> delivered or retried
```

Events and their delivery rows are created in the same transaction as the plan
change. This prevents a committed plan update from being lost before delivery is
recorded.

The webhook request is:

```http
POST <service-provider.webhook_url>
Content-Type: application/json
x-api-key: <service-provider.api_key>
```

```json
{
  "eventId": "04971b3b-bfab-4bb1-ab86-b8165a10746d",
  "type": "subscription-plan.updated",
  "subscriptionPlanId": 4,
  "version": 3,
  "occurredAt": "2026-10-22T10:30:00.000Z"
}
```

The notification is deliberately small. The receiver should acknowledge the
notification and refetch the authoritative plan through the service-provider API.
It should use `eventId` for idempotency and `version` to reject stale updates.

### Worker behavior

- Starts an immediate delivery pass during module initialization.
- Runs another pass every five minutes.
- Processes up to 100 due deliveries per pass.
- Uses a 10-second webhook timeout.
- Treats HTTP 2xx as delivered.
- Records non-2xx responses and network errors as failures.
- Retries failed deliveries after five minutes.
- Recovers deliveries left in `PROCESSING` for more than ten minutes.
- Uses an atomic status update to reduce duplicate claims.

Webhook receivers must still be idempotent because distributed delivery cannot
guarantee exactly-once processing.

## Admin UI Contract

The admin application uses the dynamic feature APIs with the following behavior:

- Each feature is displayed in one row on desktop.
- The assignment switch label is the feature name without an `Include` prefix.
- The value control label is dynamic, for example `Analytics value`.
- Boolean values use a bordered input-sized container with the switch and value
  label inside it.
- String, integer, decimal, and enum values use the appropriate typed input.
- The customer copy field is labelled `Display text`.
- `sort_order` is not sent or expected.
- On narrow screens the row can stack responsively.

## Database Setup

The Nest runtime configuration loads entities automatically, but schema
synchronization only runs when this environment variable is explicitly enabled:

```env
DATABASE_SYNCHRONIZE=true
```

Automatic synchronization is suitable only for disposable local development
databases. Keep it disabled in shared, staging, and production environments.

The TypeORM CLI data source is:

```text
src/database/data-source.ts
```

It has `synchronize: false` and expects migration files under:

```text
src/database/migrations/*.ts
```

Generate and inspect a migration after all entity changes are present:

```bash
npx typeorm-ts-node-commonjs migration:generate \
  src/database/migrations/AddSubscriptionIntegration \
  -d src/database/data-source.ts
```

Run approved migrations with:

```bash
npx typeorm-ts-node-commonjs migration:run \
  -d src/database/data-source.ts
```

The migration must cover, as applicable:

- `subscription_plan.setup_price`
- `subscription_plan.is_active`
- dynamic feature tables and typed value columns
- removal of `subscription_plan_feature.sort_order`
- service-provider webhook columns
- vendor external subscription columns and indexes
- `subscription_sync_event`
- `subscription_sync_delivery`

### Missing sync-table startup error

If startup logs contain:

```text
Table '<database>.subscription_sync_delivery' doesn't exist
```

the worker has started successfully at the application level, but the database
schema is older than the entity model. Create and run the required migration, then
restart the backend. Merely declaring the entity does not create the table while
`DATABASE_SYNCHRONIZE` is false.

## Configuration Checklist

- Configure the normal `DATABASE_*` environment variables.
- Keep `DATABASE_SYNCHRONIZE=false` outside disposable local development.
- Create a strong unique API key for every service provider.
- Store API keys as secrets and transmit them only over HTTPS.
- Configure an HTTPS `webhook_url` and set `webhook_enabled=true` for providers
  that should receive plan notifications.
- Make the receiver idempotent using `eventId`.
- Refetch plan data after a webhook instead of treating the notification as the
  complete plan record.
- Monitor failed delivery records and repeated webhook errors.

## Important Source Files

| Area | Files |
| --- | --- |
| Plan logic | `src/subscription-plan/subscription-plan.service.ts` |
| Plan endpoints | `src/subscription-plan/subscription-plan.controller.ts` |
| Plan DTOs | `src/subscription-plan/dto/` |
| Plan and feature entities | `src/subscription-plan/entities/` |
| Sync worker | `src/subscription-sync/subscription-sync.service.ts` |
| Sync entities | `src/subscription-sync/entities/` |
| Provider endpoints | `src/service-provider/service-provider.controller.ts` |
| Provider authentication | `src/service-provider/service-provider.service.ts` |
| Vendor subscription updates | `src/vendor/vendor.service.ts` |
| CLI data source | `src/database/data-source.ts` |

## Verification

Build the backend:

```bash
npm run build
```

Run the test suite without Watchman if the local sandbox cannot access Watchman's
state directory:

```bash
npm test -- --runInBand --watchman=false
```

Useful focused tests include:

```bash
npx jest src/subscription-plan/subscription-plan-sync-response.spec.ts \
  --runInBand --watchman=false

npx jest src/subscription-sync/subscription-sync.service.spec.ts \
  --runInBand --watchman=false

npx jest src/service-provider/service-provider.service.spec.ts \
  --runInBand --watchman=false
```

Before deployment, verify:

1. Required migrations have run against the target database.
2. Both synchronization tables exist.
3. Feature responses do not contain `sort_order`.
4. Monthly and setup prices are returned as numbers.
5. Inactive plans are not offered for new subscriptions.
6. API-key validation rejects missing or invalid keys.
7. A test webhook reaches the configured receiver and transitions to `DELIVERED`.
8. Failed delivery details and retry timestamps are recorded.

## Operational Notes

- All application dates run in UTC because `process.env.TZ` is set during
  bootstrap.
- The worker logs delivery-loop failures without terminating the Nest process.
- A missing synchronization table will therefore produce a logged error on every
  scheduled pass until the schema is corrected.
- Plan changes, default-plan changes, feature changes, and inactivation can produce
  synchronization events.
- Consumers should compare plan `version` values before overwriting cached data.
- API keys are currently stored on the service-provider record; production secret
  handling and rotation procedures should be defined operationally.
