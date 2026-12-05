# DNS and traffic cutover runbook: Vercel → Cloudflare

**Nothing in this runbook has been done.** Each phase needs the owner's
explicit approval. Vercel keeps serving lookpalette.com throughout staging.

The domain is registered at Namecheap. DNS is hosted by Vercel
(`ns1.vercel-dns.com`, `ns2.vercel-dns.com`). Mail is Google Workspace
(hey@lookpalette.com and Google Groups).

## Current records (inventory, 2026-12-05)

From `vercel dns ls lookpalette.com` and `dig @ns1.vercel-dns.com`:

| Name | Type | Value | Source |
|---|---|---|---|
| `@` | MX | `1 smtp.google.com.` | owner |
| `@` | TXT | `v=spf1 include:_spf.google.com ~all` | owner |
| `@` | TXT | `google-site-verification=BHnUYxdWkB6rb37KwBcaiPbHqfR3_jYWf8botQHTTfY` | owner |
| `google._domainkey` | TXT | `v=DKIM1;k=rsa;p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsM0FiSlH3zZNBmfqTo1ic65loQ143iHR7/OGNrFzvRSZp59hY+2LCIQWyjplFGtrpVKD+0ADS1k2KNoCQ7VM0MYzkeWQKmJwL6EJAjIzODnlc27a9RnJ8X9TKbHF3aTSG7s4qLg3cnS0SYeTD1fCdJ37t343qilsE4DVQ+unz2d+nETkLuyrgPJGprtp5il7KSGQeVhEszoO+gDsDL2OQ4btRf1OvTETN8gYS7K7+fb8L2iYVO99C0YIorlRRzuP10TxC0AekR9/Hzb222mU6L2porOQ7VWQF1VFJAkZmHHSl4TBJCFTezNsSw6bRq9L527NdQgQ26FWprRfRTSSXQIDAQAB` | owner |
| `@` | ALIAS | Vercel (`…vercel-dns-017.com`; resolves to `64.29.17.65`, `64.29.17.1`) | Vercel default |
| `*` | ALIAS | `cname.vercel-dns-017.com.` (covers `www`) | Vercel default |
| `@` | CAA | `0 issue "letsencrypt.org"`, `0 issue "pki.goog"`, `0 issue "sectigo.com"` | Vercel default |

- **No DMARC record.** `_dmarc` only resolves through the wildcard. Adding one
  is a separate mail change, not part of this migration.
- **DNSSEC: unsigned** (Namecheap and `whois`). Leave it off until the
  migration has settled.
- Re-run the inventory immediately before Phase 1. Anything new must be copied.

## Phase 0: prerequisites (no DNS change)

Done (2026-12-05): staging accepted by the owner; PR #19 merged; GitHub
environments `cloudflare-staging` and `cloudflare-production` created
(main only; production requires the owner's approval, no admin bypass);
`cloudflare` is a required check on main.

Owner, in this order (each needs the owner; none changes DNS or traffic):

1. Workers Paid: Cloudflare dashboard → Workers & Pages → Plans (or
   Compute → Workers → Plans) → Workers Paid → Purchase. US$5/month for the
   whole account, billed to the payment method on the account.
2. Budget alerts at US$1, US$10, US$25 (`docs/CLOUDFLARE.md`, Billing
   alerts). Decide on the spending limit (recommended: none; see the same
   file).
3. Confirm Workers Builds is not connected for either Worker (Workers →
   the Worker → Settings → Build) and no Logpush job exists (Analytics &
   Logs → Logpush).
4. API tokens and environment secrets (`docs/CLOUDFLARE.md`, API tokens).
5. Prove the staging token: Actions → Cloudflare staging → Run workflow.
6. Store `CONVEX_PROD_URL` as a `cloudflare-production` environment secret.
7. Create the production Worker without traffic (separate approval): Actions
   → Cloudflare production → Run workflow on main → type
   `deploy production` → approve the paused job. The Worker has no
   workers.dev URL and no route, so it serves nothing. Check in the
   dashboard: Settings → Variables shows `LOOK_PALETTE_ENV=production` and
   the `CONVEX_PROD_URL` secret, no `LOOK_PALETTE_SHOP_PREVIEW`; CPU limit
   300 ms; Domains & Routes empty; workers.dev disabled.
8. Check the TTLs of the MX and TXT records on Vercel; if they are long,
   lower them a day ahead so a Phase 1 rollback settles quickly.

## Phase 1: move DNS authority to Cloudflare, traffic still on Vercel

Goal: Cloudflare answers DNS; the website still points at Vercel; mail is
unchanged.

1. Cloudflare dashboard → Add a domain → `lookpalette.com` → Free plan. Choose
   **manual record entry** (do not let a scan decide).
2. Create, all **DNS only (grey cloud)**:

   | Name | Type | Value | TTL |
   |---|---|---|---|
   | `@` | MX | `smtp.google.com`, priority 1 | Auto |
   | `@` | TXT | SPF value above | Auto |
   | `@` | TXT | google-site-verification value above | Auto |
   | `google._domainkey` | TXT | DKIM value above (paste as one string; Cloudflare splits it) | Auto |
   | `@` | CAA | `letsencrypt.org`, `pki.goog`, `sectigo.com`, plus `ssl.com` (Cloudflare's CAs) | Auto |
   | `@` | A | Vercel's apex IP from Vercel → Project → Domains → lookpalette.com (external DNS instructions) | Auto |
   | `www` | CNAME | Vercel's value from the same page (e.g. `cname.vercel-dns.com`) | Auto |

   Do **not** enable Email Routing. Do not add any other MX record.
3. Before touching Namecheap, verify the zone through Cloudflare's assigned
   nameservers (shown in the dashboard), e.g.:
   ```bash
   NS=<name>.ns.cloudflare.com
   for t in MX TXT CAA A; do dig +short $t lookpalette.com @$NS; done
   dig +short TXT google._domainkey.lookpalette.com @$NS
   dig +short CNAME www.lookpalette.com @$NS
   ```
   Compare with the inventory: MX, both TXT, DKIM (byte-identical) and CAA must
   match.
4. Namecheap → Domain List → lookpalette.com → Nameservers → Custom DNS →
   the two Cloudflare nameservers. (DNSSEC is off, so there is no DS record to
   remove.)
5. Wait for Cloudflare to show the zone **Active** (minutes to hours; `.com`
   NS records can be cached up to 48 h). During propagation both zones answer
   with the same mail records, so mail is unaffected.
6. Verify:
   - `dig NS lookpalette.com` shows Cloudflare.
   - https://lookpalette.com and https://www.lookpalette.com still served by
     Vercel (`server: Vercel`), `npm run smoke -- https://lookpalette.com`.
   - Mail: send from an external account (e.g. Gmail) to hey@lookpalette.com
     and to a Google Group address; reply from hey@lookpalette.com to the
     external account; in the received message's original, SPF and DKIM
     `pass`. Google Admin → Domains shows the domain verified. Google Admin
     Toolbox Check MX reports no problems.

Rollback for Phase 1: set Namecheap back to `ns1.vercel-dns.com` and
`ns2.vercel-dns.com`. Do not delete the Vercel DNS zone until the migration
is complete.

## Phase 2: route the website to the Worker

Only after Phase 1 is stable and the owner approves the cutover.

1. Cloudflare → SSL/TLS → Edge Certificates: **Always Use HTTPS** on, minimum
   TLS 1.2. Leave HSTS off in the dashboard (the Worker sends Vercel's HSTS
   header).
2. Workers → `look-palette` → Settings → Domains & Routes → Add → Custom
   domain → `lookpalette.com`. Cloudflare replaces the grey-cloud apex A record
   with a proxied record and issues the certificate (usually minutes).
3. `www`: delete the Vercel CNAME, add `www` AAAA `100::` **proxied**, and a
   Rules → Redirect Rule: hostname equals `www.lookpalette.com` → dynamic
   `concat("https://lookpalette.com", http.request.uri.path)`, status **308**,
   preserve query string. (Redirects at the edge cost no Worker requests.)
4. Set GitHub variable `CLOUDFLARE_PRODUCTION_URL=https://lookpalette.com`.
5. Verify within 15 minutes:
   - `curl -sI https://lookpalette.com | grep -i server` → `cloudflare`.
   - `npm run smoke -- https://lookpalette.com` (HSTS, caching, indexable,
     shop 404s, analytics absent).
   - `curl -sI https://www.lookpalette.com/palettes` → 308 to
     `https://lookpalette.com/palettes`; `curl -sI http://lookpalette.com/` →
     301/308 to https; `curl -sI https://lookpalette.com/about/` → 308 `/about`.
   - Certificate: `curl -vI https://lookpalette.com 2>&1 | grep -i "issuer"`.
   - Submit the waitlist with an invalid email (must return 400 and write
     nothing); production Convex counts unchanged.
   - Repeat the mail checks from Phase 1.
   - Workers analytics: errors 0, CPU within limits.

### Rollback for Phase 2 (back to Vercel, minutes)

1. Workers → `look-palette` → Domains & Routes → remove `lookpalette.com`.
2. DNS: add `@` A → Vercel IP and `www` CNAME → Vercel value, **DNS only**;
   remove the redirect rule and the `www` AAAA.
3. Vercel still has the domain on the project and re-issues its certificate if
   needed (HTTP-01; allow a few minutes).
4. `npm run smoke -- https://lookpalette.com` and check `server: Vercel`.

Because the records are on Cloudflare, rollback does not wait for nameserver
propagation. Vercel's production deployment is never deleted during the
migration.

## After the migration (separate approvals)

- Keep Vercel (project, domain and DNS zone) for at least 2 weeks.
- Then consider: DNSSEC on Cloudflare (DS record at Namecheap), a DMARC record
  (`p=none` first), removing the Vercel project.
- Update `docs/DEPLOYMENT.md` to make Cloudflare the production path.
