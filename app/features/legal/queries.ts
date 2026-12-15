import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import type { LegalDocumentType } from "./constrants";

export type LegalDocument = Database["public"]["Tables"]["legal_documents"]["Row"];

export type LegalDocumentStatus = "DRAFT" | "SCHEDULED" | "CURRENT" | "PAST";

export interface LegalDocumentListItem extends LegalDocument {
  status: LegalDocumentStatus;
  consent_count: number;
}

// 지금 시행 중 = 공개됨 + 시행일 지남 중 가장 높은 버전
const withStatus = (docs: LegalDocument[]): (LegalDocument & { status: LegalDocumentStatus })[] => {
  const now = Date.now();
  const current = docs
    .filter((doc) => doc.published_at && new Date(doc.effective_at).getTime() <= now)
    .sort((a, b) => b.version - a.version)[0];

  return docs.map((doc) => {
    let status: LegalDocumentStatus;
    if (!doc.published_at) status = "DRAFT";
    else if (new Date(doc.effective_at).getTime() > now) status = "SCHEDULED";
    else if (doc.id === current?.id) status = "CURRENT";
    else status = "PAST";
    return { ...doc, status };
  });
};

// 버전별 동의 수 — 문서 수가 적어(종류별 수 개) 문서마다 count 조회
const getConsentCount = async (client: SupabaseClient<Database>, documentId: string) => {
  const { count, error } = await client
    .from("user_consents")
    .select("id", { count: "exact", head: true })
    .eq("document_id", documentId)
    .eq("agreed", true);
  if (error) throw error;
  return count ?? 0;
};

export const getLegalDocuments = async (
  client: SupabaseClient<Database>,
  type: LegalDocumentType
): Promise<LegalDocumentListItem[]> => {
  const { data, error } = await client
    .from("legal_documents")
    .select("*")
    .eq("type", type)
    .order("version", { ascending: false });
  if (error) throw error;

  const docs = withStatus(data ?? []);
  const counts = await Promise.all(
    docs.map((doc) => (doc.published_at ? getConsentCount(client, doc.id) : Promise.resolve(0)))
  );
  return docs.map((doc, index) => ({ ...doc, consent_count: counts[index] }));
};

export const getLegalDocument = async (
  client: SupabaseClient<Database>,
  documentId: string
): Promise<LegalDocumentListItem | null> => {
  const { data, error } = await client
    .from("legal_documents")
    .select("*")
    .eq("id", documentId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  // 상태(시행 중 여부)는 같은 종류의 다른 버전과 비교해야 정해진다
  const { data: siblings, error: siblingsError } = await client
    .from("legal_documents")
    .select("*")
    .eq("type", data.type);
  if (siblingsError) throw siblingsError;

  const target = withStatus(siblings ?? []).find((doc) => doc.id === documentId)!;
  const consent_count = data.published_at ? await getConsentCount(client, documentId) : 0;
  return { ...target, consent_count };
};
