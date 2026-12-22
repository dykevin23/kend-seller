import { useState } from "react";
import { useFetcher } from "react-router";
import { Button } from "~/common/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/common/components/ui/dialog";
import CopyableCredentials from "./copyable-credentials";

type ResetResult = { ok: boolean; email?: string; password?: string; error?: string };

// 판매자 임시 비밀번호 재발급 — 재발급하면 판매자는 다음 로그인 때 다시 비밀번호를 바꾸게 된다
export default function ResetPasswordDialog({
  userId,
  label,
}: {
  userId: string;
  label: string; // 확인 문구에 쓸 판매자 표시명(이메일 등)
}) {
  const [open, setOpen] = useState(false);
  // 창을 열 때마다 새 fetcher를 써서, 지난번에 발급한 비밀번호가 다시 보이지 않게 한다
  const [session, setSession] = useState(0);
  const fetcher = useFetcher<ResetResult>({
    key: `reset-password-${userId}-${session}`,
  });
  const result = fetcher.state === "idle" ? fetcher.data : undefined;
  const isSubmitting = fetcher.state !== "idle";

  const handleReset = () => {
    fetcher.submit(
      { intent: "resetPassword", userId },
      { method: "post", action: "/system/sellers/post" }
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setSession((value) => value + 1);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline">
          비밀번호 재발급
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>임시 비밀번호 재발급</DialogTitle>
          <DialogDescription>
            {result?.ok
              ? "새 임시 비밀번호를 발급했습니다. 이 창을 닫으면 다시 볼 수 없습니다."
              : `${label} 계정의 비밀번호를 새 임시 비밀번호로 바꿉니다. 기존 비밀번호로는 더 이상 로그인할 수 없고, 판매자는 다음 로그인 때 새 비밀번호로 바꾸게 됩니다.`}
          </DialogDescription>
        </DialogHeader>
        {result?.ok && result.email && result.password && (
          <CopyableCredentials email={result.email} password={result.password} />
        )}
        {result && !result.ok && (
          <p className="text-sm text-destructive">{result.error ?? "재발급에 실패했습니다."}</p>
        )}
        <DialogFooter>
          {result?.ok ? (
            <Button type="button" onClick={() => setOpen(false)}>
              닫기
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                취소
              </Button>
              <Button type="button" disabled={isSubmitting} onClick={handleReset}>
                {isSubmitting ? "발급 중..." : "재발급"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
