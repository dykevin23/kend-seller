import Card from "~/common/components/card";
import { Badge } from "~/common/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/common/components/ui/table";
import { formatKstDate } from "~/common/utils/format";
import type { SellerAccount } from "../accounts.server";
import ResetPasswordDialog from "./reset-password-dialog";

// 판매자 정보(admin_sellers)가 아직 연결되지 않은 판매자 계정 —
// 관리자가 계정만 발급했거나, 직접 가입 후 정보를 아직 제출하지 않은 경우
export default function UnregisteredSellerAccounts({
  accounts,
}: {
  accounts: SellerAccount[];
}) {
  return (
    <Card>
      <div>
        <h2 className="text-lg font-bold">정보 미등록 판매자 계정</h2>
        <p className="text-sm text-muted-foreground">
          로그인 계정은 있지만 판매자 정보를 아직 제출하지 않은 계정입니다.
          판매자가 정보를 제출하면 위 목록에 승인 대기로 올라옵니다.
        </p>
      </div>
      {accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground">해당 계정이 없습니다.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted">
              <TableHead>이메일</TableHead>
              <TableHead>이름</TableHead>
              <TableHead>상태</TableHead>
              <TableHead>최근 로그인</TableHead>
              <TableHead>생성일</TableHead>
              <TableHead>처리</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((account) => (
              <TableRow key={account.userId}>
                <TableCell>{account.email}</TableCell>
                <TableCell>{account.username ?? "-"}</TableCell>
                <TableCell>
                  {account.mustChangePassword ? (
                    <Badge variant="warning">비밀번호 변경 전</Badge>
                  ) : (
                    <Badge variant="neutral">정보 입력 대기</Badge>
                  )}
                </TableCell>
                <TableCell>
                  {account.lastSignInAt ? formatKstDate(account.lastSignInAt) : "-"}
                </TableCell>
                <TableCell>{formatKstDate(account.createdAt)}</TableCell>
                <TableCell>
                  <ResetPasswordDialog userId={account.userId} label={account.email} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
