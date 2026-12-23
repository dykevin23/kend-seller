// 재고부족 배지 임계치 — 이 수량 이하(0 초과)면 "재고부족" 표시
export const LOW_STOCK_THRESHOLD = 10;

export const TARGET_GENDER_TYPES = [
  { label: "여아", value: "GIRL" },
  { label: "남아", value: "BOY" },
  { label: "공용", value: "UNISEX" },
] as const;

export const TARGET_AGE_TYPES = [
  { label: "베이비(0~36개월)", value: "BABY" },
  { label: "키즈(4~7세)", value: "KIDS" },
] as const;

// 전체 상태값 — products/product_stock_keepings가 같은 DB enum(sales_status)을
// 공유해서 정의는 하나로 두되, 실제 선택 가능한 범위는 레벨별로 아래 두
// 목록으로 제한한다(2026-09 상품/SKU 상태 모델 정리)
export const SALES_STATUS = [
  { label: "등록", value: "REGISTERED" },
  { label: "준비중", value: "PREPARE" },
  { label: "판매중", value: "SALE" },
  { label: "품절", value: "SOLD_OUT" },
  { label: "판매중지", value: "STOP" },
  { label: "판매종료", value: "END" },
] as const;

// 상태 뱃지 색상 매핑 — 목록 화면 공통
export const SALES_STATUS_BADGE_VARIANT: Record<
  string,
  "default" | "warning" | "success" | "danger" | "neutral"
> = {
  REGISTERED: "neutral",
  PREPARE: "neutral",
  SALE: "success",
  SOLD_OUT: "danger",
  STOP: "warning",
  END: "neutral",
};

// 상품 상태별 설명 — 상태 변경 드롭다운 옆 안내 말풍선용(구매자 노출 여부 중심)
export const PRODUCT_STATUS_DESCRIPTION: Record<string, string> = {
  PREPARE: "판매 시작 전. 구매자에게 노출되지 않습니다. 새로 등록한 상품은 이 상태로 시작합니다.",
  SALE: "구매자에게 노출되는 유일한 상태입니다. 옵션도 '판매중'이고 재고가 있어야 주문할 수 있습니다.",
  SOLD_OUT: "노출되지 않습니다. 품절은 보통 상품이 아니라 옵션 단위로 재고 관리에서 처리합니다.",
  STOP: "일시적으로 판매를 멈춥니다. 노출되지 않습니다.",
  END: "판매를 종료합니다. 노출되지 않습니다.",
};

// 상품(product) 상태 변경 시 판매자가 고를 수 있는 값 — REGISTERED는 등록
// 완료 전(임시저장) 상태로만 쓰기로 해서, 이미 존재하는 상품을 다시 이
// 상태로 되돌리는 선택지는 제공하지 않는다
export const PRODUCT_STATUS_OPTIONS = SALES_STATUS.filter(
  (status) => status.value !== "REGISTERED"
);

// SKU(옵션) 상태로 쓸 수 있는 값 — REGISTERED/END는 상품 생명주기 개념이라
// 옵션 단위에는 의미가 없어서 제외
const SKU_STATUS_VALUES = new Set(["SALE", "PREPARE", "SOLD_OUT", "STOP"]);
export const SKU_STATUS_OPTIONS = SALES_STATUS.filter((status) =>
  SKU_STATUS_VALUES.has(status.value)
);

export const IMAGE_TYPES = [
  { label: "대표이미지", value: "MAIN" },
  { label: "추가이미지", value: "ADDITIONAL" },
  // 패션 도메인 상품의 사이즈표(여러 장 가능) — kend는 MAIN/ADDITIONAL만 골라 쓰므로 다른 화면에 섞이지 않는다
  { label: "사이즈표", value: "SIZE_CHART" },
] as const;

export const DESCRIPTION_TYPES = [
  { label: "이미지", value: "IMAGE" },
  { label: "HTML", value: "HTML" },
] as const;

// 제주/도서산간 배송여부
export const ISLAND_DELIVERY_TYPES = [
  { label: "가능", value: "AVAILABLE" },
  { label: "불가능", value: "UNAVAILABLE" },
] as const;

// 배송방법
export const DELIVERY_METHOD_TYPES = [
  { label: "일반배송", value: "STANDARD" },
  { label: "신선냉동", value: "FRESH_FROZEN" },
  { label: "주문제작", value: "CUSTOM_ORDER" },
  { label: "구매대행", value: "PURCHASE_AGENCY" },
  { label: "설치 및 직접배송", value: "INSTALLATION_DIRECT" },
] as const;

// 묶음배송
export const BUNDLE_DELIVERY_TYPES = [
  { label: "가능", value: "AVAILABLE" },
  { label: "불가능", value: "UNAVAILABLE" },
] as const;

// 배송비 종류
export const SHIPPING_FEE_TYPES = [
  { label: "무료배송", value: "FREE" },
  { label: "유료배송", value: "PAID" },
  { label: "착불배송", value: "COD" },
  { label: "조건부배송", value: "CONDITIONAL" },
] as const;

// 택배사
export const COURIER_COMPANIES = [
  { label: "CJ대한통운", value: "CJ" },
  { label: "우체국택배", value: "POST" },
  { label: "한진택배", value: "HANJIN" },
  { label: "로젠택배", value: "LOGEN" },
  { label: "롯데택배", value: "LOTTE" },
  { label: "경동택배", value: "KDEXP" },
  { label: "대신택배", value: "DAESIN" },
  { label: "GSMNtoN", value: "GSM" },
  { label: "일양로지스", value: "ILYANG" },
  { label: "합동택배", value: "HDEXP" },
] as const;
