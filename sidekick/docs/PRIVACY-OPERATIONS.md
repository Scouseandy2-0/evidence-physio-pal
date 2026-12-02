# Privacy and support operating procedure

Owner: Andrew Lockhart. Adopted 29 November 2026 under the owner's business/privacy instruction. The operational inbox is manual; the app does not send acknowledgement/response emails or schedule reminders.

## Routine check

Check the support mailbox and app footer → Privacy requests → Open owner privacy inbox each working day when operating the service. Acknowledge routine support/complaints within the five-working-day target where possible. Prioritise privacy deadlines and security incidents. Do not paste a user's private portfolio into development chats, general-purpose AI services or a bug report.

## Individual preview accounts — 1 December 2026

The private preview can issue invite-only individual accounts. Account records hold name, email, role, password hash/salt/iteration count and timestamps; sessions hold SHA-256 token hashes and expiry; invites hold creator, optional bound email, token hash, expiry and use. Reviewer workspaces are separate D1 owner rows. Account closure removes the workspace, membership, sessions, unused invites and account row, anonymises used-invite linkage and replaces privacy-register owner IDs with a random `deleted:` tombstone. This is application-level deletion; it does not prove deletion from Cloudflare backups, logs or the owner's email. Invite emails and account contact details must not be placed in public source control or shared evidence. This describes the 1 December baseline. The 2 December independent preview adds owner-only emergency-code and email recovery, not recovery email for general users or MFA. Access remains invite-only and public registration stays closed.

## Verified privacy requests

1. A signed-in POST stores only the trusted account ID/email, request type, receipt/update timestamps, status and random reference. It does not trust an owner/email in the request body, upload documents, send mail or erase data. The ordinary GET returns only that user's recent request summaries. The owner API checks the configured trusted owner email on the server; a client-side plan label is not authorisation.
2. Email requests are valid too. Record the received date immediately. Match identity proportionately through a signed-in request or other appropriate evidence. A reference alone is not proof; do not routinely ask for passports/photo ID. Explain any genuinely necessary extra verification.
3. The app shows an initial one-calendar-month response target, clamped for short months. Treat the displayed date as a conservative working target, not the legal deadline calculator. For a subject access request, use the [ICO time-limit guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/right-of-access/what-should-we-consider-when-responding-to-a-request/) to record the applicable deadline separately, including any next-working-day adjustment, proportionate identity checks or justified clarification. Do not move an internal target later automatically. If a lawful extension applies, explain it within the initial period and record the revised deadline. Do not silently mark an overdue case closed.
4. Mark In review when work starts. For access/portability, provide the user's workspace export plus relevant minimal entitlement/request-register information scoped to the verified account; do not send another user's rows. Corrections may be user-editable; assist when needed. Assess objection/restriction/erasure against the actual processing basis and necessary exceptions, explain the outcome and complaint route.
5. For erasure/closure, back up only when genuinely required and authorised; do not create an indefinite copy by default. Clearing active learning content preserves a revision marker. Assess minimum trial/billing references separately, ensure any active subscription is handled separately, and obtain supplier deletion/retention confirmation for wider hosted copies. The request register's minimal compliance evidence follows its stated schedule. Do not promise that a cleared workspace deletes provider backups, Gmail, exports, the ChatGPT account or another device's files.
6. Send the substantive response through the support mailbox after checking the recipient and minimising content. The app's status buttons do not send it. Explain what was done, any retained categories/reason, next review and the ICO complaint route. Only then use Review closing request → Response completed — close request.
7. Monthly, review routine support correspondence due for deletion and closed privacy-register records older than three years. The owner inbox's explicit purge deletes only expired closed register rows. It does not purge emails, learning data or platform backups. Keep open cases and justified restricted exceptions, with a documented review date.

## Data protection complaints — effective operating rule, 30 November 2026

The separate data protection complaint procedure in [GOVERNANCE-PACK.md](GOVERNANCE-PACK.md#9-rights-complaints-and-breaches) applies now. Accept complaints in plain language through email without mandatory sign-in; accept authorised representatives following proportionate verification. Record receipt immediately, acknowledge within the five-working-day target and no later than 30 calendar days starting the day after receipt, begin investigation promptly, provide updates where necessary and communicate the reasoned outcome without undue delay, including the ICO route. Track a concurrent rights request on its own legal clock. Maintain a restricted private complaint register and review/delete minimum evidence three years after closure unless a justified exception applies. The owner inbox is manual, and no automatic complaint monitoring or email is claimed.

ICO guidance: https://ico.org.uk/for-organisations/how-to-deal-with-data-protection-complaints/what-do-we-do-when-we-receive-a-complaint/

## Register and evidence

Keep a minimal private operating log outside public source control: reference, receipt date, verified identity method, type, initial/revised deadline, action/outcome, response date, retained exception/review date, closure date. Do not put real request/email contents, account IDs, screenshots, database extracts or identity documents in GitHub. The app register intentionally stores status rather than free-text patient/portfolio information.

## Security incident

Contain access, preserve necessary evidence without unnecessary content copies, establish the affected systems/people/data and time of awareness, and assess risk. Document the decision. ICO guidance calls for notification within 72 hours where the reporting threshold is met and prompt communication to people where high risk requires it; seek supplier assistance and do not wait for a complete investigation to assess notification. Use the official current reporting route, not a hard-coded postal address.

## Supplier follow-up

Use PRIVACY-SUPPLIER-QUESTIONS.md for exact unresolved hosting/backup/log and mailbox-contract details. The Sites DPA is now identified; exact per-Site deletion windows are not established by it. Do not insert guessed retention periods or UK-only hosting into user responses. Escalate inability to carry out a verified request rather than closing it as complete.

## Paid launch checks

Use the correct legal seller/public address and ICO assessment; publish the final trader details and provide durable contract information; keep the selected refund promise aligned with actual billing operations. Do not activate live billing simply because legal pages exist. Existing paid-sales flags remain off.
