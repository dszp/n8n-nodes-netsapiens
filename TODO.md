# TODO

This file tracks ideas, potential enhancements, and follow-up work for `n8n-nodes-netsapiens`.

Nothing in this file is a commitment. Items may change, be re-prioritized, or be removed at any time.

## Node UX defaults

- Decide whether Authentication resources/actions should be hidden by default in the node UI.
- Decide whether `Raw -> Request` should remain the default resource/operation (or whether a specific resource/operation should be the default).
- Create and Update operations need to be implemented with UI options instead of raw JSON objects needing to be provided.
  - This has been started for certain operations, such as Music on Hold audio file upload/download, Greetings audio files, and Images operations in 0.2.3, but more remain.
- Consider whether the Validate User Credentials operation should support returning additional token metadata (e.g., scope, territory) in the output.

## Versioning / compatibility strategy

- ~~Decide whether to introduce n8n node versioning to support both NetSapiens 44.x (current stable) and 45.x+ (new OpenAPI spec), keeping existing workflows stable while enabling newer endpoints.~~ **Addressed** — v45-only operations are auto-detected from a spec diff and carry an advisory "May require NetSapiens API v45+" hint. No node versioning needed. (The `(v45+)` dropdown suffix and blocking pre-flight check were removed in 0.2.5; the diff baseline was corrected to a real 44.4.10 core spec in 0.3.0.)
- **Refresh the bundled specs on every NetSapiens upgrade, before upgrading.** A core stops serving its old spec the moment it upgrades, so a build-exact snapshot is unrecoverable afterwards. See `openapi/README.md`.
- Consider raising the v44 baseline as the estate moves off 44.4.x, and whether the hint should name the actual minimum version rather than a flat "v45+" — the generator currently hardcodes `45`, which will be wrong once a 46 ships.
- Consider whether operations absent from 44.3.x (but present in 44.4.10) warrant a distinct hint, since the current baseline treats all of 44.x as one floor.

## Feature ideas

- Implement [Event Subscriptions](https://docs.ns-api.com/docs/event-subscriptions-1) as webhook triggers in this node via the [subscriptions](https://docs.ns-api.com/reference/readsubscriptions) API endpoint.
- Implement [Synchronous Requests](https://docs.ns-api.com/docs/async-202-vs-sync-200) for creates on supported endpoints (a NetSapiens feature that returns the newly created resource immediately instead of a job ID).
- Add a way to easily review [CDR Field Mappings](https://docs.ns-api.com/docs/cdr-field-mappings) within the node for easy reference.
- Dial plans / dial rules: add UI-driven create/update/delete for dial rules, and make every dial-rule read pass an explicit `limit` — a bare list of a plan's rules returns at most 100. `dial-rule-application` also accepts values outside the published enum (for example `<Cloud PBX Features>`), so the field must allow free text.
- Add a way to easily review [Application Mappings in Phone Numbers and Dial Rules](https://docs.ns-api.com/docs/application-mapping-in-phonenumbers-dialrules) within the node for easy reference.
- ~~Consider supporting access/refresh tokens for authentication via [`POST /tokens`](https://docs.ns-api.com/reference/post_tokens-1).~~ **Done** — OAuth2 password grant credential added with automatic token caching and refresh in version 0.2.4.

 - Auto Attendant -> Read Specific Auto Attendant: Filter the list of users so only auto-attendants are displayed.
 - Auto Attendant -> Read Specific Auto Attendant: Pull possible options for the Prompt field from the selected auto-attendant once selected, rather than requiring entry. Ensure the Prompt field is marked as required.
 - ~~Add JWT format validation in addition to JWT server validation to provide an easy choice to verify a JWT token's basic format and existence (quickly with local code) or with the existing server-based validation check. The server check provides assurance of user validity, but a validation check would be a faster local method of validation for less security-relevant user permission confirmations, while keeping compatible outputs between the two for workflow usage.~~ **Done** — Validate JWT Format operation added in version 0.2.4.
