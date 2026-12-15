import { Form, redirect, useNavigate, useNavigation, useSearchParams } from "react-router";
import Content from "~/common/components/content";
import Title from "~/common/components/title";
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
import { formatKstDate, formatNumber } from "~/common/utils/format";
import { makeSSRClient } from "~/supa-client";
import type { Route } from "./+types/legal-list-page";
import {
  LEGAL_DOCUMENT_TYPES,
  LEGAL_DOCUMENT_TYPE_LABELS,
  RECONSENT_TYPES,
  isLegalDocumentType,
} from "../constrants";
import { getLegalDocuments, type LegalDocumentStatus } from "../queries";
import { createLegalDraft } from "../mutations";

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { client } = makeSSRClient(request);
  const typeParam = new URL(request.url).searchParams.get("type");
  const type = isLegalDocumentType(typeParam) ? typeParam : "TERMS";
  const documents = await getLegalDocuments(client, type);
  return { type, documents };
};

// 새 버전 작성 — 직전 버전을 복사한 작성 중 버전을 만들고(있으면 그걸로) 편집 화면으로 이동
export const action = async ({ request }: Route.ActionArgs) => {
  const { client, headers } = makeSSRClient(request);
  const formData = await request.formData();
  const type = formData.get("type") as string;
  if (!isLegalDocumentType(type)) return { error: "문서 종류가 올바르지 않습니다." };

  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return redirect("/auth/login", { headers });

  try {
    const documentId = await createLegalDraft(client, { type, userId: user.id });
    return redirect(`/system/legal/${documentId}`, { headers });
  } catch {
    return { error: "새 버전을 만들지 못했습니다." };
  }
};

const STATUS_BADGE: Record<
  LegalDocumentStatus,
  { label: string; variant: "default" | "warning" | "success" | "neutral" }
> = {
  DRAFT: { label: "작성 중", variant: "warning" },
  SCHEDULED: { label: "시행 예정", variant: "default" },
  CURRENT: { label: "시행 중", variant: "success" },
  PAST: { label: "이전 버전", variant: "neutral" },
};

export default function LegalListPage({ loaderData, actionData }: Route.ComponentProps) {
  const { type, documents } = loaderData;
  const navigate = useNavigate();
  const navigation = useNavigation();
  const [, setSearchParams] = useSearchParams();
  const hasDraft = documents.some((doc) => doc.status === "DRAFT");

  return (
    <Content>
      <Title title="약관 관리" />

      <div className="mb-3 flex items-center justify-between">
        <div className="flex gap-2">
          {LEGAL_DOCUMENT_TYPES.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant={type === item.value ? "default" : "outline"}
              onClick={() => setSearchParams({ type: item.value })}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <Form method="post">
          <input type="hidden" name="type" value={type} />
          <Button type="submit" size="sm" disabled={navigation.state !== "idle"}>
            {hasDraft ? "작성 중인 버전 이어쓰기" : "새 버전 작성"}
          </Button>
        </Form>
      </div>

      <p className="mb-3 text-xs text-muted-foreground">
        새 버전은 직전 버전 내용을 복사해서 시작합니다. 공개한 버전은 수정·삭제할 수 없으니(동의 증명용) 고치려면 다음 버전을 작성하세요.
        {RECONSENT_TYPES.includes(type) &&
          ` ${LEGAL_DOCUMENT_TYPE_LABELS[type]}은 새 버전이 시행되면 회원이 다음 로그인 때 다시 동의합니다.`}
      </p>

      {actionData && "error" in actionData && (
        <p className="mb-3 text-sm text-destructive">{actionData.error}</p>
      )}

      <Card className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">버전</TableHead>
              <TableHead className="w-24">상태</TableHead>
              <TableHead className="w-28">시행일</TableHead>
              <TableHead className="w-28">공개일</TableHead>
              <TableHead>개정 요약</TableHead>
              <TableHead className="w-24 text-right">동의 수</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  등록된 버전이 없습니다. "새 버전 작성"으로 첫 버전을 만들어주세요.
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc) => (
                <TableRow
                  key={doc.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/system/legal/${doc.id}`)}
                >
                  <TableCell className="font-medium">v{doc.version}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE[doc.status].variant}>
                      {STATUS_BADGE[doc.status].label}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatKstDate(doc.effective_at)}</TableCell>
                  <TableCell>{doc.published_at ? formatKstDate(doc.published_at) : "-"}</TableCell>
                  <TableCell className="max-w-md truncate text-sm text-muted-foreground">
                    {doc.summary ?? "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    {doc.published_at ? `${formatNumber(doc.consent_count)}명` : "-"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </Content>
  );
}
