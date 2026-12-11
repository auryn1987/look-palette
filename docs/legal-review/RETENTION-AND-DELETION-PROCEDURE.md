# Proposed retention and deletion procedure (manual)

**Proposal pending explicit owner approval. Not current practice, not to
be published, and no record has been deleted.** Prepared 2026-12-11.
Periods below are the owner's proposals; the procedure is the agent's
proposal for operating them with the tools that exist today (no code
change needed).

## 1. Proposed retention periods (pending approval)

| Data | Proposed period | Notes |
|---|---|---|
| Contact messages identified as spam | Delete within 30 days of identification | Today: 25 of 26 records |
| Test submissions | Delete when the testing they support is complete | Today: 1 record (owner's test) |
| Genuine contact enquiries | 12 months after the enquiry is resolved | None so far |
| Related email in `hey@lookpalette.com` | Same period as the contact enquiry it belongs to | Mail is deleted manually today |
| Shopping launch waitlist | At most 24 months from sign-up, or 90 days after the shopping launch announcement, whichever comes first | Subject to legitimate legal and consent-record requirements: keep the minimum needed to show consent for emails actually sent (see §4) |
| Individual deletion requests | Within 30 days of the request (proposal) | Applies to all of the above |

## 2. Monthly review (about 15 minutes)

1. Convex dashboard → production deployment → **Data** → `contactMessages`:
   - spam (nonsense text, links, marketing pitches, obvious bots): delete
     those identified as spam within 30 days of identification;
   - owner test submissions: delete once the related test is finished;
   - genuine enquiries: note the resolution date in the review log; delete
     12 months after resolution.
2. `waitlist`: delete records older than 24 months (use `_creationTime`);
   once the launch announcement has been sent, delete all records 90 days
   after it (except §4).
3. Google Workspace: delete correspondence whose matching contact record
   has reached its period.
4. Write one line in the review log (§5).

Convex documents are deleted immediately. **No Convex backups are
configured** (owner-confirmed), so no backup copy needs to expire. If
backups are enabled later, deleted records persist in each backup until it
expires (Convex documents 7 days for manual and daily backups, 14 days for
weekly), and the policy wording must say so.

## 3. Individual requests (access, correction, deletion, unsubscribe)

1. Request arrives at `hey@lookpalette.com`.
2. Confirm it comes from the address concerned (reply to that address; ask
   for nothing more unless needed).
3. Search Convex `waitlist` and `contactMessages` by `email` (exact,
   lower-case), and the mailbox.
4. Access: reply with what is held (the fields, not a database export).
   Correction: edit the field. Deletion/unsubscribe: delete the document(s)
   and the related mail, except §4.
5. Reply confirming what was done, within the agreed time.
6. Log it (§5), without copying the personal data into the log.

## 4. Consent records and legal holds

- If a waitlist email has been sent to someone, keep the minimum evidence of
  their consent (date of sign-up, form source, date of the email) for as
  long as advised **[LEGAL]**; if they ask to be deleted, keep only what is
  needed to avoid emailing them again (for example a suppression note),
  where lawful.
- Pause deletion of anything relevant to a dispute or legal claim.

## 5. Review log (proposed format, stored privately, not in the repository)

| Date | Action | Table/location | Count | Reason | By |
|---|---|---|---|---|---|
| 2027-01-10 | Deleted | contactMessages | 4 | Spam, identified 2026-12-20 | Owner |

No email addresses, names or message content in the log.

## 6. What this does not cover

- Cloudflare logs (7 days, automatic), Vercel (no stored data), browser
  storage (under the visitor's control), historical analytics
  (`TECHNICAL-PRIVACY-AUDIT.md` §12.5), newsletter (separate design before
  launch).
- Tooling (an internal Convex deletion function or a script) would need a
  separate approved change and a production Convex deploy.

## 7. Before publishing any period

The owner approves the periods; the procedure runs at least once; then the
Privacy Policy draft §8 placeholders are replaced with the approved
periods.
