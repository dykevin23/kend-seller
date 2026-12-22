import { useState } from "react";
import { Button } from "~/common/components/ui/button";
import { Label } from "~/common/components/ui/label";

// 관리자가 판매자에게 전달할 로그인 정보(이메일·임시 비밀번호) 표시 + 복사
export default function CopyableCredentials({
  email,
  password,
}: {
  email: string;
  password: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        `아이디: ${email}\n임시 비밀번호: ${password}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 클립보드 권한이 없으면 화면의 값을 직접 복사하면 된다
    }
  };

  return (
    <div className="space-y-2 px-4">
      <div className="flex items-center">
        <Label className="w-40 shrink-0 text-muted-foreground">아이디(이메일)</Label>
        <span className="font-mono text-sm">{email}</span>
      </div>
      <div className="flex items-center">
        <Label className="w-40 shrink-0 text-muted-foreground">임시 비밀번호</Label>
        <span className="font-mono text-sm select-all">{password}</span>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
        {copied ? "복사했습니다" : "로그인 정보 복사"}
      </Button>
    </div>
  );
}
