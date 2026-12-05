# Protected-preview support drill | 5 December 2026

**Result: fictional rehearsal passed.** No real inbox, records, mail,
provider change, alert subscription, outbound contact or production incident
was used. These are internal operating notes, not a public service promise.
Use the existing [privacy operating procedure](PRIVACY-OPERATIONS.md) and
[verified supplier boundaries](EMAIL-SUPPLIER-ACCOUNT-EVIDENCE-2026-12-04.md).

## 1. “I can’t tell which filter has focus” (routine bug)

The actual problem-report builder made a local draft containing the selected
category, CPD page, chosen device, save state and a fictional description.
Automatically supplied account identity, query, workspace note and cookie
were not included. It correctly said nothing had been sent. It does **not**
sanitise text typed by a person; preview what will be shared. Browser join-up,
send and receipt were neither needed nor tested.

- Operator: log time, platform, affected screen, short steps and safe
  reproduction result in the private support log. Use the verified support
  alias for low-risk preview queries only. Acknowledge within the existing
  five-working-day target when practicable; it is not an incident/rights clock.
- Do not request a workspace export or screenshots of account data. If
  independent reproduction is needed, recreate the issue with fictional data.
- Unsent sample: “Thanks. I’ll try this with a sample portfolio. If it happens
  again, the screen and last button you used are enough. Please don’t send a
  patient record, password or portfolio export.”

## 2. “Send me my data” (subject access)

Ran two distinct fictional accounts in local SQLite. The application stored
the verified synthetic subject's request, refused intake without a verified
identity, kept the other user's request out of the first user's history, and
refused non-operator access to the owner register. The rehearsal moved the
request to In review, read only that fixture's workspace through the actual
app handler, checked the synthetic recipient and scope in memory, then marked
it closed. The second request and both workspaces remained unchanged.

- Accept email as well as in-app requests. Record actual receipt immediately;
  verify proportionately before releasing data. Where uncertainty remains,
  do not release or close as delivered. Do not routinely request identity
  documents. Gather relevant records beyond the export where applicable,
  including retained account/support data and a minimal register result;
  review others' information and supply securely. The app status does not
  send a reply, and closing a request does not erase records.
- Keep the app's date as an internal working target and assess the legal
  deadline separately. Worked fixture: 31 January 2027, app target Sunday
  28 February, ICO calculation next working day Monday 1 March. The operator
  still aims for the earlier target. Track a separate complaint clock if both
  arrive together. See [ICO access timing](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/right-of-access/what-should-we-consider-when-responding-to-a-request/).
- Keep only minimum evidence privately: received date, verification method,
  target and assessed deadline, disclosure scope, delivery confirmation and
  closure. Do not email real exports to the consumer preview inbox or attach
  them to GitHub. A suitable secure customer disclosure route remains a
  wider-access gate; synthetic delivery is not operational acceptance.

## 3. “My records won’t load” (outage)

Simulated loss of workspace storage. The handler returned a 503 without
claiming saved data was deleted. The operational signal contained only
`workspace` and `503`, no account, query or cookie. Expected billing-off
responses and rate limits did not page the operator. Restoring the local
fixture store returned the same record and revision with no new error signal.

- Record first report, scope and current release. Check the provider status
  and signed-out health before using any owner-only data. Isolate writes if
  there is a safety risk, preserve drafts and read/export access where safe,
  and avoid advising users to clear storage. Confirm readback with synthetic
  data before closing; use the compatible rollback only for a verified
  release regression. Never restore an old database simply because one
  request failed.
- Unsent sample: “Saving is temporarily unavailable. Keep this tab open if
  you have an unsaved draft. Don’t clear browser storage. We’ll confirm once
  saving is working again.”
- An outage is not automatically a personal data breach. Assess loss,
  unauthorised access/disclosure, integrity and availability, record when
  awareness was reached, contain and assess risk. If reportable under UK GDPR,
  notify the ICO without undue delay and, where feasible, within 72 hours of
  awareness; where high risk applies, inform the affected people without
  undue delay. Document reasons if no report is required. See the [ICO breach
  guide](https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/personal-data-breaches-a-guide/).

## Reproduce and limits

```sh
npm ci
node --test tests/support-ops-rehearsal.test.js tests/help.test.js tests/privacy.test.js tests/operations.test.js
```

Four new rehearsal tests and sixteen existing checks passed (20/20).
No production code was changed. Hosted alert destination and delivery,
staffing coverage, secure disclosure and end-to-end supplier erasure are
separate launch gates, not inferred from this test. Prevent false closure:
record delivered, failed and pending independently. Maintain the in-app
manual process during preview. Some error-copy paths still refer directly
to the Gmail destination; prefer the branded alias in a separately approved
copy release. Do not change routing or resend a recovery email for this drill.
