# Proposal: Cloudflare privacy hardening (for a separate, approved task)

**Proposal only. Nothing here has been implemented, and no Cloudflare
setting was changed.** Revision 4 (2026-12-11): the owner approved **O13**
(H1–H3, H6, H8: hardening under T14.6) and **O14** (H7: **disable** NEL).
H4 and H5 are included in the T14.6 scope (`T14.6-PROPOSED-SCOPE.md`,
items C5–C6). Implementation and verification follow the T14.6 approval
process. Prepared 2026-12-11 from `TECHNICAL-PRIVACY-AUDIT.md`
§12. Every change keeps Cloudflare's security protections and standard
infrastructure metrics.

## Current state (2026-12-11)

| Item | State | Source |
|---|---|---|
| Worker invocation (request) logs | Off | Repo config; separate agent check |
| Application logs (console) | On, persisted, 100% sampling, 7-day retention | same; Cloudflare docs |
| Query-string redaction in logs and traces | **Off** (`redactQueryString` not set) | Repo config |
| Traces, Logpush, tail consumers | Off / none | Separate agent check |
| Cloudflare Web Analytics (RUM) site | **Exists, automatic installation** (created 2026-12-06) | Separate agent check |
| "Disable RUM" + "Disable Zaraz" Configuration Rule (all requests) | Documented (runbook); behaviour consistent (no beacon); not read via API | Runbook; this audit |
| Network Error Logging | **On** (failure reports only) | Response headers |
| Bot Fight Mode / challenges | Unverified | API permission error |

## Recommended changes

| # | Change | Where | Why | Risk |
|---|---|---|---|---|
| H1 | Keep invocation logs **off** | Repository (`cloudflare.config.ts`, already) | No routine request logging | None |
| H2 | Set `observability.redactQueryString: true` | **Repository** (`cloudflare.config.ts`), takes effect on the next approved deploy of each Worker. Dashboard edits are overwritten by the next deploy, so the repository is the right place | Removes query strings (UTM tags, `?from=assessment`, `?mode=`) from URLs in log and trace metadata | Very low; debugging loses query strings |
| H3 | Keep application error logging, and pass `logConvexError` messages through the existing `redactForLog` helper, as the newsletter routes already do | **Repository** (`src/lib/convex-server.ts`) | Defence in depth against an error message that echoes input | Very low |
| H4 | Keep the "Disable RUM" + "Disable Zaraz" Configuration Rule, and confirm it exists (owner screenshot or a read-scoped token) | **Dashboard** (verify only) | It is the control currently stopping RUM | None |
| H5 | Turn off RUM at the source as well: in Web Analytics, set the lookpalette.com site to **Disable** or turn off automatic installation (or delete the site), until the legal and analytics consent review is complete. This is the same approach as Tarot to Me (Configuration Rule), plus removing the auto-install site so the rule is not the only safeguard | **Dashboard** (zone/account) | Belt and braces: a rule edit could otherwise silently start RUM, including on the assessment | Low; loses only browser timings that are not collected today anyway |
| H6 | Update `docs/CLOUDFLARE-DNS-RUNBOOK.md` and `docs/CLOUDFLARE.md` to match (site exists or deleted; rule; NEL; `redactQueryString`) | **Repository** (docs) | Runbook says "Web Analytics: no site" | None |
| H7 | **Approved (O14): turn off** Network Error Logging; verify headers; allow for cached policies (7 days) | **Dashboard** (zone setting; API `PATCH /zones/{id}/settings/nel`) | Failure-only reports to Cloudflare; Cloudflare says no IP stored | Turning off loses Cloudflare's network-error diagnostics |
| H8 | Leave all security features as they are; if Bot Fight Mode or challenges are on, keep them and keep the policy's conditional cookie wording | **Dashboard** (no change) | Security first; the policy already covers conditional cookies | None |
| H9 | Optional: add `Accept: text/html` RUM/NEL expectations to the smoke test (the beacon check already exists) | Repository (`scripts/smoke.mjs`) | Detect regressions | None |

**Repository changes:** H2, H3, H6, H9 (one small PR plus an approved
production deploy). **Dashboard changes:** H5, H7 (owner). **Verification
only:** H4, H8.

## Verification after the change (read-only)

1. `wrangler` / dashboard: Worker observability shows invocation logs off,
   query-string redaction on.
2. Browser probe of production with `Accept: text/html`, including the
   quiz and `?from=assessment`: no beacon, no `/cdn-cgi/rum`, no
   `sendBeacon`.
3. One deliberately triggered staging error appears in Workers Logs
   without its query string.
4. Smoke test passes.

## Interaction with the Privacy Policy

The draft describes the current state (RUM not operating; NEL disclosed;
application error logs for a short period; conditional security
cookies). None of the changes above requires a policy change, except that
if NEL is turned off the NEL sentence can be removed. If RUM is ever
enabled, the policy must be updated first.
