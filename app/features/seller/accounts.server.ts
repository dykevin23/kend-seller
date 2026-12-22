import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import { MUST_CHANGE_PASSWORD_KEY } from "~/lib/auth-flags";

/**
 * 판매자 "계정"(로그인 아이디) 관리 — 관리자 전용.
 * 이메일은 auth.users에만 있어 서비스 롤 클라이언트(makeAdminClient)로 읽는다.
 * 호출 전에 반드시 requireAdministrator로 호출자를 확인할 것.
 */

export type SellerAccount = {
  userId: string;
  email: string;
  username: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  mustChangePassword: boolean;
  sellerId: string | null; // 판매자 정보(admin_sellers) 연결 — 없으면 정보 미등록
};

export const listSellerAccounts = async (
  admin: SupabaseClient<Database>
): Promise<SellerAccount[]> => {
  const [{ data: profiles, error: profileError }, { data: members, error: memberError }] =
    await Promise.all([
      admin
        .from("profiles")
        .select("profile_id, username, created_at")
        .eq("role", "seller")
        .order("created_at", { ascending: false }),
      admin.from("admin_seller_members").select("user_id, seller_id"),
    ]);
  if (profileError) throw profileError;
  if (memberError) throw memberError;

  const sellerByUser = new Map(
    (members ?? []).map((member) => [member.user_id, member.seller_id])
  );

  // 판매자 수가 적은 초기 단계라 계정별 조회로 충분(수백 명 단위가 되면 listUsers 페이지 조회로 교체)
  const accounts = await Promise.all(
    (profiles ?? []).map(async (profile) => {
      const { data } = await admin.auth.admin.getUserById(profile.profile_id);
      const user = data?.user;
      return {
        userId: profile.profile_id,
        email: user?.email ?? "-",
        username: profile.username,
        createdAt: profile.created_at,
        lastSignInAt: user?.last_sign_in_at ?? null,
        mustChangePassword: user?.app_metadata?.[MUST_CHANGE_PASSWORD_KEY] === true,
        sellerId: sellerByUser.get(profile.profile_id) ?? null,
      };
    })
  );
  return accounts;
};

// 관리자 화면에서 넘어온 userId가 실제 판매자 계정인지 확인 — 관리자·구매자 계정의
// 비밀번호를 이 기능으로 바꾸지 못하게 막는다
export const assertSellerAccount = async (
  admin: SupabaseClient<Database>,
  userId: string
) => {
  const { data, error } = await admin
    .from("profiles")
    .select("role")
    .eq("profile_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.role !== "seller") {
    throw new Response("판매자 계정이 아닙니다.", { status: 400 });
  }
};

// 관리자 계정 발급 — 이메일 인증 없이 바로 로그인 가능, 첫 로그인 시 비밀번호 변경 강제.
// user_metadata.role="seller"면 DB 트리거(handle_new_user)가 판매자 프로필을 만든다(직접 가입과 동일)
export const createSellerAccount = async (
  admin: SupabaseClient<Database>,
  { email, username, password }: { email: string; username: string; password: string }
) => {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, role: "seller" },
    app_metadata: { [MUST_CHANGE_PASSWORD_KEY]: true },
  });
  if (error) throw error;
  return data.user;
};

export const resetSellerPassword = async (
  admin: SupabaseClient<Database>,
  userId: string,
  password: string
) => {
  await assertSellerAccount(admin, userId);
  const { data, error } = await admin.auth.admin.updateUserById(userId, {
    password,
    app_metadata: { [MUST_CHANGE_PASSWORD_KEY]: true },
  });
  if (error) throw error;
  return data.user;
};

export const clearMustChangePassword = async (
  admin: SupabaseClient<Database>,
  userId: string
) => {
  const { error } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { [MUST_CHANGE_PASSWORD_KEY]: false },
  });
  if (error) throw error;
};

// 계정 생성 직후 판매자 정보 저장이 실패했을 때 되돌리기용
export const deleteSellerAccount = async (
  admin: SupabaseClient<Database>,
  userId: string
) => {
  await admin.auth.admin.deleteUser(userId);
};
