# notiq-api

`notiq-api` is the synchronous HTTP REST API service for **Notiq**.

It provides tenant management, API key lifecycle management, subscriber management, template CRUD, and notification dispatch endpoints. Built using **Bun**, **Express.js**, **PostgreSQL**, and **RabbitMQ** adhering to Clean Architecture & Domain-Driven Design (DDD) principles.

---

## 📖 API docs

- `GET /docs` - Swagger UI. Use **Authorize** with the `access_token` from `POST /v1/api/auth/login`.
- `GET /openapi.json` - the OpenAPI 3.1 document.

The document is written in TypeScript, one `*.openapi.ts` file next to each domain's routes (`src/domain/<name>/infrastructure/http`), assembled in `src/infra/http/openapi/openapi.ts`. When you add or change a route, update its `*.openapi.ts` too: `src/infra/http/openapi/openapi.test.ts` fails when a served route is undocumented, a documented route is not served, or an operation's documented security does not match whether it actually requires a token.

## 🔑 Authentication

Two mechanisms, for two kinds of caller:

- **JWT (management routes)** - tenants, API keys, subscribers and templates.
  - `POST /v1/api/tenants` - sign up (public).
  - `POST /v1/api/auth/login` - `{ "email", "password" }` returns `{ access_token, token_type: "Bearer", expires_in, tenant }`.
  - Send `Authorization: Bearer <access_token>` on every other management route.
  - Requires `JWT_SECRET` (at least 32 characters; the API refuses to start without it) and optional `JWT_EXPIRES_IN` (default `1h`).
- **API key (`x-api-key`)** - reserved for the notification-trigger routes; the `apiValidator` middleware is not mounted on management routes.

### API key lifecycle

Create ➔ List ➔ Revoke ➔ Verify. All routes act on the token's tenant:

- `POST /v1/api/api-keys` - generate a named key (`{ "name": "Production" }`). The plaintext key (`ntk_<32 hex characters>`) is returned **only once**.
- `GET /v1/api/api-keys` - list keys (`id`, `name`, `status`, `created_at`, `revoked_at`). Plaintext keys and hashes are never exposed.
- `DELETE /v1/api/api-keys/:keyId` - revoke a key. Revoked keys are kept with a `revoked_at` timestamp; revoking twice returns `409`.

Keys are stored as **SHA-256 hashes**. Deleting the tenant (`DELETE /v1/api/tenants/me`) revokes all of its keys in the same transaction.

## 👤 Subscribers

- A subscriber needs at least one of `external_id`, `email` or `phone`. Send `null` to clear a field; clearing the last one returns `400`.
- `phone` must be E.164 (`+14155552671`).
- The `email` and `sms` channels are delivered to the subscriber's `email` and `phone`. Their `value` is read-only: sending one in `channels[]` or `PATCH /subscribers/:id/preferences` returns `400`. Only `in_app` accepts a `value`.
- Setting an email or phone adds its channel (enabled). Clearing it keeps the channel row with a `null` value, so an opt-out (`enabled: false`) survives.
- A channel may appear only once in `channels[]`.

## 📝 Templates

- Channels: `email`, `sms`, `in_app` (`in-app` is accepted and stored as `in_app`, in bodies and in the `?channel=` filter).
- `subject` is required for `email` and optional for `sms` and `in_app`.
- Variables are the `{{key}}` placeholders found in the subject and body (`key` is letters, digits and underscores; `{{ key }}` also works). They are re-derived whenever the subject or body changes.
- The `variables` array only marks placeholders as `required`. A key with no placeholder returns `400 TEMPLATE_VARIABLE_UNUSED`; a `required` flag is kept for as long as its placeholder remains.

## ⚠️ Error responses

Every error, including unknown routes and malformed bodies, is JSON:

```json
{ "status": "error", "code": "VALIDATION_ERROR", "message": "..." }
```

| Status | When                                                                                         |
| :----- | :------------------------------------------------------------------------------------------- |
| `400`  | Validation failure, or a body that is not valid JSON (`INVALID_JSON`)                        |
| `401`  | Missing/invalid token or credentials                                                         |
| `404`  | Resource not found (also for other tenants' resources), or unknown route (`ROUTE_NOT_FOUND`) |
| `409`  | Duplicate resource, including concurrent creates caught by a unique index                    |
| `413`  | Body over the 100 KB limit                                                                   |
| `500`  | Unexpected error (details are logged, never returned)                                        |

---

## 🛠 Development

Install dependencies:

```bash
bun install
```

Run in development mode (hot reload):

```bash
bun dev
```

Run tests:

```bash
bun test
```

Run database migrations:

```bash
bun run knex migrate:latest --knexfile knexfile.ts
```

For complete architecture overview, system design, and API reference, see the main [Root README](../../README.md).
