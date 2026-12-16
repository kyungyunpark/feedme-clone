import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { UrlToMarkdown } from "@/components/url-to-markdown";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));
// 결과 카드의 저장 버튼이 라우터를 쓴다. 이 파일의 테스트는 이동을 검증하지 않는다.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const SAMPLE = `---
title: "Buy wisely"
author: "Steph Ango"
site: "Steph Ango"
published: 2023-09-30T00:00:00+00:00
source: "https://stephango.com/buy-wisely"
domain: "stephango.com"
word_count: 1196
---

Whenever I buy things, [read more](https://example.com).

## Cost per use

<script>window.__pwned = true</script>

- one
`;

function respond(body: string, init: ResponseInit = { status: 200 }) {
  return Promise.resolve(new Response(body, init));
}

let fetchMock: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;
let open: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(() => respond(SAMPLE));
  vi.stubGlobal("fetch", fetchMock);
  writeText = vi.fn(() => Promise.resolve());
  open = vi.fn();
  vi.stubGlobal("open", open);
  toast.success.mockClear();
  toast.error.mockClear();
});

// userEvent.setup()이 navigator.clipboard를 자체 stub으로 바꾸므로, 그 뒤에 우리 mock을 덮는다.
function setupUser() {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  return user;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

async function convertSample(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("변환할 페이지 URL"), "stephango.com/buy-wisely{Enter}");
  await screen.findByRole("heading", { level: 2, name: "Buy wisely" });
}

describe("입력", () => {
  test("값이 있을 때만 지우기 버튼이 보인다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    expect(screen.queryByRole("button", { name: "지우기" })).toBeNull();
    await user.type(screen.getByLabelText("변환할 페이지 URL"), "a");
    expect(screen.getByRole("button", { name: "지우기" })).toBeInTheDocument();
  });

  test("스킴 없는 주소는 https://를 붙여 요청하고 입력칸에도 반영한다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://defuddle.md/https://stephango.com/buy-wisely",
      expect.anything(),
    );
    expect(screen.getByLabelText("변환할 페이지 URL")).toHaveValue("https://stephango.com/buy-wisely");
  });

  test("형식이 틀리면 요청 없이 오류를 보이고, 고치기 시작하면 사라진다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    const input = screen.getByLabelText("변환할 페이지 URL");
    await user.type(input, "stephango buy{Enter}");
    expect(screen.getByText(/웹 페이지 주소 형식이 아닙니다/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    await user.type(input, "x");
    expect(screen.queryByText(/웹 페이지 주소 형식이 아닙니다/)).toBeNull();
  });

  test("변환 중에는 skeleton을 보이고 변환 버튼을 막는다", async () => {
    const user = setupUser();
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<UrlToMarkdown />);
    await user.type(screen.getByLabelText("변환할 페이지 URL"), "a.com/x{Enter}");
    expect(screen.getByRole("button", { name: "변환" })).toBeDisabled();
    expect(document.querySelector("[aria-busy='true']")).not.toBeNull();
  });

  test("지우기는 입력, 결과, 프롬프트를 모두 비우고 입력칸에 포커스를 준다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    await user.click(screen.getByRole("button", { name: "지우기" }));
    expect(screen.getByLabelText("변환할 페이지 URL")).toHaveValue("");
    expect(screen.getByLabelText("변환할 페이지 URL")).toHaveFocus();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
  });
});

describe("결과", () => {
  test("머리 정보와 본문을 보여 주고 원문·본문 링크는 새 탭으로 연다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    expect(screen.getByText("2023년 9월 30일")).toBeInTheDocument();
    expect(screen.getByText("1,196단어")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /원문 보기/ })).toHaveAttribute("href", "https://stephango.com/buy-wisely");
    const link = screen.getByRole("link", { name: "read more" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(screen.getByRole("heading", { level: 2, name: "Cost per use" })).toBeInTheDocument();
  });

  test("본문의 원시 HTML과 script는 실행되지 않는다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    expect(document.querySelector(".markdown-body script")).toBeNull();
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined();
  });

  test("다른 URL로 다시 변환하면 결과가 바뀐다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    fetchMock.mockReturnValue(respond('---\ntitle: "Second"\n---\n\nbody'));
    const input = screen.getByLabelText("변환할 페이지 URL");
    await user.clear(input);
    await user.type(input, "b.com/y{Enter}");
    await screen.findByRole("heading", { level: 2, name: "Second" });
    expect(screen.queryByRole("heading", { name: "Buy wisely" })).toBeNull();
  });
});

describe("실패", () => {
  test("오류 응답이면 알림과 다시 시도를 보이고, 다시 시도는 같은 URL로 요청한다", async () => {
    const user = setupUser();
    fetchMock.mockReturnValueOnce(respond('{"error":"x"}', { status: 502 }));
    render(<UrlToMarkdown />);
    await user.type(screen.getByLabelText("변환할 페이지 URL"), "a.com/x{Enter}");
    await screen.findByText("페이지를 가져오지 못했습니다");
    await user.click(screen.getByRole("button", { name: "다시 시도" }));
    await screen.findByRole("heading", { level: 2, name: "Buy wisely" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("https://defuddle.md/https://a.com/x");
  });

  test("네트워크가 실패해도 같은 알림을 보인다", async () => {
    const user = setupUser();
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("Failed to fetch")));
    render(<UrlToMarkdown />);
    await user.type(screen.getByLabelText("변환할 페이지 URL"), "a.com/x{Enter}");
    await screen.findByText("페이지를 가져오지 못했습니다");
  });

  test("본문이 비어 있으면 안내만 보이고 내보내기 버튼은 없다", async () => {
    const user = setupUser();
    fetchMock.mockReturnValue(respond('---\ntitle: "Welcome"\n---\n'));
    render(<UrlToMarkdown />);
    await user.type(screen.getByLabelText("변환할 페이지 URL"), "a.com/x{Enter}");
    await screen.findByText("추출할 본문이 없습니다");
    expect(screen.queryByRole("button", { name: "복사하기" })).toBeNull();
    expect(screen.queryByRole("button", { name: /ChatGPT/ })).toBeNull();
  });
});

describe("내보내기", () => {
  test("복사하기는 frontmatter를 포함한 전체를 프롬프트 없이 복사하고 문구가 바뀐다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    expect(writeText).toHaveBeenCalledWith(SAMPLE);
    expect(screen.getByText("복사됨")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Markdown을 복사했습니다", expect.anything());
  });

  test("클립보드 쓰기가 실패하면 오류 토스트를 띄운다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    writeText.mockRejectedValue(new Error("denied"));
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  test("다운로드는 제목 기반 .md 파일로 저장한다", async () => {
    const user = setupUser();
    const createObjectURL = vi.fn(() => "blob:x");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(screen.getByRole("button", { name: ".md 다운로드" }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("buy-wisely.md를 저장했습니다");
    click.mockRestore();
  });

  test("프리셋을 고르고 ChatGPT로 열면 프롬프트 + 빈 줄 + 본문을 복사하고 새 탭을 연다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(screen.getByRole("button", { name: "한국어로 번역해줘" }));
    await user.click(screen.getByRole("button", { name: /ChatGPT로 열기/ }));
    expect(writeText).toHaveBeenCalledWith(`이 글을 한국어로 번역해줘.\n\n${SAMPLE}`);
    expect(open).toHaveBeenCalledWith("https://chatgpt.com/", "_blank", "noopener,noreferrer");
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });

  test("프롬프트를 고르지 않으면 본문만 복사하고 Claude를 연다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(screen.getByRole("button", { name: /Claude로 열기/ }));
    expect(writeText).toHaveBeenCalledWith(SAMPLE);
    expect(open).toHaveBeenCalledWith("https://claude.ai/new", "_blank", "noopener,noreferrer");
  });

  test("칩은 하나만 고르고 다시 누르면 풀린다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    const summary = screen.getByRole("button", { name: "요약해줘" });
    const translate = screen.getByRole("button", { name: "한국어로 번역해줘" });
    await user.click(summary);
    await user.click(translate);
    expect(summary).toHaveAttribute("aria-pressed", "false");
    expect(translate).toHaveAttribute("aria-pressed", "true");
    await user.click(translate);
    expect(translate).toHaveAttribute("aria-pressed", "false");
  });

  test("직접 입력은 입력칸을 열고 포커스하며, 다른 칩을 고르면 입력값이 지워진다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    const custom = await screen.findByLabelText("직접 입력한 프롬프트");
    await waitFor(() => expect(custom).toHaveFocus());
    await user.type(custom, "팁만 뽑아줘");
    await user.click(screen.getByRole("button", { name: /Claude로 열기/ }));
    expect(writeText).toHaveBeenCalledWith(`팁만 뽑아줘\n\n${SAMPLE}`);
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    expect(screen.queryByLabelText("직접 입력한 프롬프트")).toBeNull();
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    expect(await screen.findByLabelText("직접 입력한 프롬프트")).toHaveValue("");
  });

  test("직접 입력이 비어 있으면 프롬프트 없이 보낸다", async () => {
    const user = setupUser();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    await user.click(screen.getByRole("button", { name: /ChatGPT로 열기/ }));
    expect(writeText).toHaveBeenCalledWith(SAMPLE);
  });
});
