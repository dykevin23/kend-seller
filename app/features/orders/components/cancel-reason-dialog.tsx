import { useEffect, useState } from "react";
import { Button } from "~/common/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/common/components/ui/dialog";
import { Label } from "~/common/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/common/components/ui/radio-group";
import { Textarea } from "~/common/components/ui/textarea";
import { SELLER_CANCEL_REASONS, SELLER_CANCEL_REASON_OTHER } from "../constrants";

const MAX_REASON_LENGTH = 200;

/**
 * 판매자 주문 취소 사유 입력 — orders.cancel_reason에 저장되어 구매자에게 노출된다.
 * 선택지 라벨을 그대로 저장하고, "기타"는 직접 입력한 문장을 저장한다.
 */
export function CancelReasonDialog({
  open,
  onOpenChange,
  orderCount,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderCount: number;
  onConfirm: (reason: string) => void;
}) {
  const [selected, setSelected] = useState<string>("");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    if (!open) {
      setSelected("");
      setDetail("");
    }
  }, [open]);

  const isOther = selected === SELLER_CANCEL_REASON_OTHER;
  const reason = isOther ? detail.trim() : selected;
  const canSubmit = !!reason;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onConfirm(reason);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>주문 취소</DialogTitle>
          <DialogDescription>
            {orderCount > 1
              ? `선택한 ${orderCount}건의 주문을 취소합니다. 현재 상태와 맞지 않는 건은 제외됩니다.`
              : "이 주문을 취소합니다."}{" "}
            결제 금액은 자동으로 환불되며, 취소 사유는 구매자에게 안내됩니다.
          </DialogDescription>
        </DialogHeader>

        <RadioGroup value={selected} onValueChange={setSelected} className="gap-3">
          {SELLER_CANCEL_REASONS.map((label) => (
            <div key={label} className="flex items-center gap-2">
              <RadioGroupItem value={label} id={`cancel-reason-${label}`} />
              <Label htmlFor={`cancel-reason-${label}`} className="font-normal">
                {label}
              </Label>
            </div>
          ))}
        </RadioGroup>

        {isOther && (
          <Textarea
            value={detail}
            onChange={(event) => setDetail(event.target.value.slice(0, MAX_REASON_LENGTH))}
            placeholder="취소 사유를 입력하세요"
            rows={3}
          />
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            닫기
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!canSubmit}
            onClick={handleSubmit}
          >
            주문 취소
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
