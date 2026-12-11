# Retention and deletion procedure (manual)

Revision 4, 2026-12-11. **The retention periods are approved business
policy (owner decisions O3, O4, O5, O8, O9, O15).** The operational
procedure below is **documented but not yet in operation**: no review has
been run and no record has been deleted. The first run (including the
one-off O15 deletion) is carried out separately, by the owner, outside
this documentation task.

Status labels: **Approved policy** · **Not yet implemented** ·
**Implemented and verified** (none yet).

## 1. Approved retention periods (O3)

| Data | Approved period | Status |
|---|---|---|
| Contact-form messages confirmed as spam | Delete within 30 days of identification | Approved policy; not yet implemented |
| Test submissions | Delete when testing is complete | Approved policy; not yet implemented |
| Genuine contact enquiries | 12 months after resolution | Approved policy; none exist yet |
| Related email in `hey@lookpalette.com` | Same period as the contact enquiry it belongs to | Approved policy; mail is deleted manually today |
| Shopping launch waitlist | At most 24 months from sign-up, or 90 days after the shopping launch announcement, whichever comes first | Approved policy; not yet implemented (no record is older than 24 months; no announcement sent) |
| Future newsletter subscribers | Separate retention policy required before activation | Not applicable (newsletter disabled) |

**Exceptions (approved):** information may be kept longer where a law
requires it, for a necessary consent record (for example evidence that
someone asked for the launch announcement, or a minimal "do not contact"
note after an unsubscribe), or where it is relevant to a security
investigation or legal claim. Keep only what the exception needs.

## 2. Monthly review (recommended cadence: once a month, about 15 minutes)

Given the small volume of personal information (one table of sign-ups,
one of contact messages, one mailbox), a manual monthly review is
proportionate. No automated deletion system is needed now.

1. **Convex dashboard** → production deployment (US East) → **Data** →
   `contactMessages`:
   - classify new messages: genuine enquiry, spam, or owner test;
   - spam: delete those identified at least 30 days ago at the latest
     (deleting at identification is fine);
   - owner tests: delete once the related test is finished;
   - genuine enquiries: once resolved, note the resolution month in the
     log (§8); delete 12 months after it.
2. `waitlist`: delete records whose `_creationTime` is more than 24 months
   ago. After the launch announcement is sent, delete all records 90 days
   after the send date, except §1 exceptions.
3. **Google Workspace**: delete correspondence linked to contact records
   that have reached their period (and spam that arrived by email).
4. Record the review in the log (§8), with counts only.

Notes: Convex deletes documents immediately. No Convex backups are
configured (owner-confirmed); if backups are enabled later, deleted
records persist in each backup until it expires and the Privacy Policy
must say so. Never delete from other tables during this review.

## 3. Access and correction requests (O4, O5)

1. Request arrives at `hey@lookpalette.com` (monitored).
2. Verify it relates to the requester: reply to the address concerned, and
   ask for nothing more unless genuinely needed.
3. Search `waitlist` and `contactMessages` by `email` (exact, lower-case),
   and the mailbox.
4. **Access:** reply with the fields held (email, sign-up form, campaign
   labels, date; or name, email, message, date). No database export.
5. **Correction:** edit the field in the Convex dashboard.
6. Aim to complete within 30 days, sooner if a law requires. No fee.
7. Log it (§8).

## 4. Deletion and unsubscribe requests (O4)

1–3 as above.
4. Delete the person's documents from `waitlist` and/or `contactMessages`,
   and related mail, except what a §1 exception requires (record which
   exception in the log, without personal data).
5. If a launch announcement has already been sent to them, keep only a
   minimal suppression note if one is needed to avoid emailing them again.
6. Confirm to the requester what was done. Log it.

## 5. Privacy complaints

1. Acknowledge and investigate; check what was collected and what
   happened.
2. Respond within 30 days, explaining the outcome and any fix.
3. If the complaint reveals a possible security incident, contain it
   first and assess any notification duty (seek advice if personal
   information may have been exposed).
4. Log it (category only).

## 6. Children's information (O8)

The site is general-audience and not directed to children under 13. If
the owner learns that a child under 13 has provided personal information
(for example through the contact form or the waitlist), delete it
promptly (within the monthly review at the latest) and log the deletion.
No age checks are performed.

## 7. Historical analytics data (O7)

- Keep the GA4 property, Clarity project and Meta dataset configurations.
  **No deletion is authorised.**
- GA4 event-level retention is set to 2 months (owner-confirmed);
  aggregated reports remain.
- Investigate, read-only, when convenient: Clarity favourited recordings
  from 2026-12-02/03 (favourites last 9 months), Clarity project settings,
  and the Meta dataset's retention. Record findings in the log; bring any
  proposed deletion back to the owner as a separate decision.
- Do not open individual recordings.

## 8. Privacy action log (kept privately, not in the repository)

| Date | Action | Table/location | Count before → after | Reason / exception | By |
|---|---|---|---|---|---|
| e.g. 2027-01-10 | Monthly review; deleted spam | contactMessages | 30 → 26 | Spam identified 2026-12-20 | Owner |

No email addresses, names or message content in the log.

## 9. Approved one-off action: existing contact records (O15)

**Approved by the owner; to be carried out separately, not from the legal
documentation worktree. Not yet done.**

Scope: the 26 existing `contactMessages` documents (25 confirmed spam and
1 completed owner test). Nothing else: every `waitlist` record and every
other table stays untouched; new submissions are not deleted
automatically.

Pre-checks (all must pass):

1. Confirm the dashboard is on the **production** deployment (US East), not
   the development deployment, and the table is **`contactMessages`**.
2. Record the aggregate count before (expected 26) and the `waitlist`
   count (expected 188 as of 2026-12-10, or the current count). Counts
   only; no export.
3. Confirm the 26 are the intended records: the 25 the owner identified as
   spam and the 1 owner test. If the count differs (for example a new
   submission arrived), review the extra record individually and do not
   delete it unless it is spam or a test under §2.
4. Confirm none is needed for a legal obligation, security investigation
   or other legitimate purpose.
5. Verify the dashboard's document-deletion control (select documents →
   delete, with the deployment's edit-confirmation prompt if enabled).

Action and evidence:

6. Delete the confirmed documents.
7. Record the after counts: `contactMessages` 0 (or the number of retained
   records) and `waitlist` unchanged.
8. Add one line to the privacy action log, and update this section to
   "Implemented and verified" with the date and counts (in a later
   documentation change).

## 10. Before the Privacy Policy is published

- The first monthly review, including the O15 action, has been completed
  and logged, so the published periods describe a procedure that is in
  operation (publication blocker B-4 in
  `CHANGES-AND-PUBLICATION-BLOCKERS.md`).
- Newsletter retention is designed separately before any activation.
