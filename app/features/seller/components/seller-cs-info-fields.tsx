import { useState } from "react";
import { z } from "zod";
import TextField from "~/common/components/text-field";
import { Checkbox } from "~/common/components/ui/checkbox";
import { Label } from "~/common/components/ui/label";
import { Separator } from "~/common/components/ui/separator";

/**
 * 고객 문의 연락처 + 통신판매업 신고 정보
 * KEND는 통신판매중개자라 전자상거래법 제20조에 따라 구매자에게 실제 판매자의
 * 전화번호·전자우편·신고번호를 보여줘야 한다 → kend 상품 상세 "판매자 정보"에 노출.
 * 등록/재제출/승인 후 수정 세 곳에서 같은 입력칸·검증을 쓴다.
 */

// 일반 번호(02-123-4567, 010-1234-5678, 0505-123-4567) + 대표번호(1588-1234)
const PHONE_REGEX = /^(\d{2,4}-?\d{3,4}-?\d{4}|1\d{3}-?\d{4})$/;

// 통신판매업 신고번호: "제2026-서울서초-0000호" / "2026-서울서초-0000" (제·호, 앞뒤 공백 생략 허용)
// 가운데는 신고 관청(시도+시군구) 한글 약칭
const MAIL_ORDER_SALES_NUMBER_REGEX =
  /^(제\s?)?\d{4}-[가-힣]{2,}-\d{1,6}(\s?호)?$/;

export const csInfoShape = {
  csPhone: z
    .string()
    .trim()
    .regex(
      PHONE_REGEX,
      "숫자와 하이픈(-)으로 입력해주세요 (예: 02-1234-5678, 1588-1234)"
    ),
  csEmail: z
    .string()
    .trim()
    .pipe(z.email("올바른 이메일 형식으로 입력해주세요")),
  // Radix Checkbox는 체크 시에만 "on"을 전송한다
  mailOrderSalesExempt: z
    .literal("on")
    .optional()
    .transform((value) => value === "on"),
  // 면제 체크 시 입력칸이 disabled라 전송되지 않음(undefined)
  // 빈 문자열은 통과시키고(누락은 아래 refine에서 "입력 또는 면제" 문구로 안내) 값이 있을 때만 형식 검사
  mailOrderSalesNumber: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || MAIL_ORDER_SALES_NUMBER_REGEX.test(value),
      "신고번호 형식으로 입력해주세요 (예: 제2026-서울서초-0000호)"
    )
    .optional(),
};

export const refineMailOrderSales = <
  T extends { mailOrderSalesExempt: boolean; mailOrderSalesNumber?: string },
>(
  data: T
) => data.mailOrderSalesExempt || !!data.mailOrderSalesNumber;

export const mailOrderSalesRefineOptions = {
  message: "통신판매업 신고번호를 입력하거나 '신고 면제'를 선택해주세요",
  path: ["mailOrderSalesNumber"],
  // zod 4는 다른 칸에 오류가 있으면 refine을 건너뛴다 — 신고번호 누락도 같이 보여주기 위해 항상 실행
  when: () => true,
};

export const csInfoSchema = z
  .object(csInfoShape)
  .refine(refineMailOrderSales, mailOrderSalesRefineOptions);

type CsInfoErrors = Partial<
  Record<"csPhone" | "csEmail" | "mailOrderSalesNumber", string[]>
>;

export default function SellerCsInfoFields({
  defaultValues,
  errors,
}: {
  defaultValues?: {
    cs_phone: string | null;
    cs_email: string | null;
    mail_order_sales_number: string | null;
    mail_order_sales_exempt: boolean | null;
  };
  errors?: CsInfoErrors;
}) {
  const [exempt, setExempt] = useState(
    defaultValues?.mail_order_sales_exempt ?? false
  );

  return (
    <>
      <p className="px-4 text-xs text-muted-foreground">
        전자상거래법에 따라 KEND 상품 상세 화면의 "판매자 정보"에 구매자에게
        그대로 노출되는 정보입니다.
      </p>
      <TextField
        id="csPhone"
        name="csPhone"
        label="고객센터 전화번호"
        direction="row"
        className="w-1/3"
        placeholder="예: 02-1234-5678"
        defaultValue={defaultValues?.cs_phone ?? undefined}
      />
      <FieldError messages={errors?.csPhone} />
      <TextField
        id="csEmail"
        name="csEmail"
        // type="email"을 쓰면 브라우저 자체 말풍선으로 먼저 막혀 다른 칸(빨간 문구)과 안내 방식이
        // 달라짐 → 서버 검증 문구로 통일, 모바일 키보드만 이메일용으로
        inputMode="email"
        autoComplete="email"
        label="고객센터 이메일"
        direction="row"
        className="w-1/3"
        placeholder="예: cs@example.com"
        defaultValue={defaultValues?.cs_email ?? undefined}
      />
      <FieldError messages={errors?.csEmail} />
      <Separator />
      <TextField
        id="mailOrderSalesNumber"
        name="mailOrderSalesNumber"
        label="통신판매업 신고번호"
        direction="row"
        className="w-1/3"
        placeholder={exempt ? "신고 면제" : "예: 제2026-서울서초-0000호"}
        disabled={exempt}
        defaultValue={defaultValues?.mail_order_sales_number ?? undefined}
      />
      <div className="flex items-center gap-2 pl-52">
        <Checkbox
          id="mailOrderSalesExempt"
          name="mailOrderSalesExempt"
          checked={exempt}
          onCheckedChange={(checked) => setExempt(checked === true)}
        />
        <Label
          htmlFor="mailOrderSalesExempt"
          className="text-sm font-normal text-muted-foreground"
        >
          신고 면제 대상입니다 (간이과세자 등)
        </Label>
      </div>
      <FieldError messages={errors?.mailOrderSalesNumber} />
    </>
  );
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="pl-52 text-sm text-destructive">{messages[0]}</p>;
}

// 기존(2026-11-30 이전) 판매자는 값이 비어 있다 — 안내 배너 노출 판단용
export const isCsInfoMissing = (seller: {
  cs_phone: string | null;
  cs_email: string | null;
  mail_order_sales_number: string | null;
  mail_order_sales_exempt: boolean | null;
}) =>
  !seller.cs_phone ||
  !seller.cs_email ||
  (!seller.mail_order_sales_exempt && !seller.mail_order_sales_number);
