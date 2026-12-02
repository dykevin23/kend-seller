-- 판매자 고객 문의 연락처 + 통신판매업 신고번호(전자상거래법 제20조 판매자 정보 제공용)
-- seller_information_view는 seller.*를 생성 시점에 펼쳐 저장하므로 새 컬럼을 포함하려면 재생성 필요
-- (정의는 app/sql/views/seller-information-view.sql과 동일)
ALTER TABLE "admin_sellers" ADD COLUMN "cs_phone" text;--> statement-breakpoint
ALTER TABLE "admin_sellers" ADD COLUMN "cs_email" text;--> statement-breakpoint
ALTER TABLE "admin_sellers" ADD COLUMN "mail_order_sales_number" text;--> statement-breakpoint
ALTER TABLE "admin_sellers" ADD COLUMN "mail_order_sales_exempt" boolean DEFAULT false NOT NULL;--> statement-breakpoint
DROP VIEW IF EXISTS "seller_information_view";--> statement-breakpoint
CREATE VIEW seller_information_view AS
SELECT
  seller.*
  , (SELECT name FROM domains WHERE id = seller.domain_id) AS domain_name
FROM admin_sellers seller
INNER JOIN admin_seller_members member
ON member.seller_id = seller.id
WHERE member.user_id = auth.uid();
