"use client";

import {
  AlertCircleIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  LinkIcon,
  XIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { MarkdownView } from "@/components/markdown-view";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  buildApiUrl,
  buildFilename,
  buildHeader,
  buildLlmPayload,
  CUSTOM_PROMPT,
  LLM_TARGETS,
  type LlmName,
  normalizeUrl,
  parseDocument,
  PROMPT_PRESETS,
  type ParsedDocument,
} from "@/lib/convert";

type View =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "empty" }
  | { status: "done"; markdown: string; doc: ParsedDocument };

const FORMAT_ERROR =
  "웹 페이지 주소 형식이 아닙니다. example.com/article처럼 도메인이 들어간 주소를 넣어 주세요.";

export function UrlToMarkdown() {
  const [input, setInput] = useState("");
  const [formatError, setFormatError] = useState(false);
  const [view, setView] = useState<View>({ status: "idle" });
  const [requestedUrl, setRequestedUrl] = useState("");
  const [promptId, setPromptId] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const customRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function convert(rawUrl: string) {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized.ok) {
      setFormatError(true);
      return;
    }
    setFormatError(false);
    setInput(normalized.url);
    setRequestedUrl(normalized.url);

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setView({ status: "loading" });

    try {
      const response = await fetch(buildApiUrl(normalized.url), {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const markdown = await response.text();
      const doc = parseDocument(markdown);
      setView(
        doc.body ? { status: "done", markdown, doc } : { status: "empty" },
      );
    } catch {
      if (controller.signal.aborted) return;
      setView({ status: "error" });
    }
  }

  function clearAll() {
    requestRef.current?.abort();
    setInput("");
    setFormatError(false);
    setView({ status: "idle" });
    setRequestedUrl("");
    setPromptId(null);
    setCustomPrompt("");
    inputRef.current?.focus();
  }

  function selectPrompt(next: string | null) {
    setPromptId(next);
    setCustomPrompt("");
    if (next === CUSTOM_PROMPT) {
      // 입력칸은 이 렌더 직후에 나타난다.
      requestAnimationFrame(() => customRef.current?.focus());
    }
  }

  function currentPrompt(): string {
    if (promptId === CUSTOM_PROMPT) return customPrompt;
    return PROMPT_PRESETS.find((preset) => preset.id === promptId)?.text ?? "";
  }

  async function writeClipboard(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      toast.error("복사하지 못했습니다", {
        description: "브라우저가 클립보드 쓰기를 막았습니다. 권한을 확인해 주세요.",
      });
      return false;
    }
  }

  async function copyMarkdown(markdown: string) {
    if (!(await writeClipboard(markdown))) return;
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 1500);
    toast.success("Markdown을 복사했습니다", {
      description: "프롬프트 없이 본문 전체가 복사되었습니다.",
    });
  }

  function downloadMarkdown(markdown: string, doc: ParsedDocument) {
    const filename = buildFilename(doc.meta);
    const url = URL.createObjectURL(
      new Blob([markdown], { type: "text/markdown;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`${filename}을 저장했습니다`);
  }

  async function openInLlm(name: LlmName, markdown: string) {
    const prompt = currentPrompt().trim();
    // 팝업 차단을 피하려고 클릭 직후에 탭을 연다. 클립보드 쓰기는 같은 클릭 안에서 시작한다.
    const copying = writeClipboard(buildLlmPayload(prompt, markdown));
    window.open(LLM_TARGETS[name], "_blank", "noopener,noreferrer");
    if (!(await copying)) return;
    toast.success(`${name}를 새 탭에서 열었습니다`, {
      description: `${prompt ? `"${prompt}" + 본문을` : "본문을"} 클립보드에 복사했습니다. 입력창에 붙여넣으세요.`,
    });
  }

  const loading = view.status === "loading";

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-2 pb-12 sm:px-6">
      <header className="flex items-center justify-between py-2 pb-7">
        <div className="flex items-center gap-2 text-[15px] font-semibold">
          <span className="grid size-6.5 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">
            M↓
          </span>
          URL to Markdown
        </div>
        <ThemeToggle />
      </header>

      <section className="mb-5">
        <h1 className="font-heading text-[22px] leading-tight font-semibold tracking-tight sm:text-[26px]">
          웹 페이지를 Markdown으로
        </h1>
        <p className="mt-1.5 text-muted-foreground">
          URL을 붙여넣으면 본문만 깔끔하게 뽑아 ChatGPT나 Claude로 바로 넘길 수 있습니다.
        </p>
      </section>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void convert(input);
        }}
      >
        <Field data-invalid={formatError || undefined}>
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
              <Input
                ref={inputRef}
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder="https://example.com/article"
                aria-label="변환할 페이지 URL"
                aria-invalid={formatError || undefined}
                className="h-10 pr-10"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  setFormatError(false);
                }}
              />
              {input ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="지우기"
                  className="absolute top-1 right-1"
                  onClick={clearAll}
                >
                  <XIcon />
                </Button>
              ) : null}
            </div>
            <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={loading}>
              변환
            </Button>
          </div>
          {formatError ? <FieldError>{FORMAT_ERROR}</FieldError> : null}
        </Field>
      </form>

      {view.status === "idle" ? (
        <Empty className="mt-7 rounded-xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LinkIcon />
            </EmptyMedia>
            <EmptyTitle>아직 변환한 페이지가 없습니다</EmptyTitle>
            <EmptyDescription>
              블로그 글, 뉴스 기사, 문서 페이지처럼 본문이 있는 주소를 넣어 보세요.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}

      {loading ? (
        <Card className="mt-7 gap-0 py-0" aria-busy="true">
          <div className="border-b px-4 py-5 sm:px-6">
            <Skeleton className="mb-2.5 h-3.5 w-30" />
            <Skeleton className="mb-2.5 h-5.5 w-3/4" />
            <Skeleton className="h-3.5 w-56 max-w-full" />
          </div>
          <div className="px-4 py-5 sm:px-6">
            <Skeleton className="mb-2.5 h-3.5" />
            <Skeleton className="mb-2.5 h-3.5 w-[94%]" />
            <Skeleton className="mb-5 h-3.5 w-[70%]" />
            <Skeleton className="mb-2.5 h-3.5 w-[88%]" />
            <Skeleton className="h-3.5 w-[60%]" />
          </div>
        </Card>
      ) : null}

      {view.status === "error" ? (
        <Alert variant="destructive" className="mt-7">
          <AlertCircleIcon />
          <AlertTitle>페이지를 가져오지 못했습니다</AlertTitle>
          <AlertDescription>
            사이트가 응답하지 않거나 변환 서비스의 요청 한도에 걸렸을 수 있습니다. 잠시 후 다시 시도해 주세요.
            <div className="mt-2.5">
              <Button
                variant="outline"
                size="sm"
                className="text-foreground"
                onClick={() => void convert(requestedUrl)}
              >
                다시 시도
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {view.status === "empty" ? (
        <Alert className="mt-7">
          <FileTextIcon />
          <AlertTitle>추출할 본문이 없습니다</AlertTitle>
          <AlertDescription>
            로그인이 필요한 페이지이거나 글이 아닌 페이지(목록, 앱 화면)일 수 있습니다. 개별 글 주소로 다시 시도해 보세요.
          </AlertDescription>
        </Alert>
      ) : null}

      {view.status === "done" ? (
        <ResultCard
          view={view}
          requestedUrl={requestedUrl}
          copied={copied}
          promptId={promptId}
          customPrompt={customPrompt}
          customRef={customRef}
          onCustomPromptChange={setCustomPrompt}
          onPromptChange={selectPrompt}
          onCopy={() => void copyMarkdown(view.markdown)}
          onDownload={() => downloadMarkdown(view.markdown, view.doc)}
          onOpenLlm={(name) => void openInLlm(name, view.markdown)}
        />
      ) : null}
    </div>
  );
}

function ResultCard({
  view,
  requestedUrl,
  copied,
  promptId,
  customPrompt,
  customRef,
  onCustomPromptChange,
  onPromptChange,
  onCopy,
  onDownload,
  onOpenLlm,
}: {
  view: Extract<View, { status: "done" }>;
  requestedUrl: string;
  copied: boolean;
  promptId: string | null;
  customPrompt: string;
  customRef: React.RefObject<HTMLInputElement | null>;
  onCustomPromptChange: (value: string) => void;
  onPromptChange: (value: string | null) => void;
  onCopy: () => void;
  onDownload: () => void;
  onOpenLlm: (name: LlmName) => void;
}) {
  const header = buildHeader(view.doc.meta, requestedUrl);
  const siteLine = [header.site, header.domain]
    .filter((value, index, all): value is string => Boolean(value) && all.indexOf(value) === index)
    .join(" · ");
  const metaItems = [header.author, header.published, header.wordCount].filter(
    (value): value is string => Boolean(value),
  );

  return (
    // overflow-hidden이면 안쪽 sticky 바가 카드 밖 스크롤을 따라가지 못해 clip을 쓴다.
    <Card className="mt-7 gap-0 overflow-clip py-0" data-testid="result-card">
      <header className="border-b px-4 pt-5 pb-4 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {siteLine ? (
              <div className="mb-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <span className="grid size-4 place-items-center rounded-sm bg-muted font-mono text-[10px]">
                  {siteLine.charAt(0).toUpperCase()}
                </span>
                {siteLine}
              </div>
            ) : null}
            <h2 className="mb-1.5 text-xl leading-snug font-semibold">{header.title}</h2>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <Button variant="outline" size="sm" aria-label="복사하기" onClick={onCopy}>
              {copied ? <CheckIcon /> : <CopyIcon />}
              <span className="max-sm:hidden">{copied ? "복사됨" : "복사"}</span>
            </Button>
            <Button variant="outline" size="sm" aria-label=".md 다운로드" onClick={onDownload}>
              <DownloadIcon />
              <span className="max-sm:hidden">.md</span>
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[13px] text-muted-foreground">
          {metaItems.map((item, index) => (
            <span key={item} className="contents">
              {index > 0 ? <span aria-hidden="true">·</span> : null}
              <span>{item}</span>
            </span>
          ))}
          {metaItems.length ? <span aria-hidden="true">·</span> : null}
          <a
            href={header.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-3"
          >
            원문 보기 ↗
          </a>
        </div>
      </header>

      <MarkdownView markdown={view.doc.body} />

      <div className="sticky bottom-0 z-5 grid gap-2 border-t bg-card/92 px-4 py-2.5 shadow-[0_-6px_16px_rgb(0_0_0/0.04)] backdrop-blur-sm sm:px-6">
        <ToggleGroup
          aria-label="LLM에 넘길 때 앞에 붙일 프롬프트"
          className="w-full flex-nowrap overflow-x-auto [scrollbar-width:none]"
          value={promptId ? [promptId] : []}
          onValueChange={(next) => onPromptChange(next[0] ?? null)}
        >
          {[...PROMPT_PRESETS, { id: CUSTOM_PROMPT, label: "직접 입력" }].map((chip) => (
            <ToggleGroupItem
              key={chip.id}
              value={chip.id}
              variant="outline"
              size="sm"
              className="h-7.5 shrink-0 rounded-full px-3 font-normal data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground"
            >
              {chip.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {promptId === CUSTOM_PROMPT ? (
          <Input
            ref={customRef}
            placeholder="예: 이 글에서 실무에 쓸 만한 팁만 5개 뽑아줘"
            aria-label="직접 입력한 프롬프트"
            value={customPrompt}
            onChange={(event) => onCustomPromptChange(event.target.value)}
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" className="max-sm:flex-1" onClick={() => onOpenLlm("ChatGPT")}>
            ChatGPT로 열기 ↗
          </Button>
          <Button size="sm" className="max-sm:flex-1" onClick={() => onOpenLlm("Claude")}>
            Claude로 열기 ↗
          </Button>
          <span className="flex-1 max-sm:hidden" />
          <span className="text-xs text-muted-foreground max-sm:w-full">
            클립보드에 복사한 뒤 새 채팅을 엽니다
          </span>
        </div>
      </div>
    </Card>
  );
}
