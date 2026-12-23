import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import {
  DESCRIPTION_TYPES,
  TARGET_GENDER_TYPES,
  TARGET_AGE_TYPES,
  IMAGE_TYPES,
  SALES_STATUS,
  ISLAND_DELIVERY_TYPES,
  DELIVERY_METHOD_TYPES,
  BUNDLE_DELIVERY_TYPES,
  SHIPPING_FEE_TYPES,
  COURIER_COMPANIES,
} from "./constrants";
import {
  domains,
  main_categories,
  sub_categories,
  system_options,
} from "../system/schema";
import { sellers, sellers_address } from "../seller/schema";

export const TargetGenderType = pgEnum(
  "target_gender_type",
  TARGET_GENDER_TYPES.map((type) => type.value) as [string, ...string[]]
);

export const TargetAgeType = pgEnum(
  "target_age_type",
  TARGET_AGE_TYPES.map((type) => type.value) as [string, ...string[]]
);

export const SalesStatus = pgEnum(
  "sales_status",
  SALES_STATUS.map((type) => type.value) as [string, ...string[]]
);

export const products = pgTable("products", {
  id: uuid().primaryKey().defaultRandom(),
  product_code: text().notNull().unique(), // PR00000001
  storage_folder: text().notNull(),
  name: text().notNull(),
  target_gender: TargetGenderType().default("UNISEX").notNull(),
  target_age: TargetAgeType().default("BABY").notNull(),
  domain_id: uuid().references(() => domains.id),
  main_category: uuid()
    .references(() => main_categories.id)
    .notNull(),
  sub_category: uuid()
    .references(() => sub_categories.id)
    .notNull(),
  seller_id: uuid().references(() => sellers.id, {
    onDelete: "cascade",
  }),
  status: SalesStatus().notNull().default("REGISTERED"),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    // 판매자 상품 목록 (seller_id로 조회)
    index("products_seller_id_idx").on(table.seller_id),
  ]
);

export const product_detail = pgTable("product_details", {
  id: uuid().primaryKey().defaultRandom(),
  product_id: uuid().references(() => products.id, {
    onDelete: "cascade",
  }),
  brand: text(),
  maker: text().notNull(),
  // 사이즈표 아래 기본 안내 문구("디자인, 소재, 측정 방법에 따라 오차가 있을 수 있습니다.")를 kend에 보일지 —
  // 판매자 사이즈표 이미지에 비슷한 문구가 이미 있으면 꺼서 중복을 피한다(패션 상품만 화면에서 설정)
  size_notice_visible: boolean().notNull().default(true),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

// 상품별 SKU 조회 (product_id로 조회)
export const stockKeepings = pgTable("product_stock_keepings", {
  id: uuid().primaryKey().defaultRandom(),
  sku_code: text().notNull().unique(), // sku-1
  product_id: uuid().references(() => products.id, {
    onDelete: "cascade",
  }),
  options: jsonb().$type<Record<string, string>>(), // {"color": "빨강", "size": "M"}
  stock: integer().notNull().default(0),
  regular_price: integer().default(0),
  sale_price: integer().default(0),
  status: SalesStatus().notNull().default("PREPARE"),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
},
  (table) => [index("product_stock_keepings_product_id_idx").on(table.product_id)]
);

export const product_options = pgTable("product_options", {
  id: uuid().primaryKey().defaultRandom(),
  product_id: uuid().references(() => products.id, {
    onDelete: "cascade",
  }),
  system_option_id: uuid()
    .references(() => system_options.id)
    .notNull(),
  option: text().notNull(),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const ImageType = pgEnum(
  "image_type",
  IMAGE_TYPES.map((type) => type.value) as [string, ...string[]]
);

export const product_images = pgTable("product_images", {
  id: uuid().primaryKey().defaultRandom(),
  product_id: uuid().references(() => products.id, {
    onDelete: "cascade",
  }),
  sku_id: uuid().references(() => stockKeepings.id, {
    onDelete: "cascade",
  }),
  type: ImageType().notNull().default("MAIN"),
  url: text().notNull(),
  // 같은 type 안에서의 표시 순서(0부터) — 배열 insert는 created_at이 모두 같고 id는 무작위라 순서를 따로 둔다
  sort_order: integer().notNull().default(0),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const DescriptionType = pgEnum(
  "description_type",
  DESCRIPTION_TYPES.map((type) => type.value) as [string, ...string[]]
);

export const product_descriptions = pgTable("product_descriptions", {
  id: uuid().primaryKey().defaultRandom(),
  product_id: uuid().references(() => products.id, {
    onDelete: "cascade",
  }),
  type: DescriptionType().notNull().default("IMAGE"),
  content: text(),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

// 제주/도서산간 배송여부
export const IslandDeliveryType = pgEnum(
  "island_delivery_type",
  ISLAND_DELIVERY_TYPES.map((type) => type.value) as [string, ...string[]]
);

// 배송방법
export const DeliveryMethodType = pgEnum(
  "delivery_method_type",
  DELIVERY_METHOD_TYPES.map((type) => type.value) as [string, ...string[]]
);

// 묶음배송
export const BundleDeliveryType = pgEnum(
  "bundle_delivery_type",
  BUNDLE_DELIVERY_TYPES.map((type) => type.value) as [string, ...string[]]
);

// 배송비 종류
export const ShippingFeeType = pgEnum(
  "shipping_fee_type",
  SHIPPING_FEE_TYPES.map((type) => type.value) as [string, ...string[]]
);

// 택배사
export const CourierCompany = pgEnum(
  "courier_company",
  COURIER_COMPANIES.map((type) => type.value) as [string, ...string[]]
);

// 상품 배송정보
export const product_deliveries = pgTable("product_deliveries", {
  id: uuid().primaryKey().defaultRandom(),
  product_id: uuid()
    .references(() => products.id, {
      onDelete: "cascade",
    })
    .notNull(),
  address_id: uuid()
    .references(() => sellers_address.id)
    .notNull(),
  island_delivery: IslandDeliveryType().notNull().default("AVAILABLE"),
  delivery_method: DeliveryMethodType().notNull().default("STANDARD"),
  bundle_delivery: BundleDeliveryType().notNull().default("AVAILABLE"),
  shipping_fee_type: ShippingFeeType().notNull().default("FREE"),
  shipping_fee: integer().notNull().default(0),
  free_shipping_condition: integer().default(0),
  shipping_days: integer().notNull().default(1),
  courier_company: CourierCompany().notNull().default("CJ"),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

// 상품 반품/교환 정보
export const product_returns = pgTable("product_returns", {
  id: uuid().primaryKey().defaultRandom(),
  product_id: uuid()
    .references(() => products.id, {
      onDelete: "cascade",
    })
    .notNull(),
  address_id: uuid()
    .references(() => sellers_address.id)
    .notNull(),
  initial_shipping_fee: integer().notNull().default(0),
  return_shipping_fee: integer().notNull().default(0),
  created_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
