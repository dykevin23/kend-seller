import { Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import TextField from "~/common/components/text-field";
import { Button } from "~/common/components/ui/button";
import { Separator } from "~/common/components/ui/separator";
import { mustChangePassword } from "~/lib/auth-flags";
import { makeSSRClient } from "~/supa-client";
import { makeAdminClient } from "~/supa-admin-client.server";
import { clearMustChangePassword } from "~/features/seller/accounts.server";
import type { Route } from "./+types/change-password-page";

/**
 * 관리자가 발급한 임시 비밀번호로 처음 로그인했을 때만 들어오는 화면.
 * 이미 로그인한 상태(임시 비밀번호로 본인 확인 완료)라 추가 인증 없이 새 비밀번호만 받는다.
 * 로그인 상태의 일반 비밀번호 변경·비밀번호 찾기와는 별개 기능(그쪽은 kend와 논의 대기).
 */

const formSchema = z
  .object({
    password: z.string().min(8, "비밀번호는 8자 이상이어야 합니다"),
    passwordCheck: z.string(),
  })
  .refine((data) => data.password === data.passwordCheck, {
    message: "비밀번호가 일치하지 않습니다",
    path: ["passwordCheck"],
  });

const requireFlaggedUser = async (request: Request) => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw redirect("/auth/login", { headers });
  // 변경 대상이 아니면(직접 가입 판매자·이미 바꾼 판매자) 이 화면을 쓸 일이 없다
  if (!mustChangePassword(user)) throw redirect("/", { headers });
  return { client, headers, user };
};

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { user } = await requireFlaggedUser(request);
  return { email: user.email ?? "" };
};

export const action = async ({ request }: Route.ActionArgs) => {
  const { client, headers, user } = await requireFlaggedUser(request);

  const formData = await request.formData();
  const parsed = formSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { formErrors: parsed.error.flatten().fieldErrors };
  }

  const { error } = await client.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "임시 비밀번호와 다른 비밀번호를 입력해주세요."
          : error.code === "weak_password"
            ? "비밀번호가 너무 단순합니다. 다른 비밀번호를 입력해주세요."
            : `비밀번호 변경에 실패했습니다: ${error.message}`,
    };
  }

  // 표시는 app_metadata라 판매자 본인 권한으로는 못 지운다 → 서버에서 서비스 롤로 해제
  await clearMustChangePassword(makeAdminClient(), user.id);

  return redirect("/", { headers });
};

export default function ChangePasswordPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const formErrors =
    actionData && "formErrors" in actionData ? actionData.formErrors : undefined;
  const error = actionData && "error" in actionData ? actionData.error : undefined;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            K
          </span>
          <div className="text-center">
            <p className="text-lg font-bold tracking-tight">새 비밀번호 설정</p>
            <p className="text-sm text-muted-foreground">
              관리자가 발급한 임시 비밀번호로 로그인하셨습니다.
              <br />
              계속하려면 새 비밀번호를 정해주세요.
            </p>
          </div>
        </div>

        <Form
          className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-8 shadow-sm"
          method="post"
        >
          <p className="text-sm">
            <span className="text-muted-foreground">아이디 </span>
            {loaderData.email}
          </p>
          <div className="flex flex-col gap-2">
            <TextField
              id="password"
              name="password"
              type="password"
              placeholder="새 비밀번호 (8자 이상)"
              autoComplete="new-password"
            />
            {formErrors?.password && (
              <p className="text-sm text-destructive">{formErrors.password[0]}</p>
            )}
            <TextField
              id="passwordCheck"
              name="passwordCheck"
              type="password"
              placeholder="새 비밀번호 확인"
              autoComplete="new-password"
            />
            {formErrors?.passwordCheck && (
              <p className="text-sm text-destructive">
                {formErrors.passwordCheck[0]}
              </p>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <Separator />

          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? "변경 중..." : "비밀번호 변경"}
          </Button>
          <div className="flex justify-center">
            <Link to="/auth/logout" className="text-xs text-muted-foreground">
              로그아웃
            </Link>
          </div>
        </Form>
      </div>
    </div>
  );
}
