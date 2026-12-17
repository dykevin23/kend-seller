// 배송중(shipped/in_transit) 건을 주기적으로 스마트택배 API로 조회해
// deliveries/orders 상태를 갱신한다. pg_cron이 주기 호출한다.
import { createClient } from "npm:@supabase/supabase-js@2";

// courier_company enum → 스마트택배(SweetTracker) t_code
// 출처: GET https://info.sweettracker.co.kr/api/v1/companylist (2026-07 확인)
const COURIER_TO_SWEETTRACKER_CODE: Record<string, string> = {
  POST: "01",
  CJ: "04",
  HANJIN: "05",
  LOGEN: "06",
  LOTTE: "08",
  ILYANG: "11",
  DAESIN: "22",
  KDEXP: "23",
  GSM: "28",
  HDEXP: "32",
};

interface TrackingInfoResponse {
  level?: number;
  complete?: boolean;
  // 에러 코드 (101~106) — 스마트택배는 문자열("104")로 보낸다. 숫자와 바로 비교하면
  // 중단 코드(101/102/103/105)가 걸리지 않아 키 오류·한도 초과도 "건 건너뛰기"로 처리됐음 → Number로 맞춘다
  code?: string | number;
  msg?: string;
}

// 이번 실행 전체를 멈추는 코드: 키 자체 문제거나 요청 한도 초과
const ABORT_CODES = [101, 102, 103, 105];

// SweetTracker API에 반송(RTS)·장기미수령 전용 상태 코드가 없어(level은 1~6 순방향 진행단계뿐),
// 배송중 상태가 이 기간을 넘겨도 안 끝나면 판매자 수동확인이 필요하다고 본다
const STALLED_IN_TRANSIT_DAYS = 7;

// SUPABASE_SECRET_KEYS: 런타임이 주입하는 { 키이름: 키값 } JSON (새 API 키 방식)
// 운영 알림(ops_alerts, kend 마이그레이션 0045) — raise/resolve는 service role만 실행 가능.
// 알림 기록이 실패해도 배송조회 자체는 계속해야 하므로 오류는 로그만 남긴다
type Client = ReturnType<typeof createClient>;

const raiseTrackingAlert = async (
  supabase: Client,
  deliveryId: string,
  orderNumber: string | null,
  detail: string
) => {
  const { error } = await supabase.rpc("raise_ops_alert", {
    p_kind: "tracking_failed",
    p_target_id: deliveryId,
    p_title: "배송조회 중단",
    p_detail: detail,
    p_order_number: orderNumber,
  });
  if (error) console.error(`운영 알림 기록 실패 (delivery ${deliveryId}): ${error.message}`);
};

const resolveTrackingAlert = async (supabase: Client, deliveryId: string) => {
  const { error } = await supabase.rpc("resolve_ops_alert", {
    p_kind: "tracking_failed",
    p_target_id: deliveryId,
  });
  if (error) console.error(`운영 알림 자동 해결 실패 (delivery ${deliveryId}): ${error.message}`);
};

const getSecretKeys = (): string[] => {
  try {
    return Object.values(
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}")
    ) as string[];
  } catch {
    return [];
  }
};

Deno.serve(async (req) => {
  // pg_cron(Vault의 secret_key)만 호출한다 — apikey 헤더가 이 프로젝트의 secret 키여야 함
  // (verify_jwt=false — supabase/config.toml. 새 키는 JWT가 아니라 코드에서 직접 검사)
  const apiKey = req.headers.get("apikey");
  if (!apiKey || !getSecretKeys().includes(apiKey)) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
    });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, apiKey);
  const sweettrackerKey = Deno.env.get("SWEETTRACKER_API_KEY")!;

  const { data: deliveries, error } = await supabase
    .from("deliveries")
    .select("id, order_id, courier, tracking_number, status, shipped_at, orders(order_number)")
    .in("status", ["shipped", "in_transit"])
    .not("tracking_number", "is", null)
    // 순서를 고정해 중단(키 오류 등)이 매번 같은 건에서 나도록 — 알림이 한 건으로 묶인다
    .order("shipped_at", { ascending: true });

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });
  }

  const results: Array<{ deliveryId: string; result: string }> = [];

  for (const [index, delivery] of (deliveries ?? []).entries()) {
    const orderNumber =
      (delivery.orders as { order_number: string } | null)?.order_number ?? null;
    const tCode = COURIER_TO_SWEETTRACKER_CODE[delivery.courier ?? ""];
    if (!tCode) {
      results.push({ deliveryId: delivery.id, result: "unknown_courier" });
      continue;
    }

    // 2026-10-30 14시부로 GET 방식 지원 종료 예정 → POST + form-urlencoded body로 전환
    const params = new URLSearchParams();
    params.set("t_key", sweettrackerKey);
    params.set("t_code", tCode);
    params.set("t_invoice", delivery.tracking_number!);

    try {
      const res = await fetch("https://info.sweettracker.co.kr/api/v1/trackingInfo", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      const body: TrackingInfoResponse = await res.json();
      const code =
        body.code === undefined || body.code === null || body.code === ""
          ? null
          : Number(body.code);

      // 101/102/103/105: 키 자체 문제거나 요청 한도 초과 — 이번 실행 전체를 중단하고 운영 알림
      if (code !== null && ABORT_CODES.includes(code)) {
        const remaining = (deliveries?.length ?? 0) - index;
        await raiseTrackingAlert(
          supabase,
          delivery.id,
          orderNumber,
          `스마트택배 코드 ${body.code}: ${body.msg ?? "메시지 없음"} — 이번 실행 중단(미조회 ${remaining}건)`
        );
        results.push({ deliveryId: delivery.id, result: `abort:${body.code}` });
        break;
      }

      // 104/106 등: 이 건만 조회 불가(송장 미등록·번호 오류) — 건너뛰고 계속, 알림 없음
      // (발송 직후엔 택배사 등록 전이라 흔함. 판매자 주문 상세에 "마지막 확인" 시각으로 드러남)
      if (code !== null) {
        results.push({ deliveryId: delivery.id, result: `skip:${body.code}` });
        continue;
      }

      const newStatus = body.complete
        ? "delivered"
        : (body.level ?? 1) > 1
          ? "in_transit"
          : delivery.status;

      const update: Record<string, unknown> = {
        status: newStatus,
        tracking_synced_at: new Date().toISOString(),
      };
      if (body.complete) {
        update.delivered_at = new Date().toISOString();
      }

      await supabase.from("deliveries").update(update).eq("id", delivery.id);
      // 정상 조회됐으면 이 배송 건의 미해결 "배송조회 중단" 알림을 자동 해결
      await resolveTrackingAlert(supabase, delivery.id);

      if (body.complete) {
        await supabase
          .from("orders")
          .update({ status: "delivered" })
          .eq("id", delivery.order_id);
      }

      // SweetTracker에 반송(RTS) 전용 코드가 없어 상태를 강제로 바꾸지 않고,
      // 배송중 상태가 비정상적으로 길게 지속되는 건만 로그로 표시해 수동확인을 유도한다
      // (판매자 화면 배너는 order-detail-page.tsx에서 shipped_at 기준으로 동일하게 계산)
      const stalled =
        newStatus === "in_transit" &&
        !!delivery.shipped_at &&
        Date.now() - new Date(delivery.shipped_at).getTime() >
          STALLED_IN_TRANSIT_DAYS * 24 * 60 * 60 * 1000;

      results.push({
        deliveryId: delivery.id,
        result: stalled ? `${newStatus}:stalled_${STALLED_IN_TRANSIT_DAYS}d+` : newStatus,
      });
    } catch (e) {
      // 네트워크 오류·JSON이 아닌 응답 등 — 이 건만 실패로 남기고 계속
      await raiseTrackingAlert(supabase, delivery.id, orderNumber, `조회 중 오류: ${String(e)}`);
      results.push({ deliveryId: delivery.id, result: `error:${String(e)}` });
    }
  }

  return new Response(JSON.stringify({ processed: results.length, results }), {
    headers: { "Content-Type": "application/json" },
  });
});
