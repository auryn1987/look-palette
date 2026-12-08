import { describe, expect, it } from "vitest";
import { blockLinks, isAllowedHref, MarkdownError, parseMarkdown } from "@/lib/blog/markdown";

describe("blog Markdown", () => {
  it("parses headings, paragraphs, lists, quotes and inline formatting", () => {
    const blocks = parseMarkdown(
      [
        "## Warmth and *chroma*",
        "",
        "A **clear** color is",
        "bright. See [the guides](/palettes).",
        "",
        "- one",
        "- two **bold**",
        "",
        "1. first",
        "2. second",
        "",
        "> A quote",
        "",
        "### Warmth and chroma",
      ].join("\n"),
    );

    expect(blocks).toEqual([
      {
        type: "heading",
        level: 2,
        id: "warmth-and-chroma",
        children: [{ type: "text", value: "Warmth and " }, { type: "em", children: [{ type: "text", value: "chroma" }] }],
      },
      {
        type: "paragraph",
        children: [
          { type: "text", value: "A " },
          { type: "strong", children: [{ type: "text", value: "clear" }] },
          { type: "text", value: " color is bright. See " },
          { type: "link", href: "/palettes", children: [{ type: "text", value: "the guides" }] },
          { type: "text", value: "." },
        ],
      },
      {
        type: "list",
        ordered: false,
        items: [
          [{ type: "text", value: "one" }],
          [{ type: "text", value: "two " }, { type: "strong", children: [{ type: "text", value: "bold" }] }],
        ],
      },
      { type: "list", ordered: true, items: [[{ type: "text", value: "first" }], [{ type: "text", value: "second" }]] },
      { type: "blockquote", children: [{ type: "text", value: "A quote" }] },
      // Repeated headings get distinct anchors.
      { type: "heading", level: 3, id: "warmth-and-chroma-2", children: [{ type: "text", value: "Warmth and chroma" }] },
    ]);
  });

  it("keeps escaped characters as text", () => {
    expect(parseMarkdown("5 \\* 3 and \\[not a link\\]")).toEqual([
      { type: "paragraph", children: [{ type: "text", value: "5 * 3 and [not a link]" }] },
    ]);
  });

  it.each([
    ["raw HTML", "Hello <script>alert(1)</script>"],
    ["an HTML block", "<div>hi</div>"],
    ["an inline HTML tag", "Some <b>bold</b> text"],
    ["an h1", "# Title"],
    ["an h4", "#### Deep"],
    ["an image", "![alt](/x.png)"],
    ["a table", "| a | b |"],
    ["a code fence", "```js"],
    ["inline code", "Use `code` here"],
    ["a nested list", "- a\n  - b"],
    ["a mixed list", "- a\n1. b"],
    ["an unclosed bold", "Some **bold text"],
    ["an unclosed link", "A [link](/palettes"],
    ["a javascript link", "A [link](javascript:alert(1))"],
    ["a protocol-relative link", "A [link](//evil.example)"],
    ["an http link", "A [link](http://example.com)"],
    ["a data link", "A [link](data:text/html,hi)"],
    ["a horizontal rule", "---"],
  ])("rejects %s", (_label, source) => {
    expect(() => parseMarkdown(source)).toThrow(MarkdownError);
  });

  it("allows site paths, fragments and https links only", () => {
    expect(isAllowedHref("/palettes/deep-winter")).toBe(true);
    expect(isAllowedHref("#warmth")).toBe(true);
    expect(isAllowedHref("https://example.com/page")).toBe(true);
    expect(isAllowedHref("mailto:hey@lookpalette.com")).toBe(false);
    expect(isAllowedHref("/path with space")).toBe(false);
  });

  it("lists every link target", () => {
    expect(blockLinks(parseMarkdown("[a](/a) and **[b](/b)**\n\n- [c](https://c.example)"))).toEqual([
      "/a",
      "/b",
      "https://c.example",
    ]);
  });
});
