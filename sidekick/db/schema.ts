import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const workspaces = sqliteTable('workspaces', {
  ownerId: text('owner_id').primaryKey(),
  data: text('data').notNull(),
  revision: integer('revision').notNull(),
  updatedAt: text('updated_at').notNull()
});
export const memberships = sqliteTable('memberships', {
  ownerId: text('owner_id').primaryKey(),
  trialStartedAt: integer('trial_started_at'),
  trialEndsAt: integer('trial_ends_at'),
  stripeCustomerId: text('stripe_customer_id').unique(),
  paidUntil: integer('paid_until'),
  riskHold: integer('risk_hold').notNull().default(0),
  checkedAt: integer('checked_at').notNull().default(0),
  checkoutSessionId: text('checkout_session_id'),
  checkoutUntil: integer('checkout_until')
});
export const billingEvents = sqliteTable('billing_events', {
  eventId: text('event_id').primaryKey(),
  receivedAt: integer('received_at').notNull()
});
