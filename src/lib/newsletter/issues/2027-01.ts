import type { EditorialBlock, NewsletterIssue } from "../editions";

/**
 * Issue 1 (draft). The id is the planned send month; rename it if the send
 * moves. Every color named comes from that season's palette guide data.
 * Links must point to published pages when it is sent (npm run
 * newsletter:render refuses drafts).
 */

const edition = (
  name: string,
  slug: string,
  paragraphs: string[],
): EditorialBlock[] => [
  {
    kind: "editorial",
    heading: `${name}: your palette for colder days`,
    paragraphs,
    link: { label: `Open the ${name} guide`, path: `/palettes/${slug}` },
  },
];

export const issue: NewsletterIssue = {
  issueId: "2027-01",
  subject: "Your colors for the colder months",
  preheader: "Coats, knits and scarves in your seasonal palette, plus new guides.",
  intro: {
    kind: "editorial",
    heading: "Welcome to Look Palette's first newsletter",
    paragraphs: [
      "Thanks for signing up. Once a month we'll send a few practical notes for your seasonal palette, along with anything new on the site.",
      "This month is about the pieces you wear most when it's cold: coats, knits and scarves. A coat is often the biggest color decision of the season, so it's worth getting the neutral right. A scarf or knit near your face is the easiest place to bring in your best colors.",
    ],
  },
  editions: {
    "light-spring": edition("Light Spring", "light-spring", [
      "Black and charcoal tend to look heavy on Light Spring coloring. For a coat, try light warm brown, gentle taupe or warm sandy beige instead.",
      "Near your face, a knit or scarf in peachy apricot, clear aqua or soft turquoise keeps winter outfits fresh.",
    ]),
    "light-summer": edition("Light Summer", "light-summer", [
      "Light Summer coloring is usually easiest in soft, cool, light neutrals. A coat in cool gray, silver gray or rose taupe is a gentler choice than black.",
      "For a scarf or sweater, try misty lavender, soft sky blue or a soft cool rose.",
    ]),
    "cool-summer": edition("Cool Summer", "cool-summer", [
      "Charcoal gray is one of Cool Summer's best neutrals and a good alternative to black for a winter coat. Misty cool gray and soft lavender-gray work for lighter layers.",
      "Add color near your face with cool raspberry pink, cool berry purple or cool teal green.",
    ]),
    "soft-summer": edition("Soft Summer", "soft-summer", [
      "Soft Summer suits smoky, blended neutrals. Charcoal taupe or smoky mushroom gray make an easy coat; muted rose taupe is a softer option.",
      "Matte knits in muted berry rose, dusty periwinkle or soft jade green bring in color without looking harsh.",
    ]),
    "soft-autumn": edition("Soft Autumn", "soft-autumn", [
      "Soft earthy brown, dusty brown and muted taupe are Soft Autumn's answer to black and gray for coats and trousers.",
      "Near your face, try muted plum, soft teal or muted brick rose, ideally in a textured knit.",
    ]),
    "warm-autumn": edition("Warm Autumn", "warm-autumn", [
      "Warm Autumn neutrals are rich and golden: warm dark brown, olive brown or golden camel all make a strong winter coat.",
      "A scarf in burnt orange, teal green or marigold adds warmth near your face.",
    ]),
    "deep-autumn": edition("Deep Autumn", "deep-autumn", [
      "Espresso black-brown and dark chocolate give Deep Autumn the depth of black with more warmth. Warm mushroom beige works for lighter layers.",
      "For color, try deep brick red, rust orange, deep emerald green or deep berry plum.",
    ]),
    "deep-winter": edition("Deep Winter", "deep-winter", [
      "Black and charcoal suit Deep Winter well, so a dark coat is an easy choice. Bright icy white makes a crisp contrast near your face.",
      "Jewel tones are at their best in winter: deep wine red, intense sapphire, deep emerald or jewel purple.",
    ]),
    "cool-winter": edition("Cool Winter", "cool-winter", [
      "Cool Winter can wear black and charcoal gray comfortably. Icy white and icy light gray are good for shirts and knits.",
      "Bring in color with vivid cool red, bold sapphire blue, icy turquoise or bright magenta.",
    ]),
    "clear-winter": edition("Clear Winter", "clear-winter", [
      "Clear Winter's neutrals are crisp: black, cool charcoal and crisp white. High contrast between them tends to look sharp rather than severe.",
      "A bright scarf or sweater in bright scarlet red, bold fuchsia, bright emerald green or electric cyan suits you near your face.",
    ]),
    "clear-spring": edition("Clear Spring", "clear-spring", [
      "True black is on Clear Spring's avoid list; warm neutrals tend to look brighter. Try a camel coat, or soft espresso brown for something darker, with warm cream near your face.",
      "For color, try bright clear red, clear teal, vibrant turquoise or clear fuchsia pink.",
    ]),
    "warm-spring": edition("Warm Spring", "warm-spring", [
      "Warm Spring neutrals are golden and light: camel brown, warm tan and warm ivory, with rich warm brown for something darker than a camel coat.",
      "Near your face, try bright golden orange, warm peach, clear spring green or golden yellow.",
    ]),
    unknown: [
      {
        kind: "editorial",
        heading: "Still finding your season?",
        paragraphs: [
          "That's fine. Neutrals are a good place to start: hold a black and a soft brown or charcoal scarf under your chin in daylight, and notice which one looks easier.",
          "When you have a few minutes, the free self-assessment suggests a season, with no photo, account or email needed.",
        ],
        link: { label: "Find your season", path: "/tools/seasonal-color-analysis" },
      },
    ],
  },
  outro: {
    kind: "editorial",
    heading: "New on the blog",
    paragraphs: [
      "Torn between two seasons? Our new guide compares neighboring palettes, such as Soft Summer and Soft Autumn, with the colors that best show the difference.",
      "Reply to this email to tell us what you'd like us to cover next.",
    ],
    link: { label: "Similar Seasons Compared", path: "/blog/similar-seasons-compared" },
  },
};
