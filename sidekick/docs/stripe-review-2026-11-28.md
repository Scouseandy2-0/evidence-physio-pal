# Stripe account and integration review — 28 November 2026

PhysioSidekick+ connection verified via the explicitly selected ChatGPT account link. Stripe account `acct_1Ugp82Jl2oQBmppi`, email theconfidentphysio@gmail.com, GB/GBP. Charges, payouts and details-submitted flags are true; no current outstanding requirements returned. Project Sherlock was not selected or changed.

Before changes, Stripe returned no active catalog products/prices, no active portal configuration and no tax registrations. Absence of registrations is not proof that the merchant has no tax obligations.

## Completed

Created and verified customer-portal configuration `bpc_1Ugpj7Jl2oQBmppit9in84ui`: invoice history, payment-method updates and cancellation at period end enabled. Subscription switching and public email-login portal remain disabled until catalog/testing is ready. The return URL is the app’s #plans page. No customer/subscription/invoice/charge was created.

Generated Stripe integration-planner guide `iguide_61VqDfF1dtRHfax7B41Jl2oQBmppi`. It remains DRAFT, not accepted. Context selects web hosted Checkout, flat-rate individual monthly/annual subscriptions, no-card freemium/evaluation before explicit paid upgrade, Customer Portal and Stripe retry/email recovery. Sales-led contracts and native in-app purchases are outside current scope. Tax branch awaits the merchant’s answer.

## Review against the draft guidance

Existing disabled adapter already uses Stripe-hosted Checkout, server-selected GBP prices, Customer-ID ownership mapping, signed lifecycle/risk webhooks, invoice-aware entitlements and server authorization. Existing records remain accessible after downgrade. Required follow-up once the plan can be finalized: explicitly choose flexible billing mode; configure and verify retry/email recovery; connect the catalog and portal; supply protected runtime API key/webhook secret; exercise isolated sandbox Checkout, invoices, renewals, failure, cancellation and risk paths before collecting live payments. No real Stripe sandbox end-to-end result is claimed.

Proposed product: PhysioSidekick+. Proposed recurring prices: GBP 799/month and GBP 7900/year, final displayed consumer totals. Do not create them until merchant tax collection status is confirmed. Stripe’s product-creation tool explicitly requires asking whether the merchant collects sales tax, VAT or GST before creating a product. Do not invent VAT registration or turn on automatic tax without verified registration/setup.

The installed connector and requested planner are working; fallback skill installation is unnecessary. App publication remains version 41/source `34a6b05fdc002acb176f8539ca72e1c014c73fb4`, paid billing disabled. No runtime code or secret was changed in this review.
