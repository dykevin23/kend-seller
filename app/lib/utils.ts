import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// 문의·리뷰 작성자 표시 — 탈퇴 회원은 user_id가 NULL로 남는다(거래기록 보관)
export function writerDisplayName(
  userId: string | null | undefined,
  nickname: string | null | undefined
): string {
  if (!userId) return "탈퇴한 회원";
  return nickname ?? "-";
}
