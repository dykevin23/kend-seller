import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import { getUserById } from "~/features/users/queries";

/**
 * 서비스 롤 키 클라이언트 — RLS를 우회하는 최고 권한이라 아래 규칙을 지킨다.
 * - 파일명 `.server.ts`: 브라우저 번들에 절대 포함되지 않는다(React Router 규칙).
 * - 계정 생성·비밀번호 재발급처럼 Supabase Auth 관리자 API가 꼭 필요한 곳에서만 쓴다.
 *   일반 조회·저장은 지금처럼 로그인 사용자 클라이언트(RLS 적용)로 한다.
 * - 관리자 화면에서 쓸 때는 반드시 requireAdministrator로 호출자를 먼저 확인한다.
 */
export const makeAdminClient = () => {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY 환경변수가 설정되지 않았습니다.");
  }
  return createClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
};

// 로그인 사용자 클라이언트로 호출자가 administrator인지 확인 — 아니면 403
export const requireAdministrator = async (client: SupabaseClient<Database>) => {
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw new Response("Unauthorized", { status: 401 });

  const profile = await getUserById(client, { id: user.id }).catch(() => null);
  if (!profile || profile.role !== "administrator") {
    throw new Response("Forbidden", { status: 403 });
  }
  return user;
};
