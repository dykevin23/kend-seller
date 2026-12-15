export const LEGAL_DOCUMENT_TYPES = [
  { value: "TERMS", label: "이용약관" },
  { value: "PRIVACY", label: "개인정보처리방침" },
  { value: "REFUND", label: "취소·환불 정책" },
  { value: "MARKETING", label: "마케팅 정보 수신 동의" },
] as const;

export type LegalDocumentType = (typeof LEGAL_DOCUMENT_TYPES)[number]["value"];

export const LEGAL_DOCUMENT_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  LEGAL_DOCUMENT_TYPES.map((type) => [type.value, type.label])
);

// 새 버전 시행 시 kend가 다음 로그인 때 재동의를 받는 문서
export const RECONSENT_TYPES: string[] = ["TERMS", "PRIVACY"];

// 법정 사전 공지 기간 (약관의 규제에 관한 법률·전자상거래 표준약관 기준)
export const NOTICE_DAYS_DEFAULT = 7;
export const NOTICE_DAYS_UNFAVORABLE = 30; // 회원에게 불리한 변경

export const isLegalDocumentType = (value: string | null): value is LegalDocumentType =>
  LEGAL_DOCUMENT_TYPES.some((type) => type.value === value);
