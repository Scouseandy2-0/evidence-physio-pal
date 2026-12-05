# Protected preview preflight without a Console

Cloudflare's [deployments status command](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deployments-status) reads which version serves traffic without signing into the app. The earlier repeated link/download approach is not necessary. The new read-only wrapper checks that c70efc94 is the sole active version at 100%, opens a temporary window using the Mac's installed Google Chrome, and allows the owner to sign in normally once there. It then hashes ten allowlisted JavaScript responses in that browser session, closes only its own browser, and rechecks the Cloudflare deployment was unchanged during the run.

The script never reads login fields, cookies, token storage, personal workspace responses or password files. It does not export HARs, disable Chrome's paste warning, change Chrome settings or install another browser. It does not promote, stage, modify Cloudflare or use OpenAlex. The output is just pass/fail and offending asset names. It still does not replace the separate exact incumbent source/settings and inactive candidate readback before promotion.

From a fresh pinned GitHub checkout on the Mac:

```bash
bash sidekick/scripts/run-main-preview-readonly-preflight.sh
```

Use the existing Wrangler OAuth login; no new token. When its Chrome window appears, sign into the preview as usual. At a successful finish the window closes and Terminal prints one `MAIN PREVIEW` line. If the window cannot open or the check stops, don't change account or browser security settings and don't retry blindly. A control-plane-only status check is useful, but not a substitute for all ten signed-in hashes.

Local verification: the Node guards exercise a legitimate one-version response, mixed traffic, wrong origin, successful hash read, hash drift, and HTML instead of an asset. Actual release authentication and the installed Mac browser are verified only when Andrew runs it. Do not treat local verification as a main-preview change.
