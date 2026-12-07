# Channel3 enquiry (revision 2)

**Status: Sent — awaiting written response.** The owner sent this enquiry on
2026-12-05. Do not send it again; follow up only on the owner's instruction.
Record the written replies in `docs/CHANNEL3-READINESS.md` §6.

- **To:** support@channel3.ai. Verified 2026-12-05: Publisher Terms §19
  "Notices" and §24 "Contact us" (https://channel3.ai/terms), and the support
  FAQ (https://channel3.ai/docs/faq/support.md).
- **From / reply-to:** hey@lookpalette.com
- **Subject:** Publisher questions before a small pilot — Look Palette (seasonal colour shopping, US)

---

Hello Channel3 team,

Look Palette (lookpalette.com) is a free website that helps people find
clothing in their seasonal colour palette, such as "Warm Autumn" or "Cool
Winter". We'd like to use the Channel3 API as a publisher, starting in the
US, and earn through the affiliate links in your offers. We haven't created
an API key, made a request or used any of your data yet. Before we build,
we'd appreciate written answers to the questions below, which the Publisher
Terms (effective 2 November 2026) and your documentation don't settle for our
use case.

**What we're planning**

- **Initial pilot: 30–50 curated colour variants.** A person on our team uses
  search to choose a small number of products, then records which colourways
  suit which seasonal palettes.
- **Possible future scale:** if the pilot works, perhaps 500–2,000 curated
  product ids. We aren't asking for that now. We mention it so that your
  answers about caching and storage can take it into account.
- **At display time:** we call product detail (`/v1/products/{id}`) with
  `option_Color=<label>`, `country=US` and `currency=USD`, check
  `variants.selected`, and show the fresh price, availability and buy link.
  We never cache offers or links.
- **Privacy:** we send no visitor data, quiz answers or `x-user-id`.

**Questions**

1. **Colour metadata vs image analysis.** May we use the colour information
   the API already returns (the `colors` field and the colour option labels)
   to help decide which colourways suit a palette? Separately, may we
   measure colour from the pixels of product images returned by the API,
   using deterministic, non-ML pixel sampling with no model training or
   fine-tuning, and store only the resulting colour values? Does §7's
   machine-learning restriction apply to either?
2. **Storing our own colour records.** May we store, long term, colour
   records we derive independently, keyed by product id and colour option
   label (hex values, coverage and a palette-suitability flag)? Are these
   "Customer Output" under the Terms, and does §7's limit on storing "a
   significant portion" of the catalogue apply to them?
3. **Images.** May we show product images to visitors by hotlinking
   `images[].cleaned_url` or `url`? May we proxy, resize or cache them (for
   example with Next.js image optimisation), and if so for how long? Must
   any credit or attribution appear with images?
4. **Merchant permissions.** §8 says merchants and licensors keep rights in
   product data. Do the rights Channel3 grants cover displaying images and
   deriving colour records, or do publishers need separate permission from
   merchants or brands? Are any merchants excluded from display or affiliate
   links?
5. **Variant-specific links and ids.**
   a. When product detail is called with `option_Color=…` and
      `variants.selected` confirms that colour, does the offer `url` land on
      that colourway at the retailer?
   b. `variants.options[].values[].product_id` suggests a colourway can be
      its own product id. Is that id stable, and should we store and request
      the colourway's own product id instead of the parent's plus
      `option_Color`?
   c. If a selection is relaxed, what is the recommended way to send a
      shopper to the colour we showed?
6. **Catalogue caching.** For the pilot, we'd cache product ids indefinitely,
   titles and image URLs for up to one hour, and offers not at all. Is that
   within §7? Is there a figure or rule for "significant portion" that we
   should plan against if we later grow towards 500–2,000 ids?
7. **Commission share.** What take rate would apply to our account at launch,
   and is the commission shown in the API before or after Channel3's take?
8. **Spending limits.** Can a hard credit or spend cap be set at account
   level, so requests fail rather than bill once it's reached? Are usage or
   budget alerts available?
9. **End-customer terms and disclosure.** §5 requires us to bind end
   customers to terms "at least as protective of Channel3 IP". Is there
   standard wording you expect in our Terms of Use? Beyond the commission
   disclosure near links in §9, are there attribution or "powered by"
   requirements? Our planned disclosure, shown directly beside every
   retailer link, reads: "Look Palette may earn a commission when you buy
   through retailer links, at no extra cost to you." Is that sufficient?
10. **US market.** Does `country=US` with `currency=USD` limit offers to
    retailers that ship to the US, or should we also filter by `website_ids`?

Thank you. Written answers would let us design the pilot to fit your terms
from the start.

Kind regards,
[Owner name]
Look Palette
hey@lookpalette.com

---

## Notes for the owner (not part of the email)

- Nothing in the email commits us to anything, and it shares no data.
- Keep Channel3's written replies with the repo's records (for example
  `docs/CHANNEL3-READINESS.md` §6), with the date and the person who answered.
- Until written answers arrive, the release boundaries stay in place: no API
  key, no credits, no real product data or images, and no affiliate links.
