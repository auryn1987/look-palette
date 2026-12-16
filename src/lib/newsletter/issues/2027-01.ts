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
  swatches: [name: string, hex: string][],
): EditorialBlock[] => [
  {
    kind: "editorial",
    heading: `${name}: your palette for colder days`,
    paragraphs,
    swatches: swatches.map(([swatch, hex]) => ({ name: swatch, hex })),
    link: { label: `Open your ${name} guide`, path: `/palettes/${slug}` },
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
    ], [
      ["Light warm brown", "#7b6648"],
      ["Gentle taupe", "#c1b5a6"],
      ["Warm sandy beige", "#bfa190"],
      ["Peachy apricot", "#fba860"],
      ["Clear aqua", "#5acac7"],
      ["Soft turquoise", "#71dcce"],
    ]),
    "light-summer": edition("Light Summer", "light-summer", [
      "Light Summer coloring is usually easiest in soft, cool, light neutrals. A coat in cool gray, silver gray or rose taupe is a gentler choice than black.",
      "For a scarf or sweater, try misty lavender, soft sky blue or a soft cool rose.",
    ], [
      ["Cool gray", "#92929d"],
      ["Silver gray", "#c0c0c4"],
      ["Rose taupe", "#a89c99"],
      ["Misty lavender", "#ceccec"],
      ["Soft sky blue", "#81c9e6"],
      ["Soft cool rose", "#eb6a87"],
    ]),
    "cool-summer": edition("Cool Summer", "cool-summer", [
      "Charcoal gray is one of Cool Summer's best neutrals and a good alternative to black for a winter coat. Misty cool gray and soft lavender-gray work for lighter layers.",
      "Add color near your face with cool raspberry pink, cool berry purple or cool teal green.",
    ], [
      ["Charcoal gray", "#4d505a"],
      ["Misty cool gray", "#9299a4"],
      ["Soft lavender-gray", "#adaec3"],
      ["Cool raspberry pink", "#e55686"],
      ["Cool berry purple", "#904c90"],
      ["Cool teal green", "#058e6a"],
    ]),
    "soft-summer": edition("Soft Summer", "soft-summer", [
      "Soft Summer suits smoky, blended neutrals. Charcoal taupe or smoky mushroom gray make an easy coat; muted rose taupe is a softer option.",
      "Matte knits in muted berry rose, dusty periwinkle or soft jade green bring in color without looking harsh.",
    ], [
      ["Charcoal taupe", "#5a5458"],
      ["Smoky mushroom gray", "#8c8679"],
      ["Muted rose taupe", "#a89c99"],
      ["Muted berry rose", "#bb4a67"],
      ["Dusty periwinkle", "#8994be"],
      ["Soft jade green", "#629883"],
    ]),
    "soft-autumn": edition("Soft Autumn", "soft-autumn", [
      "Soft earthy brown, dusty brown and muted taupe are softer alternatives to black and gray for coats and trousers.",
      "Near your face, try muted plum, soft teal or muted brick rose, ideally in a textured knit.",
    ], [
      ["Soft earthy brown", "#514e3d"],
      ["Dusty brown", "#9b7e6d"],
      ["Muted taupe", "#aa9585"],
      ["Muted plum", "#754475"],
      ["Soft teal", "#519084"],
      ["Muted brick rose", "#c0635f"],
    ]),
    "warm-autumn": edition("Warm Autumn", "warm-autumn", [
      "Warm Autumn neutrals are rich and golden: warm dark brown, olive brown or golden camel all make a strong winter coat.",
      "A scarf in burnt orange, teal green or marigold adds warmth near your face.",
    ], [
      ["Warm dark brown", "#423f36"],
      ["Olive brown", "#655d4c"],
      ["Golden camel", "#c19868"],
      ["Burnt orange", "#e3543b"],
      ["Teal green", "#007256"],
      ["Marigold yellow", "#d4982a"],
    ]),
    "deep-autumn": edition("Deep Autumn", "deep-autumn", [
      "Espresso black-brown and dark chocolate give Deep Autumn the depth of black with more warmth. Warm mushroom beige works for lighter layers.",
      "For color, try deep brick red, rust orange, deep emerald green or deep berry plum.",
    ], [
      ["Espresso black-brown", "#21231b"],
      ["Dark chocolate", "#352d26"],
      ["Warm mushroom beige", "#aa9585"],
      ["Deep brick red", "#7b1313"],
      ["Rust orange", "#a74e12"],
      ["Deep emerald green", "#009d4c"],
      ["Deep berry plum", "#841b5e"],
    ]),
    "deep-winter": edition("Deep Winter", "deep-winter", [
      "Black and charcoal suit Deep Winter well, so a dark coat is an easy choice. Bright icy white makes a crisp contrast near your face.",
      "Jewel tones are a natural fit for the season: deep wine red, intense sapphire, deep emerald or jewel purple.",
    ], [
      ["Deep black", "#111210"],
      ["Charcoal", "#1f1f1e"],
      ["Bright icy white", "#f2f5fa"],
      ["Deep wine red", "#952b49"],
      ["Intense sapphire", "#02065c"],
      ["Deep emerald", "#23644a"],
      ["Jewel purple", "#943aba"],
    ]),
    "cool-winter": edition("Cool Winter", "cool-winter", [
      "Black and charcoal gray usually work well for Cool Winter. Icy white and icy light gray are good for shirts and knits.",
      "Bring in color with vivid cool red, bold sapphire blue, icy turquoise or bright magenta.",
    ], [
      ["Black", "#000000"],
      ["Charcoal gray", "#46484e"],
      ["Icy white", "#f1f2f8"],
      ["Icy light gray", "#dad5d5"],
      ["Vivid cool red", "#db284e"],
      ["Bold sapphire blue", "#2851bc"],
      ["Icy turquoise blue", "#36a5dc"],
      ["Bright magenta", "#c522ae"],
    ]),
    "clear-winter": edition("Clear Winter", "clear-winter", [
      "Clear Winter's neutrals are crisp: black, cool charcoal and crisp white. High contrast between them tends to look sharp rather than severe.",
      "A bright scarf or sweater in bright scarlet red, bold fuchsia, bright emerald green or electric cyan suits you near your face.",
    ], [
      ["Black", "#000000"],
      ["Cool charcoal", "#3d4748"],
      ["Crisp white", "#f3efeb"],
      ["Bright scarlet red", "#ec2837"],
      ["Bold fuchsia", "#c4007b"],
      ["Bright emerald green", "#50c575"],
      ["Electric cyan", "#00c2fd"],
    ]),
    "clear-spring": edition("Clear Spring", "clear-spring", [
      "Our Clear Spring guide suggests warm neutrals instead of true black, since they tend to look brighter. Try a camel coat, or soft espresso brown for something darker, with warm cream near your face.",
      "For color, try bright clear red, clear teal, vibrant turquoise or clear fuchsia pink.",
    ], [
      ["Camel", "#e79d42"],
      ["Soft espresso brown", "#454a40"],
      ["Warm cream", "#fbf7e2"],
      ["Bright clear red", "#ec3d43"],
      ["Clear teal", "#00a297"],
      ["Vibrant turquoise blue", "#019cd9"],
      ["Clear fuchsia pink", "#ea2282"],
    ]),
    "warm-spring": edition("Warm Spring", "warm-spring", [
      "Warm Spring neutrals are golden and light: camel brown, warm tan and warm ivory, with rich warm brown for something darker than a camel coat.",
      "Near your face, try bright golden orange, warm peach, clear spring green or golden yellow.",
    ], [
      ["Camel brown", "#a46441"],
      ["Warm tan", "#dca275"],
      ["Warm ivory", "#f9e6c5"],
      ["Rich warm brown", "#3d3128"],
      ["Bright golden orange", "#fd8d19"],
      ["Warm peach", "#f5aa83"],
      ["Clear spring green", "#649039"],
      ["Golden yellow", "#efbe41"],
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
