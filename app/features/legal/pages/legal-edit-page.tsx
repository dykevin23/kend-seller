import { useEffect, useRef, useState } from "react";
import { Link, redirect, useFetcher } from "react-router";
import Content from "~/common/components/content";
import Title from "~/common/components/title";
import Card from "~/common/components/card";
import { Button } from "~/common/components/ui/button";
import { Badge } from "~/common/components/ui/badge";
import { Input } from "~/common/components/ui/input";
import { Label } from "~/common/components/ui/label";
import { Textarea } from "~/common/components/ui/textarea";
import { useAlert } from "~/hooks/useAlert";
import { formatKstDate, formatNumber } from "~/common/utils/format";
import { toKstDateKey } from "~/common/utils/kst-date";
import { makeSSRClient } from "~/supa-client";
import type { Route } from "./+types/legal-edit-page";
import {
  LEGAL_DOCUMENT_TYPE_LABELS,
  NOTICE_DAYS_DEFAULT,
  NOTICE_DAYS_UNFAVORABLE,
  RECONSENT_TYPES,
} from "../constrants";
import { getLegalDocument } from "../queries";
import {
  deleteLegalDraft,
  publishLegalDraft,
  updateLegalDraft,
  type LegalDraftInput,
} from "../mutations";
import { LegalContentPreview } from "../components/legal-content-preview";

export const loader = async ({ request, params }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const document = await getLegalDocument(client, params.documentId);
  if (!document) throw new Response("문서를 찾을 수 없습니다.", { status: 404 });
  return { document };
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const action = async ({ request, params }: Route.ActionArgs) => {
  const { client, headers } = makeSSRClient(request);
  const formData = await request.formData();
  const intent = formData.get("intent");
  const documentId = params.documentId;

  if (intent === "delete") {
    const document = await getLegalDocument(client, documentId);
    try {
      await deleteLegalDraft(client, documentId);
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
    return redirect(`/system/legal?type=${document?.type ?? "TERMS"}`, { headers });
  }

  const input: LegalDraftInput = {
    title: String(formData.get("title") ?? ""),
    summary: String(formData.get("summary") ?? ""),
    content: String(formData.get("content") ?? ""),
    effectiveDate: String(formData.get("effectiveDate") ?? ""),
  };
  if (!input.title.trim()) return { success: false, error: "제목을 입력해주세요." };
  if (!DATE_PATTERN.test(input.effectiveDate)) {
    return { success: false, error: "시행일을 선택해주세요." };
  }

  try {
    if (intent === "publish") {
      if (!input.content.trim()) return { success: false, error: "본문을 입력해주세요." };
      if (!input.summary.trim()) {
        return { success: false, error: "공개 전에 개정 요약을 입력해주세요." };
      }
      await publishLegalDraft(client, documentId, input);
      return { success: true, message: "공개했습니다. 시행일부터 적용됩니다." };
    }
    await updateLegalDraft(client, documentId, input);
    return { success: true, message: "저장했습니다." };
  } catch (error) {
    return { success: false, error: (error as Error).message || "처리에 실패했습니다." };
  }
};

// 오늘(KST) → 시행일까지 남은 일수
const daysUntil = (effectiveDate: string) => {
  const today = new Date(`${toKstDateKey(new Date())}T00:00:00Z`).getTime();
  const target = new Date(`${effectiveDate}T00:00:00Z`).getTime();
  return Math.round((target - today) / 86_400_000);
};

const noticeWarning = (effectiveDate: string): { level: "danger" | "warn"; text: string } | null => {
  if (!DATE_PATTERN.test(effectiveDate)) return null;
  const days = daysUntil(effectiveDate);
  if (days <= 0) {
    return {
      level: "danger",
      text: `시행일이 오늘이거나 지난 날짜라 공개 즉시 시행됩니다. 법정 공지 기간(시행 ${NOTICE_DAYS_DEFAULT}일 전)을 지키지 못합니다.`,
    };
  }
  if (days < NOTICE_DAYS_DEFAULT) {
    return {
      level: "danger",
      text: `시행일까지 ${days}일 남았습니다. 법정 공지 기간(시행 ${NOTICE_DAYS_DEFAULT}일 전)보다 짧습니다.`,
    };
  }
  if (days < NOTICE_DAYS_UNFAVORABLE) {
    return {
      level: "warn",
      text: `시행일까지 ${days}일 남았습니다. 회원에게 불리한 변경이 있다면 시행 ${NOTICE_DAYS_UNFAVORABLE}일 전에 공개해야 합니다.`,
    };
  }
  return null;
};

export default function LegalEditPage({ loaderData }: Route.ComponentProps) {
  const { document } = loaderData;
  const isDraft = !document.published_at;
  const typeLabel = LEGAL_DOCUMENT_TYPE_LABELS[document.type] ?? document.type;

  const [title, setTitle] = useState(document.title);
  const [summary, setSummary] = useState(document.summary ?? "");
  const [content, setContent] = useState(document.content);
  const [effectiveDate, setEffectiveDate] = useState(toKstDateKey(document.effective_at));

  const fetcher = useFetcher<typeof action>();
  const { confirm, notice } = useAlert();
  const wasSubmittingRef = useRef(false);
  const isBusy = fetcher.state !== "idle";

  // 저장·공개 결과 안내 (삭제는 목록으로 이동)
  useEffect(() => {
    if (fetcher.state !== "idle") {
      wasSubmittingRef.current = true;
      return;
    }
    if (!wasSubmittingRef.current || !fetcher.data) return;
    wasSubmittingRef.current = false;
    const data = fetcher.data as { success: boolean; error?: string; message?: string };
    notice(data.success ? (data.message ?? "처리했습니다.") : (data.error ?? "처리에 실패했습니다."), {
      title: data.success ? "완료" : "실패",
    });
  }, [fetcher.state, fetcher.data]);

  const submit = (intent: "save" | "publish") =>
    fetcher.submit({ intent, title, summary, content, effectiveDate }, { method: "post" });

  const warning = isDraft ? noticeWarning(effectiveDate) : null;

  const handlePublish = () => {
    const messages = [
      `${typeLabel} v${document.version}을(를) 시행일 ${effectiveDate}로 공개합니다.`,
      warning?.text,
      RECONSENT_TYPES.includes(document.type)
        ? "시행되면 회원은 다음 로그인 때 다시 동의해야 합니다."
        : null,
      "공개 후에는 수정·삭제할 수 없습니다. 계속하시겠습니까?",
    ].filter(Boolean);

    confirm({
      title: warning?.level === "danger" ? "⚠️ 공지 기간 부족 — 공개" : "약관 공개",
      message: messages.join(" "),
      primaryButton: { label: "공개", onClick: () => submit("publish") },
      secondaryButton: { label: "취소", onClick: () => {} },
    });
  };

  const handleDelete = () => {
    confirm({
      title: "작성 중 버전 삭제",
      message: `작성 중인 v${document.version}을(를) 삭제하시겠습니까?`,
      primaryButton: {
        label: "삭제",
        onClick: () => fetcher.submit({ intent: "delete" }, { method: "post" }),
      },
      secondaryButton: { label: "취소", onClick: () => {} },
    });
  };

  return (
    <Content>
      <div className="flex items-center justify-between">
        <Title title={`${typeLabel} v${document.version}`} />
        <Button variant="outline" size="sm" asChild>
          <Link to={`/system/legal?type=${document.type}`}>목록으로</Link>
        </Button>
      </div>

      {!isDraft && (
        <Card className="mb-4 flex flex-row flex-wrap items-center gap-x-6 gap-y-2 space-y-0 text-sm">
          <Badge variant={document.status === "CURRENT" ? "success" : document.status === "SCHEDULED" ? "default" : "neutral"}>
            {document.status === "CURRENT" ? "시행 중" : document.status === "SCHEDULED" ? "시행 예정" : "이전 버전"}
          </Badge>
          <span>시행일 {formatKstDate(document.effective_at)}</span>
          <span>공개일 {formatKstDate(document.published_at!)}</span>
          <span>동의 {formatNumber(document.consent_count)}명</span>
          <span className="text-muted-foreground">공개된 버전은 수정할 수 없습니다. 고치려면 다음 버전을 작성하세요.</span>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">제목</Label>
            <Input id="title" value={title} disabled={!isDraft} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="effectiveDate">시행일</Label>
            <Input
              id="effectiveDate"
              type="date"
              className="w-48"
              value={effectiveDate}
              disabled={!isDraft}
              onChange={(e) => setEffectiveDate(e.target.value)}
            />
            {warning && (
              <p
                className={
                  warning.level === "danger"
                    ? "rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive"
                    : "rounded-md bg-warning-background px-3 py-2 text-xs text-warning"
                }
              >
                {warning.text}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="summary">개정 요약</Label>
            <Textarea
              id="summary"
              rows={2}
              value={summary}
              disabled={!isDraft}
              placeholder="예: 제5조(회원 탈퇴) 처리 기간 변경, 제12조 신설"
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="content">본문</Label>
            <p className="text-xs text-muted-foreground">
              "# 제목" = 장, "## 제목" = 조, 나머지는 본문(빈 줄로 단락 구분)
            </p>
            <Textarea
              id="content"
              rows={28}
              className="font-mono text-xs"
              value={content}
              disabled={!isDraft}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>

          {isDraft && (
            <div className="flex justify-between gap-2">
              <Button type="button" variant="ghost" size="sm" disabled={isBusy} onClick={handleDelete}>
                삭제
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={() => submit("save")}>
                  저장
                </Button>
                <Button type="button" size="sm" disabled={isBusy} onClick={handlePublish}>
                  공개
                </Button>
              </div>
            </div>
          )}
        </Card>

        <Card className="xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:self-start xl:overflow-y-auto">
          <p className="mb-3 text-xs font-medium text-muted-foreground">미리보기 (회원 화면 기준)</p>
          <LegalContentPreview
            title={title}
            version={document.version}
            effectiveDate={effectiveDate}
            content={content}
          />
        </Card>
      </div>
    </Content>
  );
}
