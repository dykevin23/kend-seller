import { useState } from "react";
import { Link, useNavigate, useSearchParams, useFetcher } from "react-router";
import Content from "~/common/components/content";
import Title from "~/common/components/title";
import Card from "~/common/components/card";
import { useAlert } from "~/hooks/useAlert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/common/components/ui/table";
import { Checkbox } from "~/common/components/ui/checkbox";
import { Button } from "~/common/components/ui/button";
import { Badge } from "~/common/components/ui/badge";
import { Input } from "~/common/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/common/components/ui/select";
import Pagination from "~/common/components/pagination";
import {
  SALES_STATUS,
  SALES_STATUS_BADGE_VARIANT,
  PRODUCT_STATUS_OPTIONS,
  PRODUCT_STATUS_DESCRIPTION,
  LOW_STOCK_THRESHOLD,
} from "../constrants";
import { formatNumber } from "~/common/utils/format";
import type { Route } from "./+types/product-list-page";
import { makeSSRClient } from "~/supa-client";
import { getProducts, type ProductListItem } from "../queries";
import { getSellerInfo } from "~/features/seller/queries";
import { updateProductsStatus } from "../mutations";
import InfoTip from "~/common/components/info-tip";
import { EXPOSURE_RULE_TEXT } from "../exposure";

const ITEMS_PER_PAGE = 10;

export const action = async ({ request }: Route.ActionArgs) => {
  const { client } = makeSSRClient(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "updateStatus") {
    const productIds = JSON.parse(formData.get("productIds") as string);
    const status = formData.get("status") as string;

    const seller = await getSellerInfo(client);
    if (!seller) {
      return { success: false, error: "판매자 정보를 찾을 수 없습니다." };
    }

    try {
      await updateProductsStatus(client, productIds, status, seller.id);
      return { success: true };
    } catch (error) {
      return { success: false, error: "상태 변경에 실패했습니다." };
    }
  }

  return { success: false, error: "알 수 없는 요청입니다." };
};

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const url = new URL(request.url);

  // URL 파라미터
  const page = Number(url.searchParams.get("page")) || 1;
  const status = url.searchParams.get("status") || "";
  const keyword = url.searchParams.get("keyword") || "";

  // 판매자 정보
  const seller = await getSellerInfo(client);
  if (!seller) {
    return { products: [], total: 0, page, status, keyword, isFirstProduct: false };
  }

  // 상품 목록 조회
  const { data: products, total } = await getProducts(client, {
    sellerId: seller.id,
    status,
    keyword,
    page,
    limit: ITEMS_PER_PAGE,
  });

  // 필터 없이 0건 = 아직 상품을 하나도 등록하지 않은 판매자 → 첫 등록 안내
  const isFirstProduct = total === 0 && !keyword && (!status || status === "ALL");

  return { products, total, page, status, keyword, isFirstProduct };
};

export default function ProductListPage({ loaderData }: Route.ComponentProps) {
  const {
    products,
    total,
    page,
    status: initialStatus,
    keyword: initialKeyword,
    isFirstProduct,
  } = loaderData;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { confirm } = useAlert();
  const fetcher = useFetcher();
  const totalPages = Math.ceil(total / ITEMS_PER_PAGE);

  // 검색 필터 상태 (초기값은 URL 파라미터에서)
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [searchKeyword, setSearchKeyword] = useState(initialKeyword);

  // 선택된 행
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // 일괄 상태 변경 Select 값
  const [bulkStatus, setBulkStatus] = useState<string>("");

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(products.map((p) => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedIds(newSelected);
  };

  const isAllSelected =
    products.length > 0 && selectedIds.size === products.length;
  const isSomeSelected = selectedIds.size > 0 && !isAllSelected;

  const getStatusLabel = (status: string) => {
    return SALES_STATUS.find((s) => s.value === status)?.label ?? status;
  };

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (statusFilter && statusFilter !== "ALL") {
      params.set("status", statusFilter);
    }
    if (searchKeyword) {
      params.set("keyword", searchKeyword);
    }
    params.set("page", "1"); // 검색 시 첫 페이지로
    setSearchParams(params);
  };

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(newPage));
    setSearchParams(params);
  };

  const handleStatusChange = (newStatus: string) => {
    if (selectedIds.size === 0) {
      setBulkStatus("");
      return;
    }

    const statusLabel =
      SALES_STATUS.find((s) => s.value === newStatus)?.label ?? newStatus;

    confirm({
      title: "상태 변경",
      message:
        `선택한 ${selectedIds.size}개 상품의 상태를 "${statusLabel}"(으)로 변경하시겠습니까?` +
        (newStatus === "SALE"
          ? "\n\n옵션(SKU)도 '판매중'이고 재고가 있어야 구매자에게 노출됩니다. 변경 후 목록의 '구매자 노출' 칸에서 확인하세요."
          : ""),
      primaryButton: {
        label: "변경",
        onClick: () => {
          fetcher.submit(
            {
              intent: "updateStatus",
              productIds: JSON.stringify(Array.from(selectedIds)),
              status: newStatus,
            },
            { method: "POST" }
          );
          setSelectedIds(new Set());
          setBulkStatus("");
        },
      },
      secondaryButton: {
        label: "취소",
        onClick: () => {
          setBulkStatus("");
        },
      },
    });
  };

  return (
    <Content>
      <Title title="상품 목록" />

      <div className="space-y-4">
        {/* 검색 필터 영역 */}
        <Card>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium whitespace-nowrap">
                상품상태
              </span>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="전체" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">전체</SelectItem>
                  {PRODUCT_STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 flex-1">
              <span className="text-sm font-medium whitespace-nowrap">
                상품명
              </span>
              <Input
                placeholder="상품명을 입력하세요"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                className="max-w-[300px]"
              />
            </div>

            <Button onClick={handleSearch} size="sm">
              검색
            </Button>
          </div>
        </Card>

        {/* 관리 버튼 영역 */}
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {selectedIds.size > 0 && `${selectedIds.size}개 선택됨`}
          </div>
          <div className="flex items-center gap-2">
            <InfoTip
              side="bottom"
              content={
                <span className="block space-y-1">
                  {PRODUCT_STATUS_OPTIONS.map((option) => (
                    <span key={option.value} className="block">
                      <b>{option.label}</b> — {PRODUCT_STATUS_DESCRIPTION[option.value]}
                    </span>
                  ))}
                </span>
              }
            />
            <Select
              value={bulkStatus}
              onValueChange={handleStatusChange}
              disabled={selectedIds.size === 0}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="상태 변경" />
              </SelectTrigger>
              <SelectContent>
                {PRODUCT_STATUS_OPTIONS.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="destructive"
              size="sm"
              disabled={selectedIds.size === 0}
            >
              선택 삭제
            </Button>
          </div>
        </div>

        {/* 상품 목록 테이블 */}
        <Card>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted">
                <TableHead className="w-[50px]">
                  <Checkbox
                    checked={isAllSelected || (isSomeSelected && "indeterminate")}
                    onCheckedChange={handleSelectAll}
                    aria-label="전체 선택"
                  />
                </TableHead>
                <TableHead className="text-center">상품코드</TableHead>
                <TableHead>상품명</TableHead>
                <TableHead className="text-center">지난 30일 판매량</TableHead>
                <TableHead className="text-center">판매가</TableHead>
                <TableHead className="text-center">상품상태</TableHead>
                <TableHead className="text-center">
                  <span className="inline-flex items-center gap-1">
                    구매자 노출
                    <InfoTip side="bottom" content={EXPOSURE_RULE_TEXT} />
                  </span>
                </TableHead>
                <TableHead className="text-center">재고수량</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length > 0 ? (
                products.map((product) => (
                  <TableRow
                    key={product.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/products/${product.product_code}`)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(product.id)}
                        onCheckedChange={(checked) =>
                          handleSelectRow(product.id, !!checked)
                        }
                        aria-label={`${product.name} 선택`}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      {product.product_code}
                    </TableCell>
                    <TableCell className="max-w-[300px] truncate">
                      {product.name}
                    </TableCell>
                    <TableCell className="text-center">-</TableCell>
                    <TableCell className="text-center">
                      {product.min_sale_price != null
                        ? product.min_sale_price === product.max_sale_price
                          ? `${formatNumber(product.min_sale_price)}원`
                          : `${formatNumber(product.min_sale_price)}원 ~ ${formatNumber(product.max_sale_price!)}원`
                        : "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant={SALES_STATUS_BADGE_VARIANT[product.status] ?? "neutral"}
                        className="mx-auto"
                      >
                        {getStatusLabel(product.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      {product.exposure.visible ? (
                        <Badge variant="success" className="mx-auto">
                          노출 중
                        </Badge>
                      ) : (
                        <InfoTip content={product.exposure.reason}>
                          <Badge variant="neutral" className="mx-auto cursor-help">
                            미노출
                          </Badge>
                        </InfoTip>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {product.total_stock != null ? (
                        <span className="inline-flex items-center gap-1.5">
                          {formatNumber(product.total_stock)}
                          {product.total_stock === 0 && (
                            <Badge variant="danger">품절</Badge>
                          )}
                          {product.total_stock > 0 &&
                            product.total_stock <= LOW_STOCK_THRESHOLD && (
                              <Badge variant="warning">재고부족</Badge>
                            )}
                        </span>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center">
                    {isFirstProduct ? (
                      <div className="flex flex-col items-center gap-2">
                        <p className="font-medium">아직 등록된 상품이 없습니다.</p>
                        <p className="text-sm text-muted-foreground">
                          첫 상품을 등록해보세요. 등록한 상품은 '준비중'으로 시작하고,
                          '판매중'으로 바꾸면 구매자에게 노출됩니다.
                        </p>
                        <Button asChild size="sm" className="mt-1">
                          <Link to="/products/submit">상품 등록하기</Link>
                        </Button>
                      </div>
                    ) : (
                      "조회된 상품이 없습니다."
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {/* 페이지네이션 */}
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </Card>
      </div>
    </Content>
  );
}
