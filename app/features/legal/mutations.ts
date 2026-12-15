import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "~/supa-client";
import type { LegalDocumentType } from "./constrants";
import { LEGAL_DOCUMENT_TYPE_LABELS } from "./constrants";
import { addKstDays, kstDayStartIso, toKstDateKey } from "~/common/utils/kst-date";

// 새 버전 작성 — 직전 버전 내용을 복사한 작성 중(published_at NULL) 버전을 만든다.
// 이미 작성 중인 버전이 있으면 새로 만들지 않고 그걸 돌려준다(버전 번호 중복·누락 방지)
export const createLegalDraft = async (
  client: SupabaseClient<Database>,
  { type, userId }: { type: LegalDocumentType; userId: string }
): Promise<string> => {
  const { data: docs, error } = await client
    .from("legal_documents")
    .select("id, version, title, content, published_at")
    .eq("type", type)
    .order("version", { ascending: false });
  if (error) throw error;

  const existingDraft = (docs ?? []).find((doc) => !doc.published_at);
  if (existingDraft) return existingDraft.id;

  const latest = docs?.[0];
  const { data: created, error: insertError } = await client
    .from("legal_documents")
    .insert({
      type,
      version: (latest?.version ?? 0) + 1,
      title: latest?.title ?? LEGAL_DOCUMENT_TYPE_LABELS[type],
      content: latest?.content ?? "",
      summary: null,
      // 기본 시행일 = 오늘 + 7일(법정 최소 공지 기간)
      effective_at: kstDayStartIso(addKstDays(toKstDateKey(new Date()), 7)),
      created_by: userId,
    })
    .select("id")
    .single();
  if (insertError) throw insertError;
  return created.id;
};

export interface LegalDraftInput {
  title: string;
  summary: string;
  content: string;
  effectiveDate: string; // yyyy-MM-dd (KST)
}

const toDraftPayload = (input: LegalDraftInput) => ({
  title: input.title.trim(),
  summary: input.summary.trim() || null,
  content: input.content,
  effective_at: kstDayStartIso(input.effectiveDate),
});

// 작성 중 버전만 수정 — 공개된 버전은 RLS도 막지만 조건으로 한 번 더 막는다
export const updateLegalDraft = async (
  client: SupabaseClient<Database>,
  documentId: string,
  input: LegalDraftInput
) => {
  const { data, error } = await client
    .from("legal_documents")
    .update(toDraftPayload(input))
    .eq("id", documentId)
    .is("published_at", null)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("이미 공개된 버전은 수정할 수 없습니다.");
};

// 공개 — 저장과 공개를 한 번에(화면에서 고친 내용이 그대로 공개되도록)
export const publishLegalDraft = async (
  client: SupabaseClient<Database>,
  documentId: string,
  input: LegalDraftInput
) => {
  const { data, error } = await client
    .from("legal_documents")
    .update({ ...toDraftPayload(input), published_at: new Date().toISOString() })
    .eq("id", documentId)
    .is("published_at", null)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("이미 공개된 버전입니다.");
};

export const deleteLegalDraft = async (
  client: SupabaseClient<Database>,
  documentId: string
) => {
  const { data, error } = await client
    .from("legal_documents")
    .delete()
    .eq("id", documentId)
    .is("published_at", null)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("공개된 버전은 삭제할 수 없습니다.");
};
