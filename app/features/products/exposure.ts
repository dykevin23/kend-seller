import { SALES_STATUS } from "./constrants";

/**
 * 구매자 노출 규칙(상품/SKU 상태 모델, 2026-09) — kend 탐색(스토어·검색·홈)에 보이는 조건:
 *   상품 상태 = 판매중(SALE) && 판매 가능한 옵션이 1개 이상
 *   판매 가능한 옵션 = 옵션 상태 판매중(SALE) && 재고 > 0
 * 판매자가 "판매중으로 바꿨는데 왜 안 보이지?"를 화면에서 바로 알 수 있게 이유까지 돌려준다.
 */
export const EXPOSURE_RULE_TEXT =
  "상품이 '판매중'이고, '판매중' 상태이면서 재고가 있는 옵션이 하나 이상 있어야 구매자에게 노출됩니다.";

export type ProductExposure =
  | { visible: true }
  | { visible: false; reason: string; fix: "productStatus" | "skuStatus" | "options" };

export const getProductExposure = (
  productStatus: string,
  skus: { status: string | null; stock: number | null }[]
): ProductExposure => {
  if (productStatus !== "SALE") {
    const label =
      SALES_STATUS.find((status) => status.value === productStatus)?.label ?? productStatus;
    return {
      visible: false,
      fix: "productStatus",
      reason: `상품 상태가 '${label}'이라 노출되지 않습니다. 상품 목록에서 '판매중'으로 바꿔주세요.`,
    };
  }
  if (skus.length === 0) {
    return { visible: false, fix: "options", reason: "등록된 판매 옵션이 없습니다." };
  }
  const sellable = skus.some((sku) => sku.status === "SALE" && (sku.stock ?? 0) > 0);
  if (!sellable) {
    return {
      visible: false,
      fix: "skuStatus",
      reason:
        "상품은 판매중이지만 판매 가능한 옵션이 없습니다(옵션이 '판매중'이 아니거나 재고 0). 재고 관리에서 옵션을 '판매중'으로 바꾸고 재고를 입력해주세요.",
    };
  }
  return { visible: true };
};
