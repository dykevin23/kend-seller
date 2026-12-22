import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";
import { cn } from "~/lib/utils";

/**
 * 가벼운 안내 말풍선 — 마우스를 올리거나 키보드로 포커스하면 설명이 뜬다.
 * 표(overflow-x-auto) 같은 잘리는 영역 안에서도 보이도록 body에 포털로 띄우고,
 * 기준 요소 위치를 계산해 고정 위치(fixed)로 놓는다. 별도 라이브러리 없음.
 * children이 없으면 (i) 아이콘을 기준으로 띄운다.
 */
const GAP = 6;
const MARGIN = 8;

export default function InfoTip({
  content,
  children,
  side = "top",
  className,
}: {
  content: ReactNode;
  children?: ReactNode;
  side?: "top" | "bottom";
  className?: string;
}) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  // 열린 뒤 말풍선 크기를 재서 위치 계산 — 화면 밖으로 나가면 반대쪽/안쪽으로 보정
  useEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    const trigger = triggerRef.current?.getBoundingClientRect();
    const tip = tipRef.current?.getBoundingClientRect();
    if (!trigger || !tip) return;

    let top =
      side === "top" ? trigger.top - tip.height - GAP : trigger.bottom + GAP;
    if (top < MARGIN) top = trigger.bottom + GAP;
    if (top + tip.height > window.innerHeight - MARGIN) {
      top = trigger.top - tip.height - GAP;
    }
    const center = trigger.left + trigger.width / 2 - tip.width / 2;
    const left = Math.min(
      Math.max(center, MARGIN),
      window.innerWidth - tip.width - MARGIN
    );
    setPosition({ top, left });

    // 스크롤·크기 변경 시 위치가 어긋나므로 닫는다
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open, side]);

  return (
    <span
      ref={triggerRef}
      className={cn("relative inline-flex items-center", className)}
      tabIndex={0}
      onClick={(event) => event.stopPropagation()}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children ?? (
        <Info className="size-3.5 text-muted-foreground" aria-hidden="true" />
      )}
      {open &&
        createPortal(
          <span
            ref={tipRef}
            role="tooltip"
            style={{
              top: position?.top ?? 0,
              left: position?.left ?? 0,
              visibility: position ? "visible" : "hidden",
            }}
            className="pointer-events-none fixed z-[100] w-max max-w-72 rounded-md bg-foreground px-2.5 py-1.5 text-left text-xs font-normal leading-relaxed whitespace-normal text-background shadow-md"
          >
            {content}
          </span>,
          document.body
        )}
    </span>
  );
}
