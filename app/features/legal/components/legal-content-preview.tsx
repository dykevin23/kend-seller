/**
 * 약관 본문 미리보기 — kend `legal-document-view.tsx`의 parseLegalContent와 같은 규칙
 *   "# 제목"  → 장 제목
 *   "## 제목" → 조 제목
 *   그 외      → 본문 (빈 줄로 단락 구분, 줄바꿈 유지)
 * kend 규칙이 바뀌면 여기도 함께 맞춰야 한다.
 */
type Block = { kind: "chapter" | "article" | "text"; text: string };

const parseLegalContent = (content: string): Block[] => {
  const blocks: Block[] = [];
  let buffer: string[] = [];
  const flush = () => {
    const text = buffer.join("\n").trim();
    if (text) blocks.push({ kind: "text", text });
    buffer = [];
  };
  for (const line of content.split("\n")) {
    if (line.startsWith("## ")) {
      flush();
      blocks.push({ kind: "article", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flush();
      blocks.push({ kind: "chapter", text: line.slice(2).trim() });
    } else {
      buffer.push(line);
    }
  }
  flush();
  return blocks;
};

export function LegalContentPreview({
  title,
  version,
  effectiveDate,
  content,
}: {
  title: string;
  version: number;
  effectiveDate: string; // yyyy-MM-dd (KST)
  content: string;
}) {
  const blocks = parseLegalContent(content);
  const [year, month, day] = effectiveDate.split("-").map(Number);

  return (
    <article className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-lg font-bold leading-6">{title || "(제목 없음)"}</h1>
        <span className="text-xs text-muted-foreground">
          v{version} · 시행일 {effectiveDate ? `${year}년 ${month}월 ${day}일` : "-"}
        </span>
      </header>
      {blocks.length === 0 ? (
        <p className="text-sm text-muted-foreground">본문을 입력하면 미리보기가 표시됩니다.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {blocks.map((block, index) =>
            block.kind === "chapter" ? (
              <h2 key={index} className="pt-2 text-base font-bold">
                {block.text}
              </h2>
            ) : block.kind === "article" ? (
              <h3 key={index} className="pt-1 text-sm font-bold leading-5">
                {block.text}
              </h3>
            ) : (
              <p
                key={index}
                className="whitespace-pre-line break-keep text-sm leading-5 text-muted-foreground"
              >
                {block.text}
              </p>
            )
          )}
        </div>
      )}
    </article>
  );
}
