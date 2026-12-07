/**
 * A deliberately small Markdown dialect for blog articles. It parses to plain
 * data that React renders as elements, so article text can never become HTML
 * or script: there is no raw HTML, no MDX and no `dangerouslySetInnerHTML`.
 *
 * Supported:
 * - `## Heading` and `### Heading` (the article title is the only h1)
 * - paragraphs, separated by blank lines
 * - `- item` lists and `1. item` lists (one level)
 * - `> quote` blockquotes
 * - `**bold**`, `*italic*` and `[text](href)` inside any of the above
 * - `\` escapes the next character, for a literal `*`, `[` and so on
 *
 * Anything else (images, tables, code, HTML, deeper headings) is an error, so
 * a typo or unsupported construct fails the build instead of rendering oddly.
 * Links may point at a site path (`/palettes`), a `#fragment` or `https://`.
 */

export type Inline =
  | { type: "text"; value: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type Block =
  | { type: "heading"; level: 2 | 3; id: string; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "blockquote"; children: Inline[] };

export class MarkdownError extends Error {}

const unorderedItem = /^[-*] +(.*)$/;
const orderedItem = /^\d+\. +(.*)$/;
const htmlTag = /<\/?[a-z!]/i;

export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  const usedIds = new Set<string>();
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let index = 0;

  const fail = (message: string): never => {
    throw new MarkdownError(`line ${index + 1}: ${message}`);
  };

  while (index < lines.length) {
    const line = lines[index].trimEnd();

    if (line.trim() === "") {
      index += 1;
      continue;
    }
    if (/^\s/.test(line)) {
      fail("indented lines are not supported (nested lists, code blocks)");
    }
    if (htmlTag.test(line)) {
      fail("raw HTML is not allowed");
    }
    if (/^(```|~~~|!\[|\||#(?!#)|#{4,}|---$|\*\*\*$)/.test(line)) {
      fail(`unsupported syntax: ${line.slice(0, 40)}`);
    }

    const heading = /^(#{2,3}) +(.+)$/.exec(line);
    if (heading) {
      const children = parseInline(heading[2].trim(), fail);
      const id = uniqueId(slugify(plainText(children)), usedIds);
      blocks.push({ type: "heading", level: heading[1].length as 2 | 3, id, children });
      index += 1;
      continue;
    }

    const ordered = orderedItem.test(line);
    if (ordered || unorderedItem.test(line)) {
      const pattern = ordered ? orderedItem : unorderedItem;
      const items: string[] = [];
      while (index < lines.length && lines[index].trim() !== "") {
        const current = lines[index].trimEnd();
        if (htmlTag.test(current)) {
          fail("raw HTML is not allowed");
        }
        const item = pattern.exec(current);
        if (item) {
          items.push(item[1]);
        } else if ((ordered ? unorderedItem : orderedItem).test(current) || /^\s/.test(current)) {
          fail("mixed or nested lists are not supported");
        } else {
          // A wrapped line continues the previous item.
          items[items.length - 1] += ` ${current.trim()}`;
        }
        index += 1;
      }
      blocks.push({ type: "list", ordered, items: items.map((item) => parseInline(item.trim(), fail)) });
      continue;
    }

    if (line.startsWith(">")) {
      const text: string[] = [];
      while (index < lines.length && lines[index].startsWith(">")) {
        text.push(lines[index].replace(/^> ?/, "").trim());
        index += 1;
      }
      blocks.push({ type: "blockquote", children: parseInline(text.join(" "), fail) });
      continue;
    }

    const text: string[] = [];
    while (index < lines.length && lines[index].trim() !== "" && !startsBlock(lines[index])) {
      if (htmlTag.test(lines[index])) {
        fail("raw HTML is not allowed");
      }
      text.push(lines[index].trim());
      index += 1;
    }
    blocks.push({ type: "paragraph", children: parseInline(text.join(" "), fail) });
  }

  return blocks;
}

function startsBlock(line: string) {
  return /^(#|> ?|[-*] +|\d+\. +)/.test(line);
}

function parseInline(source: string, fail: (message: string) => never): Inline[] {
  const nodes: Inline[] = [];
  let text = "";
  let index = 0;

  const flush = () => {
    if (text) {
      nodes.push({ type: "text", value: text });
      text = "";
    }
  };

  while (index < source.length) {
    const char = source[index];

    if (char === "\\" && index + 1 < source.length) {
      text += source[index + 1];
      index += 2;
      continue;
    }

    if (source.startsWith("**", index)) {
      const end = findClosing(source, "**", index + 2);
      if (end === -1) {
        fail(`unclosed ** in "${source.slice(index, index + 40)}"`);
      }
      flush();
      nodes.push({ type: "strong", children: parseInline(source.slice(index + 2, end), fail) });
      index = end + 2;
      continue;
    }

    if (char === "*") {
      const end = findClosing(source, "*", index + 1);
      if (end === -1) {
        fail(`unclosed * in "${source.slice(index, index + 40)}"`);
      }
      flush();
      nodes.push({ type: "em", children: parseInline(source.slice(index + 1, end), fail) });
      index = end + 1;
      continue;
    }

    if (char === "[") {
      const labelEnd = findClosing(source, "]", index + 1);
      if (labelEnd === -1 || source[labelEnd + 1] !== "(") {
        fail(`malformed link in "${source.slice(index, index + 40)}"`);
      }
      const hrefEnd = source.indexOf(")", labelEnd + 2);
      if (hrefEnd === -1) {
        fail(`unclosed link in "${source.slice(index, index + 40)}"`);
      }
      const href = source.slice(labelEnd + 2, hrefEnd).trim();
      if (!isAllowedHref(href)) {
        fail(`link target not allowed: ${href}`);
      }
      flush();
      nodes.push({ type: "link", href, children: parseInline(source.slice(index + 1, labelEnd), fail) });
      index = hrefEnd + 1;
      continue;
    }

    if (char === "]" || char === "`") {
      fail(`unexpected ${char} in "${source.slice(Math.max(0, index - 20), index + 20)}"`);
    }

    text += char;
    index += 1;
  }

  flush();
  return nodes;
}

/** Index of the next unescaped `marker` from `from`, or -1. `*` skips `**`. */
function findClosing(source: string, marker: string, from: number) {
  for (let index = from; index < source.length; index += 1) {
    if (source[index] === "\\") {
      index += 1;
      continue;
    }
    if (marker === "*" && source.startsWith("**", index)) {
      const end = findClosing(source, "**", index + 2);
      if (end === -1) {
        return -1;
      }
      index = end + 1;
      continue;
    }
    if (source.startsWith(marker, index)) {
      return index;
    }
  }
  return -1;
}

export function isAllowedHref(href: string) {
  return (
    /^\/(?!\/)[^\s]*$/.test(href) ||
    /^#[a-z0-9-]+$/.test(href) ||
    /^https:\/\/[^\s/]+\.[^\s]+$/.test(href)
  );
}

export function plainText(nodes: Inline[]): string {
  return nodes
    .map((node) => (node.type === "text" ? node.value : plainText(node.children)))
    .join("");
}

/** Plain text of a whole article, for word counts. */
export function blocksText(blocks: Block[]): string {
  return blocks
    .map((block) =>
      block.type === "list"
        ? block.items.map(plainText).join(" ")
        : plainText(block.children),
    )
    .join(" ");
}

/** Every link target in the article, in order. */
export function blockLinks(blocks: Block[]): string[] {
  const links: string[] = [];
  const visit = (nodes: Inline[]) => {
    for (const node of nodes) {
      if (node.type === "link") {
        links.push(node.href);
      }
      if (node.type !== "text") {
        visit(node.children);
      }
    }
  };
  for (const block of blocks) {
    if (block.type === "list") {
      block.items.forEach(visit);
    } else {
      visit(block.children);
    }
  }
  return links;
}

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_-]+/g, "-") || "section"
  );
}

function uniqueId(base: string, used: Set<string>) {
  let id = base;
  for (let suffix = 2; used.has(id); suffix += 1) {
    id = `${base}-${suffix}`;
  }
  used.add(id);
  return id;
}
