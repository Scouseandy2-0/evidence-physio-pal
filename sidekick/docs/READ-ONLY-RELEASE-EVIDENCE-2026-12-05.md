# Four release-evidence safeguards

Development-only verification. No provider command, migration, signed-in
traffic, deployment or real backup was run for this change.

1. **Keep the hosted preview smoke check read-only.** Its 23 anonymous
   requests are GET-only, with browser credentials omitted and redirects
   unfollowed. An old login-form POST has been replaced with GET denial
   checks. The protected origin is fixed; even an environment override
   cannot redirect this script to another host. The sync, stylesheet,
   export and billing portal paths are included in the gate checks.
   This does not test successful login, POST behavior or signed-in routes.
2. **Fail on confused or mixed release evidence.** Redirect destinations
   and their exact return paths are checked, as are the actual no-store
   directive, scoped CSP/permissions/HSTS directives and absence of cookies
   or CORS grants. The public branding manifest and sign-in/out forms have
   bounded response reads without putting their contents in diagnostic
   errors. Responses must agree on the app release label; the operator can
   pin a known label with `PHYSIOSIDEKICK_EXPECTED_RELEASE`. The label alone
   does not identify a provider deployment version or prove 100% traffic.
3. **Keep backup execution within the in-memory verification boundary.**
   The D1 restore verifier uses SQLite authorization, no extensions, a
   bounded input file and a local in-memory database. It rejects operations
   outside that restore scope, including attachment of extra databases,
   virtual modules and unrecognized PRAGMAs. It switches to query-only
   inspection and runs SQLite integrity verification before reporting.
   Output never includes path, record contents, or raw database errors.
   Use only reviewed exports; this is not a general untrusted-SQL sandbox
   or a Cloudflare restore. A recent Node 24 with
   [SQLite authorizer support](https://nodejs.org/download/release/v24.22.0/docs/api/sqlite.html#databasesetauthorizercallback)
   is required.
4. **Bind a backup receipt to its exact expectations.** Unknown and
   repeated single-value options stop; a missing or ambiguous workspace
   cannot satisfy a revision check. Counts use exact nonnegative integers.
   `--expect-sha256` pins the file bytes and
   `--expect-workspace-sha256` pins the restored workspace bytes. With
   multiple workspaces, name the expected owner explicitly. Keep even the
   redacted receipt private if it describes non-fictional data.

## Local verification

```sh
node --test tests/release-evidence-tools.test.js tests/preview-deploy-runner.test.js
```

12/12 passed. The smoke tests inject the actual local gated Worker as the
fetch target, including deliberate wrong-policy and stale-route fixtures;
they never contact the hosted origin. The backup tests invoke the real CLI
with temporary fictional dumps. The verifier also restored a local blank
schema assembled from the checked-in SQL migrations; this is compatibility
evidence only, not migration approval. The deployment runner fixtures confirm
failed backup verification still stops before migration or deployment.
