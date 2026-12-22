import Card from "~/common/components/card";
import Content from "~/common/components/content";
import Title from "~/common/components/title";
import { Separator } from "~/common/components/ui/separator";
import { Label } from "~/common/components/ui/label";
import type { Route } from "./+types/submit-seller-information-page";
import { makeSSRClient } from "~/supa-client";
import { getDomains } from "~/features/system/queries";
import { createHashtag } from "~/features/system/mutations";
import { Form, useNavigation } from "react-router";
import { Button } from "~/common/components/ui/button";
import { useCallback, useState } from "react";
import { getLoggedInUserId } from "~/features/users/queries";
import {
  createSellerInformation,
  updateSellerInformation,
  updateSellerCsInfo,
  setSellerHashtags,
} from "../mutations";
import { getSellerInfo, getSellerHashtags } from "../queries";
import { getSellerLogoUrl } from "../storage";
import SellerLogoUpload from "../components/seller-logo-upload";
import SellerHashtagInput from "../components/seller-hashtag-input";
import SellerCsInfoFields, {
  csInfoSchema,
  isCsInfoMissing,
} from "../components/seller-cs-info-fields";
import SellerStepIndicator from "../components/seller-step-indicator";
import SellerInfoFields, {
  sellerInfoSchema,
} from "../components/seller-info-fields";

const formSchema = sellerInfoSchema;

export const action = async ({ request }: Route.ActionArgs) => {
  const formData = await request.formData();
  const intent = formData.get("intent");
  const { client } = makeSSRClient(request);

  // Step 2: 해시태그 저장
  if (intent === "saveHashtags") {
    const seller = await getSellerInfo(client);
    if (!seller) return { ok: false };

    const hashtagsJson = formData.get("hashtags") as string;
    const hashtagNames: string[] = JSON.parse(hashtagsJson);

    const hashtagIds: string[] = [];
    for (const name of hashtagNames) {
      const hashtag = await createHashtag(client, name);
      hashtagIds.push(hashtag.id);
    }

    await setSellerHashtags(client, seller.id, hashtagIds);
    return { ok: true };
  }

  // 승인 완료 판매자의 고객 문의 정보 수정 — 승인 상태 유지
  if (intent === "saveCsInfo") {
    const { success, data, error } = csInfoSchema.safeParse(
      Object.fromEntries(formData)
    );

    if (!success) {
      return { intent, formErrors: error.flatten().fieldErrors };
    }

    const seller = await getSellerInfo(client);
    if (!seller || seller.status !== "APPROVED") return { ok: false };

    await updateSellerCsInfo(client, seller.id, data);
    return { intent, ok: true };
  }

  // 반려 후 재제출: 정보 갱신 + 상태 PENDING으로 리셋
  if (intent === "resubmit") {
    const { success, data, error } = formSchema.safeParse(
      Object.fromEntries(formData)
    );

    if (!success) {
      return { formErrors: error.flatten().fieldErrors };
    }

    const seller = await getSellerInfo(client);
    if (!seller) return { ok: false };

    await updateSellerInformation(client, seller.id, data);

    return { ok: true };
  }

  // Step 1: 기본정보 등록
  const { success, data, error } = formSchema.safeParse(
    Object.fromEntries(formData)
  );

  if (!success) {
    return { formErrors: error.flatten().fieldErrors };
  }

  const userId = await getLoggedInUserId(client);
  await createSellerInformation(client, { ...data, userId: userId });

  return { ok: true };
};

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const domains = await getDomains(client);
  const seller = await getSellerInfo(client);

  let hashtags: { id: string; name: string }[] = [];
  let logoUrl = "";

  if (seller) {
    const hashtagsData = await getSellerHashtags(client, seller.id);
    hashtags = hashtagsData.map((h) => ({
      id: h.hashtags?.id ?? h.hashtag_id,
      name: h.hashtags?.name ?? "",
    }));
    logoUrl = getSellerLogoUrl(client, seller.seller_code);
  }

  return { domains, seller, hashtags, logoUrl };
};

export default function SubmitSellerInformationPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { seller, hashtags, logoUrl } = loaderData;

  const [hasChanges, setHasChanges] = useState(false);
  const handleHashtagChanged = useCallback((changed: boolean) => {
    setHasChanges(changed);
  }, []);

  const navigation = useNavigation();
  const isSavingCsInfo =
    navigation.state !== "idle" &&
    navigation.formData?.get("intent") === "saveCsInfo";
  const csInfoResult =
    actionData && "intent" in actionData && actionData.intent === "saveCsInfo"
      ? actionData
      : undefined;
  const csInfoErrors =
    csInfoResult && "formErrors" in csInfoResult
      ? csInfoResult.formErrors
      : undefined;
  const csInfoSaved = !!csInfoResult && "ok" in csInfoResult && csInfoResult.ok;
  // 저장 후 다시 불러온 값으로 입력칸(면제 체크 상태 포함)을 초기화
  const csInfoKey = `${seller?.cs_phone}|${seller?.cs_email}|${seller?.mail_order_sales_number}|${seller?.mail_order_sales_exempt}`;

  // seller가 없으면 Step 1 (등록 모드)
  if (!seller) {
    return (
      <SellerRegistrationForm
        loaderData={loaderData}
        actionData={actionData}
        intent="register"
      />
    );
  }

  // 승인 대기중이면 대기 안내 화면
  if (seller.status === "PENDING") {
    return <SellerPendingNotice seller={seller} />;
  }

  // 반려되었으면 사유 노출 + 재제출 폼
  if (seller.status === "REJECTED") {
    return (
      <SellerRegistrationForm
        loaderData={loaderData}
        actionData={actionData}
        seller={seller}
        intent="resubmit"
      />
    );
  }

  // 승인 완료(APPROVED)면 Step 2 (관리 모드)
  return (
    <Content>
      <Title title="판매자 정보 관리" />
      <div className="space-y-5">
        {/* 2026-11-30 이전 승인 판매자는 고객 문의 정보가 비어 있음 — 입력 안내 */}
        {isCsInfoMissing(seller) && (
          <Card className="border-warning-border bg-warning-background">
            <h2 className="text-lg font-bold text-warning">
              고객 문의 정보를 입력해주세요
            </h2>
            <p className="text-sm text-muted-foreground">
              전자상거래법에 따라 구매자에게 판매자의 고객센터 전화번호·이메일과
              통신판매업 신고번호를 보여줘야 합니다. 아래 "고객 문의 정보"를
              입력하고 저장해주세요.
            </p>
          </Card>
        )}

        {/* 대표 이미지 (로고) */}
        <Card>
          <h2 className="text-xl font-bold">대표 이미지</h2>
          <SellerLogoUpload sellerCode={seller.seller_code} logoUrl={logoUrl} />
        </Card>

        {/* 기본 정보 (읽기 전용) */}
        <Card>
          <h2 className="text-xl font-bold">기본정보</h2>
          <InfoRow label="판매자 코드" value={seller.seller_code} />
          <Separator />
          <InfoRow label="사업자 등록번호" value={seller.bizr_no} />
          <Separator />
          <InfoRow label="대표자 명" value={seller.representative_name} />
          <InfoRow label="상호명" value={seller.name} />
          <Separator />
          <InfoRow
            label="사업장 주소"
            value={`(${seller.zone_code}) ${seller.address} ${seller.address_detail}`}
          />
          <Separator />
          <InfoRow label="비즈니스 형태" value={seller.business} />
          <InfoRow label="대표 서비스" value={seller.domain_name ?? "-"} />
        </Card>

        {/* 고객 문의 정보 (승인 후에도 수정 가능 — 승인 상태 유지) */}
        <Form method="post" id="cs-info">
          <input type="hidden" name="intent" value="saveCsInfo" />
          <Card>
            <h2 className="text-xl font-bold">고객 문의 정보</h2>
            <SellerCsInfoFields
              key={csInfoKey}
              defaultValues={seller}
              errors={csInfoErrors}
            />
            <div className="flex items-center justify-end gap-3 px-4">
              {csInfoSaved && (
                <p className="text-sm text-muted-foreground">저장되었습니다.</p>
              )}
              <Button type="submit" disabled={isSavingCsInfo}>
                {isSavingCsInfo ? "저장 중..." : "저장"}
              </Button>
            </div>
          </Card>
        </Form>

        {/* 정산 계좌 (읽기 전용 — 최초 등록/재제출 시에만 입력 가능) */}
        <Card>
          <h2 className="text-xl font-bold">정산 계좌</h2>
          <InfoRow label="은행" value={seller.bank_name ?? "-"} />
          <Separator />
          <InfoRow label="계좌번호" value={seller.account_number ?? "-"} />
          <Separator />
          <InfoRow label="예금주명" value={seller.account_holder_name ?? "-"} />
        </Card>

        {/* 해시태그 */}
        {/* 수정 가능한 카드(고객 문의 정보·해시태그)는 각자 카드 안에 저장 버튼을 둔다 */}
        <Form method="post">
          <input type="hidden" name="intent" value="saveHashtags" />
          <Card>
            <h2 className="text-xl font-bold">해시태그</h2>
            <SellerHashtagInput
              initialHashtags={hashtags}
              onChanged={handleHashtagChanged}
            />
            <div className="flex justify-end px-4">
              <Button type="submit" disabled={!hasChanges}>
                저장
              </Button>
            </div>
          </Card>
        </Form>
      </div>
    </Content>
  );
}

function SellerPendingNotice({
  seller,
}: {
  seller: NonNullable<Route.ComponentProps["loaderData"]["seller"]>;
}) {
  return (
    <Content className="space-y-4">
      <Title title="판매자 정보 관리" />
      <SellerStepIndicator current={2} />
      <Card className="border-warning-border bg-warning-background">
        <h2 className="text-lg font-bold mb-2 text-warning">
          승인 대기 중입니다
        </h2>
        <p className="text-sm text-muted-foreground">
          제출하신 업체 정보를 관리자가 확인하고 있습니다. 승인이 끝나면 상품
          등록·주문 관리 등 모든 메뉴를 이용할 수 있고, 반려되면 이 화면에서
          사유를 확인하고 다시 제출할 수 있습니다.
        </p>
      </Card>
      <Card>
        <h2 className="text-xl font-bold">제출한 정보</h2>
        <InfoRow label="사업자 등록번호" value={seller.bizr_no} />
        <Separator />
        <InfoRow label="대표자 명" value={seller.representative_name} />
        <InfoRow label="상호명" value={seller.name} />
        <Separator />
        <InfoRow
          label="사업장 주소"
          value={`(${seller.zone_code}) ${seller.address} ${seller.address_detail}`}
        />
        <Separator />
        <InfoRow label="비즈니스 형태" value={seller.business} />
        <Separator />
        <CsInfoRows seller={seller} />
        <Separator />
        <InfoRow label="정산 계좌" value={seller.bank_name ?? "-"} />
        <InfoRow label="계좌번호" value={seller.account_number ?? "-"} />
        <InfoRow label="예금주명" value={seller.account_holder_name ?? "-"} />
      </Card>
    </Content>
  );
}

function SellerRegistrationForm({
  loaderData,
  actionData,
  seller,
  intent,
}: {
  loaderData: Route.ComponentProps["loaderData"];
  actionData: Route.ComponentProps["actionData"];
  seller?: NonNullable<Route.ComponentProps["loaderData"]["seller"]>;
  intent: "register" | "resubmit";
}) {
  const formErrors =
    actionData && "formErrors" in actionData ? actionData.formErrors : undefined;

  return (
    <Content className="space-y-4">
      <Title title={intent === "resubmit" ? "판매자 정보 관리" : "판매자 정보 입력"} />
      <SellerStepIndicator current={1} rejected={intent === "resubmit"} />
      {intent === "register" && (
        <Card className="bg-muted/40">
          <p className="text-sm text-muted-foreground">
            판매를 시작하려면 사업자 정보·고객 문의 정보·정산 계좌를 입력하고
            관리자 승인을 받아야 합니다. 승인 전에는 다른 메뉴를 이용할 수
            없습니다. 정산 계좌는 승인 후 수정할 수 없으니 정확히 입력해주세요.
          </p>
        </Card>
      )}

      {intent === "resubmit" && seller?.rejection_reason && (
        <Card className="border-destructive/30 bg-destructive/10">
          <h2 className="text-lg font-bold mb-2 text-destructive">
            승인 결과: 반려
          </h2>
          <p className="text-sm text-muted-foreground mb-3">
            제출하신 업체 정보가 반려되었습니다. 아래 사유를 확인하고 정보를
            수정한 뒤 다시 제출해주세요.
          </p>
          <p className="text-sm font-medium">{seller.rejection_reason}</p>
        </Card>
      )}

      <Form className="space-y-5" method="post">
        <input type="hidden" name="intent" value={intent} />
        <SellerInfoFields
          domains={loaderData.domains}
          seller={seller}
          errors={formErrors}
        />
        <div className="flex items-center justify-end gap-3">
          {formErrors && (
            <p className="text-sm text-destructive">
              입력하지 않았거나 형식이 맞지 않는 항목이 있습니다. 다시
              확인해주세요.
            </p>
          )}
          <Button type="submit">
            {intent === "resubmit" ? "재제출" : "등록"}
          </Button>
        </div>
      </Form>
    </Content>
  );
}

function CsInfoRows({
  seller,
}: {
  seller: NonNullable<Route.ComponentProps["loaderData"]["seller"]>;
}) {
  return (
    <>
      <InfoRow label="고객센터 전화번호" value={seller.cs_phone ?? "-"} />
      <InfoRow label="고객센터 이메일" value={seller.cs_email ?? "-"} />
      <InfoRow
        label="통신판매업 신고번호"
        value={
          seller.mail_order_sales_exempt
            ? "신고 면제"
            : (seller.mail_order_sales_number ?? "-")
        }
      />
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center">
      <Label className="w-40 shrink-0 text-muted-foreground">{label}</Label>
      <span className="text-sm">{value}</span>
    </div>
  );
}
