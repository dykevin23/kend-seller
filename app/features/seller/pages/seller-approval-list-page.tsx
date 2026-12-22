import { Link, useSearchParams } from "react-router";
import { Button } from "~/common/components/ui/button";
import Content from "~/common/components/content";
import Title from "~/common/components/title";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/common/components/ui/select";
import type { Route } from "./+types/seller-approval-list-page";
import { makeSSRClient } from "~/supa-client";
import { getAllSellers } from "../queries";
import { SELLER_STATUS } from "../constrants";
import SellerApprovalTable from "../components/seller-approval-table";
import UnregisteredSellerAccounts from "../components/unregistered-seller-accounts";
import { makeAdminClient, requireAdministrator } from "~/supa-admin-client.server";
import { listSellerAccounts } from "../accounts.server";

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const url = new URL(request.url);
  const status = url.searchParams.get("status") ?? "ALL";

  await requireAdministrator(client);
  const [sellers, accounts] = await Promise.all([
    getAllSellers(client, { status }),
    listSellerAccounts(makeAdminClient()),
  ]);

  return { sellers, status, accounts };
};

export default function SellerApprovalListPage({
  loaderData,
}: Route.ComponentProps) {
  const { sellers, status, accounts } = loaderData;
  // 정보 미등록 계정 = 관리자가 계정만 발급했거나, 직접 가입 후 정보를 아직 안 낸 판매자
  const unregisteredAccounts = accounts.filter((account) => !account.sellerId);
  const [searchParams, setSearchParams] = useSearchParams();

  const handleStatusChange = (nextStatus: string) => {
    const next = new URLSearchParams(searchParams);
    if (nextStatus === "ALL") {
      next.delete("status");
    } else {
      next.set("status", nextStatus);
    }
    setSearchParams(next);
  };

  return (
    <Content className="space-y-4">
      <div className="flex items-center justify-between">
        <Title title="판매자 승인 관리" />
        <Button asChild>
          <Link to="/system/sellers/new">판매자 계정 생성</Link>
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground">상태</span>
        <Select value={status} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="전체" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체</SelectItem>
            {SELLER_STATUS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <SellerApprovalTable sellers={sellers} accounts={accounts} />

      <UnregisteredSellerAccounts accounts={unregisteredAccounts} />
    </Content>
  );
}
