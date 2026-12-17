import type { Database } from "~/supa-client";

export type OpsAlertKind = Database["public"]["Enums"]["ops_alert_kind"];

// 운영 알림 종류 — kend app/features/ops/schema.ts와 같은 목록
export const OPS_ALERT_KIND_LABELS: Record<OpsAlertKind, string> = {
  refund_failed: "취소 환불 실패",
  return_refund_failed: "반품 환불 실패",
  void_failed: "결제 자동취소 실패",
  tracking_failed: "배송조회 중단",
};

// 돈만 빠지고 주문은 없는 상태 — 가장 먼저 처리해야 해서 빨강으로 강조
export const URGENT_OPS_ALERT_KINDS: OpsAlertKind[] = ["void_failed"];

export const OPS_ALERT_TABS = [
  { label: "미해결", value: "open" },
  { label: "해결됨", value: "resolved" },
  { label: "전체", value: "all" },
] as const;

export type OpsAlertTab = (typeof OPS_ALERT_TABS)[number]["value"];

export const isOpsAlertTab = (value: string | null): value is OpsAlertTab =>
  OPS_ALERT_TABS.some((tab) => tab.value === value);
