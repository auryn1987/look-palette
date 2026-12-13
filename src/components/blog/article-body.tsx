import Link from "next/link";
import type { ReactNode } from "react";
import { isTrackerFreePath } from "@/lib/analytics-routes";
import type { Block, Inline } from "@/lib/blog/markdown";

/**
 * Renders parsed Markdown as elements. Text is never treated as HTML.
 * `className` swaps the article typography for another page's (the legal
 * pages use their own).
 */
export function ArticleBody({ blocks, className = "article-prose" }: { blocks: Block[]; className?: string }) {
  return <div className={className}>{blocks.map(renderBlock)}</div>;
}

function renderBlock(block: Block, index: number): ReactNode {
  switch (block.type) {
    case "heading": {
      const Heading = block.level === 2 ? "h2" : "h3";
      return (
        <Heading key={index} id={block.id}>
          {renderInline(block.children)}
        </Heading>
      );
    }
    case "paragraph":
      return <p key={index}>{renderInline(block.children)}</p>;
    case "blockquote":
      return (
        <blockquote key={index}>
          <p>{renderInline(block.children)}</p>
        </blockquote>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List key={index}>
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item)}</li>
          ))}
        </List>
      );
    }
  }
}

function renderInline(nodes: Inline[]): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case "text":
        return node.value;
      case "strong":
        return <strong key={index}>{renderInline(node.children)}</strong>;
      case "em":
        return <em key={index}>{renderInline(node.children)}</em>;
      case "link":
        return <ArticleLink key={index} href={node.href}>{renderInline(node.children)}</ArticleLink>;
    }
  });
}

function ArticleLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith("https://")) {
    return (
      <a href={href} rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  // The self-assessment must start with a full page load (TrackerFreeGuard).
  if (isTrackerFreePath(href.split(/[?#]/)[0])) {
    return <a href={href}>{children}</a>;
  }
  return <Link href={href}>{children}</Link>;
}
