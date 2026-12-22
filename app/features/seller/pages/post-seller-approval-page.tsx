import { z } from "zod";
import type { Route } from "./+types/post-seller-approval-page";
import { makeSSRClient } from "~/supa-client";
import { approveSeller, rejectSeller } from "../mutations";
import { makeAdminClient, requireAdministrator } from "~/supa-admin-client.server";
import { resetSellerPassword } from "../accounts.server";
import { generateTempPassword } from "~/lib/auth-flags";

const approveSchema = z.object({
  intent: z.literal("approve"),
  sellerId: z.string().uuid(),
});

const rejectSchema = z.object({
  intent: z.literal("reject"),
  sellerId: z.string().uuid(),
  reason: z.string().min(1, "반려 사유를 입력해주세요"),
});

const resetPasswordSchema = z.object({
  intent: z.literal("resetPassword"),
  userId: z.string().uuid(),
});

export const action = async ({ request }: Route.ActionArgs) => {
  const { client } = makeSSRClient(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  // 임시 비밀번호 재발급 — 서비스 롤 키를 쓰므로 호출자가 관리자인지 먼저 확인
  // (승인/반려는 RLS가 막아주지만 Auth 관리자 API는 RLS 밖이라 여기서 직접 막아야 한다)
  if (intent === "resetPassword") {
    await requireAdministrator(client);
    const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0].message };
    }

    const password = generateTempPassword();
    const user = await resetSellerPassword(
      makeAdminClient(),
      parsed.data.userId,
      password
    );
    return { ok: true, email: user.email ?? "-", password };
  }

  if (intent === "approve") {
    const parsed = approveSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0].message };
    }

    await approveSeller(client, parsed.data.sellerId);
    return { ok: true };
  }

  if (intent === "reject") {
    const parsed = rejectSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0].message };
    }

    await rejectSeller(client, parsed.data.sellerId, parsed.data.reason);
    return { ok: true };
  }

  return { ok: false, error: "잘못된 요청입니다" };
};
