import { useState } from "react";
import { Form, Link, useNavigation } from "react-router";
import { z } from "zod";
import Card from "~/common/components/card";
import Content from "~/common/components/content";
import TextField from "~/common/components/text-field";
import Title from "~/common/components/title";
import { Button } from "~/common/components/ui/button";
import { Checkbox } from "~/common/components/ui/checkbox";
import { Label } from "~/common/components/ui/label";
import { getDomains } from "~/features/system/queries";
import { generateTempPassword } from "~/lib/auth-flags";
import { makeSSRClient } from "~/supa-client";
import { makeAdminClient, requireAdministrator } from "~/supa-admin-client.server";
import {
  createSellerAccount,
  deleteSellerAccount,
} from "../accounts.server";
import { createSellerInformation } from "../mutations";
import SellerInfoFields, {
  sellerInfoSchema,
} from "../components/seller-info-fields";
import CopyableCredentials from "../components/copyable-credentials";
import type { Route } from "./+types/create-seller-account-page";

/**
 * 관리자 판매자 계정 발급 — 가입 경로 2가지 중 "관리자 발급" 경로.
 * (다른 하나는 판매자 직접 가입 /auth/join → 정보 제출 → 승인)
 * - 판매자 정보를 함께 입력하면 바로 승인(APPROVED) — 판매자는 로그인 즉시 이용 가능
 * - 비워두면 판매자가 첫 로그인 후 직접 정보를 입력하고 기존 승인 절차를 거친다
 * - 어느 쪽이든 첫 로그인 시 임시 비밀번호 변경 화면으로 강제 이동
 */

const accountSchema = z.object({
  email: z.email("올바른 이메일 형식으로 입력해주세요"),
  username: z.string().trim().min(2, "이름을 2자 이상 입력해주세요"),
  password: z.string().min(8, "임시 비밀번호는 8자 이상이어야 합니다"),
});

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  await requireAdministrator(client);
  const domains = await getDomains(client);
  // 서버에서 만들어 내려준다(화면에서 만들면 서버/브라우저 값이 달라 hydration 경고)
  return { domains, initialPassword: generateTempPassword() };
};

export const action = async ({ request }: Route.ActionArgs) => {
  const { client } = makeSSRClient(request);
  await requireAdministrator(client);

  const formData = await request.formData();
  const values = Object.fromEntries(formData);
  const withSellerInfo = formData.get("withSellerInfo") === "on";

  const account = accountSchema.safeParse(values);
  // 판매자 정보도 계정 만들기 전에 먼저 검증 — 계정만 생기고 정보 저장이 실패하는 일을 줄인다
  const sellerInfo = withSellerInfo ? sellerInfoSchema.safeParse(values) : null;

  if (!account.success || (sellerInfo && !sellerInfo.success)) {
    return {
      ok: false as const,
      formErrors: {
        ...(account.success ? {} : account.error.flatten().fieldErrors),
        ...(sellerInfo && !sellerInfo.success
          ? sellerInfo.error.flatten().fieldErrors
          : {}),
      } as Partial<Record<string, string[]>>,
    };
  }

  const admin = makeAdminClient();
  let userId: string;
  try {
    const user = await createSellerAccount(admin, account.data);
    userId = user.id;
  } catch (error: any) {
    const duplicated =
      error?.code === "email_exists" || /already/i.test(error?.message ?? "");
    return {
      ok: false as const,
      error: duplicated
        ? "이미 가입된 이메일입니다. 구매자(KEND 앱) 계정으로 쓰는 이메일도 사용할 수 없습니다."
        : `계정 생성에 실패했습니다: ${error?.message ?? "알 수 없는 오류"}`,
    };
  }

  let sellerCode: string | null = null;
  if (sellerInfo?.success) {
    try {
      // 저장은 관리자 본인 클라이언트(RLS: 관리자는 대리 등록 허용)로 — 서비스 롤 사용 최소화
      const seller = await createSellerInformation(client, {
        ...sellerInfo.data,
        userId,
        status: "APPROVED",
      });
      sellerCode = seller.seller_code;
    } catch (error: any) {
      // 정보 저장 실패 시 방금 만든 계정을 지워 "정보 없는 계정"이 의도치 않게 남지 않게 한다
      await deleteSellerAccount(admin, userId).catch(() => {});
      return {
        ok: false as const,
        error: `판매자 정보 저장에 실패해 계정 생성을 취소했습니다: ${error?.message ?? "알 수 없는 오류"}`,
      };
    }
  }

  return {
    ok: true as const,
    email: account.data.email,
    password: account.data.password,
    sellerCode,
  };
};

export default function CreateSellerAccountPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const [password, setPassword] = useState(loaderData.initialPassword);
  const [withSellerInfo, setWithSellerInfo] = useState(false);
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  if (actionData?.ok) {
    return (
      <Content className="space-y-4">
        <Title title="판매자 계정 생성" />
        <Card className="border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950">
          <h2 className="text-lg font-bold text-emerald-700 dark:text-emerald-400">계정을 만들었습니다</h2>
          <p className="text-sm text-muted-foreground">
            {actionData.sellerCode
              ? `판매자 정보도 함께 등록되어 바로 승인되었습니다 (판매자 코드 ${actionData.sellerCode}). 판매자는 로그인 즉시 이용할 수 있습니다.`
              : "판매자 정보는 아직 없습니다. 판매자가 로그인한 뒤 직접 입력하면 승인 대기 목록에 올라옵니다."}
          </p>
        </Card>
        <Card>
          <h2 className="text-xl font-bold">판매자에게 전달할 로그인 정보</h2>
          <CopyableCredentials email={actionData.email} password={actionData.password} />
          <p className="px-4 text-xs text-muted-foreground">
            임시 비밀번호는 이 화면을 벗어나면 다시 볼 수 없습니다. 잊어버리면
            판매자 관리 목록에서 재발급할 수 있습니다. 판매자는 첫 로그인 때 새
            비밀번호로 바꾸게 됩니다.
          </p>
        </Card>
        <div className="flex justify-end gap-2">
          <Button variant="outline" asChild>
            <Link to="/system/sellers/new" reloadDocument>
              계정 하나 더 만들기
            </Link>
          </Button>
          <Button asChild>
            <Link to="/system/sellers">판매자 관리 목록으로</Link>
          </Button>
        </div>
      </Content>
    );
  }

  const formErrors =
    actionData && "formErrors" in actionData ? actionData.formErrors : undefined;
  const error = actionData && "error" in actionData ? actionData.error : undefined;

  return (
    <Content className="space-y-4">
      <Title title="판매자 계정 생성" />
      <Card className="bg-muted/40">
        <p className="text-sm text-muted-foreground">
          관리자가 판매자 대신 로그인 계정을 만들어 전달하는 화면입니다. 판매자
          정보(사업자 정보·정산 계좌 등)를 오프라인으로 받았다면 함께 입력하세요.
          함께 입력하면 별도 승인 없이 바로 이용할 수 있습니다.
        </p>
      </Card>

      <Form method="post" className="space-y-5">
        <Card>
          <h2 className="text-xl font-bold">계정 정보</h2>
          <TextField
            id="email"
            name="email"
            label="이메일(로그인 아이디)"
            direction="row"
            className="w-1/3"
            inputMode="email"
            autoComplete="off"
          />
          <FieldError messages={formErrors?.email} />
          <TextField
            id="username"
            name="username"
            label="이름"
            direction="row"
            className="w-1/3"
            autoComplete="off"
          />
          <FieldError messages={formErrors?.username} />
          <TextField
            id="password"
            name="password"
            label="임시 비밀번호"
            direction="row"
            className="w-1/3 font-mono"
            autoComplete="off"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            outsideAdornment={
              <Button
                type="button"
                variant="outline"
                onClick={() => setPassword(generateTempPassword())}
              >
                다시 생성
              </Button>
            }
          />
          <FieldError messages={formErrors?.password} />
          <p className="pl-52 text-xs text-muted-foreground">
            판매자는 이 비밀번호로 처음 로그인한 뒤 바로 새 비밀번호로 바꾸게
            됩니다.
          </p>
        </Card>

        <Card>
          <div className="flex items-center gap-2 px-4">
            <Checkbox
              id="withSellerInfo"
              name="withSellerInfo"
              checked={withSellerInfo}
              onCheckedChange={(checked) => setWithSellerInfo(checked === true)}
            />
            <Label htmlFor="withSellerInfo" className="text-sm">
              판매자 정보도 함께 등록합니다 (바로 승인)
            </Label>
          </div>
          {!withSellerInfo && (
            <p className="px-4 text-xs text-muted-foreground">
              선택하지 않으면 판매자가 로그인한 뒤 직접 정보를 입력하고, 관리자
              승인을 거쳐 이용하게 됩니다.
            </p>
          )}
        </Card>

        {withSellerInfo && (
          <SellerInfoFields domains={loaderData.domains} errors={formErrors} />
        )}

        <div className="flex items-center justify-end gap-3">
          {(formErrors || error) && (
            <p className="text-sm text-destructive">
              {error ??
                "입력하지 않았거나 형식이 맞지 않는 항목이 있습니다. 다시 확인해주세요."}
            </p>
          )}
          <Button variant="outline" asChild>
            <Link to="/system/sellers">취소</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "만드는 중..." : "계정 만들기"}
          </Button>
        </div>
      </Form>
    </Content>
  );
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="pl-52 text-sm text-destructive">{messages[0]}</p>;
}
