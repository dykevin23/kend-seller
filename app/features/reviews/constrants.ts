// review_reports.reason 라벨 (kend 구매자 신고 화면과 동일 의미)
export const REVIEW_REPORT_REASON_LABELS: Record<string, string> = {
  SPAM: "광고·스팸",
  ABUSIVE: "욕설·비방",
  SEXUAL: "음란·선정성",
  PERSONAL_INFO: "개인정보 노출",
  IRRELEVANT: "상품과 무관",
  OTHER: "기타",
};

// 관리자 숨김 사유 선택지 — 선택한 라벨 그대로 reviews.hidden_reason에 저장되어
// 작성자 알림·판매자 화면에 노출된다
export const REVIEW_HIDE_REASON_OTHER = "기타(직접 입력)";
export const REVIEW_HIDE_REASONS = [
  "광고·스팸",
  "욕설·비방",
  "음란·선정성",
  "개인정보 노출",
  "상품과 무관한 내용",
  REVIEW_HIDE_REASON_OTHER,
] as const;
