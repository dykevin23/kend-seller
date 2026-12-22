import { Check } from "lucide-react";
import { cn } from "~/lib/utils";

const STEPS = ["판매자 정보 입력", "관리자 승인", "판매 시작"];

// 직접 가입한 판매자의 이용 시작 단계 표시 — 정보 입력 → 승인 대기 → 이용
export default function SellerStepIndicator({
  current,
  rejected = false,
}: {
  current: 1 | 2 | 3;
  rejected?: boolean;
}) {
  return (
    <ol className="flex items-center gap-2 text-sm">
      {STEPS.map((label, index) => {
        const step = index + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li key={label} className="flex items-center gap-2">
            {index > 0 && <span className="h-px w-6 bg-border" aria-hidden="true" />}
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                done && "bg-primary text-primary-foreground",
                active && !rejected && "border-2 border-primary text-primary",
                active && rejected && "border-2 border-destructive text-destructive",
                !done && !active && "bg-muted text-muted-foreground"
              )}
            >
              {done ? <Check className="size-3.5" /> : step}
            </span>
            <span
              className={cn(
                active ? "font-semibold" : "text-muted-foreground",
                active && rejected && "text-destructive"
              )}
            >
              {label}
              {active && rejected && " (반려 — 수정 후 재제출)"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
