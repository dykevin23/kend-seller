import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";

export const setSellerHashtags = async (
  client: SupabaseClient<Database>,
  sellerId: string,
  hashtagIds: string[]
) => {
  const { error: deleteError } = await client
    .from("seller_hashtags")
    .delete()
    .eq("seller_id", sellerId);
  if (deleteError) throw deleteError;

  if (hashtagIds.length > 0) {
    const rows = hashtagIds.map((hashtagId) => ({
      seller_id: sellerId,
      hashtag_id: hashtagId,
    }));
    const { error: insertError } = await client
      .from("seller_hashtags")
      .insert(rows);
    if (insertError) throw insertError;
  }
};

export const createSellerBanner = async (
  client: SupabaseClient<Database>,
  data: {
    seller_id: string;
    title: string;
    image_url: string;
    display_order: number;
  }
) => {
  const { data: result, error } = await client
    .from("seller_banners")
    .insert(data)
    .select("id")
    .single();
  if (error) throw error;
  return result;
};

export const updateSellerBanner = async (
  client: SupabaseClient<Database>,
  bannerId: string,
  data: {
    display_order?: number;
    is_active?: boolean;
  }
) => {
  const { error } = await client
    .from("seller_banners")
    .update(data)
    .eq("id", bannerId);
  if (error) throw error;
};

export const swapBannerOrder = async (
  client: SupabaseClient<Database>,
  bannerIdA: string,
  orderA: number,
  bannerIdB: string,
  orderB: number
) => {
  const { error: errorA } = await client
    .from("seller_banners")
    .update({ display_order: orderB })
    .eq("id", bannerIdA);
  if (errorA) throw errorA;

  const { error: errorB } = await client
    .from("seller_banners")
    .update({ display_order: orderA })
    .eq("id", bannerIdB);
  if (errorB) throw errorB;
};

export const deleteSellerBannerRecord = async (
  client: SupabaseClient<Database>,
  bannerId: string
) => {
  const { error } = await client
    .from("seller_banners")
    .delete()
    .eq("id", bannerId);
  if (error) throw error;
};

// 고객 문의 연락처 + 통신판매업 신고 정보(전자상거래법 제20조, kend 상품 상세 "판매자 정보"에 노출)
export type SellerCsInfo = {
  csPhone: string;
  csEmail: string;
  mailOrderSalesNumber?: string;
  mailOrderSalesExempt: boolean;
};

// 면제면 신고번호는 저장하지 않는다(면제/번호가 동시에 들어가 kend 표시가 모호해지는 것 방지)
const toCsInfoColumns = ({
  csPhone,
  csEmail,
  mailOrderSalesNumber,
  mailOrderSalesExempt,
}: SellerCsInfo) => ({
  cs_phone: csPhone,
  cs_email: csEmail,
  mail_order_sales_number: mailOrderSalesExempt
    ? null
    : mailOrderSalesNumber || null,
  mail_order_sales_exempt: mailOrderSalesExempt,
});

// seller_code는 DB Trigger에서 자동 생성됨
// status 생략 시 DB 기본값(PENDING) — 관리자 대리 등록은 "APPROVED"로 넣어 바로 승인한다
// (RLS: 관리자는 다른 사용자 명의로 admin_sellers·admin_seller_members insert 가능)
export const createSellerInformation = async (
  client: SupabaseClient<Database>,
  {
    bizrNo,
    companyName,
    representativeName,
    zoneCode,
    address,
    addressDetail,
    business,
    domain,
    bankName,
    accountNumber,
    accountHolderName,
    csPhone,
    csEmail,
    mailOrderSalesNumber,
    mailOrderSalesExempt,
    userId,
    status,
  }: {
    bizrNo: string;
    companyName: string;
    representativeName: string;
    zoneCode: string;
    address: string;
    addressDetail: string;
    business: string;
    domain: string;
    bankName: string;
    accountNumber: string;
    accountHolderName: string;
  } & SellerCsInfo & { userId: string; status?: "APPROVED" }
) => {
  const { data: sellerData, error: sellerError } = await client
    .from("admin_sellers")
    .insert({
      bizr_no: bizrNo,
      name: companyName,
      representative_name: representativeName,
      zone_code: zoneCode,
      address: address,
      address_detail: addressDetail,
      business: business,
      domain_id: domain,
      bank_name: bankName,
      account_number: accountNumber,
      account_holder_name: accountHolderName,
      ...toCsInfoColumns({
        csPhone,
        csEmail,
        mailOrderSalesNumber,
        mailOrderSalesExempt,
      }),
      ...(status ? { status } : {}),
    })
    .select("id, seller_code")
    .single();

  if (sellerError) throw sellerError;
  const { error: memberError } = await client
    .from("admin_seller_members")
    .insert({
      seller_id: sellerData.id,
      user_id: userId,
    });

  if (memberError) {
    // 연결 실패 시 주인 없는 판매자 행이 남지 않게 정리 — 판매자 본인은 delete 권한이 없어
    // 실패할 수 있으나(관리자만 가능) 원래 오류를 그대로 던지는 게 우선
    await client.from("admin_sellers").delete().eq("id", sellerData.id);
    throw memberError;
  }
  return sellerData;
};

// 반려 후 재제출: 정보 갱신 + 상태를 PENDING으로 리셋
export const updateSellerInformation = async (
  client: SupabaseClient<Database>,
  sellerId: string,
  {
    bizrNo,
    companyName,
    representativeName,
    zoneCode,
    address,
    addressDetail,
    business,
    domain,
    bankName,
    accountNumber,
    accountHolderName,
    csPhone,
    csEmail,
    mailOrderSalesNumber,
    mailOrderSalesExempt,
  }: {
    bizrNo: string;
    companyName: string;
    representativeName: string;
    zoneCode: string;
    address: string;
    addressDetail: string;
    business: string;
    domain: string;
    bankName: string;
    accountNumber: string;
    accountHolderName: string;
  } & SellerCsInfo
) => {
  const { error } = await client
    .from("admin_sellers")
    .update({
      bizr_no: bizrNo,
      name: companyName,
      representative_name: representativeName,
      zone_code: zoneCode,
      address: address,
      address_detail: addressDetail,
      business: business,
      domain_id: domain,
      bank_name: bankName,
      account_number: accountNumber,
      account_holder_name: accountHolderName,
      ...toCsInfoColumns({
        csPhone,
        csEmail,
        mailOrderSalesNumber,
        mailOrderSalesExempt,
      }),
      status: "PENDING",
      rejection_reason: null,
    })
    .eq("id", sellerId);

  if (error) throw error;
};

// 승인 완료 판매자의 고객 문의 정보만 수정 — 승인 상태는 유지(재심사 대상 아님)
export const updateSellerCsInfo = async (
  client: SupabaseClient<Database>,
  sellerId: string,
  info: SellerCsInfo
) => {
  const { error } = await client
    .from("admin_sellers")
    .update({ ...toCsInfoColumns(info), updated_at: new Date().toISOString() })
    .eq("id", sellerId);

  if (error) throw error;
};

export const approveSeller = async (
  client: SupabaseClient<Database>,
  sellerId: string
) => {
  const { error } = await client
    .from("admin_sellers")
    .update({ status: "APPROVED", rejection_reason: null })
    .eq("id", sellerId);

  if (error) throw error;
};

export const rejectSeller = async (
  client: SupabaseClient<Database>,
  sellerId: string,
  reason: string
) => {
  const { error } = await client
    .from("admin_sellers")
    .update({ status: "REJECTED", rejection_reason: reason })
    .eq("id", sellerId);

  if (error) throw error;
};
