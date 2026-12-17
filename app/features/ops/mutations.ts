import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";

// 관리자 해결 처리 — 직접 UPDATE 권한이 없어 RPC만 사용(함수가 관리자·메모 확인)
export const resolveOpsAlert = async (
  client: SupabaseClient<Database>,
  { alertId, note }: { alertId: string; note: string }
) => {
  const { error } = await client.rpc("admin_resolve_ops_alert", {
    p_alert_id: alertId,
    p_note: note,
  });
  if (error) return { success: false as const, error: error.message };
  return { success: true as const };
};
