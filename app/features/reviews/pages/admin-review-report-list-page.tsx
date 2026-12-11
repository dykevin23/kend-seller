import { useEffect, useRef, useState } from "react";
import { useFetcher, useSearchParams } from "react-router";
import Content from "~/common/components/content";
import Title from "~/common/components/title";
import Card from "~/common/components/card";
import { Button } from "~/common/components/ui/button";
import { Badge } from "~/common/components/ui/badge";
import { Label } from "~/common/components/ui/label";
import { Textarea } from "~/common/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "~/common/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/common/components/ui/dialog";
import { useAlert } from "~/hooks/useAlert";
import { formatKstDate } from "~/common/utils/format";
import { makeSSRClient } from "~/supa-client";
import type { Route } from "./+types/admin-review-report-list-page";
import {
  getHiddenReviews,
  getPendingReportedReviews,
  type AdminReviewSummary,
  type ReportedReview,
} from "../queries";
import { setReviewHidden } from "../mutations";
import { StarRow } from "../components/star-row";
import {
  REVIEW_HIDE_REASONS,
  REVIEW_HIDE_REASON_OTHER,
  REVIEW_REPORT_REASON_LABELS,
} from "../constrants";

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const tab = new URL(request.url).searchParams.get("tab") === "hidden" ? "hidden" : "pending";

  if (tab === "hidden") {
    return { tab, reportedReviews: [], hiddenReviews: await getHiddenReviews(client) };
  }
  return { tab, reportedReviews: await getPendingReportedReviews(client), hiddenReviews: [] };
};

export const action = async ({ request }: Route.ActionArgs) => {
  const { client } = makeSSRClient(request);
  const formData = await request.formData();
  const intent = formData.get("intent");
  const reviewId = formData.get("reviewId") as string;

  if (!reviewId) return { success: false, error: "리뷰를 찾을 수 없습니다." };

  if (intent === "hide") {
    const result = await setReviewHidden(client, {
      reviewId,
      hidden: true,
      reason: formData.get("reason") as string,
    });
    return { ...result, message: "리뷰를 숨겼습니다. 작성자에게 알림이 발송됩니다." };
  }
  if (intent === "unhide") {
    const result = await setReviewHidden(client, { reviewId, hidden: false });
    return { ...result, message: "문제없음으로 처리했습니다. 리뷰가 다시 노출됩니다." };
  }
  return { success: false, error: "알 수 없는 요청입니다." };
};

const TABS = [
  { label: "처리 대기", value: "pending" },
  { label: "숨김 리뷰", value: "hidden" },
] as const;

export default function AdminReviewReportListPage({ loaderData }: Route.ComponentProps) {
  const { tab, reportedReviews, hiddenReviews } = loaderData;
  const [, setSearchParams] = useSearchParams();

  return (
    <Content>
      <Title title="리뷰 신고 관리" />
      <p className="-mt-4 mb-4 text-sm text-muted-foreground">
        서로 다른 회원 3명이 신고하면 리뷰가 자동으로 숨겨지며, 운영자 확인 후 숨김 유지 또는 해제합니다.
      </p>

      <div className="mb-4 flex gap-2">
        {TABS.map((item) => (
          <Button
            key={item.value}
            type="button"
            size="sm"
            variant={tab === item.value ? "default" : "outline"}
            onClick={() => setSearchParams(item.value === "pending" ? {} : { tab: item.value })}
          >
            {item.label}
            {item.value === "pending" && tab === "pending" && ` ${reportedReviews.length}`}
          </Button>
        ))}
      </div>

      {tab === "pending" ? (
        reportedReviews.length === 0 ? (
          <Card>
            <p className="text-sm text-muted-foreground">처리할 신고가 없습니다.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {reportedReviews.map((review) => (
              <ReportedReviewCard key={review.id} review={review} />
            ))}
          </div>
        )
      ) : hiddenReviews.length === 0 ? (
        <Card>
          <p className="text-sm text-muted-foreground">숨김 처리된 리뷰가 없습니다.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {hiddenReviews.map((review) => (
            <HiddenReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}
    </Content>
  );
}

// 처리 결과 팝업 — fetcher 제출 후 응답이 오면 한 번만 띄운다
function useActionResultNotice(fetcher: ReturnType<typeof useFetcher>) {
  const { notice } = useAlert();
  const wasSubmittingRef = useRef(false);

  useEffect(() => {
    if (fetcher.state !== "idle") {
      wasSubmittingRef.current = true;
      return;
    }
    if (!wasSubmittingRef.current || !fetcher.data) return;
    wasSubmittingRef.current = false;
    const data = fetcher.data as { success: boolean; error?: string; message?: string };
    if (data.success) {
      notice(data.message ?? "처리했습니다.", { title: "처리 완료" });
    } else {
      notice(data.error ?? "처리에 실패했습니다.", { title: "처리 실패" });
    }
  }, [fetcher.state, fetcher.data]);
}

function ReviewBody({ review }: { review: AdminReviewSummary }) {
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium">{review.reviewer_nickname}</span>
            <span className="text-xs text-muted-foreground">
              {formatKstDate(review.created_at)}
              {review.edited_at && ` · 수정됨 ${formatKstDate(review.edited_at)}`}
            </span>
          </div>
          <StarRow rating={review.rating} />
        </div>
        <span className="text-xs text-muted-foreground">
          {review.product_name} ({review.product_code})
        </span>
      </div>

      <p className="mt-2 whitespace-pre-wrap text-sm">{review.content}</p>

      {review.images.length > 0 && (
        <div className="mt-2 flex gap-2">
          {review.images.map((url, index) => (
            <a key={index} href={url} target="_blank" rel="noreferrer">
              <img
                src={url}
                alt={`리뷰 이미지 ${index + 1}`}
                className="h-16 w-16 rounded-md object-cover"
              />
            </a>
          ))}
        </div>
      )}

      {review.hidden_at && (
        <p className="mt-3 rounded-md bg-warning-background px-3 py-2 text-xs text-warning">
          숨김 처리됨 ({formatKstDate(review.hidden_at)}) — {review.hidden_reason ?? "사유 없음"}
        </p>
      )}
    </>
  );
}

function ReportedReviewCard({ review }: { review: ReportedReview }) {
  const fetcher = useFetcher();
  const { confirm } = useAlert();
  const [hideDialogOpen, setHideDialogOpen] = useState(false);
  useActionResultNotice(fetcher);

  const isHidden = !!review.hidden_at;
  const isBusy = fetcher.state !== "idle";

  const handleDismiss = () => {
    confirm({
      title: "문제없음 처리",
      message: isHidden
        ? "숨김을 해제하고 대기 중인 신고를 모두 기각합니다. 계속하시겠습니까?"
        : "대기 중인 신고를 모두 기각합니다. 계속하시겠습니까?",
      primaryButton: {
        label: "문제없음",
        onClick: () =>
          fetcher.submit({ intent: "unhide", reviewId: review.id }, { method: "post" }),
      },
      secondaryButton: { label: "취소", onClick: () => {} },
    });
  };

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2 border-b pb-3">
        <Badge variant="danger">신고 {review.report_count}건</Badge>
        {Object.entries(review.reason_counts)
          .sort((a, b) => b[1] - a[1])
          .map(([reason, count]) => (
            <Badge key={reason} variant="neutral">
              {REVIEW_REPORT_REASON_LABELS[reason] ?? reason} {count}
            </Badge>
          ))}
        <span className="ml-auto text-xs text-muted-foreground">
          최근 신고 {formatKstDate(review.latest_reported_at)}
        </span>
      </div>

      <ReviewBody review={review} />

      {review.details.length > 0 && (
        <div className="mt-3 rounded-md bg-muted/30 p-3">
          <p className="mb-1 text-xs font-medium text-muted-foreground">신고 내용</p>
          <ul className="list-disc space-y-0.5 pl-4 text-sm">
            {review.details.map((detail, index) => (
              <li key={index} className="whitespace-pre-wrap">
                {detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" size="sm" variant="outline" disabled={isBusy} onClick={handleDismiss}>
          {isHidden ? "문제없음(숨김 해제)" : "문제없음"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={isBusy}
          onClick={() => setHideDialogOpen(true)}
        >
          {isHidden ? "숨김 유지" : "숨기기"}
        </Button>
      </div>

      <HideReasonDialog
        open={hideDialogOpen}
        onOpenChange={setHideDialogOpen}
        isKeep={isHidden}
        onConfirm={(reason) =>
          fetcher.submit({ intent: "hide", reviewId: review.id, reason }, { method: "post" })
        }
      />
    </Card>
  );
}

function HiddenReviewCard({ review }: { review: AdminReviewSummary }) {
  const fetcher = useFetcher();
  const { confirm } = useAlert();
  useActionResultNotice(fetcher);

  const handleUnhide = () => {
    confirm({
      title: "숨김 해제",
      message: "이 리뷰를 다시 노출하시겠습니까?",
      primaryButton: {
        label: "숨김 해제",
        onClick: () =>
          fetcher.submit({ intent: "unhide", reviewId: review.id }, { method: "post" }),
      },
      secondaryButton: { label: "취소", onClick: () => {} },
    });
  };

  return (
    <Card>
      <ReviewBody review={review} />
      <div className="mt-3 flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={fetcher.state !== "idle"}
          onClick={handleUnhide}
        >
          숨김 해제
        </Button>
      </div>
    </Card>
  );
}

const MAX_REASON_LENGTH = 200;

// 숨김 사유 — 작성자 알림·판매자 리뷰관리 화면에 그대로 노출된다
function HideReasonDialog({
  open,
  onOpenChange,
  isKeep,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isKeep: boolean;
  onConfirm: (reason: string) => void;
}) {
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    if (!open) {
      setSelected("");
      setDetail("");
    }
  }, [open]);

  const isOther = selected === REVIEW_HIDE_REASON_OTHER;
  const reason = isOther ? detail.trim() : selected;

  const handleSubmit = () => {
    if (!reason) return;
    onConfirm(reason);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isKeep ? "숨김 유지" : "리뷰 숨기기"}</DialogTitle>
          <DialogDescription>
            숨김 사유를 선택해주세요. 사유는 작성자 알림과 판매자 화면에 표시되며, 대기 중인 신고는 모두 숨김 처리로 정리됩니다.
          </DialogDescription>
        </DialogHeader>

        <RadioGroup value={selected} onValueChange={setSelected} className="gap-3">
          {REVIEW_HIDE_REASONS.map((label) => (
            <div key={label} className="flex items-center gap-2">
              <RadioGroupItem value={label} id={`hide-reason-${label}`} />
              <Label htmlFor={`hide-reason-${label}`} className="font-normal">
                {label}
              </Label>
            </div>
          ))}
        </RadioGroup>

        {isOther && (
          <Textarea
            value={detail}
            onChange={(event) => setDetail(event.target.value.slice(0, MAX_REASON_LENGTH))}
            placeholder="숨김 사유를 입력하세요"
            rows={3}
          />
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            닫기
          </Button>
          <Button type="button" variant="destructive" disabled={!reason} onClick={handleSubmit}>
            {isKeep ? "숨김 유지" : "숨기기"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
