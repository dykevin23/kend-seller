import {
  type RouteConfig,
  index,
  layout,
  prefix,
  route,
} from "@react-router/dev/routes";

export default [
  index("common/pages/home-page.tsx"),

  /* 상품 */
  ...prefix("products", [
    index("features/products/pages/product-list-page.tsx"),
    // 상품등록 화면
    route("/submit", "features/products/pages/submit-product-page.tsx"),
    // 재고 관리
    route(
      "/stocks-keeping",
      "features/products/pages/stocks-keeping-page.tsx"
    ),
    // 리뷰 관리
    route("/reviews", "features/reviews/pages/review-list-page.tsx"),
    // 상품상세 화면
    route("/:productCode", "features/products/pages/product-detail-page.tsx"),
  ]),

  /* 주문 관리 */
  ...prefix("orders", [
    route("/list", "features/orders/pages/order-list-page.tsx"),
    route("/returns", "features/orders/pages/return-list-page.tsx"),
    route("/inquiries", "features/inquiries/pages/inquiry-list-page.tsx"),
    route(
      "/inquiries/:inquiryId",
      "features/inquiries/pages/inquiry-detail-page.tsx"
    ),
    route("/:orderNumber", "features/orders/pages/order-detail-page.tsx"),
  ]),

  /* 판매자정보 */
  ...prefix("seller", [
    ...prefix("information", [
      route(
        "/submit",
        "features/seller/pages/submit-seller-information-page.tsx"
      ),
    ]),
    ...prefix("address", [
      index("features/seller/pages/address-list-page.tsx"),
      route("/post", "features/seller/pages/post-address-page.tsx"),
    ]),
    ...prefix("banners", [
      index("features/seller/pages/banner-list-page.tsx"),
      route("/post", "features/seller/pages/post-banner-page.tsx"),
    ]),
    ...prefix("settlements", [
      index("features/settlements/pages/seller-settlement-list-page.tsx"),
      route(
        "/:settlementId",
        "features/settlements/pages/seller-settlement-detail-page.tsx"
      ),
    ]),
    // 공지사항 (판매자 대상 조회 전용)
    route("/notices", "features/system/pages/seller-notice-list-page.tsx"),
  ]),

  /* 시스템관리 (admin 전용) */
  layout("features/system/layouts/admin-layout.tsx", [
    ...prefix("system", [
      // 도메인 관리
      ...prefix("domains", [
        index("features/system/pages/domains-page.tsx"),
        route("/submit", "features/system/pages/submit-domain-page.tsx"),
      ]),
      // 카테고리 관리
      ...prefix("categories", [
        layout("features/system/layouts/category-layout.tsx", [
          index("features/system/pages/main-categories-page.tsx"),
          route("/submit", "features/system/pages/submit-main-category-page.tsx"),
          ...prefix("/:categoryCode", [
            index("features/system/pages/main-category-page.tsx"),
            route(
              "/submit",
              "features/system/pages/submit-sub-categories-page.tsx"
            ),
            route(
              "/sub/:subCategoryCode",
              "features/system/pages/sub-category-page.tsx"
            ),
          ]),
        ]),
      ]),
      // 공통코드 관리
      ...prefix("commonCodes", [
        index("features/system/pages/common-code-groups-page.tsx"),
        ...prefix("/group", [
          ...prefix("/:groupCode", [
            index("features/system/pages/common-code-group-page.tsx"),
            route("/submit", "features/system/pages/submit-common-code-page.tsx"),
            route("/code/:codeValue", "features/system/pages/common-code-page.tsx"),
          ]),
          route(
            "/submit",
            "features/system/pages/submit-common-code-group-page.tsx"
          ),
        ]),
      ]),
      // 시스템 옵션 관리
      ...prefix("systemOptions", [
        index("features/system/pages/system-options-page.tsx"),
        route("/submit", "features/system/pages/submit-system-option-page.tsx"),
        route("/:optionCode", "features/system/pages/system-option-page.tsx"),
      ]),
      // 판매자 승인 관리
      ...prefix("sellers", [
        index("features/seller/pages/seller-approval-list-page.tsx"),
        route("/post", "features/seller/pages/post-seller-approval-page.tsx"),
        // 판매자 계정 발급(관리자 발급 가입 경로)
        route("/new", "features/seller/pages/create-seller-account-page.tsx"),
      ]),
      // 플랫폼 설정
      route("/settings", "features/system/pages/platform-settings-page.tsx"),
      // 공지사항 관리
      ...prefix("notices", [
        index("features/system/pages/notices-page.tsx"),
        route("/submit", "features/system/pages/submit-notice-page.tsx"),
      ]),
      // 일반 문의 (판매자/상품과 무관한 문의)
      ...prefix("inquiries", [
        index("features/inquiries/pages/admin-inquiry-list-page.tsx"),
        route(
          "/:inquiryId",
          "features/inquiries/pages/admin-inquiry-detail-page.tsx"
        ),
      ]),
      // 약관 관리 (버전 관리)
      ...prefix("legal", [
        index("features/legal/pages/legal-list-page.tsx"),
        route("/:documentId", "features/legal/pages/legal-edit-page.tsx"),
      ]),
      // 운영 알림 (환불·결제 자동취소·배송조회 실패)
      route("/ops-alerts", "features/ops/pages/ops-alert-list-page.tsx"),
      // 리뷰 신고 관리
      route(
        "/review-reports",
        "features/reviews/pages/admin-review-report-list-page.tsx"
      ),
      // 정산 관리
      ...prefix("settlements", [
        index("features/settlements/pages/settlement-list-page.tsx"),
        route(
          "/:settlementId",
          "features/settlements/pages/settlement-detail-page.tsx"
        ),
      ]),
    ]),
  ]),

  // Auth
  ...prefix("auth", [
    route("/login", "features/auth/pages/login-page.tsx"),
    route("/join", "features/auth/pages/join-page.tsx"),
    route("/logout", "features/auth/pages/logout-page.tsx"),
    // 관리자 발급 계정의 첫 로그인 비밀번호 변경
    route("/change-password", "features/auth/pages/change-password-page.tsx"),
  ]),
] satisfies RouteConfig;
