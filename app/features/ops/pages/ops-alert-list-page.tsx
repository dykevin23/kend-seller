import { useEffect, useRef, useState } from "react";
import { useFetcher, useSearchParams } from "react-router";
import Content from "~/common/components/content";
import Title from "~/common/components/title";
import Card from "~/common/components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/common/components/ui/table";
import { Button } from "~/common/components/ui/button";
import { Badge } from "~/common/components/ui/badge";
import { Label } from "~/common/components/ui/label";
import { Textarea } from "~/common/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/common/components/ui/dialog";
import { useAlert } from "~/hooks/useAlert";
import { formatNumber } from "~/common/utils/format";
import { cn } from "~/lib/utils";
import { makeSSRClient } from "~/supa-client";
import type { Route } from "./+types/ops-alert-list-page";
import {
  OPS_ALERT_KIND_LABELS,
  OPS_ALERT_TABS,
  URGENT_OPS_ALERT_KINDS,
  isOpsAlertTab,
} from "../constrants";
import { getOpsAlerts, type OpsAlert } from "../queries";
import { resolveOpsAlert } from "../mutations";

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const tabParam = new URL(request.url).searchParams.get("tab");
  const tab = isOpsAlertTab(tabParam) ? tabParam : "open";
  const alerts = await getOpsAlerts(client, tab);
  return { tab, alerts };
};

export const action = async ({ request }: Route.ActionArgs) => {
  const { client } = makeSSRClient(request);
  const formData = await request.formData();
  const alertId = formData.get("alertId") as string;
  const note = String(formData.get("note") ?? "").trim();

  if (!alertId) return { success: false, error: "알림을 찾을 수 없습니다." };
  if (!note) return { success: false, error: "처리 내용을 입력해 주세요." };

  const result = await resolveOpsAlert(client, { alertId, note });
  return result.success ? { success: true, message: "해결 처리했습니다." } : result;
};

// 서버(UTC)·브라우저 어디서 그려도 같은 문자열이 나오도록 KST 고정 "yyyy-MM-dd HH:mm"
const KST_DATETIME = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const formatKstDateTime = (value: string) => KST_DATETIME.format(new Date(value));

export default function OpsAlertListPage({ loaderData }: Route.ComponentProps) {
  const { tab, alerts } = loaderData;
  const [, setSearchParams] = useSearchParams();
  const [resolving, setResolving] = useState<OpsAlert | null>(null);

  return (
    <Content>
      <Title title="운영 알림" />
      <p className="-mt-4 mb-4 text-sm text-muted-foreground">
        환불 실패·결제 자동취소 실패·배송조회 중단처럼 사람이 처리해야 하는 실패가 모입니다. 같은 건이
        다시 실패하면 새 알림 대신 횟수가 늘어나고, 환불·배송조회는 재시도가 성공하면 자동으로 해결됩니다.
      </p>

      <div className="mb-4 flex gap-2">
        {OPS_ALERT_TABS.map((item) => (
          <Button
            key={item.value}
            type="button"
            size="sm"
            variant={tab === item.value ? "default" : "outline"}
            onClick={() => setSearchParams(item.value === "open" ? {} : { tab: item.value })}
          >
            {item.label}
            {item.value === "open" && tab === "open" && ` ${alerts.length}`}
          </Button>
        ))}
      </div>

      <Card className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-36">종류</TableHead>
              <TableHead className="w-40">주문번호</TableHead>
              <TableHead>제목 · 내용</TableHead>
              <TableHead className="w-16 text-right">횟수</TableHead>
              <TableHead className="w-36">최초 · 최근</TableHead>
              <TableHead className="w-56">처리</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {alerts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  {tab === "open" ? "처리할 알림이 없습니다." : "알림이 없습니다."}
                </TableCell>
              </TableRow>
            ) : (
              alerts.map((alert) => (
                <AlertRow key={alert.id} alert={alert} onResolve={() => setResolving(alert)} />
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <ResolveDialog alert={resolving} onClose={() => setResolving(null)} />
    </Content>
  );
}

function AlertRow({ alert, onResolve }: { alert: OpsAlert; onResolve: () => void }) {
  const isUrgent = URGENT_OPS_ALERT_KINDS.includes(alert.kind);
  const isOpen = !alert.resolved_at;

  return (
    <TableRow className={cn("align-top", isUrgent && isOpen && "bg-destructive/5")}>
      <TableCell>
        <Badge variant={isUrgent ? "danger" : isOpen ? "warning" : "neutral"}>
          {OPS_ALERT_KIND_LABELS[alert.kind] ?? alert.kind}
        </Badge>
      </TableCell>
      <TableCell className="font-mono text-xs">{alert.order_number ?? "-"}</TableCell>
      <TableCell>
        <p className={cn("text-sm font-medium", isUrgent && "text-destructive")}>{alert.title}</p>
        {alert.detail && (
          <p className="mt-1 whitespace-pre-wrap break-all text-xs text-muted-foreground">
            {alert.detail}
          </p>
        )}
      </TableCell>
      <TableCell className="text-right">{formatNumber(alert.occurrences)}</TableCell>
      <TableCell className="text-xs text-muted-foreground">
        <p>{formatKstDateTime(alert.first_at)}</p>
        {alert.last_at !== alert.first_at && <p>{formatKstDateTime(alert.last_at)}</p>}
      </TableCell>
      <TableCell>
        {isOpen ? (
          <Button type="button" size="sm" variant="outline" onClick={onResolve}>
            해결 처리
          </Button>
        ) : (
          <div className="space-y-1 text-xs">
            <p className="whitespace-pre-wrap">{alert.resolution_note ?? "-"}</p>
            <p className="text-muted-foreground">
              {formatKstDateTime(alert.resolved_at!)} · {alert.resolver_nickname ?? "자동"}
            </p>
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}

function ResolveDialog({ alert, onClose }: { alert: OpsAlert | null; onClose: () => void }) {
  const fetcher = useFetcher<typeof action>();
  const { notice } = useAlert();
  const [note, setNote] = useState("");
  const wasSubmittingRef = useRef(false);
  const isBusy = fetcher.state !== "idle";

  useEffect(() => {
    setNote("");
  }, [alert?.id]);

  useEffect(() => {
    if (fetcher.state !== "idle") {
      wasSubmittingRef.current = true;
      return;
    }
    if (!wasSubmittingRef.current || !fetcher.data) return;
    wasSubmittingRef.current = false;
    const data = fetcher.data as { success: boolean; error?: string; message?: string };
    if (data.success) {
      onClose();
      notice(data.message ?? "처리했습니다.", { title: "처리 완료" });
    } else {
      notice(data.error ?? "처리에 실패했습니다.", { title: "처리 실패" });
    }
  }, [fetcher.state, fetcher.data]);

  return (
    <Dialog open={!!alert} onOpenChange={(open) => !open && !isBusy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>운영 알림 해결 처리</DialogTitle>
          <DialogDescription>
            {alert && (
              <>
                {OPS_ALERT_KIND_LABELS[alert.kind]} · {alert.order_number ?? "주문번호 없음"} — {alert.title}
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="ops-alert-note">처리 내용</Label>
          <Textarea
            id="ops-alert-note"
            rows={4}
            value={note}
            placeholder="예: 토스 관리자에서 수동 환불 완료(12/17), 고객 안내 문자 발송"
            onChange={(e) => setNote(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">처리 내용은 기록으로 남고, 해결 후에는 되돌릴 수 없습니다.</p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isBusy} onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            disabled={isBusy || !note.trim()}
            onClick={() =>
              alert && fetcher.submit({ alertId: alert.id, note }, { method: "post" })
            }
          >
            해결 처리
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
