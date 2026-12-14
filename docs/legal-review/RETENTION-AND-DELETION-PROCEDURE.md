# Retention and deletion procedure (manual)

Revision 6, 2026-12-11. **Approved policy, and in operation** (owner
decisions O3, O4, O5, O8, O9, O15).

**Owner-confirmed operational status (2026-12-11):** the private privacy
action log is established; the monthly retention review is established;
the approved one-off deletion of the existing contact records (O15) is
complete (§9). These are owner confirmations; the agent did not read or
count production records.

Status labels: **Approved policy** · **Operating (owner-confirmed)**.

The private enquiry register (§2a), suppression list (§4a) and privacy
action log (§8) are operational records kept by the owner outside the
repository.

## 1. Approved retention periods (O3)

| Data | Approved period | Status |
|---|---|---|
| Contact-form messages confirmed as spam | Delete when identified where practical, and in any case within 30 days of identification | Approved policy; operating (owner-confirmed) |
| Test submissions | Delete when testing is complete | Approved policy; operating (owner-confirmed) |
| Genuine contact enquiries | 12 months after resolution | Approved policy; none exist yet |
| Related email in `hey@lookpalette.com` | Same period as the contact enquiry it belongs to | Approved policy; operating (owner-confirmed) |
| Shopping launch waitlist | At most 24 months from sign-up, or 90 days after the shopping launch announcement, whichever comes first | Approved policy; operating (owner-confirmed) (no record is older than 24 months; no announcement sent) |
| Future newsletter subscribers | Separate retention policy required before activation | Not applicable (newsletter disabled) |
| Form rate-limit records (`rateLimits`: keyed IP identifiers, contact-message fingerprints, counters; T14.6 PR B) | Deleted automatically within about 3 hours of last use (hourly Convex job, 2-hour window) | Automatic; not part of the manual review. From the PR B production release |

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
   - spam: delete as soon as it is confirmed as spam where practical; the
     30-day deadline is the outer limit, not the normal timing;
   - owner tests: delete once the related test is finished;
   - genuine enquiries: once resolved, record the resolution date in the
     private enquiry register (§2a); delete 12 months after it.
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

## 2a. Private enquiry register (resolution dates)

A minimal private list, kept outside the repository with the privacy
action log (for example one sheet in the owner's Google Workspace, access
limited to the owner). One row per genuine enquiry:

| Convex document id (`_id`) | Received (month) | Resolved (date) | Delete after (resolved + 12 months) |
|---|---|---|---|

No name, email address or message content: the Convex document id links
the row to the record. When the record and its related mail are deleted,
mark the row "deleted" with the date, and remove the row at the next
annual tidy-up. Spam and test messages are not entered.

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
5. If a launch announcement has already been sent to them, or they ask not
   to be contacted, add them to the suppression list (§4a) instead of
   keeping their full record.
6. Confirm to the requester what was done. Log it.

## 4a. Consent and suppression records (no new tables)

- **Consent evidence for the waitlist** is the waitlist record itself
  (email, form source, `_creationTime`) together with the form wording in
  the Git history. It is kept for the record's retention period. When the
  launch announcement is sent, record the send date and the number of
  recipients in the privacy action log (counts only).
- **Suppression list:** only if someone unsubscribes or asks not to be
  contacted, and only where needed to make sure they are not emailed
  again. Keep the email address alone, with the date and "unsubscribed /
  do not contact", in a private access-limited sheet next to the enquiry
  register. Use it only to exclude addresses from any send. If the email
  tool used for the announcement keeps its own unsubscribe list, rely on
  that instead and do not duplicate it.
- Review the suppression list once a year; remove entries that are no
  longer needed (for example once no further emails to that list are
  planned and the retention period has passed).
- The newsletter has its own consent and suppression design (separate
  policy before activation).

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
(for example through the contact form or the waitlist), act on it
**promptly, as soon as practicable after learning of it**, without waiting
for the monthly review: delete the record and related mail (keeping a
suppression entry only if needed to avoid contacting them), reply to the
parent or child if they made contact, and log the deletion (no personal
details). No age checks are performed.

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

## 9. Completed one-off action: existing contact records (O15)

**Completed by the owner (owner-confirmed, 2026-12-11), outside the legal
documentation worktree.**

| Item | Result |
|---|---|
| Scope | Production Convex, table `contactMessages` only |
| Records reviewed | 26 (25 confirmed spam, 1 completed owner test) |
| Records deleted | 26 (the 25 spam and the 1 test) |
| Waitlist and other tables | Untouched |
| Personal information exported | None; aggregate counts only, in the private action log |
| New submissions | Not deleted automatically; handled by the monthly review (§2) |

## 10. Before the Privacy Policy is published

- Done (owner-confirmed): the procedure is operating and the O15 action is
  complete, so the published periods describe a procedure in operation
  (publication blocker B-4, closed).
- Newsletter retention is designed separately before any activation.
