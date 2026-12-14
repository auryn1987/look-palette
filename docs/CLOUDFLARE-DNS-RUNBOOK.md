# Cutover runbook: Vercel → Cloudflare (completed 6 December 2026)

**Status: done.** lookpalette.com has been served by the `look-palette`
Worker on Cloudflare since 2026-12-06, about 10:05 UTC. Vercel stays fully
configured as the rollback target until at least 2026-12-20. The final
state and the rollback procedure come first; the phases below are the
record of how it was done.

## Final state (verified 2026-12-06, about 10:50 UTC)

**Nameservers:** `emily.ns.cloudflare.com`, `rajeev.ns.cloudflare.com` (set
at Namecheap; registration unchanged; DNSSEC off).

**DNS records on Cloudflare:**

| Name | Type | Value | Proxy |
|---|---|---|---|
| `lookpalette.com` | Worker custom domain | `look-palette` (production) | proxied (managed by Workers) |
| `www` | AAAA | `100::` | proxied |
| `cf-check` | Worker custom domain | `look-palette` (temporary; to remove) | proxied |
| `@` | MX | `1 smtp.google.com` | – |
| `@` | TXT | `v=spf1 include:_spf.google.com ~all` | – |
| `@` | TXT | `google-site-verification=BHnUYxdWkB6rb37KwBcaiPbHqfR3_jYWf8botQHTTfY` | – |
| `google._domainkey` | TXT | DKIM (byte-identical to the Vercel zone; see inventory below) | – |
| `@` | CAA | `letsencrypt.org`, `pki.goog`, `sectigo.com`, `ssl.com` (+ Cloudflare's automatic CAA entries) | – |

**Zone settings:**

- SSL/TLS: Always Use HTTPS on (HTTP → HTTPS 301); minimum TLS 1.2 (1.0 and
  1.1 refused).
- Edge certificate for `lookpalette.com` and `*.lookpalette.com`, Google
  Trust Services, valid until 2027-03-06.
- Redirect Rule `www to apex`: `(http.host eq "www.lookpalette.com")` →
  dynamic `concat("https://lookpalette.com", http.request.uri.path)`, 308,
  query string preserved. The filter must stay exactly this: on
  2026-12-06 a rule matching all hosts sent the apex into a 308 loop.
- Configuration Rule (all incoming requests): **Disable RUM** and **Disable
  Zaraz** on. **Keep it.** Without it, Cloudflare's edge injects the Web
  Analytics beacon (`static.cloudflareinsights.com/beacon.min.js`, posting to
  `/cdn-cgi/rum`) into HTML for any request with `Accept: text/html`. That
  breaks the analytics suspension, including on the self-assessment.
- Email Routing: not enabled. Zaraz: not configured.
- Web Analytics: a site for lookpalette.com exists (created 2026-12-06);
  **automatic installation disabled by the owner on 2026-12-14** (T14.6 C6).
  The Configuration Rule above stays the primary control (owner-confirmed
  still enabled on 2026-12-14).
- Network Error Logging: **off**, disabled by the owner on 2026-12-14 (an
  earlier change on 2026-12-11 had not taken effect). Production sends no
  `nel` or `report-to` header (observed 2026-12-14, T14.6 C7).

**Worker `look-palette`:**

- Deployed by the approved `cloudflare-production.yml` run from `4a14679`
  (version `7f6b1e28`).
- `LOOK_PALETTE_ENV=production`; `CONVEX_PROD_URL` secret; no preview URL or
  shop flag.
- CPU limit 300 ms; workers.dev and preview URLs off.
- GitHub `cloudflare-production` variable
  `CLOUDFLARE_PRODUCTION_URL=https://lookpalette.com`, so each production
  deploy is smoke-tested.

**Vercel (rollback target, unchanged):**

- Project `look-palette`, with both domains on it (`www → lookpalette.com`
  308).
- Vercel DNS zone intact.
- Production deployment answering at `216.198.79.1` and `64.29.17.1`.

## Rollback to Vercel (minutes)

Use the pre-cutover values recorded on 2026-12-06 at 10:02 UTC, not older
IPs.

1. Workers & Pages → `look-palette` → Settings → Domains & Routes → remove
   `lookpalette.com`.
2. DNS → add `@` CNAME → `b0084e9b006d14e3.vercel-dns-017.com`, **DNS only**.
   Cloudflare flattens it to `64.29.17.1` and `216.198.79.1`.
3. Rules → Redirect Rules → turn **off** `www to apex`.
4. DNS → delete `www` AAAA `100::`, add `www` CNAME →
   `cname.vercel-dns-017.com`, **DNS only**. Vercel's own `www` → apex 308
   takes over.
5. Leave Always Use HTTPS, minimum TLS and the RUM/Zaraz Configuration Rule as
   they are (they don't affect DNS-only records).
6. Check:
   - `curl -sI https://lookpalette.com | grep -i server` → `Vercel`;
   - `npm run smoke -- https://lookpalette.com`.
   Vercel may take a few minutes to re-issue its certificate.

Mail is unaffected by any of this. For a bad release only (staying on
Cloudflare): Workers → `look-palette` → Deployments → previous version →
Rollback.

## Verifying through stale DNS

Some resolvers (for example a home router) can keep returning Vercel's
answers for up to 48 h after a nameserver change. Test the Cloudflare path
directly by resolving through the authoritative nameserver:

```bash
IP=$(dig +short A lookpalette.com @emily.ns.cloudflare.com | head -1)
curl -sI --resolve lookpalette.com:443:$IP https://lookpalette.com/
```

Check analytics with browser headers. The edge injects only when
`Accept: text/html` is sent, which the smoke test does not do yet:

```bash
curl -s --compressed --resolve lookpalette.com:443:$IP -H 'accept: text/html' \
  https://lookpalette.com/ | grep -c cloudflareinsights   # must be 0
```

---

## How the cutover was planned

- Domain registered at Namecheap (expires 2027-07-19; registration is not
  touched). DNS hosted by Vercel (`ns1.vercel-dns.com`,
  `ns2.vercel-dns.com`). DNSSEC unsigned.
- Mail: Google Workspace (hey@lookpalette.com and Google Groups). Cloudflare
  Email Routing is **never** enabled.
- All dashboard work is done by the owner. Deploy tokens have no DNS, zone,
  route or domain permission (`docs/CLOUDFLARE.md`, API tokens).

| Phase | What changes | Live traffic | When |
|---|---|---|---|
| 0 | Tokens, GitHub secrets, staging deploy, production Worker created with no hostname | none | before Sunday |
| 1 | DNS authority moves to Cloudflare; every record still points at Vercel/Google | Vercel | Sunday morning |
| 2 | Temporary test hostname on the production Worker | none (unlinked hostname) | Sunday, after Phase 1 is Active |
| 3 | lookpalette.com and www to the Worker | Cloudflare | Sunday afternoon, only if all gates pass |

## Current records (re-checked 2026-12-05 against `ns1.vercel-dns.com`)

| Name | Type | Value | TTL | Copy to Cloudflare |
|---|---|---|---|---|
| `@` | MX | `1 smtp.google.com.` | 3600 | yes |
| `@` | TXT | `v=spf1 include:_spf.google.com ~all` | 3600 | yes |
| `@` | TXT | `google-site-verification=BHnUYxdWkB6rb37KwBcaiPbHqfR3_jYWf8botQHTTfY` | 3600 | yes |
| `google._domainkey` | TXT | `v=DKIM1;k=rsa;p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsM0FiSlH3zZNBmfqTo1ic65loQ143iHR7/OGNrFzvRSZp59hY+2LCIQWyjplFGtrpVKD+0ADS1k2KNoCQ7VM0MYzkeWQKmJwL6EJAjIzODnlc27a9RnJ8X9TKbHF3aTSG7s4qLg3cnS0SYeTD1fCdJ37t343qilsE4DVQ+unz2d+nETkLuyrgPJGprtp5il7KSGQeVhEszoO+gDsDL2OQ4btRf1OvTETN8gYS7K7+fb8L2iYVO99C0YIorlRRzuP10TxC0AekR9/Hzb222mU6L2porOQ7VWQF1VFJAkZmHHSl4TBJCFTezNsSw6bRq9L527NdQgQ26FWprRfRTSSXQIDAQAB` | 3600 | yes, byte-identical |
| `@` | ALIAS (Vercel default) | Vercel; currently resolves to `216.198.79.1`, `216.198.79.65` | 1800 | as A records with Vercel's published values (Phase 1 step 4) |
| `*` | ALIAS (Vercel default) | `cname.vercel-dns-017.com.` | 1800 | only `www` (see below) |
| `@` | CAA | `0 issue "letsencrypt.org"`, `"pki.goog"`, `"sectigo.com"` | 60 | yes, plus `ssl.com` |

Google Workspace and Groups needs:

- **Mail delivery** (mailbox and every Google Group address): the MX record.
  Groups need no record of their own.
- **Sending reputation**: SPF and DKIM above. There is no DMARC record today;
  adding one is a separate mail change after the migration.
- **Domain verification**: the `google-site-verification` TXT. It must stay,
  or Google Workspace may ask to re-verify the domain.
- **No custom Google URLs** (for example `mail.` or `groups.`): those names
  only resolve today through Vercel's wildcard, to Vercel's IPs. Nothing
  uses them, so the wildcard is not copied, and they will stop resolving.
- **Vercel's apex IPs changed** since the first inventory (`64.29.17.x` →
  `216.198.79.x`). Phase 1 uses the values Vercel publishes for external DNS
  on the day, not this table.

## Phase 0: before Sunday (no DNS or traffic change)

Done (2026-12-05):

- Staging accepted; PR #19 merged.
- GitHub environments created: `cloudflare-staging` and
  `cloudflare-production`, both main only. Production requires the owner's
  approval and administrators cannot bypass it.
- `cloudflare` is a required check on main.
- The account is on Workers Paid, with spending controls configured (owner).

Owner steps, in order. Token values go from the Cloudflare page straight into
the GitHub secret field. Never paste them into chat, an agent conversation, a
file or a terminal.

### 0.1 Check account settings (read only)

1. Cloudflare dashboard → the account → Billing → Spend Management. Note the
   Workers row: whether a limit is on, its amount, and whether it has an email
   recipient. It applies to every Worker in the account, including
   `ozzy-office`.
2. Manage Account → Billing → Billable Usage: confirm the budget alerts exist
   (suggested US$1, US$10, US$25).
3. Workers & Pages → `look-palette-staging` → Settings → Build: "No
   repository connected" (Workers Builds off). Repeat for `ozzy-office`.
4. Analytics & Logs → Logpush (account level): no jobs.

### 0.2 Staging token

1. Manage Account → Account API Tokens (Cloudflare's documentation also calls
   it Manage Account → API Tokens) → Create Token → Create Custom Token.
2. Token name: `look-palette-github-staging`.
3. Permissions / resources: the **Workers** product, scope **Individual
   Workers** → select `look-palette-staging` only → role **Editor**.
   - Add nothing else: no Account-wide Workers permission, no Zone, DNS,
     Workers Routes, Billing or Account Settings.
   - If the form only offers account-wide "Workers Scripts", stop: that is
     the old model, and it would include `ozzy-office`.
4. Client IP filtering: none (GitHub-hosted runners have no fixed IPs).
5. TTL: end date 2027-12-01.
6. Continue to summary. Check the summary shows exactly one resource,
   `look-palette-staging`, with Editor. Then Create Token.
7. Keep the token page open for the next step only.

### 0.3 Store it in GitHub

1. GitHub → auryn1987/look-palette → Settings → Environments →
   `cloudflare-staging` → Environment secrets → Add environment secret.
2. Name `CLOUDFLARE_API_TOKEN`; paste the value; Add secret.
3. Close the Cloudflare token page. The value is not needed again.

### 0.4 Run and verify the staging deployment

1. GitHub → Actions → Cloudflare staging → Run workflow → Branch: main → Run
   workflow.
2. Expect these steps to pass: Build (staging target), Check the deploy
   target ("Build output targets look-palette-staging only"), Deploy, and the
   staging smoke test.
3. Then verify:
   - The deploy succeeding proves the single-Worker token can deploy,
     including the static-assets upload. It also proves the account is on
     Paid: the config now sets a CPU limit, which Free rejects.
   - Cloudflare → `look-palette-staging` → Deployments: the newest version's
     tag is the commit SHA. Settings: CPU time limit 300 ms.
   - Open https://look-palette-staging.benjamin-curtain.workers.dev. It looks
     as before and is `noindex`.
4. **If Deploy fails with an authorization error** (10000 / 403): record the
   endpoint in the log. It is most likely the account workers.dev subdomain
   read. Do not widen the token to the whole account; report it to the
   developer, who will adjust the deploy (for example, skip that read) or
   name the single extra permission needed.

### 0.5 Create the production Worker (owner's dashboard session)

Editor tokens cannot create Workers, so the owner creates an empty
placeholder that the first deploy replaces.

1. Workers & Pages → Create → Worker → start from the "Hello World" template.
2. Name it exactly `look-palette`, then Deploy.
3. Immediately: `look-palette` → Settings → Domains & Routes → `workers.dev`
   → Disable (confirm). Preview URLs → Disable. There must be no routes and
   no custom domains.
4. Check `https://look-palette.benjamin-curtain.workers.dev` no longer
   answers with Hello World. (It may take a minute.)

The placeholder serves no hostname, has no secrets and holds no data.

### 0.6 Production token

Same steps as 0.2, with these differences:

- Name `look-palette-github-production`.
- Individual Worker `look-palette` only, role Editor.
- The summary must show exactly one resource, `look-palette`.

Store it in GitHub as for 0.3, under `cloudflare-production` → Environment
secrets → `CLOUDFLARE_API_TOKEN`.

### 0.7 Production Convex URL

1. Copy the production deployment URL. Either:
   - Convex dashboard → look-palette → Production deployment → Settings →
     URL & Deploy Key → Deployment URL (`https://<name>.convex.cloud`), or
   - the value of `CONVEX_PROD_URL` the owner already holds (the same value
     Vercel production uses).
2. GitHub → Settings → Environments → `cloudflare-production` → Add
   environment secret → name `CONVEX_PROD_URL`, value the URL.

This is the URL, never a deploy key.

### 0.8 First production deploy and approval gate (separate approval)

1. Actions → Cloudflare production → Run workflow → Branch main → confirm:
   `deploy production` → Run workflow.
2. The run waits with "Waiting for review: cloudflare-production needs
   approval". **This is the approval gate.** If the run starts deploying
   without asking, cancel it and stop: protection is not working.
3. Review deployments → tick `cloudflare-production` → Approve and deploy.
4. Expect "Build output targets look-palette only", then Deploy. The smoke
   step is skipped (no `CLOUDFLARE_PRODUCTION_URL` yet).
5. Check `look-palette` in the dashboard:
   - Deployments: the new version's tag is the commit SHA.
   - Settings → Variables and secrets: `LOOK_PALETTE_ENV = production`,
     secret `CONVEX_PROD_URL`, no `CONVEX_PREVIEW_URL`, no
     `LOOK_PALETTE_SHOP_PREVIEW`.
   - CPU time limit 300 ms.
   - Domains & Routes: workers.dev disabled, nothing else.
6. Negative checks that the gate holds, without deploying:
   - Running the workflow from a branch other than main is refused (the job
     is skipped and the environment allows main only).
   - Typing anything but `deploy production` skips the job.

Optionally remove the `CONVEX_PROD_URL` environment secret afterwards. The
Worker keeps its secret, and later deploys do not need it.

### 0.9 Pre-flight (Saturday evening)

- `npm run smoke -- https://lookpalette.com` passes; `server: Vercel`.
- Re-run the inventory: `dig @ns1.vercel-dns.com` for MX, TXT, CAA, A and
  `TXT google._domainkey`. Anything new must be added to Phase 1.
- An external mail account (for example a personal Gmail) is ready for the
  mail tests, plus the address of one Google Group.

## Phase 1 (Sunday morning): DNS authority to Cloudflare, traffic on Vercel

Go/no-go: Phase 0 complete; Vercel smoke passing; owner available for at
least 4 hours.

### 1.1 Add the zone

1. Cloudflare → Add a domain → `lookpalette.com` → **Free** zone plan (the
   Workers Paid subscription covers Workers; the zone needs no paid plan).
2. Choose **manual DNS record entry**. Do not import a scan.

### 1.2 Zone settings before any traffic

Each of these changes HTML or sets cookies on proxied traffic. They must be
off for parity with Vercel and the analytics suspension. All of them can be
set before Phase 3.

- SSL/TLS → Edge Certificates:
  - Always Use HTTPS: **on**.
  - Minimum TLS 1.2.
  - Automatic HTTPS Rewrites: **off**.
  - HSTS: **off** (the Worker sends HSTS itself).
- Speed → Optimization: Rocket Loader **off**.
- Scrape Shield: Email Address Obfuscation **off**; Hotlink Protection off.
- Security → Bots: Bot Fight Mode **off**. It injects a challenge script and
  can set `__cf_bm`.
- Analytics & Logs → Web Analytics: the lookpalette.com site's automatic
  setup is **Disable** (owner, 2026-12-14, T14.6 C6). The "Disable RUM" Configuration Rule must stay either way.
  Zaraz: not enabled.
- Network Error Logging: **off** (owner decision O14). Verify with `curl -I`
  that no `nel` or `report-to` header is sent (T14.6 C7).
- AI Crawl Control / Bots → managed `robots.txt`: **off**. The site has no
  robots.txt today, and this migration does not change it.
- Caching → Configuration: Always Online off; Browser Cache TTL "Respect
  existing headers".
- Email → Email Routing: leave **not enabled**.

### 1.3 Records (all **DNS only, grey cloud**)

| Name | Type | Value | TTL |
|---|---|---|---|
| `@` | MX | `smtp.google.com`, priority 1 | Auto |
| `@` | TXT | SPF value from the table above | Auto |
| `@` | TXT | google-site-verification value from the table above | Auto |
| `google._domainkey` | TXT | DKIM value from the table above, pasted as one string (Cloudflare splits it) | Auto |
| `@` | CAA | four records, `0 issue`: `letsencrypt.org`, `pki.goog`, `sectigo.com`, `ssl.com` | Auto |
| `@` | A | Vercel's value(s) (step 1.4) | 5 min |
| `www` | CNAME | Vercel's value (step 1.4) | 5 min |

Add no other MX record. Leave Email Routing disabled.

### 1.4 Vercel's values

Vercel → look-palette project → Settings → Domains → lookpalette.com and
www.lookpalette.com → the external-DNS instructions:

- apex: A record(s);
- www: a CNAME (project-specific, for example `cname.vercel-dns-017.com`).

Use exactly those values.

### 1.5 Verify the new zone before switching

Use the nameservers Cloudflare assigned (shown on the zone overview):

```bash
NS=<first>.ns.cloudflare.com
dig +short MX lookpalette.com @$NS        # 1 smtp.google.com.
dig +short TXT lookpalette.com @$NS       # SPF and google-site-verification
dig +short TXT google._domainkey.lookpalette.com @$NS | tr -d '" \n' | shasum
dig +short TXT google._domainkey.lookpalette.com @ns1.vercel-dns.com | tr -d '" \n' | shasum   # must match
dig +short CAA lookpalette.com @$NS       # 4 records
dig +short A lookpalette.com @$NS         # Vercel's A values
dig +short CNAME www.lookpalette.com @$NS # Vercel's CNAME
curl -sI --resolve lookpalette.com:443:<Vercel A value> https://lookpalette.com | grep -i server   # Vercel
```

All must match. **No-go** if any mail record differs.

### 1.6 Switch nameservers (owner approval, Namecheap)

Namecheap → Domain List → lookpalette.com → Manage → Nameservers → Custom
DNS → the two Cloudflare nameservers → save. Change nothing else in
Namecheap. DNSSEC stays off.

### 1.7 Wait for Active

Cloudflare shows the zone Active, usually in minutes to a few hours. The
`.com` delegation can be cached for up to 48 h. Both zones give the same
answers in the meantime, so mail and the site are unaffected.

### 1.8 Verify (gate for Phase 2)

- `dig NS lookpalette.com @1.1.1.1` and `@8.8.8.8` → Cloudflare.
- `npm run smoke -- https://lookpalette.com` passes; `curl -sI
  https://lookpalette.com | grep -i server` → `Vercel`.
- Mail tests:
  1. From an external account, send to hey@lookpalette.com → arrives.
  2. From the external account, send to a Google Group address → arrives
     for its members.
  3. From hey@lookpalette.com, reply to the external account → arrives.
     Show original: `SPF: PASS`, `DKIM: PASS` (d=lookpalette.com).
  4. Google Admin → Account → Domains → Manage domains: lookpalette.com
     verified.
  5. Google Admin Toolbox Check MX (https://toolbox.googleapps.com/apps/checkmx/)
     reports no errors.

### Rollback for Phase 1

Namecheap → Nameservers → Custom DNS → `ns1.vercel-dns.com`,
`ns2.vercel-dns.com`. The Vercel DNS zone is untouched, so it answers again
as propagation allows. Do not delete either zone.

## Phase 2 (Sunday, after 1.8): validate production on a test hostname (owner approval)

This proves the production Worker, its certificate and the zone settings
with real production configuration before any visitor reaches it. The
hostname is unlinked; canonical URLs and the sitemap point to
lookpalette.com.

1. Workers & Pages → `look-palette` → Settings → Domains & Routes → Add →
   Custom domain → `cf-check.lookpalette.com`. Note how long the certificate
   takes; Phase 3 takes about the same.
2. Verify:
   ```bash
   npm run smoke -- https://cf-check.lookpalette.com
   curl -sI https://cf-check.lookpalette.com | grep -iE 'server|strict-transport|x-robots|set-cookie'
   curl -s -o /dev/null -w '%{http_code}\n' -X POST https://cf-check.lookpalette.com/api/subscribe \
     -H 'content-type: application/json' -d '{"email":"not-an-email","source":"cutover-check"}'   # 400, writes nothing
   ```
   - The smoke test checks:
     - pages, redirects, trailing slashes and the sitemap;
     - shop routes 404;
     - analytics markers absent, including Cloudflare injections (`/cdn-cgi/`,
       `cloudflareinsights.com`);
     - no cookies;
     - HSTS;
     - no shared caching.
   - Expect `server: cloudflare`.
   - Expect no `x-robots-tag` (production).
   - Open the homepage, a guide, the quiz (complete it) and the colour
     picker in a browser.
   - Workers → `look-palette` → Observability: no errors.
   - Developer runs the read-only production Convex count check: unchanged.
3. Gate for Phase 3: all of the above pass.

## Phase 3 (Sunday afternoon): route lookpalette.com to the Worker (owner approval)

Do it when the owner can watch for the next two hours.

1. Attach the apex. Workers & Pages → `look-palette` → Settings → Domains &
   Routes → Add → Custom domain → `lookpalette.com`.
   - If the dashboard refuses because a DNS record exists, delete the grey
     apex A record(s) in DNS and add the custom domain straight away.
   - Resolvers keep the old 5-minute answer during the gap, so visitors keep
     reaching Vercel until the new record is served.
2. Wait until SSL/TLS → Edge Certificates lists an active certificate for
   `lookpalette.com`. Timing is as measured in Phase 2.
3. www:
   - DNS: delete the `www` CNAME, then add `www` AAAA `100::` **proxied**.
   - Rules → Redirect Rules → Create:
     - When hostname equals `www.lookpalette.com`;
     - dynamic `concat("https://lookpalette.com", http.request.uri.path)`;
     - 308;
     - preserve query string.
4. GitHub → `cloudflare-production` environment → variable
   `CLOUDFLARE_PRODUCTION_URL = https://lookpalette.com`.
5. Verify within 15 minutes:
   ```bash
   curl -sI https://lookpalette.com | grep -i server                 # cloudflare
   npm run smoke -- https://lookpalette.com                          # incl. indexable, no cookies, no /cdn-cgi/
   curl -sI https://www.lookpalette.com/palettes | grep -iE '^HTTP|location'   # 308 https://lookpalette.com/palettes
   curl -sI http://lookpalette.com/ | grep -iE '^HTTP|location'      # 301 to https
   curl -sI https://lookpalette.com/about/ | grep -iE '^HTTP|location' # 308 /about
   curl -vI https://lookpalette.com 2>&1 | grep -iE 'issuer|expire'
   ```
   - Invalid-email POST to `/api/subscribe` → 400. Production Convex counts
     are unchanged (developer, read-only).
   - Browser: home, a guide, the quiz (keyboard exit is a full page load), the
     colour picker, a shared result link, the contact page (do not submit).
   - Repeat the mail tests from 1.8 (1 and 3 at least).
   - Workers → `look-palette` → Metrics: errors 0; CPU p99 well under 300 ms.
6. Remove `cf-check.lookpalette.com` from the Worker.
7. Monitor for 24 h:
   - Workers metrics (errors, CPU, requests);
   - Google Search Console coverage;
   - the budget alerts.

### Rollback for Phase 3 (back to Vercel in minutes)

Trigger it for any of these:

- smoke failures;
- errors in Workers metrics;
- certificate problems;
- error 1102 (CPU) or 1103 (spending limit);
- a regression you can see in the browser.

1. Workers → `look-palette` → Domains & Routes → remove `lookpalette.com`.
2. DNS:
   - add `@` A → Vercel's values, **DNS only**;
   - add `www` CNAME → Vercel's value, **DNS only**;
   - delete the `www` AAAA and the redirect rule.
3. Vercel keeps the domain on the project; if its certificate needs
   re-issuing, it does so over HTTP (allow a few minutes).
4. `npm run smoke -- https://lookpalette.com`; `server: Vercel`.
5. Remove the `CLOUDFLARE_PRODUCTION_URL` variable.

The records live on Cloudflare, so this does not wait for nameserver
propagation.

Rolling back the code without leaving Cloudflare: Workers → `look-palette`
→ Deployments → previous version → Rollback.

## After the migration (separate approvals)

- Keep the Vercel project, its domains, its DNS zone and its production
  deployment for at least two weeks. Vercel CI stays until then.
- Then consider:
  - DNSSEC on Cloudflare (DS record at Namecheap);
  - a DMARC record (`p=none` first);
  - removing the Vercel project.
- Update `docs/DEPLOYMENT.md` to make Cloudflare the production path.
- Revoke the Advanced Certificate left behind by `cf-check` (SSL/TLS → Edge
  Certificates). Deleting a custom domain does not delete its certificate.
