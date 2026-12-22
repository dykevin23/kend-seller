import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import { getSellerLogoUrl } from "./storage";

/**
 * 대시보드 "판매 시작 체크리스트" 데이터 — 승인된 판매자가 첫 상품을 구매자에게 노출하기까지.
 * 필수 단계가 모두 끝나면(노출 상품 1개 이상) 카드는 사라진다. 로고는 권장 항목이라 막지 않는다.
 */
export type OnboardingStep = {
  key: string;
  label: string;
  description: string;
  done: boolean;
  to: string;
  optional?: boolean;
};

export const getSellerOnboarding = async (
  client: SupabaseClient<Database>,
  seller: { id: string; seller_code: string }
) => {
  const [addresses, productCount, saleProductCount, visibleProducts, hasLogo] =
    await Promise.all([
      client
        .from("admin_seller_address")
        .select("address_type")
        .eq("seller_id", seller.id)
        .then(({ data }) => data ?? []),
      client
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", seller.id)
        .then(({ count }) => count ?? 0),
      client
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("seller_id", seller.id)
        .eq("status", "SALE")
        .then(({ count }) => count ?? 0),
      // 노출 조건(exposure.ts)과 같은 기준: 판매중 상품 + 판매중·재고>0 옵션
      client
        .from("products")
        .select("id, product_stock_keepings!inner(id)")
        .eq("seller_id", seller.id)
        .eq("status", "SALE")
        .eq("product_stock_keepings.status", "SALE")
        .gt("product_stock_keepings.stock", 0)
        .limit(1)
        .then(({ data }) => data ?? []),
      // 로고는 DB 칼럼 없이 스토리지에만 있다 — 공개 URL이 열리는지로 판단
      fetch(getSellerLogoUrl(client, seller.seller_code), { method: "HEAD" })
        .then((response) => response.ok)
        .catch(() => false),
    ]);

  const hasShipping = addresses.some((a) => a.address_type === "SHIPPING");
  const hasReturn = addresses.some((a) => a.address_type === "RETURN");
  const hasVisible = visibleProducts.length > 0;

  const steps: OnboardingStep[] = [
    {
      key: "address",
      label: "출고지·반품지 주소 등록",
      description: hasShipping
        ? hasReturn
          ? "등록 완료"
          : "반품지 주소가 아직 없습니다."
        : "상품 등록 시 출고지·반품지를 골라야 합니다.",
      done: hasShipping && hasReturn,
      to: "/seller/address",
    },
    {
      key: "product",
      label: "첫 상품 등록",
      description: "등록한 상품은 '준비중' 상태로 시작합니다.",
      done: productCount > 0,
      to: "/products/submit",
    },
    {
      key: "productSale",
      label: "상품을 '판매중'으로 전환",
      description: "상품 목록에서 상품을 선택해 상태를 '판매중'으로 바꿉니다.",
      done: saleProductCount > 0,
      to: "/products",
    },
    {
      key: "skuSale",
      label: "옵션을 '판매중'으로 전환하고 재고 입력",
      description:
        "옵션(사이즈·색상 등)마다 상태가 따로 있습니다. 재고 관리에서 '판매중'으로 바꿔야 주문할 수 있습니다.",
      done: hasVisible,
      to: "/products/stocks-keeping",
    },
    {
      key: "logo",
      label: "스토어 대표 이미지(로고) 등록",
      description: "구매자에게 보이는 스토어 이미지입니다. 필수는 아닙니다.",
      done: hasLogo,
      to: "/seller/information/submit",
      optional: true,
    },
  ];

  return { steps, completed: hasVisible };
};
