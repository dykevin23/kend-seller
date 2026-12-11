import { useEffect, useState } from "react";
import { cn } from "~/lib/utils";

interface SpinnerProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

const sizeClasses = {
  sm: "w-4 h-4 border-2",
  md: "w-8 h-8 border-2",
  lg: "w-12 h-12 border-3",
};

export function Spinner({ className, size = "md" }: SpinnerProps) {
  return (
    <div
      className={cn(
        "inline-block animate-spin rounded-full border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]",
        sizeClasses[size],
        className
      )}
      role="status"
    >
      <span className="!absolute !-m-px !h-px !w-px !overflow-hidden !whitespace-nowrap !border-0 !p-0 ![clip:rect(0,0,0,0)]">
        Loading...
      </span>
    </div>
  );
}

interface LoadingOverlayProps {
  isLoading: boolean;
}

/**
 * 전역 로딩 표시 (kend GlobalLoadingBar와 같은 단계식)
 * - 0.2초 미만: 표시 없음 (빠른 이동·저장에서 번쩍임 방지)
 * - 0.2초~: 상단 진행 막대 + 투명 막으로 클릭 차단 (중복 제출 방지)
 * - 1초~: 가운데 "처리 중입니다..." 카드
 */
export function LoadingOverlay({ isLoading }: LoadingOverlayProps) {
  const [phase, setPhase] = useState<"none" | "block" | "spinner">("none");

  useEffect(() => {
    if (!isLoading) {
      setPhase("none");
      return;
    }
    const blockTimer = setTimeout(() => setPhase("block"), 200);
    const spinnerTimer = setTimeout(() => setPhase("spinner"), 1000);
    return () => {
      clearTimeout(blockTimer);
      clearTimeout(spinnerTimer);
    };
  }, [isLoading]);

  if (phase === "none") return null;

  return (
    <>
      <div className="fixed top-0 left-0 right-0 z-60 h-0.5 bg-muted">
        <div className="h-full bg-primary animate-progress" />
      </div>
      <div
        className={cn(
          "fixed inset-0 z-50 flex items-center justify-center transition-colors",
          phase === "spinner" ? "bg-black/30" : "bg-transparent"
        )}
        aria-busy="true"
        aria-label="불러오는 중"
      >
        {phase === "spinner" && (
          <div className="flex flex-col items-center gap-4 rounded-lg bg-card p-6 shadow-lg">
            <Spinner size="lg" className="text-primary" />
            <p className="text-sm font-medium text-foreground">처리 중입니다...</p>
          </div>
        )}
      </div>
    </>
  );
}
