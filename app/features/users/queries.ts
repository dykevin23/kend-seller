import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "react-router";
import type { Database } from "~/supa-client";

export const getUserById = async (
  client: SupabaseClient<Database>,
  { id }: { id: string }
) => {
  const { data, error } = await client
    .from("profiles")
    .select(
      `
        profile_id,
        nickname,
        username,
        avatar,
        introduction,
        comment,
        role
      `
    )
    .in("role", ["seller", "administrator"])
    .eq("profile_id", id)
    // 구매자(customer) 계정이면 0행 → null. .single()은 오류를 던져 화면이 깨졌다
    // (로컬에선 kend:5173과 쿠키를 공유해 kend 구매자 세션이 그대로 들어온다)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const getLoggedInUserId = async (client: SupabaseClient<Database>) => {
  const { data, error } = await client.auth.getUser();
  if (error || data.user === null) {
    throw redirect("/auth/login");
  }

  return data.user.id;
};
