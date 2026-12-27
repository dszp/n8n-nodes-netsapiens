# Changelog

All notable changes to the n8n-nodes-netsapiens project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.4.0] - 2026-12-27

Existing workflows can return different results after this update: more calls, the right hours for a date range that has an offset, and a trace in place of CSV. See the first, second and fifth items.

### Fixed

- **CDR (Call History): "Search CDRs for Domain" and "Read CDRs for Site in Domain" can now return every call.** Both returned only the first 100 calls, with no sign that there were more. They now have Return All Results, Start and Limit, like the other CDR operations. Return All Results is on by default, so an existing workflow can return more items than before. To keep the old behavior, turn it off.
- **A date range with an offset now selects the right hours**, for CDRs, queue, agent and DNIS statistics, and abandoned-call reports. The server ignores the offset and reads the clock time as UTC, so `2026-01-05T12:00:00-05:00`, which is also what `$now` produces, meant noon UTC. Records near the ends of the range were left out or wrongly included, and totals were wrong. The node now converts such dates to UTC, and the times in the results are in UTC too. A date with no offset is still sent as written, and the server reads it as UTC.
- **CDR (Call History): a Limit above 100 no longer drops fields.** The server cut each record from about 100 fields to about 30, and the codec, audio counters and SIP trace link were among those missing. Every CDR operation now asks for the full record.
- **CDR (Call History): Return All Results no longer returns a call twice** when other calls end during the read.
- **Call Traces & Cradle to Grave: each operation now returns what its name says.** Type defaulted to CSV for all three, so "Get Call Trace (SIPFlow)" and "Get Cradle to Grave Info" returned CSV unless you changed it. If an existing workflow uses one of those two and needs CSV, set Type to CSV.
- **Return All Results reports an error when the server stops returning a list partway through.** It previously returned the part it had as if it were complete.
- **Security: a path value of `.` or `..` is refused.** URL parsing resolves those, so a user of `..` turned a request for one user into a request for the whole domain. This matters when a workflow passes in a value from a webhook or form.
- **Operation description overrides now take effect.** `OperationOverride.description` was declared in `overrides/operations.overrides.ts` but never read, so an override could rename or hide an operation but not describe it. The operation picker now uses an override's description ahead of the spec's (a "May require NetSapiens API v45+" note still wins).
- **Delete a Subscription now says what its body needs.** The spec leaves the body undocumented; the operation now notes that it must include `subscription_id`, and that `domain` is optional — sending a deleted domain returns `401 Invalid Scope`.

### Added

- Automated tests for the requests the node builds (`npm test`). They run in CI and before each publish. `npm run test:live` runs a read-only check against a real server.

## [0.3.0] - 2026-07-27

### Fixed

- **Fixed the OAuth2 credential never fetching an access token when used outside this node.** n8n only invokes a credential's `preAuthentication` if the credential declares a hidden property with `typeOptions: { expirable: true }` — `CredentialsHelper.preAuthentication` returns early when none exists, with no error or warning. This credential had no such property, so `_accessToken` was never populated and the OAuth2 `authenticate` block resolved to a bare `Bearer `. The node itself was unaffected, because its transport layer sets the Authorization header directly, but selecting this credential in an HTTP Request node (Authentication → Predefined Credential Type) failed to authenticate under OAuth2. A hidden `_accessToken` property now backs the token, which n8n stores, reuses across requests, and refreshes on a 401. The API Key method was never affected, and existing credentials keep working without being re-entered.
- **Corrected which operations are marked "May require NetSapiens API v45+".** The generator inferred v45-only status by diffing the target spec against `NetSapiens.v2.3.1.0.openapi.json` — a spec predating the 44 series by a wide margin — so every endpoint added between 2.3.1.0 and 44.4.x was wrongly flagged. Measured against a live 44.4.10 server, 65 operations carried a false "v45+" hint, including all of the certificates, timeframes, number-filters, video, firebase, and holidays families, plus `/domains/{domain}/transcriptions`, `/domains/{domain}/messagesessions`, `/domains/{domain}/sites/list`, and `/domains/{domain}/phonenumbers/count`. The baseline is now a build-exact 44.4.10 spec pulled from a live core, and flags verify clean in both directions against that server: no false "v45+" hints, and no v45-only operation left unmarked. Operations carrying the hint dropped from 199 to 134.
- Removed the now-redundant `CountDevices` override that hand-patched a single instance of the above bug (added in 0.2.5).

### Changed

- **Regenerated from a current, officially-sourced v45.0 spec.** The node previously generated from an unofficial v45 spec file that was 11 operations adrift from NetSapiens' published v45.0 documentation branch. It now generates from `openapi/netsapiens-api-v2-docs-v45.0.json`, retrieved from `docs.ns-api.com/v45.0/openapi/netsapiens-api-v2.json`. Total operations: 482 → 481.
- Added `openapi/README.md` documenting the provenance of every bundled spec, the two independent ways to obtain one (core-served and build-exact, vs. docs-branch and historical), and how to refresh them.
- Bundled additional reference specs for cross-version comparison: build-exact 44.4.10 from a live core, plus the `docs.ns-api.com` v44.3, v44.4, and v45.0 branches.
- Removed the superseded, unofficially-sourced `openapi/netsapiens-api-v2-v45.0.json`.
- Corrected README statements that no longer matched behavior since 0.2.5: v45+ operations have not carried a `(v45+)` dropdown suffix nor a blocking pre-flight check since that release, and the documented code-generation source file was out of date.

## [0.2.7] - 2026-07-01

### Changed

- Updated development dependencies to their latest compatible versions.
- Added an `allowScripts` allowlist to `package.json` covering vetted install scripts (`esbuild`, `isolated-vm`, `unrs-resolver`) under npm's install-script gating; the upstream `only-allow pnpm` guard is intentionally left blocked.
- Resolved new `@n8n/community-nodes/require-node-api-error` lint errors surfaced by the updated linter. Intentional raw re-throws that defer to the node's centralized error handler (which normalizes them into `NodeOperationError` with HTTP-status detection) are now documented inline, and unreachable dead code was removed. No runtime behavior change.

## [0.2.6] - 2026-03-19

### Fixed

- Fixed Update User operation failing with "Missing required field" when First Name, Last Name, or Email Address were left empty — empty fields are now correctly omitted from the API request, leaving the current value unchanged.

### Changed

- Added "Clear" toggles for First Name, Last Name, and Email Address on the Update User operation — when enabled, sends an empty string to the API to explicitly clear the field value.
- Changed Caller ID Number from a numeric field to a string field, properly handling phone numbers with leading zeros or formatting.
- Updated field descriptions for Update User required fields from "Required. Leave empty to keep the current value" to "Leave empty to keep the current value" for accuracy.

## [0.2.5] - 2026-03-08

### Changed

- Softened v45+ version checks from blocking pre-flight errors to advisory notices — operations now attempt the API call and report version info only on failure.
- Added 404 response handling alongside existing "No Route Found [92]" detection, with version-enriched error messages.
- Changed v45+ notice text from "requires" to "may require" with "Test to confirm" guidance.
- Removed `(v45+)` suffix from operation dropdown names; description hint "May require NetSapiens API v45+" remains.
- Overrode CountDevices to remove v45+ tag (confirmed working on v44 servers).
- Added release process documentation.

## [0.2.4] - 2026-03-05

### Added

- Added **OAuth2 (Password Grant)** authentication support alongside the existing API Key auth, both within a single **NetSapiens API** credential via an **Authentication Method** selector.
- Added automatic token caching and refresh for OAuth2, with 60-second expiry buffer and automatic retry on 401.
- Added v2 token endpoint with automatic fallback to legacy `/ns-api/oauth2/token/` endpoint on 404.
- Added **Validate User Credentials** operation (`Authentication/User Credentials -> Validate`) that validates a username/password against the OAuth2 token endpoint, returning structured success or failure results. Includes an info notice explaining OAuth2 client credential requirements per auth type.
- Added **Validate JWT Format** operation (`Authentication/JWT -> Validate JWT Format`) that decodes and validates a JWT token locally without server contact — outputs decoded payload fields, format validation, and expiration check using local timestamps.
- Added domain and user dropdown fallback for restricted OAuth2 users — automatically falls back to `/domains/~` and `/domains/~/users/~` when the user lacks permission to list all domains or users.
- Added `continueOnFail()` support for graceful per-item error handling.
- Added `pairedItem` tracking on all output items for proper n8n data flow tracing.
- Added **v45+ operation tagging** — operations only available on NetSapiens API v45+ are now tagged with "(v45+)" in the dropdown, with "Requires NetSapiens API v45+" description subtext and an info notice when selected.
- Added **generalized pre-flight version check** — any operation with a minimum API version requirement now checks the server version before making the request and throws a clear error if the server is too old, replacing the previous Audit Log-specific check.
- Added `minApiVersion` field to `GeneratedOpenApiOperation` type and `OperationOverride` type for automated and manual version tagging.
- Added enriched `action` text on operation options using the OpenAPI spec `summary` field for better AI agent tool selection.
- Added OpenAPI spec `description` as dropdown subtext for operations that have descriptions.

### Changed

- Consolidated authentication into a single credential type with an auth type toggle inside the credential dialog, avoiding the performance-degrading pattern of multiple credential types with `displayOptions` on nodes with large property counts.
- Credential-aware cache keys for domain/user/site dropdowns — switching between credentials or auth types now correctly refreshes cached data.
- Improved OAuth2 error messages with actionable guidance (e.g., 401 suggests checking credentials, 403 suggests checking user scope/role).
- Resource dropdown is now sorted alphabetically (with Raw at the top), fixing the issue where custom resources appeared at the bottom.
- Enhanced "No Route Found [92]" error handler to include the minimum API version note when the operation has a version requirement.
- Code generator (`tools/generate-openapi.js`) now compares v45.0 spec against the original v2.3.1 spec to automatically identify v45-only endpoints (199 of 482 operations).

### Fixed

- Fixed credential test validation for OAuth2 — test request now self-sufficiently POSTs to the tokens endpoint instead of depending on `preAuthentication`, which may not run reliably in dev mode.
- Fixed missing operation dropdown for the `Authentication/User Credentials` resource — the resource was registered but had no corresponding operation property, causing "Could not get parameter" errors.

## [0.2.3] - 2026-03-02

### Added

- Added dedicated UI fields for all **Music on Hold** (Domain and User), **Greetings**, and **Hold Messages** (Domain and User) Create and Update operations, replacing the generic JSON Body input.
- Added consolidated "Upload" operations that support both **Binary Data from Previous Node** (multipart/form-data) and **Base64 Text Input** file sources via a File Source selector across all media resources.
- Added auto-detection of audio file encoding (MIME type) from binary metadata when the Encoding field is left empty.
- Added proper TTS operation fields (MOH and Greetings): Script, Voice Language, Voice ID, Index, and Synchronous.
- Added proper Upload operation fields: Script, Index, Convert, File Source, Binary Property, Encoding, Base64 File, and Synchronous.
- Added graceful handling of Media Delete operations (MOH, Greetings, Hold Messages) where the API returns 404 "not found index for removal" on successful deletion — now returns a success response instead of throwing an error.
- Added dynamic **Index** dropdown for all media Update and Delete operations that fetches existing items via the Read endpoint, showing ordinal-order, filename, script text, and duration. Manual index entry is also available.
- Added dedicated UI fields for **Images** Create and Update operations with File Source selector (Binary Data / Base64 Text), Filetype, Description, Reseller, Domain, and Server fields.
- Consolidated Images `FileUpload` and `Base64` Update operations into a single "Upload" operation.

### Changed

- Consolidated separate Base64 and FileUpload operations into single "Upload" operations for MOH (Domain and User) and Greetings, providing a cleaner UI.
- Renamed Hold Messages FileUpload operations to "Upload" display names (no Base64 alternative exists for Hold Messages).
- Hidden redundant individual FileUpload operations for MOH, Greetings, and Images via operation overrides.
- Binary file uploads use manual multipart/form-data encoding via Node.js `Buffer` (no external dependencies), avoiding server-side JSON body size limits that prevented large file uploads via base64-encoded JSON.
- Hold Messages base64 text input is automatically converted to binary and sent via multipart (since the API only supports multipart for these resources).
- All multipart file uploads use POST regardless of the operation's nominal HTTP method, since the NetSapiens API rejects PUT with multipart/form-data ("Missing action" error).
- Changed default for **Synchronous** to "Yes" across all media TTS and Upload operations.
- Changed default for **Convert** to "Yes" for all media Upload operations.

## [0.2.2] - 2026-02-24

### Added

- Added a custom **Authentication/JWT (JSON Web Token) -> Validate JWT** operation.
- Added a required **JSON Web Token (ns_t)** input for Validate JWT to validate a supplied JWT via `GET /jwt`.
- Added per-item JWT expiration output metadata on Validate JWT responses:
  - `jwtIsUnexpired`
  - `jwtExpiresAt`
  - `jwtExpiresInSeconds`
  - `jwtValidationCheckedAt`
  - `jwtValidationReason` (when applicable)

### Changed

- Validate JWT now sends the provided JWT value in the request `Authorization` header for that single request and does not rely on credential-auth injection for that call.
- Validate JWT input now accepts both raw token values and values prefixed with `Bearer `.

### Fixed

- Improved Validate JWT error handling so `401/403` auth failures return structured validation output instead of failing node execution.
- Improved HTTP status extraction for nested and variant n8n error payload shapes to make auth-failure handling more reliable.

## [0.2.1] - 2025-12-25

### Added

- Added UI notices to clarify that "Search for Users in Domain" returns a maximum of 100 users (but allows for site filtering), and to point users to "Get Users in Domain" for complete lists using pagination, and vice versa.
- Added support for showing Domain Description field in domain dropdowns to make choosing the correct one easier.
- Added cached holiday country and region dropdown selectors for Timeframes/Holiday Information operations.
- Added a cached WS_SERVERS-based Server dropdown (with manual entry) for call/CDR related operations.
- Added "No Site Selected" option to Site dropdowns.
- Improved Emergency Address dropdown labels to display more identifying details than only the ID.

### Changed

- Renamed resource "Connections" to "Connections (Trunks)".
- Updated reseller selection UX to use searchable dropdowns with manual entry (including Quotas reseller path parameter).
- Renamed any "Callid" field display label to "Call ID" across the node.

### Fixed

- Added friendly global error handling for "No Route Found [92]" responses (including server version when available).
- Improved "No Route Found [92]" detection to also trigger when the underlying HTTP layer returns a NodeOperationError.
- Fixed typo in generated resource display name so the UI shows "Audit Log" instead of "Aduit Log".
- Fixed Holiday Region dropdown to populate correctly from the "Read List of Supported Regions" response.
- Improved resourceLocator value extraction in execute() for path and query parameters.

## [0.2.0] - 2025-12-22

### Added

- Updated bundled OpenAPI spec used for generated operations to the one from NetSapiens for server version 45.0. This more than doubles the available API endpoints, though not all will work with older server versions. Version bumped to 0.2.0 because of this.
- Customized Audit Log "Read Audit Log" operation fields (target domain/user dropdowns with manual fallback, and datetime start/end inputs).
- Improved user dropdown/search labels to include more identifying details when available.
- Added support for `start`/`limit` pagination by defaulting to return all results, while allowing manual paging controls (enabled automatic pagination).
- Added generic support for limit-only operations (query `limit` without `start`) by defaulting to return all results while allowing manual limits (improved automatic pagination).

### Fixed

- Added Audit Log server compatibility checks (using `/version` API version when available) to show a clearer "unsupported on this server" error when the endpoint is not implemented.
- Updated auto-pagination behavior to return a single item for non-array responses (for example, count-style endpoints).
- Updated Domain and User parameter dropdown behavior to fail gracefully when dynamic values or missing execution context prevent option loading.

### Changed

- Updated domain dropdown option loading to page through `/domains` when pagination is required.

## [0.1.3] - 2025-12-21

### Changed

- Added author email to metadata.

## [0.1.2] - 2025-12-21

### Changed

- Cleanup in `README.md` file and expanded TOC.
- Update `package.json` to include author URL.

## [0.1.1] - 2025-12-21

### Added

- Minor metadata updates and modified publishing workflow.

## [0.1.0] - 2025-12-21

### Added

- Initial release of the NetSapiens API community node.