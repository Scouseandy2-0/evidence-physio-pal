import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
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

export const privacyRequests = sqliteTable('privacy_requests', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  contactEmail: text('contact_email').notNull(),
  kind: text('kind').notNull(),
  status: text('status').notNull().default('received'),
  receivedAt: integer('received_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  closedAt: integer('closed_at'),
  openKey: text('open_key').unique()
}, table => [index('privacy_requests_owner').on(table.ownerId,table.receivedAt),index('privacy_requests_status').on(table.status,table.receivedAt)]);

export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('member'),
  passwordHash: text('password_hash').notNull(),
  passwordSalt: text('password_salt').notNull(),
  passwordIterations: integer('password_iterations').notNull(),
  passwordRehashOnly: integer('password_rehash_only').notNull().default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  disabledAt: integer('disabled_at')
});

export const accountSessions = sqliteTable('account_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  accountId: text('account_id').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  lastSeenAt: integer('last_seen_at').notNull(),
  revokedAt: integer('revoked_at'),
  userAgent: text('user_agent')
}, table => [index('account_sessions_account').on(table.accountId,table.expiresAt)]);

export const accountInvites = sqliteTable('account_invites', {
  id: text('id').primaryKey(),
  codeHash: text('code_hash').notNull().unique(),
  email: text('email'),
  role: text('role').notNull().default('member'),
  createdBy: text('created_by').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  usedAt: integer('used_at'),
  usedBy: text('used_by')
}, table => [index('account_invites_created').on(table.createdAt)]);

// Hand-written migrations 0007/0008; keep future schema generation aligned.
export const accountLoginBudgets = sqliteTable('account_login_budgets', {
  identityHash: text('identity_hash').primaryKey(),
  windowStartedAt: integer('window_started_at').notNull(),
  attempts: integer('attempts').notNull()
}, table => [index('account_login_budgets_expiry').on(table.windowStartedAt)]);

export const publicationBudgets = sqliteTable('publication_budgets', {
  subjectHash: text('subject_hash').primaryKey(),
  minuteStartedAt: integer('minute_started_at').notNull(),
  minuteRequests: integer('minute_requests').notNull(),
  dayStartedAt: integer('day_started_at').notNull(),
  dayRequests: integer('day_requests').notNull(),
  updatedAt: integer('updated_at').notNull()
}, table => [index('publication_budgets_expiry').on(table.updatedAt)]);
