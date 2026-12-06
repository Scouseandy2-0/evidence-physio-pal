# Billing-linked closure: support procedure for launch review

**Operational draft. No real cases, live actions or customer communications are
authorised by this runbook.** The private preview does not take payments.
Rehearse with fictional accounts and sandbox records only. Approval of the
retention schedule and the real production tool/permissions remains a
commercial and data-protection gate; do not use an ad-hoc database edit.

## Intake and cancellation are separate

1. Start with the tracked **Request help closing my account** reference or an
   email via the established privacy contact. Log the receipt date even if the
   customer cannot sign in. Keep only the necessary details in the private
   register. Confirm identity using the approved channel and ask for only what
   is proportionate. Never ask for a password, card details, backup file,
   recovery code or identity document as a default.
2. Clarify whether the person wants to stop renewal, close the app account,
   exercise their right to erasure, or more than one. A closure or privacy
   request is not payment authority and must not sit unacknowledged while
   billing is reviewed. Record the applicable privacy deadline separately from
   the app's response target. If both are requested, track both outcomes.
3. For a future paid account, offer Manage subscription or the agreed written
   cancellation route. Confirm the effective end date and access through the
   paid period. Confirm using the linked provider record, not a return page
   or screenshot. Do not claim that a scheduled cancellation is already
   effective. Do not assume cancellation creates a refund. Any refund,
   accelerated cancellation, charge or financial action needs the applicable
   policy and authorisation. [Stripe cancellation states](https://docs.stripe.com/billing/subscriptions/cancel).

## Assess the record and follow through

| Readback | Disposition |
| --- | --- |
| Active, trialling or past due; open Checkout; unpaid/draft invoice; processing payment/refund; dispute/risk hold; incomplete or ambiguous readback | Do not automatically close or unlink. Explain the specific status to the verified customer, keep their request open, assign the next check, and process the privacy parts that can proceed. Do not ask them to submit again. |
| Cancellation is scheduled | Confirm the last paid-through date and recheck after it. If a person wants earlier closure, explain the trade-off and apply policy only after clear instruction. |
| No renewals or open transactions, valid settled readback | Offer a server export and a separate device backup for pending work. Use the approved authorised closure workflow, with identity and billing state rechecked at execution. Test-only self-closure exists locally; **the live settlement/disposition workflow is not authorised or enabled**. |
| A genuine accounting obligation, dispute or legal hold applies to some data | Separate only the necessary billing/evidence record from learning and account data. Restrict access, document lawful reason, approved retention period, expiry and owner. Keep no raw Stripe payload or credentials in the case notes. Explain what was kept and why, without treating the hold as a reason to keep all workspace data. |

After closure, verify account/workspace/session outcome and record separately
whether provider records remain. Explain any approved retention or backup
expiry/beyond-use handling. Do not claim provider deletion, immediate backup
erasure or removal of the customer's downloads. Send the outcome only through
the approved verified channel, with the remaining actions or appeal route.
Until done, keep the case open with a decision owner and next review date.

The [ICO right-to-erasure guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-erasure/)
sets out exceptions and backup considerations. Do not put a universal time
period on all account information. For example, the UK
[self-employed records rule](https://www.gov.uk/self-employed-records/how-long-to-keep-your-records)
is specific to that taxpayer category; confirm the actual legal entity,
obligation, record class and disposal trigger before release.

## Sandbox acceptance for this candidate

With disposable data and live billing closed, exercise scheduled cancellation,
paid-through expiry, a successful renewal, a failed renewal, incomplete
provider readback and the no-payment closure case. Verify that a failed
provider read never extends entitlement or falsely reports closure, and
that export/initiation of a privacy request remain available. Do not send
mail or mutate the normal preview. The earlier hosted result remains evidence
only for its tested candidate. Keep confirmed provider references in the
private QA record, not GitHub.
