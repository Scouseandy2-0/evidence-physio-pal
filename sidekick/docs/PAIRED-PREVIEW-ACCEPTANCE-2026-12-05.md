# Paired local preview acceptance

Run after `npm run build` and `npm run build:preview`:

```sh
node scripts/check-paired-preview-workflows.mjs
```

Seven checks passed with one compiled development Worker and its local asset
binding. The fixture signed in through both gate and account cookies, paged all
52 open privacy cases in order while excluding a closed case and denying a
signed-in member, then loaded the search and backup modules from the same
Worker. Those served modules found an exact saved PMID and its linked CPD
record, round-tripped workspace data, and rejected an ambiguous JSON backup
without changing the seeded workspace. In the same package, Checkout and
portal endpoints remained disabled, the plan flags stayed off, and public
registration and assisted recovery did not open.

This supplements the separate owner UI paging tests. It does not exercise HTML
controls, provider services, the installed protected preview, device/browser
acceptance, production migrations, or a real account. SQLite is disposable.
