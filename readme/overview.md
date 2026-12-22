# KEND-SELLER 현재 상황 (Overview)

> 최종 업데이트: 2026-12-22 (스토어 배너 5:2 대응 테스트 통과·dev 배포. 12-21 상품·SKU 조회 인덱스 dev·운영 적용)
> KEND-SELLER의 현재 상태 단일 대시보드. 개발 진행마다 갱신한다.
> 작성 표준 → [core/readme-structure-guide.md](./core/readme-structure-guide.md) §8 (방식 vs 내용)
> 완료 상세 → [changelog-seller.md](./changelog-seller.md) / 큰 계획 → [kend-roadmap-to-launch.md](./kend-roadmap-to-launch.md)

---

## 🎯 프로젝트 한 줄 요약

**KEND-SELLER** — 판매자 관리자 웹. 판매자 로그인/업체 등록, 상품·옵션·배너 관리, 주문/배송 처리, 정산을 담당. 단일 Supabase DB를 kend와 공유.

---

## 🚦 지금 상황 (2026-12-22)

- **kend 출시 준비 연동 작업 위주로 진행 중**: kend가 DB·정책을 바꾸면 seller가 화면·조회를 맞추는 흐름. 12-10~12-17 요청 건 전부 반영·dev 테스트 통과·운영 배포(master `a0ef916`)
  - RLS 대응(12-10): 계좌·반려사유 → `admin_sellers_private` 뷰, 탈퇴 회원 "탈퇴한 회원" 표시
  - 판매자 취소 사유 입력 + 주문 상세 취소 주체·사유·환불 상태(12-11)
  - 리뷰 신고 관리(관리자 `/system/review-reports`) + 판매자 리뷰관리 숨김·"수정됨" 표시(12-11)
  - 약관 관리(관리자 `/system/legal`): 버전 작성·미리보기·공지 기간 경고·공개 후 수정 불가, 동의 수(12-15, kend 0041)
  - 운영 알림(관리자 `/system/ops-alerts`) + 미해결 배지, sync-tracking 오류 코드 버그(#10) 수정·배송조회 중단 알림(12-17, kend 0045). Edge Function은 dev·운영 모두 배포
  - 상품·SKU 조회 인덱스(`products.seller_id`, `product_stock_keepings.product_id`, 마이그레이션 0016) dev·운영 적용·EXPLAIN 확인(12-21)
  - 스토어 배너 5:2 대응(kend `e40cbfd`): 등록 안내·5:2 미리보기·가로 1000px 미만 흐림 경고·목록 5:2 표시(12-22, dev 배포까지, 운영은 kend 운영 반영에 맞춰)
- **UX 정리(12-11)**: 버튼 동작에도 kend식 단계 로딩(0.2초 진행막대·클릭차단, 1초 스피너), 브라우저 기본 alert/confirm 20곳을 공통 팝업(`useAlert`의 `notice`)으로 교체
- **배포 규칙**: "배포" = 개발서버(`development` push), 운영(`master`)은 별도 요청 시에만. 운영 배포 전 kend 마이그레이션이 운영 DB에 적용됐는지 먼저 확인
- **Phase 3 관리보완**: 상품수정(B-1)·재고(B-2)·대시보드(B-3)·CS(B-4)·공지(B-5)·리뷰관리 완료 ✅. **남은 건 교환처리(B-6)** — 정책은 검수 실패 처리만 대표 확정 대기, 설계 문서는 `docs/exchange-flow-design-b6` 브랜치(미병합)
- **Phase 3.5 정산 시스템 완료** ✅ (2026-09-07). 판매자 정산 조회 화면(`/seller/settlements`)만 실사용 확인 전
- **스코프 밖으로 명시적으로 뺀 것**: Toss 지급대행 연동(EXT-7 대기, 계좌 1원 인증도 이때 통합), 엑셀 다운로드(의존성 필요, 백로그)

---

## ✅ 최근 완료

> ← _[changelog-seller.md](./changelog-seller.md)에서 핵심 항목 요약_

- 스토어 배너 5:2 대응 (2026-12-22): 권장 1500×600 안내, 실제 노출과 같은 5:2 잘림 미리보기, 가로 1000px 미만 경고(업로드는 허용), 등록 목록 5:2 표시. dev 배포
- 상품·SKU 조회 인덱스 (2026-12-21): 0016, dev·운영 적용, 두 곳 모두 EXPLAIN으로 인덱스 사용 확인. 카테고리 인덱스는 필터 사용처가 없어 제외
- 운영 알림 + 배송조회 오류 코드 수정 (2026-12-17): 미해결/해결됨 목록, 메모 필수 해결 처리(RPC), 사이드바·대시보드 배지, 배송조회 중단 시 알림·정상 조회 시 자동 해결. dev·운영 배포
- 약관 관리 (2026-12-15): 종류별 버전 목록·동의 수, 직전 버전 복사로 새 버전, 실시간 미리보기, 7일·30일 공지 기간 경고, 공개 후 읽기 전용. dev·운영 배포
- 리뷰 신고 관리 (2026-12-11): 신고 리뷰 단위 목록 + 숨기기/숨김 유지/문제없음(RPC) + 숨김 리뷰 탭 + 배지, 판매자 화면 숨김 표시. dev·운영 배포
- 리뷰 "수정됨" 표시 (2026-12-11): 답변 후 수정된 리뷰 안내 포함

---

## 🔄 진행 중 / 대기 (active)

> ← _seller 작업 시 채울 것_ (현재 active/ 폴더 미생성 — 착수 시 structure-guide 규칙대로 생성)

- **kend Storage 정책 변경 dev 확인 → kend 회신**: products·sellers 버킷이 판매사 소유 경로로 제한됨(dev 적용, 운영은 테스트 후). 확인할 것 = 새 상품 이미지 등록(대표·상세), 기존 상품 이미지 교체·삭제, 배너 삭제. 주의점: 상품 이미지 경로가 `products/{storage_folder}/...`(앞에 폴더 하나 더), 권한 없는 삭제는 오류 없이 0건으로 끝날 수 있어 대시보드에서 실제 삭제 확인 필요, 덮어쓰기 업로드는 조회 권한도 필요. 결과 미회신
- **운영 알림 운영 확인**: 운영 관리자 계정으로 로그인 → "운영 알림" 메뉴·빈 목록(0건 정상) 확인, Vercel 운영 배포 반영 확인 — 미확인
- **배너 5:2 운영 배포 + kend 회신**: kend가 5:2 표시를 운영에 반영할 때 seller도 master 반영. kend에 "1~4번 반영 완료, 5번 비밀번호 변경은 보류" 전달 필요
- **비밀번호 변경·찾기 (보류)**: kend가 관리자 비밀번호 변경을 요청했으나, 로그인 화면 "비밀번호 찾기"(운영 메일 발송 SMTP, 체크리스트 #18 필요)와 연관돼 kend와 논의 후 결정하기로 함
- **마케팅 발송 화면(선택)**: kend가 `admin_send_marketing` RPC 제공. 수신 동의 회원 전원에게 실제 알림이 나가는 기능이라 보류 — 필요 시 요청
- **B-6 설계문서 브랜치 처리**: `docs/exchange-flow-design-b6`를 `development`에 병합할지 결정 필요
- **교환처리(B-6) 검수 실패 처리 정책**: kend 쪽 대표 확정 대기 — 나머지 정책은 전부 확정(2026-09-28)
- **플랫폼 무료배송 실사용 종단테스트**: 임계값 설정 → 실주문 → `shipping_fee_bearer=PLATFORM` 기록 확인 — 미확인
- **판매자 정산 조회 화면(`/seller/settlements`) 실사용 검증**: 구현만 완료, 실클릭 테스트 전
- **공지사항(B-5) 완료를 kend에 알리기**: 2026-09-17 시점 미전달 — 전달 여부 재확인 필요

---

## 📋 다음 작업

> ← _seller 작업 시 채울 것_
- **Storage 정책 dev 테스트 후 kend에 결과 전달** — 통과해야 kend가 운영에 적용
- **교환 처리 화면(B-6) 구현 착수** — 검수실패 정책 확정되는 대로 `/orders/exchanges` 화면·mutation (Phase 3 관리보완 마지막 항목)
- **판매자 정산 조회 화면 실사용 테스트**
- 관리자 주문 상세(선택): 있으면 운영 알림 주문번호에 링크 연결 가능. kend `payment_attempts`(결제 시도 기록) CS 조회 화면도 후보
- P3.5-3 잔여: 엑셀 다운로드(라이브러리 선정 필요)
- **화면별 deep dive 보강** — 어느 화면부터 볼지 정할 것
- 승인 flow UX 보완 3건 + 관리자 직접 판매자 등록 — [todo/seller-approval-ux-followups.md](./todo/seller-approval-ux-followups.md)

---

## 🏗️ 시스템 아키텍처 스냅샷

- **kend** (웹): React Router SSR + WebView 본체 (구매자 앱)
- **kend-native** (앱): React Native + WebView (iOS/Android)
- **kend-seller** (판매자 관리자, 본 프로젝트): 웹 전용. 상품/주문/배송/정산 관리
- **단일 Supabase DB**: PostgreSQL + Drizzle ORM. product_*·admin_seller_*·seller_* 테이블 다수가 seller 관리
- **결제**: TossPayments (현재 차단, 테스트 키 대기 — kend 측)

> 상세: [core/application-architecture.md](./core/application-architecture.md)

---

## 📂 문서 구조

| 폴더 | 역할 |
|------|------|
| `core/` | 프로젝트 기반 reference (3개 프로젝트 공유) |
| `active/` | 현재 진행 중인 plan/todo |
| `todo/` | 아직 시작 전 plan |
| `archive/` | 완료/보류 |
| `changelog-{kend,seller,native}.md` | 시스템별 변경 이력 (수동 sync) |

> 규칙: [core/readme-structure-guide.md](./core/readme-structure-guide.md)

---

## 🚧 출시 전 반드시 필요한 작업 (체크리스트)

- [x] 판매자 기반 (로그인/인증, 업체 등록+승인 flow, 프로필/사업자 정보) — ✅ 완료 (2026-07-13)
- [x] 주문 관리 화면 (목록/상세, 상태 변경, 신규 주문 알림) — ✅ 완료 (2026-07-22, 대량 일괄처리는 미검증)
- [x] 배송 처리 (송장 입력, 스마트택배 추적 연동) — ✅ 완료 (2026-07-24)
- [x] 재고 차감 연동 — ✅ 완료 (2026-08-04, kend 차감/복원 트랜잭션 + seller 품절/재고부족 배지)
- [x] 배송비 설정 (무료/유료/조건부) — ✅ 완료 (상품등록 화면 기존 구현, kend-milestones P2-6 교차확인)
- [x] 정산 (계산 배치 + 내역 조회 + 계좌 등록) — ✅ 완료 (2026-09-03, Phase 3.5 전체 테스트 통과. 1원 인증은 EXT-7 시 Toss KYC로 통합 예정, 의도적 미구현)

---

## 🔮 장기 로드맵 (출시 후)

> ← _seller 작업 시 채울 것_ (반품/환불 UI, CS 관리, 대시보드 등 편의 기능)
