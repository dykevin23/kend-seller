import type { SupabaseClient } from "@supabase/supabase-js";
import { writerDisplayName } from "~/lib/utils";
import type { Database } from "~/supa-client";

// reviews.product_id -> products.seller_id 체인으로 본인 상품 리뷰만 필터링.
// 한 상품에 같은 사용자의 리뷰가 여러 개 있을 수 있음 — 리뷰 단위가
// "상품당 1개"가 아니라 "구매확정 건(delivery_item)당 1개"이기 때문(재구매 시 재작성 가능)

export interface ReviewListItem {
  id: string;
  rating: number;
  content: string;
  created_at: string;
  edited_at: string | null;
  hidden_at: string | null;
  hidden_reason: string | null;
  product_code: string;
  product_name: string;
  reviewer_nickname: string;
  seller_reply: string | null;
  seller_replied_at: string | null;
  images: string[];
}

export const getSellerReviews = async (
  client: SupabaseClient<Database>,
  sellerId: string,
  {
    rating,
    answered,
    periodStart,
    periodEnd,
  }: {
    rating?: string;
    answered?: string;
    periodStart?: string;
    periodEnd?: string;
  } = {}
): Promise<ReviewListItem[]> => {
  let query = client
    .from("reviews")
    .select(
      `
      id, user_id, rating, content, created_at, edited_at, hidden_at, hidden_reason, seller_reply, seller_replied_at,
      products!inner ( product_code, name, seller_id ),
      profiles ( nickname ),
      review_images ( url )
    `
    )
    .eq("products.seller_id", sellerId)
    .order("created_at", { ascending: false });

  if (rating && rating !== "ALL") {
    query = query.eq("rating", Number(rating));
  }
  if (answered === "answered") {
    query = query.not("seller_replied_at", "is", null);
  } else if (answered === "unanswered") {
    query = query.is("seller_replied_at", null);
  }
  if (periodStart) {
    query = query.gte("created_at", periodStart);
  }
  if (periodEnd) {
    const exclusiveEnd = new Date(periodEnd);
    exclusiveEnd.setDate(exclusiveEnd.getDate() + 1);
    query = query.lt("created_at", exclusiveEnd.toISOString());
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((item: any) => ({
    id: item.id,
    rating: item.rating,
    content: item.content,
    created_at: item.created_at,
    edited_at: item.edited_at ?? null,
    hidden_at: item.hidden_at ?? null,
    hidden_reason: item.hidden_reason ?? null,
    product_code: item.products?.product_code ?? "-",
    product_name: item.products?.name ?? "-",
    reviewer_nickname: writerDisplayName(item.user_id, item.profiles?.nickname),
    seller_reply: item.seller_reply,
    seller_replied_at: item.seller_replied_at,
    images: (item.review_images ?? []).map((image: any) => image.url),
  }));
};

export interface ReviewStats {
  totalCount: number;
  averageRating: number;
  unansweredCount: number;
  ratingCounts: Record<1 | 2 | 3 | 4 | 5, number>;
}

// 상단 요약 카드용 — 현재 필터와 무관하게 항상 전체 기준으로 집계한다
export const getSellerReviewStats = async (
  client: SupabaseClient<Database>,
  sellerId: string
): Promise<ReviewStats> => {
  const { data, error } = await client
    .from("reviews")
    .select("rating, seller_replied_at, products!inner ( seller_id )")
    .eq("products.seller_id", sellerId);

  if (error) throw error;

  const rows = data || [];
  const totalCount = rows.length;
  const ratingCounts: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  let ratingSum = 0;
  let unansweredCount = 0;

  for (const row of rows) {
    const rating = row.rating as 1 | 2 | 3 | 4 | 5;
    ratingCounts[rating] = (ratingCounts[rating] ?? 0) + 1;
    ratingSum += row.rating;
    if (!row.seller_replied_at) unansweredCount += 1;
  }

  return {
    totalCount,
    averageRating: totalCount > 0 ? ratingSum / totalCount : 0,
    unansweredCount,
    ratingCounts,
  };
};

// ─────────────────────────────────────────────
// 리뷰 신고 관리 (administrator 전용)
// ─────────────────────────────────────────────

// 사이드바·대시보드 배지 — 대기(PENDING) 신고가 걸린 리뷰 수(리뷰 단위로 처리하므로)
export const getPendingReviewReportCount = async (
  client: SupabaseClient
): Promise<number> => {
  const { data, error } = await client
    .from("review_reports")
    .select("review_id")
    .eq("status", "PENDING");
  if (error) throw error;
  return new Set((data ?? []).map((row: { review_id: string }) => row.review_id)).size;
};

export interface AdminReviewSummary {
  id: string;
  rating: number;
  content: string;
  created_at: string;
  edited_at: string | null;
  hidden_at: string | null;
  hidden_reason: string | null;
  reviewer_nickname: string;
  product_code: string;
  product_name: string;
  images: string[];
}

export interface ReportedReview extends AdminReviewSummary {
  report_count: number;
  reason_counts: Record<string, number>;
  latest_reported_at: string;
  details: string[]; // 신고자가 적은 상세 내용(있는 것만)
}

const ADMIN_REVIEW_COLUMNS = `
  id, user_id, rating, content, created_at, edited_at, hidden_at, hidden_reason,
  products ( product_code, name ),
  profiles ( nickname ),
  review_images ( url )
`;

const toAdminReviewSummary = (review: any): AdminReviewSummary => ({
  id: review.id,
  rating: review.rating,
  content: review.content,
  created_at: review.created_at,
  edited_at: review.edited_at ?? null,
  hidden_at: review.hidden_at ?? null,
  hidden_reason: review.hidden_reason ?? null,
  reviewer_nickname: writerDisplayName(review.user_id, review.profiles?.nickname),
  product_code: review.products?.product_code ?? "-",
  product_name: review.products?.name ?? "-",
  images: (review.review_images ?? []).map((image: any) => image.url),
});

// 대기 신고를 리뷰 단위로 묶어서 반환 — 최근 신고 순
export const getPendingReportedReviews = async (
  client: SupabaseClient
): Promise<ReportedReview[]> => {
  const { data, error } = await client
    .from("review_reports")
    .select(
      `
      reason, detail, created_at,
      reviews!inner ( ${ADMIN_REVIEW_COLUMNS} )
    `
    )
    .eq("status", "PENDING")
    .order("created_at", { ascending: false });
  if (error) throw error;

  const grouped = new Map<string, ReportedReview>();
  for (const report of (data ?? []) as any[]) {
    const review = report.reviews;
    if (!review) continue;
    let entry = grouped.get(review.id);
    if (!entry) {
      entry = {
        ...toAdminReviewSummary(review),
        report_count: 0,
        reason_counts: {},
        latest_reported_at: report.created_at, // 최신순 정렬이라 첫 건이 최근
        details: [],
      };
      grouped.set(review.id, entry);
    }
    entry.report_count += 1;
    entry.reason_counts[report.reason] = (entry.reason_counts[report.reason] ?? 0) + 1;
    if (report.detail?.trim()) entry.details.push(report.detail.trim());
  }
  return Array.from(grouped.values());
};

// 숨김 처리된 리뷰 (잘못 숨긴 건 되돌리기용) — 최근 숨김 순
export const getHiddenReviews = async (
  client: SupabaseClient
): Promise<AdminReviewSummary[]> => {
  const { data, error } = await client
    .from("reviews")
    .select(ADMIN_REVIEW_COLUMNS)
    .not("hidden_at", "is", null)
    .order("hidden_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map(toAdminReviewSummary);
};
