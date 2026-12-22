import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/common/components/ui/dialog";
import { Button } from "~/common/components/ui/button";
import { EXPOSURE_RULE_TEXT } from "~/features/products/exposure";
import type { OnboardingStep } from "../onboarding";

/**
 * 승인 후 첫 진입 환영 안내 — 판매 시작 단계를 한 번에 소개한다.
 * 단계를 하나도 진행하지 않은 동안에는 대시보드에 올 때마다 뜨고,
 * 하나라도 진행하면 더 이상 뜨지 않는다(이후 안내는 체크리스트 카드·화면별 안내가 맡는다).
 */
export default function WelcomeGuideDialog({
  sellerName,
  steps,
}: {
  sellerName: string;
  steps: OnboardingStep[];
}) {
  const [open, setOpen] = useState(true);
  const first = steps.find((step) => !step.optional);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {sellerName} 님, 판매자 승인을 축하드립니다
          </DialogTitle>
          <DialogDescription>
            아래 순서대로 진행하면 첫 상품을 구매자에게 보여줄 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <ol className="space-y-3">
          {steps.map((step, index) => (
            <li key={step.key} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {step.label}
                  {step.optional && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      (권장)
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          {EXPOSURE_RULE_TEXT}
        </p>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            나중에 할게요
          </Button>
          {first && (
            <Button asChild>
              <Link to={first.to}>
                첫 단계 시작하기
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
