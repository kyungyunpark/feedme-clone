"use client";

import { AlertCircleIcon, FileTextIcon, LinkIcon, XIcon } from "lucide-react";
import { useRef, useState } from "react";

import { ArticleCard, useArticleActions } from "@/components/article-card";
import { SaveButton } from "@/components/save-button";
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
import { buildApiUrl, normalizeUrl, parseDocument, type ParsedDocument } from "@/lib/convert";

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
  const actions = useArticleActions();

  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<AbortController | null>(null);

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
    actions.resetPrompt();
    inputRef.current?.focus();
  }

  const loading = view.status === "loading";

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-7 pb-12 sm:px-6">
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
        <ArticleCard
          markdown={view.markdown}
          doc={view.doc}
          requestedUrl={requestedUrl}
          actions={actions}
          headerAction={
            <SaveButton
              // URL이 바뀌면 저장 여부를 새로 확인한다.
              key={requestedUrl}
              url={requestedUrl}
              markdown={view.markdown}
              doc={view.doc}
            />
          }
        />
      ) : null}
    </div>
  );
}
