import { useState } from "react";
import { useFetcher, useRevalidator } from "react-router";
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
import { Textarea } from "~/common/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/common/components/ui/dialog";
import { useAlert } from "~/hooks/useAlert";
import { SELLER_STATUS } from "../constrants";
import { formatKstDate } from "~/common/utils/format";
import type { SellerAccount } from "../accounts.server";
import ResetPasswordDialog from "./reset-password-dialog";

interface Seller {
  id: string;
  seller_code: string;
  name: string;
  representative_name: string;
  bizr_no: string;
  cs_phone: string | null;
  cs_email: string | null;
  mail_order_sales_number: string | null;
  mail_order_sales_exempt: boolean;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejection_reason: string | null;
  created_at: string;
}

interface SellerApprovalTableProps {
  sellers: Seller[];
  accounts: SellerAccount[];
}

const STATUS_LABEL = Object.fromEntries(
  SELLER_STATUS.map((status) => [status.value, status.label])
);

const STATUS_BADGE_VARIANT: Record<Seller["status"], "warning" | "success" | "danger"> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

export default function SellerApprovalTable({
  sellers,
  accounts,
}: SellerApprovalTableProps) {
  const accountsBySeller = new Map<string, SellerAccount[]>();
  for (const account of accounts) {
    if (!account.sellerId) continue;
    const list = accountsBySeller.get(account.sellerId) ?? [];
    list.push(account);
    accountsBySeller.set(account.sellerId, list);
  }
  const fetcher = useFetcher();
  const revalidator = useRevalidator();
  const { confirm } = useAlert();

  const handleApprove = (sellerId: string) => {
    confirm({
      title: "판매자 승인",
      message: "이 판매자를 승인하시겠습니까? 승인 후 즉시 서비스를 이용할 수 있습니다.",
      primaryButton: {
        label: "승인",
        onClick: () => {
          fetcher.submit(
            { intent: "approve", sellerId },
            { method: "post", action: "/system/sellers/post" }
          );
          revalidator.revalidate();
        },
      },
      secondaryButton: { label: "취소", onClick: () => {} },
    });
  };

  const handleReject = (sellerId: string, reason: string) => {
    fetcher.submit(
      { intent: "reject", sellerId, reason },
      { method: "post", action: "/system/sellers/post" }
    );
    revalidator.revalidate();
  };

  if (sellers.length === 0) {
    return (
      <Card>
        <p className="text-sm text-muted-foreground">등록된 판매자가 없습니다.</p>
      </Card>
    );
  }

  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow className="bg-muted">
            <TableHead>번호</TableHead>
            <TableHead>판매자 코드</TableHead>
            <TableHead>상호명</TableHead>
            <TableHead>대표자</TableHead>
            <TableHead>로그인 계정</TableHead>
            <TableHead>사업자등록번호</TableHead>
            <TableHead>고객 문의 연락처</TableHead>
            <TableHead>통신판매업 신고번호</TableHead>
            <TableHead>상태</TableHead>
            <TableHead>등록일</TableHead>
            <TableHead>처리</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sellers.map((seller, index) => (
            <TableRow key={seller.id}>
              <TableCell>{index + 1}</TableCell>
              <TableCell>{seller.seller_code}</TableCell>
              <TableCell>{seller.name}</TableCell>
              <TableCell>{seller.representative_name}</TableCell>
              <TableCell>
                <AccountCell accounts={accountsBySeller.get(seller.id) ?? []} />
              </TableCell>
              <TableCell>{seller.bizr_no}</TableCell>
              <TableCell>
                {seller.cs_phone || seller.cs_email ? (
                  <div className="text-xs">
                    <p>{seller.cs_phone ?? "-"}</p>
                    <p className="text-muted-foreground">
                      {seller.cs_email ?? "-"}
                    </p>
                  </div>
                ) : (
                  <Badge variant="warning">미입력</Badge>
                )}
              </TableCell>
              <TableCell className="text-xs">
                {seller.mail_order_sales_exempt ? (
                  "신고 면제"
                ) : seller.mail_order_sales_number ? (
                  seller.mail_order_sales_number
                ) : (
                  <Badge variant="warning">미입력</Badge>
                )}
              </TableCell>
              <TableCell>
                <Badge variant={STATUS_BADGE_VARIANT[seller.status]}>
                  {STATUS_LABEL[seller.status]}
                </Badge>
                {seller.status === "REJECTED" && seller.rejection_reason && (
                  <p className="text-xs text-muted-foreground">
                    ({seller.rejection_reason})
                  </p>
                )}
              </TableCell>
              <TableCell>{formatKstDate(seller.created_at)}</TableCell>
              <TableCell>
                {seller.status === "PENDING" && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleApprove(seller.id)}
                    >
                      승인
                    </Button>
                    <RejectDialog sellerId={seller.id} onReject={handleReject} />
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function AccountCell({ accounts }: { accounts: SellerAccount[] }) {
  if (accounts.length === 0) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }
  return (
    <div className="space-y-2">
      {accounts.map((account) => (
        <div key={account.userId} className="space-y-1 text-xs">
          <p>{account.email}</p>
          {account.mustChangePassword && (
            <Badge variant="warning">비밀번호 변경 전</Badge>
          )}
          <ResetPasswordDialog userId={account.userId} label={account.email} />
        </div>
      ))}
    </div>
  );
}

function RejectDialog({
  sellerId,
  onReject,
}: {
  sellerId: string;
  onReject: (sellerId: string, reason: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  const handleSubmit = () => {
    if (!reason.trim()) return;
    onReject(sellerId, reason.trim());
    setOpen(false);
    setReason("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline">
          반려
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>판매자 반려</DialogTitle>
          <DialogDescription>
            반려 사유를 입력해주세요. 판매자에게 그대로 노출됩니다.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="반려 사유를 입력하세요"
          rows={4}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            취소
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!reason.trim()}
            onClick={handleSubmit}
          >
            반려
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
