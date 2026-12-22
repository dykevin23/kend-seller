import { Link } from "react-router";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import Card from "~/common/components/card";
import { cn } from "~/lib/utils";
import { EXPOSURE_RULE_TEXT } from "~/features/products/exposure";
import type { OnboardingStep } from "../onboarding";

// 대시보드 상단 "판매 시작 체크리스트" — 첫 상품이 구매자에게 노출되면 사라진다
export default function StartChecklistCard({ steps }: { steps: OnboardingStep[] }) {
  const required = steps.filter((step) => !step.optional);
  const doneCount = required.filter((step) => step.done).length;
  // 다음에 할 일 = 아직 안 끝난 첫 필수 단계
  const nextKey = required.find((step) => !step.done)?.key;

  return (
    <Card className="mb-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">판매 시작 체크리스트</h2>
          <p className="text-sm text-muted-foreground">{EXPOSURE_RULE_TEXT}</p>
        </div>
        <span className="text-sm font-semibold text-primary">
          {doneCount} / {required.length} 완료
        </span>
      </div>
      <ol className="divide-y divide-border">
        {steps.map((step) => {
          const isNext = step.key === nextKey;
          return (
            <li key={step.key} className="flex items-center gap-3 py-3">
              {step.done ? (
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
              ) : (
                <Circle
                  className={cn(
                    "size-5 shrink-0",
                    isNext ? "text-primary" : "text-muted-foreground/50"
                  )}
                />
              )}
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "text-sm font-medium",
                    step.done && "text-muted-foreground line-through"
                  )}
                >
                  {step.label}
                  {step.optional && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      (권장)
                    </span>
                  )}
                </p>
                {!step.done && (
                  <p className="text-xs text-muted-foreground">{step.description}</p>
                )}
              </div>
              {!step.done && (
                <Link
                  to={step.to}
                  className={cn(
                    "flex shrink-0 items-center gap-1 text-sm font-semibold hover:underline",
                    isNext ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  바로가기
                  <ArrowRight className="size-3.5" />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
