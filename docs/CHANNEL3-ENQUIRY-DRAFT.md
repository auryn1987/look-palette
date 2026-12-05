# Channel3 enquiry — DRAFT for owner review (not sent)

**To:** support@channel3.ai
(Verified 2026-12-05: Channel3's Publisher Terms §19 "Notices" and §24 "Contact
us" at https://channel3.ai/terms, and its support FAQ at
https://channel3.ai/docs/faq/support.md, all give this address.)

**Subject:** Publisher questions before integration — Look Palette (seasonal colour shopping, US)

---

Hello Channel3 team,

I run Look Palette (lookpalette.com), a free website that helps people find
clothing in their seasonal colour palette. We plan to use the Channel3 API as
a publisher, US first, and earn through the affiliate links in your offers.
We haven't created an API key or made any requests yet. Before we build, we'd
like written confirmation on the points below, which the Publisher Terms
(effective 2 November 2026) and the docs don't settle for our use case.

**How we would use the API**

- A person on our team uses search to choose a small, curated list of
  products, roughly 500–2,000 product ids.
- On each page view we call product detail (`/v1/products/{id}`) with
  `option_Color=<label>`, `country=US` and `currency=USD`. We show the fresh
  price, availability and buy link, and never cache offers.
- For each product's colour option we record our own colour description
  (hex values and coverage), so we can say whether that colourway suits a
  seasonal palette. We don't send any visitor data, quiz answers or `x-user-id`.

**Questions**

1. **Derived colour data.** May we store our own colour records long term,
   keyed by product id and colour option label (hex values, coverage and a
   suitability flag)? A person makes them by looking at the product. Are
   such records "Customer Output" under the Terms, and does §7's limit on
   storing "a significant portion" of the catalogue apply to them?
2. **Colour analysis of images.** May we run deterministic, non-ML colour
   measurement (pixel sampling, no model training or fine-tuning) on product
   images returned by the API, and store only the resulting colour values?
   Please confirm whether §7's machine-learning restriction applies.
3. **Images.** May we display product images to our visitors by hotlinking
   `images[].cleaned_url` or `url`? May we proxy or resize them (for example
   with Next.js image optimisation) and cache them? If so, for how long?
   Must any credit or attribution appear with images?
4. **Merchant rights.** §8 says merchants and licensors keep rights in product
   data. Do the rights Channel3 grants cover displaying images and deriving
   colour data, or do we need separate permission from merchants? Are any
   merchants or brands excluded from display or affiliate links?
5. **Variant-specific links.** When we call product detail with
   `option_Color=…` and `variants.selected` confirms that colour, does the
   offer `url` land on that colourway at the retailer? If it doesn't, what is
   the recommended way to send a shopper to the selected colour?
6. **Catalogue caching.** Would a curated list of about 500–2,000 product
   ids, with titles and thumbnail URLs cached for up to one hour (offers never
   cached), fall within §7? Is there a figure or rule for "significant
   portion"?
7. **Commission.** What take rate would apply to our account at launch, and
   how is the commission shown in the API (before or after Channel3's take)
   reported to us?
8. **End-customer terms and attribution.** §5 requires us to bind end
   customers to terms "at least as protective of Channel3 IP". Is there
   standard wording you expect in our Terms of Use? Are there other
   attribution or "powered by" requirements, beyond the commission disclosure
   near links in §9?
9. **Spend controls.** Can a hard monthly credit cap be set on the account,
   so requests fail rather than bill once the cap is reached? Are budget
   alerts available?
10. **US market.** Does `country=US` with `currency=USD` limit offers to
    retailers that ship to the US? Should we also filter by `website_ids`?

Our planned disclosure, placed directly beside every retailer link, reads:
"Look Palette may earn a commission when you buy through retailer links, at no
extra cost to you." Please let us know if you need different wording.

Thank you. Written answers would let us design the integration to fit your
terms from the start.

Kind regards,
[Owner name]
Look Palette — hey@lookpalette.com

---

*Before sending: confirm the sender name and add any account details.
Sending this email is the owner's decision.*
