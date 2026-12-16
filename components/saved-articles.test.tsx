import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { SavedArticleList } from "@/components/saved-article-list";
import { SavedArticleView } from "@/components/saved-article-view";
import { SiteHeader } from "@/components/site-header";
import { UrlToMarkdown } from "@/components/url-to-markdown";
import type { SavedArticle } from "@/lib/saved-articles";

type ToastOptions = { description?: string; action?: { label: string; onClick: () => void } };
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  pathname: "/",
  search: "",
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const auth = vi.hoisted(() => ({ user: null as { id: string } | null, ready: true }));
vi.mock("@/components/auth-provider", () => ({ useAuth: () => auth }));

// Supabase(외부 서비스)에 닿는 함수만 메모리 저장소로 바꾼다. 날짜 표시는 실제 구현을 쓴다.
const db = vi.hoisted(() => ({
  rows: [] as SavedArticle[],
  fail: null as null | "list" | "save" | "delete",
  pendingList: false,
}));
vi.mock("@/lib/saved-articles", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/saved-articles")>();
  const summary = ({ markdown, ...rest }: SavedArticle) => {
    void markdown;
    return rest;
  };
  return {
    ...actual,
    findSavedArticleByUrl: vi.fn(async (url: string) => {
      const row = db.rows.find((r) => r.url === url);
      return row ? summary(row) : null;
    }),
    saveArticle: vi.fn(async ({ url, markdown, meta }) => {
      if (db.fail === "save") throw new Error("network");
      const row: SavedArticle = {
        id: "00000000-0000-4000-8000-000000000099",
        url,
        markdown,
        title: meta.title ?? null,
        site: meta.site ?? null,
        domain: meta.domain ?? null,
        saved_at: "2026-12-16T03:00:00Z",
      };
      db.rows.unshift(row);
      return row;
    }),
    restoreSavedArticle: vi.fn(async (row: SavedArticle) => {
      db.rows.push(row);
      return row;
    }),
    deleteSavedArticle: vi.fn(async (id: string) => {
      if (db.fail === "delete") throw new Error("network");
      db.rows = db.rows.filter((r) => r.id !== id);
    }),
    listSavedArticles: vi.fn(async () => {
      if (db.pendingList) return new Promise(() => {});
      if (db.fail === "list") throw new Error("network");
      return [...db.rows]
        .sort((a, b) => b.saved_at.localeCompare(a.saved_at))
        .map(summary);
    }),
    getSavedArticle: vi.fn(async (id: string) => db.rows.find((r) => r.id === id) ?? null),
  };
});

const SAMPLE = `---
title: "Buy wisely"
site: "Steph Ango"
domain: "stephango.com"
source: "https://stephango.com/buy-wisely"
---

Whenever I buy things, I think about cost per use.
`;

function article(overrides: Partial<SavedArticle>): SavedArticle {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    url: "https://example.com/a",
    markdown: `---\ntitle: "A"\n---\n\nBody A`,
    title: "A",
    site: null,
    domain: "example.com",
    saved_at: "2026-12-01T03:00:00Z",
    ...overrides,
  };
}

const OLD = article({
  id: "00000000-0000-4000-8000-000000000002",
  url: "https://velog.io/@kim/static-supabase",
  title: "Next.js 16 정적 내보내기에서 Supabase 인증 처리하기",
  site: null,
  domain: "velog.io",
  saved_at: "2026-12-12T03:00:00Z",
  markdown: `---\ntitle: "Next.js 16 정적 내보내기에서 Supabase 인증 처리하기"\nauthor: "김도윤"\ndomain: "velog.io"\n---\n\n세션은 localStorage에 둡니다.`,
});
const NEW = article({
  id: "00000000-0000-4000-8000-000000000003",
  url: "https://en.wikipedia.org/wiki/Markdown",
  title: "Markdown",
  site: "Wikipedia",
  domain: "en.wikipedia.org",
  saved_at: "2026-12-15T03:00:00Z",
});
const UNTITLED = article({
  id: "00000000-0000-4000-8000-000000000004",
  url: "https://news.hada.io/topic?id=1",
  title: null,
  site: null,
  domain: "news.hada.io",
  saved_at: "2026-10-03T03:00:00Z",
});

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(() => Promise.resolve(new Response(SAMPLE, { status: 200 })));
  vi.stubGlobal("fetch", fetchMock);
  db.rows = [];
  db.fail = null;
  db.pendingList = false;
  auth.user = { id: "user-1" };
  auth.ready = true;
  nav.pathname = "/";
  nav.search = "";
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function lastToast(kind: keyof typeof toast): [string, ToastOptions | undefined] {
  const calls = toast[kind].mock.calls;
  return calls[calls.length - 1] as [string, ToastOptions | undefined];
}

async function convertSample(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("변환할 페이지 URL"), "stephango.com/buy-wisely{Enter}");
  await screen.findByRole("heading", { level: 2, name: "Buy wisely" });
}

describe("결과 카드의 저장 버튼", () => {
  test("로그인한 사용자가 변환하면 복사 앞에 저장 버튼이 보인다", async () => {
    const user = userEvent.setup();
    render(<UrlToMarkdown />);
    await convertSample(user);
    const save = await screen.findByRole("button", { name: "저장" });
    const copy = screen.getByRole("button", { name: "복사하기" });
    expect(save.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(save).toHaveAttribute("aria-pressed", "false");
  });

  test("저장하면 전문이 계정에 들어가고 저장됨으로 바뀌며 목록 보기로 갈 수 있다", async () => {
    const user = userEvent.setup();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(await screen.findByRole("button", { name: "저장" }));

    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].url).toBe("https://stephango.com/buy-wisely");
    expect(db.rows[0].markdown).toBe(SAMPLE);
    expect(db.rows[0].title).toBe("Buy wisely");
    expect(await screen.findByRole("button", { name: "저장됨" })).toHaveAttribute("aria-pressed", "true");

    const [title, options] = lastToast("success");
    expect(title).toBe("저장한 글에 추가했습니다");
    expect(options?.action?.label).toBe("목록 보기");
    options?.action?.onClick();
    expect(nav.push).toHaveBeenCalledWith("/saved");
  });

  test("이미 저장한 URL을 다시 변환하면 처음부터 저장됨으로 보인다", async () => {
    db.rows = [article({ url: "https://stephango.com/buy-wisely", title: "Buy wisely" })];
    const user = userEvent.setup();
    render(<UrlToMarkdown />);
    await convertSample(user);
    expect(await screen.findByRole("button", { name: "저장됨" })).toBeInTheDocument();
  });

  test("저장됨을 누르면 확인 없이 취소되고, 실행 취소로 같은 글이 되돌아온다", async () => {
    const saved = article({ url: "https://stephango.com/buy-wisely", title: "Buy wisely" });
    db.rows = [saved];
    const user = userEvent.setup();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(await screen.findByRole("button", { name: "저장됨" }));

    expect(db.rows).toHaveLength(0);
    expect(await screen.findByRole("button", { name: "저장" })).toBeInTheDocument();
    const [title, options] = lastToast("info");
    expect(title).toBe("저장을 취소했습니다");
    expect(options?.action?.label).toBe("실행 취소");

    options?.action?.onClick();
    expect(await screen.findByRole("button", { name: "저장됨" })).toBeInTheDocument();
    expect(db.rows).toEqual([expect.objectContaining({ id: saved.id, saved_at: saved.saved_at })]);
  });

  test("로그아웃 상태에서 누르면 저장하지 않고 로그인으로 안내한다", async () => {
    auth.user = null;
    const user = userEvent.setup();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(screen.getByRole("button", { name: "저장" }));

    expect(db.rows).toHaveLength(0);
    const [title, options] = lastToast("info");
    expect(title).toBe("로그인하면 글을 저장할 수 있습니다");
    expect(options?.action?.label).toBe("로그인");
    options?.action?.onClick();
    expect(nav.push).toHaveBeenCalledWith("/login");
  });

  test("저장에 실패하면 버튼은 그대로 두고 오류 토스트를 띄운다", async () => {
    db.fail = "save";
    const user = userEvent.setup();
    render(<UrlToMarkdown />);
    await convertSample(user);
    await user.click(await screen.findByRole("button", { name: "저장" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "저장" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("헤더의 저장한 글 진입점", () => {
  test("로그인했을 때만 설정 앞에 저장한 글 링크가 보인다", () => {
    const { unmount } = render(<SiteHeader />);
    const link = screen.getByRole("link", { name: "저장한 글" });
    expect(link).toHaveAttribute("href", "/saved");
    // 기존 설정 버튼은 Base UI가 role="button"으로 렌더링하므로 글자로 찾는다.
    const settings = screen.getByText("설정");
    expect(link.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();

    auth.user = null;
    render(<SiteHeader />);
    expect(screen.queryByRole("link", { name: "저장한 글" })).toBeNull();
  });

  test("저장한 글 화면에 있으면 링크가 현재 위치로 표시된다", () => {
    nav.pathname = "/saved/view";
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "저장한 글" })).toHaveAttribute("aria-current", "page");
  });
});

describe("저장한 글 목록", () => {
  test("최근 저장 순으로 제목, 사이트, 저장일을 보여 주고 개수를 붙인다", async () => {
    db.rows = [OLD, UNTITLED, NEW];
    render(<SavedArticleList />);

    const items = await screen.findAllByRole("listitem");
    expect(items.map((li) => within(li).getByRole("link").textContent)).toEqual([
      expect.stringContaining("Markdown"),
      expect.stringContaining("Next.js 16 정적 내보내기"),
      expect.stringContaining("news.hada.io"),
    ]);
    expect(within(items[0]).getByText("Wikipedia · en.wikipedia.org")).toBeInTheDocument();
    expect(within(items[0]).getByText("2026년 12월 15일 저장")).toBeInTheDocument();
    expect(within(items[0]).getByRole("link")).toHaveAttribute(
      "href",
      `/saved/view?id=${NEW.id}`,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("저장한 글3");
  });

  test("휴지통으로 바로 지우고, 실행 취소하면 원래 위치로 돌아온다", async () => {
    db.rows = [OLD, NEW, UNTITLED];
    const user = userEvent.setup();
    render(<SavedArticleList />);
    await screen.findAllByRole("listitem");

    await user.click(
      screen.getByRole("button", { name: `${OLD.title} 저장 취소` }),
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(db.rows.some((r) => r.id === OLD.id)).toBe(false);
    const [title, options] = lastToast("info");
    expect(title).toBe("저장을 취소했습니다");
    expect(options?.description).toBe(OLD.title);

    options?.action?.onClick();
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(3));
    expect(screen.getAllByRole("listitem")[1]).toHaveTextContent(OLD.title!);
  });

  test("저장한 글이 없으면 빈 상태와 변환하러 가기 버튼을 보여 준다", async () => {
    render(<SavedArticleList />);
    expect(await screen.findByText("아직 저장한 글이 없습니다")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "페이지 변환하러 가기" })).toHaveAttribute("href", "/");
  });

  test("마지막 글을 지우면 바로 빈 상태가 된다", async () => {
    db.rows = [NEW];
    const user = userEvent.setup();
    render(<SavedArticleList />);
    await user.click(await screen.findByRole("button", { name: `${NEW.title} 저장 취소` }));
    expect(await screen.findByText("아직 저장한 글이 없습니다")).toBeInTheDocument();
    // 승인된 프로토타입의 빈 상태에는 개수가 없다.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^저장한 글$/);
  });

  test("불러오는 동안 스켈레톤을 보이고 개수는 표시하지 않는다", () => {
    db.pendingList = true;
    render(<SavedArticleList />);
    expect(document.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^저장한 글$/);
  });

  test("불러오기에 실패하면 오류를 보이고 다시 시도하면 다시 불러온다", async () => {
    db.rows = [NEW];
    db.fail = "list";
    const user = userEvent.setup();
    render(<SavedArticleList />);
    expect(await screen.findByText("저장한 글을 불러오지 못했습니다")).toBeInTheDocument();

    db.fail = null;
    await user.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findAllByRole("listitem")).toHaveLength(1);
  });

  test("로그아웃 상태면 로그인 화면으로 보내고 돌아올 곳을 넘긴다", () => {
    auth.user = null;
    render(<SavedArticleList />);
    expect(nav.replace).toHaveBeenCalledWith("/login?next=%2Fsaved");
  });
});

describe("저장한 글 보기", () => {
  test("저장 시점 내용과 저장일을 변환 없이 보여 준다", async () => {
    db.rows = [OLD];
    nav.search = `id=${OLD.id}`;
    render(<SavedArticleView />);

    expect(
      await screen.findByRole("heading", { level: 2, name: OLD.title! }),
    ).toBeInTheDocument();
    expect(screen.getByText("세션은 localStorage에 둡니다.")).toBeInTheDocument();
    expect(screen.getByText("2026년 12월 12일 저장")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← 저장한 글" })).toHaveAttribute("href", "/saved");
    expect(screen.getByRole("button", { name: "ChatGPT로 열기 ↗" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("저장됨을 누르면 화면은 남긴 채 취소되고 실행 취소로 되돌릴 수 있다", async () => {
    db.rows = [OLD];
    nav.search = `id=${OLD.id}`;
    const user = userEvent.setup();
    render(<SavedArticleView />);
    await user.click(await screen.findByRole("button", { name: "저장됨" }));

    expect(db.rows).toHaveLength(0);
    expect(screen.getByRole("heading", { level: 2, name: OLD.title! })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "저장" })).toBeInTheDocument();
    lastToast("info")[1]?.action?.onClick();
    expect(await screen.findByRole("button", { name: "저장됨" })).toBeInTheDocument();
    expect(db.rows[0]).toEqual(expect.objectContaining({ id: OLD.id }));
  });

  test("없는 글이면 찾을 수 없다는 안내와 목록으로 가는 버튼을 보여 준다", async () => {
    nav.search = "id=00000000-0000-4000-8000-00000000dead";
    render(<SavedArticleView />);
    expect(await screen.findByText("이 글을 찾을 수 없습니다")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "저장한 글 목록으로" })).toHaveAttribute("href", "/saved");
  });

  test("로그아웃 상태면 로그인 뒤 이 글로 돌아오게 보낸다", () => {
    auth.user = null;
    nav.search = `id=${OLD.id}`;
    render(<SavedArticleView />);
    expect(nav.replace).toHaveBeenCalledWith(
      `/login?next=${encodeURIComponent(`/saved/view?id=${OLD.id}`)}`,
    );
  });
});

describe("리뷰에서 나온 재현", () => {
  test("토큰 갱신으로 같은 사용자의 user 객체가 바뀌어도 읽던 글을 다시 불러오지 않는다", async () => {
    db.rows = [OLD];
    nav.search = `id=${OLD.id}`;
    const { rerender } = render(<SavedArticleView />);
    await screen.findByRole("heading", { level: 2, name: OLD.title! });
    const { getSavedArticle } = await import("@/lib/saved-articles");
    const calls = vi.mocked(getSavedArticle).mock.calls.length;

    auth.user = { id: "user-1" };
    rerender(<SavedArticleView />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(vi.mocked(getSavedArticle).mock.calls.length).toBe(calls);
  });

  test("결과 카드를 띄운 채 로그아웃하면 저장됨 대신 저장으로 보인다", async () => {
    db.rows = [article({ url: "https://stephango.com/buy-wisely", title: "Buy wisely" })];
    const user = userEvent.setup();
    const { rerender } = render(<UrlToMarkdown />);
    await convertSample(user);
    await screen.findByRole("button", { name: "저장됨" });

    auth.user = null;
    rerender(<UrlToMarkdown />);
    expect(screen.getByRole("button", { name: "저장" })).toHaveAttribute("aria-pressed", "false");
  });
});
