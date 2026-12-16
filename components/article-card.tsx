"use client";

import { CheckIcon, CopyIcon, DownloadIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { MarkdownView } from "@/components/markdown-view";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  buildFilename,
  buildHeader,
  buildLlmPayload,
  CUSTOM_PROMPT,
  LLM_TARGETS,
  type LlmName,
  PROMPT_PRESETS,
  type ParsedDocument,
} from "@/lib/convert";

/** 결과 카드의 복사, `.md` 다운로드, LLM으로 열기와 프롬프트 선택 상태. */
export function useArticleActions() {
  const [promptId, setPromptId] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [copied, setCopied] = useState(false);
  const customRef = useRef<HTMLInputElement>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function selectPrompt(next: string | null) {
    setPromptId(next);
    setCustomPrompt("");
    if (next === CUSTOM_PROMPT) {
      // 입력칸은 이 렌더 직후에 나타난다.
      requestAnimationFrame(() => customRef.current?.focus());
    }
  }

  function resetPrompt() {
    setPromptId(null);
    setCustomPrompt("");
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
    toast.success(`${filename}를 저장했습니다`);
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

  return {
    promptId,
    customPrompt,
    copied,
    customRef,
    selectPrompt,
    setCustomPrompt,
    resetPrompt,
    copyMarkdown,
    downloadMarkdown,
    openInLlm,
  };
}

export type ArticleActions = ReturnType<typeof useArticleActions>;

export function ArticleCard({
  markdown,
  doc,
  requestedUrl,
  actions,
  headerAction,
  savedLabel,
}: {
  markdown: string;
  doc: ParsedDocument;
  requestedUrl: string;
  actions: ArticleActions;
  /** 복사 버튼 앞에 놓이는 버튼(저장 버튼). */
  headerAction?: React.ReactNode;
  /** 메타 줄 끝에 붙는 "○월 ○일 저장". */
  savedLabel?: string;
}) {
  const { promptId, customPrompt, copied, customRef } = actions;
  const header = buildHeader(doc.meta, requestedUrl);
  const siteLine = [header.site, header.domain]
    .filter((value, index, all): value is string => Boolean(value) && all.indexOf(value) === index)
    .join(" · ");
  const metaItems = [header.author, header.published, header.wordCount].filter(
    (value): value is string => Boolean(value),
  );

  return (
    // overflow-hidden이면 안쪽 sticky 바가 카드 밖 스크롤을 따라가지 못해 clip을 쓴다.
    <Card className="mt-7 gap-0 overflow-clip py-0">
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
            {headerAction}
            <Button
              variant="outline"
              size="sm"
              aria-label="복사하기"
              onClick={() => void actions.copyMarkdown(markdown)}
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
              <span className="max-sm:hidden">{copied ? "복사됨" : "복사"}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-label=".md 다운로드"
              onClick={() => actions.downloadMarkdown(markdown, doc)}
            >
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
          {savedLabel ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{savedLabel}</span>
            </>
          ) : null}
        </div>
      </header>

      <MarkdownView markdown={doc.body} />

      <div className="sticky bottom-0 z-5 grid gap-2 border-t bg-card/92 px-4 py-2.5 shadow-[0_-6px_16px_rgb(0_0_0/0.04)] backdrop-blur-sm sm:px-6">
        <ToggleGroup
          aria-label="LLM에 넘길 때 앞에 붙일 프롬프트"
          className="w-full flex-nowrap overflow-x-auto [scrollbar-width:none]"
          value={promptId ? [promptId] : []}
          onValueChange={(next) => actions.selectPrompt(next[0] ?? null)}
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
            onChange={(event) => actions.setCustomPrompt(event.target.value)}
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            className="max-sm:flex-1"
            onClick={() => void actions.openInLlm("ChatGPT", markdown)}
          >
            ChatGPT로 열기 ↗
          </Button>
          <Button
            size="sm"
            className="max-sm:flex-1"
            onClick={() => void actions.openInLlm("Claude", markdown)}
          >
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
