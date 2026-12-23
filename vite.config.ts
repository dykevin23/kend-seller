import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  ssr: {
    // supabase-js 2.87의 ESM 진입(dist/esm/wrapper.mjs)이 type:module 표시 없는 .js를 불러와
    // Vercel 함수(Node)에서 "Cannot use import statement outside a module"로 죽는다.
    // 서버 번들에 함께 묶어 Node가 패키지를 직접 불러오지 않게 한다(버전을 올리면 제거 가능).
    noExternal: ["@supabase/supabase-js"],
  },
});
