export type SanitySpan = {
  _type: "span";
  _key: string;
  text: string;
  marks?: string[];
};

export type SanityLinkMark = {
  _type: "link";
  _key: string;
  href: string;
};

export type SanityBlock = {
  _type: "block";
  _key: string;
  style: "normal";
  markDefs: SanityLinkMark[];
  children: SanitySpan[];
};

let keyCounter = 0;

function nextKey(prefix: string): string {
  keyCounter += 1;
  return `${prefix}${keyCounter.toString(36)}`;
}

/** Reset key sequence for deterministic tests. */
export function resetPortableTextKeys(): void {
  keyCounter = 0;
}

type Token =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "link"; label: string; href: string };

function tokenizeInline(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    if (input.startsWith("**", i)) {
      const end = input.indexOf("**", i + 2);
      if (end !== -1) {
        tokens.push({ kind: "bold", value: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    if (input[i] === "[") {
      const labelEnd = input.indexOf("]", i + 1);
      if (labelEnd !== -1 && input[labelEnd + 1] === "(") {
        const hrefEnd = input.indexOf(")", labelEnd + 2);
        if (hrefEnd !== -1) {
          tokens.push({
            kind: "link",
            label: input.slice(i + 1, labelEnd),
            href: input.slice(labelEnd + 2, hrefEnd),
          });
          i = hrefEnd + 1;
          continue;
        }
      }
    }

    const nextBold = input.indexOf("**", i);
    const nextLink = input.indexOf("[", i);
    let next = input.length;
    if (nextBold !== -1) next = Math.min(next, nextBold);
    if (nextLink !== -1) next = Math.min(next, nextLink);
    tokens.push({ kind: "text", value: input.slice(i, next) });
    i = next;
  }

  return tokens.filter((token) => token.kind === "text" ? token.value.length > 0 : true);
}

export function stringToPortableText(paragraph: string): SanityBlock[] {
  const tokens = tokenizeInline(paragraph);
  const markDefs: SanityLinkMark[] = [];
  const children: SanitySpan[] = [];

  for (const token of tokens) {
    if (token.kind === "text") {
      children.push({
        _type: "span",
        _key: nextKey("s"),
        text: token.value,
        marks: [],
      });
      continue;
    }

    if (token.kind === "bold") {
      children.push({
        _type: "span",
        _key: nextKey("s"),
        text: token.value,
        marks: ["strong"],
      });
      continue;
    }

    const markKey = nextKey("l");
    markDefs.push({
      _type: "link",
      _key: markKey,
      href: token.href,
    });
    children.push({
      _type: "span",
      _key: nextKey("s"),
      text: token.label,
      marks: [markKey],
    });
  }

  if (children.length === 0) {
    children.push({
      _type: "span",
      _key: nextKey("s"),
      text: "",
      marks: [],
    });
  }

  return [
    {
      _type: "block",
      _key: nextKey("b"),
      style: "normal",
      markDefs,
      children,
    },
  ];
}

export function stringsToPortableText(paragraphs: readonly string[]): SanityBlock[] {
  return paragraphs.flatMap((paragraph) => stringToPortableText(paragraph));
}

function serializeSpan(
  span: SanitySpan,
  markDefs: readonly SanityLinkMark[],
): string {
  let text = span.text;
  const marks = span.marks ?? [];
  const linkMark = marks.find((mark) => markDefs.some((def) => def._key === mark));
  if (linkMark) {
    const def = markDefs.find((item) => item._key === linkMark);
    if (def) {
      text = `[${text}](${def.href})`;
    }
  }
  if (marks.includes("strong")) {
    text = `**${text}**`;
  }
  return text;
}

export function portableTextToString(blocks: readonly SanityBlock[] | undefined): string {
  if (!blocks?.length) return "";
  return blocks
    .map((block) =>
      (block.children ?? [])
        .map((span) => serializeSpan(span, block.markDefs ?? []))
        .join(""),
    )
    .join("\n\n");
}

export function portableTextToStrings(
  blocks: readonly SanityBlock[] | undefined,
): string[] {
  if (!blocks?.length) return [];
  return blocks.map((block) =>
    (block.children ?? [])
      .map((span) => serializeSpan(span, block.markDefs ?? []))
      .join(""),
  );
}
