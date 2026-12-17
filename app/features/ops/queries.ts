import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import type { OpsAlertTab } from "./constrants";

export type OpsAlert = Database["public"]["Tables"]["ops_alerts"]["Row"] & {
  resolver_nickname: string | null;
};

// 해결된 알림은 계속 쌓이므로 최근 것만 본다
const RESOLVED_LIMIT = 200;

export const getOpsAlerts = async (
  client: SupabaseClient<Database>,
  tab: OpsAlertTab
): Promise<OpsAlert[]> => {
  let query = client
    .from("ops_alerts")
    .select("*, resolver:profiles!ops_alerts_resolved_by_profiles_profile_id_fk(nickname)");

  if (tab === "open") {
    query = query.is("resolved_at", null).order("last_at", { ascending: false });
  } else if (tab === "resolved") {
    query = query
      .not("resolved_at", "is", null)
      .order("resolved_at", { ascending: false })
      .limit(RESOLVED_LIMIT);
  } else {
    query = query.order("last_at", { ascending: false }).limit(RESOLVED_LIMIT);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(({ resolver, ...alert }) => ({
    ...alert,
    resolver_nickname: (resolver as { nickname: string } | null)?.nickname ?? null,
  }));
};

// 사이드바·대시보드 배지 — 미해결 알림 수
export const getOpenOpsAlertCount = async (client: SupabaseClient): Promise<number> => {
  const { count, error } = await client
    .from("ops_alerts")
    .select("id", { count: "exact", head: true })
    .is("resolved_at", null);
  if (error) throw error;
  return count ?? 0;
};
