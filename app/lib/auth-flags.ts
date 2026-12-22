import type { User } from "@supabase/supabase-js";

// 관리자가 발급한 계정(임시 비밀번호)의 첫 로그인 비밀번호 변경 표시.
// app_metadata에 두는 이유: user_metadata는 사용자가 updateUser로 직접 바꿀 수 있지만
// app_metadata는 서비스 롤 키로만 바꿀 수 있어서, 판매자가 변경을 건너뛸 수 없다.
export const MUST_CHANGE_PASSWORD_KEY = "must_change_password";

export const mustChangePassword = (user: Pick<User, "app_metadata">) =>
  user.app_metadata?.[MUST_CHANGE_PASSWORD_KEY] === true;

export const CHANGE_PASSWORD_PATH = "/auth/change-password";

// 관리자가 판매자에게 전달할 임시 비밀번호 — 헷갈리는 문자(0/O, 1/l/I) 제외, 영문 대소문자+숫자 12자리
export const generateTempPassword = (length = 12) => {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;
  const pick = (chars: string) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return chars[buf[0] % chars.length];
  };
  // 세 종류가 최소 한 글자씩 들어가게 한 뒤 섞는다
  const chars = [pick(upper), pick(lower), pick(digits)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
};
