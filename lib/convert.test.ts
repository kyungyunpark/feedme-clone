import { describe, expect, test } from "vitest";

import {
  buildApiUrl,
  buildFilename,
  buildHeader,
  buildLlmPayload,
  normalizeUrl,
  parseDocument,
} from "@/lib/convert";

describe("normalizeUrl", () => {
  test("스킴이 없으면 https://를 붙인다", () => {
    expect(normalizeUrl("stephango.com/buy-wisely")).toEqual({
      ok: true,
      url: "https://stephango.com/buy-wisely",
    });
  });

  test("http와 https는 그대로 둔다", () => {
    expect(normalizeUrl(" http://a.com/x ")).toEqual({ ok: true, url: "http://a.com/x" });
  });

  test("포트가 붙은 스킴 없는 주소를 받는다", () => {
    expect(normalizeUrl("example.com:8080/a")).toEqual({
      ok: true,
      url: "https://example.com:8080/a",
    });
  });

  test.each(["", "stephango buy", "ftp://a.com/x", "mailto:a@b.com", "javascript:alert(1)", "localhost", "https://localhost/x"])(
    "%j 는 거절한다",
    (value) => {
      expect(normalizeUrl(value)).toEqual({ ok: false });
    },
  );
});

test("API 주소는 대상 URL을 그대로 뒤에 붙인다", () => {
  expect(buildApiUrl("https://a.com/x?y=1")).toBe("https://defuddle.md/https://a.com/x?y=1");
});

describe("parseDocument", () => {
  test("frontmatter와 본문을 나눈다", () => {
    const doc = parseDocument('---\ntitle: "Buy \\"wisely\\""\nword_count: 12\ndomain: a.com\n---\n\nHello\n');
    expect(doc.meta).toEqual({ title: 'Buy "wisely"', word_count: "12", domain: "a.com" });
    expect(doc.body).toBe("Hello");
  });

  test("frontmatter 뒤에 내용이 없으면 본문이 비어 있다", () => {
    expect(parseDocument('---\ntitle: "x"\n---\n').body).toBe("");
  });

  test("frontmatter가 없으면 전체를 본문으로 본다", () => {
    expect(parseDocument("# hi")).toEqual({ meta: {}, body: "# hi" });
  });
});

describe("buildHeader", () => {
  const url = "https://a.com/x";

  test("저자, 날짜, 단어 수를 보여 준다", () => {
    const header = buildHeader(
      { title: "T", author: "Kim", site: "S", published: "2023-09-30T00:00:00+00:00", word_count: "1196", source: "https://s/x" },
      url,
    );
    expect(header).toMatchObject({
      title: "T",
      author: "Kim",
      published: "2023년 9월 30일",
      wordCount: "1,196단어",
      sourceUrl: "https://s/x",
    });
  });

  test("author가 없으면 site, 그것도 없으면 domain을 쓴다", () => {
    expect(buildHeader({ site: "S", domain: "d.com" }, url).author).toBe("S");
    expect(buildHeader({ domain: "d.com" }, url).author).toBe("d.com");
  });

  test("published와 word_count가 없으면 null이고 원문 링크는 요청 URL이다", () => {
    const header = buildHeader({ title: "T" }, url);
    expect(header.published).toBeNull();
    expect(header.wordCount).toBeNull();
    expect(header.sourceUrl).toBe(url);
  });
});

describe("buildFilename", () => {
  test("제목으로 만든다", () => {
    expect(buildFilename({ title: "Buy wisely!" })).toBe("buy-wisely.md");
    expect(buildFilename({ title: "한국어 제목" })).toBe("한국어-제목.md");
  });
  test("제목이 없으면 도메인을 쓴다", () => {
    expect(buildFilename({ domain: "stephango.com" })).toBe("stephango-com.md");
  });
});

describe("buildLlmPayload", () => {
  test("프롬프트가 있으면 빈 줄을 두고 본문을 붙인다", () => {
    expect(buildLlmPayload("요약해줘", "# a")).toBe("요약해줘\n\n# a");
  });
  test("프롬프트가 비어 있으면 본문만 보낸다", () => {
    expect(buildLlmPayload("  ", "# a")).toBe("# a");
  });
});
