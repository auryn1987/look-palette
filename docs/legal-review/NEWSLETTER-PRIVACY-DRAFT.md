# Privacy Policy: newsletter amendments (DRAFT)

Status: **draft for owner approval and professional review, 2026-12-15.
Not published.** These amendments to `content/legal/privacy-policy.md`
take effect only when the newsletter is activated. Publish them in the same
release as activation, never earlier: the policy describes the site as it
works today.

The amendments describe what the T13 implementation actually does
(`NEWSLETTER.md` §2–§7). Facts marked **[verify]** must be confirmed before
publication.

## Changes by section

### §2 The short version: replace the fourth bullet

> - We collect the information you provide when you **join the shopping
> launch list**, **sign up for the newsletter** or **contact us**. It is
> stored in the **United States**, and newsletter details are also held by
> our email provider in the **European Union**. If you sign up for the
> newsletter, we send you a monthly email for your season, and you can
> unsubscribe at any time.

### New §3.2 If you sign up for the newsletter (renumber 3.2–3.4 to 3.3–3.5)

> When you sign up for the newsletter, we collect:
>
> - your **email address**;
> - the **season** you choose (or "not sure yet"), so your email includes
>   notes for your palette;
> - **which form you used**, the **wording you agreed to** and the **date
>   and time** you signed up; and
> - when you **confirm** your subscription by clicking the link in our
>   confirmation email.
>
> We send the newsletter only after you confirm. It is a monthly email
> with color and styling notes for your season and news about Look Palette.
> You can change your season or unsubscribe at any time from the link in
> every email.
>
> To limit abuse of the sign-up form, we use a protected identifier derived
> from your IP address, as described in section 3.3 (now 3.4).
>
> Signing up for the newsletter is separate from the shopping launch list.
> Joining one never adds you to the other.

Also amend §3.1's last sentence to:

> If you would like a newsletter as well, you can sign up for it separately
> (section 3.2).

### §6 How we use information: add

> - send you the newsletter if you subscribed and confirmed (section 3.2),
>   and keep a record of your consent and any unsubscribe;

### §7 Service providers: add

> - **Brevo** (Sendinblue SAS and its group companies) **[verify entity
>   in the DPA]**: sends our newsletter and confirmation emails. Holds your
>   email address, chosen season, subscription status and the technical
>   identifiers that link your email to our records. Brevo records whether
>   emails are delivered, and may record opens and link clicks **[update
>   after gate 3]**. Brevo stores customer data in the European Union
>   **[verify country in the current help article]**.

Amend the Convex bullet: "our database for shopping-list sign-ups,
newsletter subscriptions and contact messages".

Amend the storage paragraph: newsletter records are stored in the United
States (Convex) and the European Union (Brevo), so they are processed
outside Australia.

### §8 How long we keep information: add

> - **Newsletter:**
>   - While you are subscribed, we keep your details.
>   - If you never confirm, we delete the sign-up after 30 days.
>   - If you unsubscribe, we delete your season and other preferences, and
>     keep only your email address, the dates you subscribed and
>     unsubscribed, and your consent record. We keep these for up to 24
>     months so we can respect your choice and show that you agreed.
>   - If an email to you bounces permanently or is reported as spam, we
>     stop sending and keep a minimal record so we don't email you again.

**Implementation note:** none of this retention is implemented today:
not the 30-day and 24-month deletions, and not clearing the season and
preferences on unsubscribe. They become a monthly manual step in
`RETENTION-AND-DELETION-PROCEDURE.md` before activation. Alternatively,
change the wording to match whatever is implemented.

### §9 Your choices and rights: add

> Every newsletter includes a link to unsubscribe and a link to change
> your season. Unsubscribing takes effect immediately on our side; our
> email provider applies it straight away, and in any case within 5
> working days.

### §14 / effective date

Set "Last updated" to the activation release date.

## Questions for professional review

1. Do these amendments meet APP 1 and APP 5 if the Privacy Act applies
   (`REGULATORY-RESEARCH.md` A1), and APP 8 for the EU disclosure?
2. Is the 24-month retention of opt-out and consent records proportionate?
3. Spam Act sender identification: is "Look Palette, operated by a sole
   trader in Victoria, Australia (ABN …)" sufficient in the email footer?
4. Waitlist (`NEWSLETTER-READINESS.md` §7): does one line inviting people
   to the newsletter fit within the shopping-launch announcement's
   purpose?
5. If gate 3 leaves click tracking on, is a general statement enough, or
   should the newsletter sign-up form mention it?
