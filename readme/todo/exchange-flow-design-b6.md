# 교환처리 화면 설계 (Phase 3, B-6 — kend 전달용)

> 2026-09-21 kend-seller에서 설계 정리 → 2026-09-28 kend와 정책 협의 완료(`kend/readme/todo/order-cancel-refund-exchange-flow.md` §7.3).
> 정책 대부분 확정. **검수 실패 처리만 대표 확정 대기** — 그 외엔 구현 착수 가능한 상태.
> 반품(P2.5-3, `/orders/returns`) 구현 패턴을 최대한 재사용하는 방향으로 설계했다.

---

## 배경

B-6(교환처리)는 Phase 3 관리보완 항목 중 유일하게 "정책 미정"으로 계속 보류되어 있었다. 2026-09-21 사용자와 설계를 논의하며 핵심 결정 두 가지를 잡았고, 2026-09-28 kend와 정책을 맞춰 대부분의 미정 항목이 해소됐다:

1. **다른 옵션(사이즈/색상 등)으로의 교환을 허용한다.** 단, kend와 협의 결과 **v1은 동일 가격 옵션 간 교환만** 허용 — 가격이 다른 옵션은 스코프 밖(판매자가 반품 후 재구매를 유도). Toss가 추가결제를 지원하지 않고, 가격차이 허용 시 정산 이중계산 위험도 커서 배제.
2. **회수(반품) 레그는 v1에서 반품과 동일하게 단순화** — 송장번호 입력 없이 "회수확인" 버튼만. 나중에 courier/tracking_number 입력으로 확장하기 쉬운 구조로 설계.

---

## §1. 왜 반품보다 복잡한가 — 핵심 제약

`order_items`는 "실제 결제한 내역"이라 사후에 SKU/수량을 바꿔 쓸 수 없다(`delivery_items`가 그 밑에 1:1로 붙어 배송/반품 상태만 관리). 그래서:

- **반품**: 원본 `delivery_item.status`만 바꾸면 끝. 새로 생기는 게 없음.
- **교환**: 원본은 반품처럼 마감하되, **새 SKU로 새 `order_item` + `delivery_item` 행이 하나 더 생겨야** 한다. 동일 가격 제한 덕분에 금액 차이 처리는 없어졌지만, 재고 차감/복원과 정산 반영은 여전히 새로 생기는 행 기준으로 맞춰야 한다.

---

## §2. 상태 플로우 (확정)

반품의 4단계(1차승인/거절/회수확인/최종승인) 패턴을 확장한 6단계:

| 단계 | 주체 | 동작 | 비고 |
|---|---|---|---|
| 0. 신청 | kend (구매자) | `delivery_item.status='exchange_requested'` + 원하는 새 SKU 지정 | **신규 컬럼 필요**: `exchange_requested_sku_id`. kend가 신청 시점에 **동일 가격 옵션만** 선택 가능하도록 필터링 |
| 1. 1차승인/거절 | seller | 반품의 `approveReturnStage1`/`rejectReturn` 그대로 재사용 | 승인 시점에 새 SKU 재고 확인 (없으면 거절 사유로 "재고없음" — **확정**) |
| 2. 회수 | 구매자→택배사→seller | v1: 반품처럼 "회수확인" 버튼만 (송장 추적 없음) — **확정** | 확장 시 §3 참고 |
| 3. 검수 | seller | 통과/실패 판정 | 실패 시 처리는 §6 참고 — **대표 확정 대기**, 유일하게 남은 미정 항목 |
| 4. 최종승인 | seller | **이 시점에 새 `order_item`/`delivery_item` 생성** + 재고 처리(신규 SKU 차감 + 원본 SKU 복원, **동기 처리로 확정** — §5 참고) + 원본 `status='exchanged'`로 마감 | `'exchanged'`는 `'returned'`와 다른 값이라 kend 환불크론(`status='returned' AND refunded_at IS NULL`)과 안 겹침. 정산 이중계산도 없음(§5) |
| 5. 재발송 | seller | 새 `delivery_item`에 courier+송장번호 입력, 정발송과 동일 메커니즘 | §4 참고. 배송비는 **착불로 해결**(§6) — 시스템에 결제 로직 불필요 |

**교환 횟수 1회 제한(확정)**: 새로 생성되는 `delivery_item`에 원본을 가리키는 `exchanged_from_delivery_item_id` 같은 컬럼을 둬서, 이미 교환으로 생겨난 아이템은 재교환 신청 버튼을 kend 쪽에서 숨기는 식으로 강제하면 됨.

---

## §3. 회수 레그 — v1 스펙

- 별도 courier/tracking 컬럼 없이, 반품과 동일하게 `confirmReturnReceived` 같은 단순 버튼 액션으로 처리
- **나중에 확장하려면**: `delivery_items`에 `return_courier`/`return_tracking_number`/`return_shipped_at` 컬럼만 추가하면 됨(nullable, 기존 데이터 영향 없음). UI도 정발송 입력 폼 재사용 가능. 스마트택배 자동폴링 스케줄러(`supabase/functions/sync-tracking`, kend-seller 소유 확인됨)에 이 컬럼도 감시하도록 붙이는 작업만 추가로 필요. 반품 레그도 동일하게 확장 가능하므로 나중에 한 번에 같이 하는 걸 추천.

---

## §4. 재발송 레그 — 구조적 이슈

`deliveries` 테이블은 **주문(order) 단위 1:1**이다. 한 주문에 여러 아이템이 있고 그중 하나만 교환배송되는 경우 기존 `deliveries` 행에 넣을 수 없다.

**제안**: 반품 레그와 동일하게 `delivery_items`(새로 생긴 교환용 행)에 courier/tracking 컬럼을 직접 추가하는 방식으로 통일. `deliveries` 테이블 구조 자체를 아이템 단위로 바꾸는 건 기존 정발송 로직 전체에 영향을 주므로 이번 스코프에서는 배제.

배송비는 착불 징수(§6)라 별도 결제 로직 없이, 송장 입력 UI에 "착불로 접수했는지" 체크 정도만 안내 문구로 두면 충분.

---

## §5. 재고/정산 처리 (확정)

- **재고 복원 시점 — 확정**: 반품처럼 별도 이벤트(Toss 환불 성공 등)를 기다릴 필요 없음. 교환은 결제가 안 걸리므로, `finalizeExchangeApproval` 뮤테이션 안에서 **신규 SKU 차감 + 원본 SKU 복원을 한 트랜잭션으로 동기 처리**하면 됨.
- **금액 차이 — 해소됨**: kend 결정으로 v1은 동일 가격 옵션만 허용. 차액 처리 로직 자체가 필요 없어짐.
- **정산 이중계산 — 검증 완료, 문제 없음**: `calculate_monthly_settlements()`([migration](../../supabase/migrations/20260831000000_settlement_calculation_cron.sql))는 `delivery_items.status='normal' AND purchase_confirmed_at`이 기간 내인 것만 집계한다. 원본 아이템은 교환 확정 시 `status='exchanged'`로 빠져 자동 제외되고, 새로 생기는 교환품 아이템이 나중에 구매확정될 때 `purchase_confirmed_at`이 한 번만 찍혀 정산에 정확히 한 번만 잡힌다. 이 전제는 "구매확정 전에만 교환 가능"(kend §9.6 정책)이 지켜져야 성립하는데, 이미 그렇게 정책이 잡혀있어 문제 없음.

---

## §6. 그 외 정책 (확정 / 대기)

- **배송비 부담 — 확정**: 사유기반(하자/오배송=판매자, 단순변심=구매자), **착불로 징수**. 판매자귀책은 재발송 선불+회수 착불(구매자 무부담), 구매자귀책은 재발송 착불에 왕복분을 얹어 한 번에 청구. Toss 추가결제·무통장입금 둘 다 불필요 — 시스템에 결제/차감 로직 안 만들어도 됨.
- **횟수 제한 — 확정**: 1회. 강제 방식은 §2 참고(`exchanged_from_delivery_item_id`).
- **검수 실패 처리 — 대기 (유일한 미정 항목)**: 회수는 했는데 반품 사유와 실물이 안 맞거나(사용감/구성품 누락) 교환을 거부해야 하는 경우. 이미 물건이 판매자에게 와 있어서 반품 거절(그냥 안 돌려주면 끝)과 달리 "돌려보내야 하는" 물리적 프로세스가 남음. seller 제안: 시스템은 `reject_reason` 기록까지만 하고, 실제 재발송/환불 협의는 CS 수동 처리로 스코프 아웃. **kend 문서에 "대표 확정 필요"로 남아있음 — 확정되는 대로 갱신.**

---

## §7. seller 쪽 구현 범위 (착수 가능)

- `/orders/exchanges` 화면 신설 — `/orders/returns`와 동일한 레이아웃(승인대기/완료 탭, 단계별 액션 버튼)
- mutations: `approveExchangeStage1`, `rejectExchange`, `confirmExchangeReceived`, `finalizeExchangeApproval`(새 order_item/delivery_item 생성 + 재고 동기 처리 포함), `markExchangeShipped`
- 결제/배송비 계산 로직은 불필요(착불 처리이므로 시스템 밖)
- 사이드바/대시보드에 교환 관련 배지 추가 여부는 CS관리(B-4)와 동일한 패턴으로 나중에

---

## §8. kend와 맞춰야 할 것 (남은 것)

1. **검수 실패 처리 — 대표 확정 대기.** 확정되는 대로 이 문서·구현에 반영.
2. `delivery_items`에 추가할 컬럼 최종 확정: `exchange_requested_sku_id`, `exchanged_from_delivery_item_id`, 재발송용 courier/tracking 컬럼(이름 포함)
3. 신규 `order_item`/`delivery_item`은 seller 쪽 `finalizeExchangeApproval`이 최종승인 시점에 INSERT — kend 확인 필요
4. kend가 신청 화면에서 "동일 가격 옵션만" 필터링하는 UI 반영 필요 (seller는 승인 시점에 한 번 더 가격 일치 검증하는 게 안전)
