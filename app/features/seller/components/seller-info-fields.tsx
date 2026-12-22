import { useState } from "react";
import { z } from "zod";
import Card from "~/common/components/card";
import DaumPostCodeModal, {
  type IAddressType,
} from "~/common/components/daum-post-code-modal";
import Select from "~/common/components/select";
import TextField from "~/common/components/text-field";
import { Separator } from "~/common/components/ui/separator";
import { BUSINESS_TYPES, BANK_LIST } from "../constrants";
import SellerCsInfoFields, {
  csInfoShape,
  mailOrderSalesRefineOptions,
  refineMailOrderSales,
} from "./seller-cs-info-fields";

/**
 * 판매자 정보 입력칸(기본정보·고객 문의 정보·정산 계좌) + 검증 스키마.
 * 판매자 본인 등록/재제출(/seller/information/submit)과
 * 관리자 대리 등록(/system/sellers/new)이 같은 칸·같은 검증을 쓴다.
 */
export const sellerInfoSchema = z
  .object({
    bizrNo: z.string().length(10).nonempty(),
    representativeName: z.string().min(2),
    companyName: z.string().min(1),
    zoneCode: z.string().max(6),
    address: z.string(),
    addressDetail: z.string(),
    business: z.string(),
    domain: z.string(),
    bankName: z.string().nonempty("정산 계좌 은행을 선택해주세요"),
    accountNumber: z
      .string()
      .regex(/^\d{8,20}$/, "계좌번호는 '-' 없이 숫자 8~20자리로 입력해주세요"),
    accountHolderName: z.string().nonempty("예금주명을 입력해주세요"),
    ...csInfoShape,
  })
  .refine(refineMailOrderSales, mailOrderSalesRefineOptions);

export type SellerInfoFormErrors = Partial<Record<string, string[]>>;

type SellerDefaults = {
  bizr_no: string;
  representative_name: string;
  name: string;
  zone_code: string;
  address: string;
  address_detail: string;
  business: string;
  domain_id: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_holder_name: string | null;
  cs_phone: string | null;
  cs_email: string | null;
  mail_order_sales_number: string | null;
  mail_order_sales_exempt: boolean | null;
};

export default function SellerInfoFields({
  domains,
  seller,
  errors,
}: {
  domains: { id: string | number; name: string }[];
  seller?: SellerDefaults;
  errors?: SellerInfoFormErrors;
}) {
  const [address, setAddress] = useState<IAddressType | undefined>(
    seller
      ? { zoneCode: seller.zone_code, address: seller.address, addressType: "" }
      : undefined
  );

  return (
    <>
      <Card>
        <h2 className="text-xl font-bold">기본정보</h2>
        <TextField
          id="bizrNo"
          name="bizrNo"
          label="사업자 등록번호"
          direction="row"
          className="w-1/4"
          defaultValue={seller?.bizr_no}
        />
        <Separator />
        <TextField
          id="representativeName"
          name="representativeName"
          label="대표자 명"
          direction="row"
          className="w-1/3"
          defaultValue={seller?.representative_name}
        />
        <TextField
          id="companyName"
          name="companyName"
          label="상호명"
          direction="row"
          className="w-1/3"
          defaultValue={seller?.name}
        />
        <div className="flex flex-col gap-2">
          <TextField
            label="사업장 주소"
            direction="row"
            placeholder="우편번호"
            className="w-1/4"
            id="zoneCode"
            name="zoneCode"
            readOnly
            value={address?.zoneCode}
            outsideAdornment={<DaumPostCodeModal onComplete={setAddress} />}
          />

          <TextField
            id="address"
            name="address"
            label=""
            direction="row"
            placeholder="기본주소"
            readOnly
            className="w-2/3"
            value={address?.address}
          />
          <TextField
            id="addressDetail"
            name="addressDetail"
            label=""
            direction="row"
            placeholder="상세주소"
            className="w-2/3"
            defaultValue={seller?.address_detail}
          />
        </div>
        <Select
          id="business"
          name="business"
          label="비즈니스 형태"
          options={BUSINESS_TYPES.map((type) => ({
            label: type.label,
            value: type.value,
          }))}
          direction="row"
          className="w-1/4"
          defaultValue={seller?.business}
        />
        <Select
          id="domain"
          name="domain"
          label="대표 서비스"
          options={domains.map((domain) => ({
            label: domain.name,
            value: domain.id + "",
          }))}
          direction="row"
          className="w-1/4"
          defaultValue={seller?.domain_id ?? undefined}
        />
      </Card>
      <Card>
        <h2 className="text-xl font-bold">고객 문의 정보</h2>
        <SellerCsInfoFields defaultValues={seller} errors={errors} />
      </Card>
      <Card>
        <h2 className="text-xl font-bold">정산 계좌</h2>
        <p className="px-4 text-xs text-muted-foreground">
          매출 정산금을 지급받을 계좌입니다. 아직 계좌 실명 확인(1원 인증)은
          지원하지 않아 입력하신 정보 그대로 저장되니, 정확히 입력해주세요.
        </p>
        <Select
          id="bankName"
          name="bankName"
          label="은행"
          options={BANK_LIST.map((bank) => ({
            label: bank.label,
            value: bank.value,
          }))}
          direction="row"
          className="w-1/4"
          defaultValue={seller?.bank_name ?? undefined}
        />
        <TextField
          id="accountNumber"
          name="accountNumber"
          label="계좌번호"
          direction="row"
          className="w-1/3"
          placeholder="'-' 없이 숫자만 입력"
          defaultValue={seller?.account_number ?? undefined}
        />
        <TextField
          id="accountHolderName"
          name="accountHolderName"
          label="예금주명"
          direction="row"
          className="w-1/4"
          defaultValue={seller?.account_holder_name ?? undefined}
        />
      </Card>
    </>
  );
}
