# Owner setup entry correction — 4 December 2026

The supplied login link used `next=/__preview/passkeys`. The accepted preview
login deliberately strips every `/__preview` return path. Its rendered form
therefore submitted `/`, losing the intended destination. A redirect-to-login
check did not prove completion after sign-in; the earlier handoff was incomplete.

The separate owner wrapper now handles `/owner-setup`. Anonymous navigation
retains that safe alias through the original preview gate. An owner in legacy
mode without a live account session is sent to the normal account sign-in with
the same alias, then reaches the actual setup page. Already activated owners
reach passkey sign-in controls instead of a legacy-login loop. Arbitrary query
return targets are discarded. POST to the alias is refused. Neither immutable
login handler nor either original safeNext rule is changed.

Six package groups pass, including a new complete preview/account form journey
using fictional credentials. Eight new actual bundled workerd/D1 navigation
checks pass locally with external access forbidden. No passkeys are enrolled,
no account/recovery/workspace fields change, and the unsafe old return remains
blocked. The local password fixture uses the accepted legacy construction only;
this is not a new password KDF or CPU/capacity acceptance claim.

Only navigation is changed. Existing RP, credentials, sessions, recovery policy,
activation, migrations and billing rules remain as accepted before this fix.
No full assistance/device/clinical/export/Stripe QA is repeated. Updated package
hashes are in owner-transition-manifest.json; previous deployed compatible
package remains available at immutable commit 5639356. Deployed as main version 99f0528e from d5a2daf. The live entry redirects to
`/__preview/login?next=%2Fowner-setup`; the complete fictional two-sign-in
journey passed in local workerd/D1. Main owner credentials remain private and
real-device acceptance is pending. No migrations or QA redeployment were needed.
