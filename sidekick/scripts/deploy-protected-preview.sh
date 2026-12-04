#!/bin/bash
# Run on the owner's Mac. Only the existing protected preview is targeted.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

if ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' 2>/dev/null; then
  echo 'Node 24 or newer is required. Use the Mac bootstrap command.' >&2
  exit 1
fi

node --input-type=module <<'JS'
import fs from 'node:fs';
const c = JSON.parse(fs.readFileSync('wrangler.jsonc', 'utf8'));
const db = c.d1_databases?.find(db => db.binding === 'DB');
if (c.name !== 'physiosidekick-preview' || c.preview_urls !== false || c.assets?.run_worker_first !== true ||
    c.vars?.ACCOUNT_MODE !== 'multi' || c.vars?.PLUS_BILLING_ENABLED !== 'false' || c.vars?.PLUS_MERCHANT_READY !== 'false' ||
    db?.database_name !== 'physiosidekick-preview-db' || db?.database_id !== 'c8e0f027-6af8-420a-891d-5a6bd80b1fbd' ||
    !c.ratelimits?.some(r => r.name === 'PREVIEW_LOGIN_LIMITER' && r.simple?.limit === 5 && r.simple?.period === 60)) {
  throw new Error('Preview safety configuration differs. Nothing has been deployed.');
}
console.log('Protected preview target and closed billing configuration verified.');
JS

if [ "${1:-}" = '--check-only' ]; then exit 0; fi
# Runs before installs, authentication, exports or any remote operation.
node scripts/check-main-auth-promotion.mjs
if [ -d ../.git ]; then
  if [ -n "$(git status --porcelain)" ]; then
    echo 'This checkout has local changes. Preserve them and use the fresh-checkout bootstrap.' >&2
    exit 1
  fi
  source_sha=$(git rev-parse HEAD)
else
  source_sha=${PHYSIOSIDEKICK_SOURCE_REF:-}
fi
if ! [[ "$source_sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo 'A full source commit SHA is required.' >&2
  exit 1
fi

export CLOUDFLARE_ACCOUNT_ID='671951196d158c64338d275cbf853653'
export WRANGLER_SEND_METRICS=false
wrangler() { npx --yes wrangler@4.169.1 "$@"; }

echo 'Running checks before any remote changes.'
npm ci
npm audit --audit-level=high
npm test
npm run check
npm run build
npm run build:preview
npm run verify:deployment
node scripts/check-built-preview.mjs

backup_root=${PHYSIOSIDEKICK_BACKUP_ROOT:-"$HOME/Documents/PhysioSidekick-Backups"}
backup_dir="$backup_root/$(date -u +%Y%m%dT%H%M%SZ)-${source_sha:0:7}"
mkdir -p "$backup_root"
chmod 700 "$backup_root"
mkdir "$backup_dir"
trap 'echo "Deployment stopped. Keep the private evidence in: $backup_dir" >&2' ERR

if ! wrangler whoami --json > "$backup_dir/auth-status.json"; then
  echo 'Authorise Wrangler in the browser it opens on this Mac.'
  wrangler login --scopes account:read user:read workers_scripts:write d1:write
fi
wrangler whoami --json > "$backup_dir/auth-status.json"
node -e 'const a=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));if(a.loggedIn!==true)throw Error("Wrangler is not authenticated")' "$backup_dir/auth-status.json"

wrangler deployments list --name physiosidekick-preview --json > "$backup_dir/deployments-before.json"
wrangler d1 time-travel info physiosidekick-preview-db --config wrangler.jsonc > "$backup_dir/recovery-bookmark.txt"
echo 'Exporting the private pre-migration database backup.'
wrangler d1 export physiosidekick-preview-db --remote --config wrangler.jsonc --output "$backup_dir/before.sql" > "$backup_dir/before-export.log" 2>&1
node scripts/verify-d1-export.mjs --file "$backup_dir/before.sql" --expect-owner preview-owner \
  --expect-table accounts --expect-table account_sessions --expect-table account_invites > "$backup_dir/before-verification.json"

echo 'Private database export restored successfully in local SQLite. Applying preview migration.'
# Never apply the mixed engineering migrations directory: it includes the
# rejected KDF migration 0009. A reviewed, hash-pinned migration runner is still
# required for the next main authentication release.
echo 'STOP: no accepted explicit main-authentication migration runner exists.' >&2
exit 1
wrangler d1 export physiosidekick-preview-db --remote --config wrangler.jsonc --output "$backup_dir/after-migration.sql" > "$backup_dir/after-export.log" 2>&1
node scripts/verify-d1-export.mjs --file "$backup_dir/after-migration.sql" --expect-owner preview-owner \
  --expect-migration 0004_owner_guards.sql > "$backup_dir/after-verification.json"

node --input-type=module - "$backup_dir" <<'JS'
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
const dir = process.argv[2];
const before = JSON.parse(fs.readFileSync(`${dir}/before-verification.json`, 'utf8'));
const after = JSON.parse(fs.readFileSync(`${dir}/after-verification.json`, 'utf8'));
if (before.workspace.dataSha256 !== after.workspace.dataSha256 || before.workspace.revision !== after.workspace.revision) {
  throw new Error('The owner workspace changed during migration. Inspect the private backups before deploying; no automatic restore was attempted.');
}
const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync(`${dir}/after-migration.sql`, 'utf8'));
for (const name of ['accounts_keep_active_owner_delete', 'accounts_keep_active_owner_update']) {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='trigger' AND name=?").get(name)) throw new Error(`Missing migration trigger: ${name}`);
}
console.log('Owner workspace hash/revision preserved; both owner safeguards are present.');
JS

wrangler deploy --config wrangler.jsonc --keep-vars --message "Protected preview source $source_sha" | tee "$backup_dir/deployment.txt"
npm run verify:hosted | tee "$backup_dir/hosted-checks.txt"
wrangler deployments list --name physiosidekick-preview --json > "$backup_dir/deployments-after.json"
echo "Preview deployed and public security checks passed. Source: $source_sha"
echo "Private backup and deployment evidence: $backup_dir"
echo 'Next: sign in to the preview and check existing records and the current app release label shown in Help.'
