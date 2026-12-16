// URL을 Markdown으로 변환하는 화면이 쓰는 순수 로직.
// 네트워크와 DOM에 닿지 않으므로 단위 테스트로 바로 검증한다.

export const DEFUDDLE_ENDPOINT = "https://defuddle.md/";

export const LLM_TARGETS = {
  ChatGPT: "https://chatgpt.com/",
  Claude: "https://claude.ai/new",
} as const;

export type LlmName = keyof typeof LLM_TARGETS;

export const CUSTOM_PROMPT = "custom";

export const PROMPT_PRESETS = [
  { id: "summary", label: "요약해줘", text: "이 글을 요약해줘." },
  { id: "translate", label: "한국어로 번역해줘", text: "이 글을 한국어로 번역해줘." },
  { id: "explain", label: "쉽게 설명해줘", text: "이 글을 쉽게 설명해줘." },
] as const;

export type NormalizeResult =
  | { ok: true; url: string }
  | { ok: false };

/** 스킴이 없으면 https://를 붙이고, http(s)가 아니거나 도메인이 없으면 거절한다. */
export function normalizeUrl(input: string): NormalizeResult {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return { ok: false };

  const hasSlashScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  // mailto:, javascript: 처럼 // 없는 스킴. host:port 형태(example.com:8080)는 통과시킨다.
  const hasOpaqueScheme = /^[a-z][a-z0-9+.-]*:(?!\d+(\/|$))/i.test(trimmed);
  if (!hasSlashScheme && hasOpaqueScheme) return { ok: false };

  let parsed: URL;
  try {
    parsed = new URL(hasSlashScheme ? trimmed : `https://${trimmed}`);
  } catch {
    return { ok: false };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false };
  }
  if (!parsed.hostname.includes(".")) return { ok: false };
  return { ok: true, url: hasSlashScheme ? trimmed : `https://${trimmed}` };
}

export function buildApiUrl(url: string): string {
  return `${DEFUDDLE_ENDPOINT}${url}`;
}

export type Frontmatter = Record<string, string>;

export type ParsedDocument = {
  meta: Frontmatter;
  body: string;
};

function parseValue(raw: string): string {
  const value = raw.trim();
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    try {
      return JSON.parse(value) as string;
    } catch {
      return value.slice(1, -1);
    }
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  return value;
}

/** 맨 앞 `---` 블록을 frontmatter로 읽고 나머지를 본문으로 돌려준다. */
export function parseDocument(markdown: string): ParsedDocument {
  const text = markdown.replace(/^\uFEFF/, "");
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!match) return { meta: {}, body: text.trim() };

  const meta: Frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const entry = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (entry) meta[entry[1]] = parseValue(entry[2]);
  }
  return { meta, body: text.slice(match[0].length).trim() };
}

export type ResultHeader = {
  site: string | null;
  domain: string | null;
  title: string;
  author: string | null;
  published: string | null;
  wordCount: string | null;
  sourceUrl: string;
};

function formatPublished(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(date);
}

export function buildHeader(meta: Frontmatter, requestedUrl: string): ResultHeader {
  const wordCount = Number(meta.word_count);
  return {
    site: meta.site || null,
    domain: meta.domain || null,
    title: meta.title || meta.domain || requestedUrl,
    author: meta.author || meta.site || meta.domain || null,
    published: formatPublished(meta.published),
    wordCount:
      meta.word_count && Number.isFinite(wordCount)
        ? `${wordCount.toLocaleString("ko-KR")}단어`
        : null,
    sourceUrl: meta.source || requestedUrl,
  };
}

/** 제목(없으면 도메인)으로 `.md` 파일 이름을 만든다. */
export function buildFilename(meta: Frontmatter): string {
  const slug = (value: string | undefined) =>
    (value ?? "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "");
  return `${slug(meta.title) || slug(meta.domain) || "page"}.md`;
}

/** 프롬프트가 있으면 "프롬프트 + 빈 줄 + 본문", 없으면 본문 그대로. */
export function buildLlmPayload(prompt: string, markdown: string): string {
  const trimmed = prompt.trim();
  return trimmed ? `${trimmed}\n\n${markdown}` : markdown;
}
