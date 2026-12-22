import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  redirect,
  Scripts,
  ScrollRestoration,
  useLocation,
  useNavigate,
  useFetchers,
  useNavigation,
  useRevalidator,
} from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import Sidebar from "./common/components/sidebar";
import { cn } from "./lib/utils";
import { makeSSRClient } from "./supa-client";
import { getUserById } from "./features/users/queries";
import { useEffect } from "react";
import { AlertProvider, useAlert } from "./hooks/useAlert";
import { getSellerInfo, getPendingSellerCount } from "./features/seller/queries";
import { getPendingSettlementCount } from "./features/settlements/queries";
import { getUnansweredGeneralInquiryCount } from "./features/inquiries/queries";
import { getPendingReviewReportCount } from "./features/reviews/queries";
import { getOpenOpsAlertCount } from "./features/ops/queries";
import type { RootLoaderData } from "./hooks/useRootData";
import { LoadingOverlay } from "./common/components/ui/spinner";
import { CHANGE_PASSWORD_PATH, mustChangePassword } from "./lib/auth-flags";

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&family=Noto+Sans+KR:wght@400;500;600;700&display=swap",
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <main>
          <AlertProvider>{children}</AlertProvider>
        </main>

        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export const loader = async ({
  request,
}: Route.LoaderArgs): Promise<RootLoaderData | Response> => {
  const { client, headers } = makeSSRClient(request);
  const {
    data: { user },
  } = await client.auth.getUser();

  if (user) {
    const profile = await getUserById(client, { id: user.id });
    if (profile) {
      const pathname = new URL(request.url).pathname;
      // 로그아웃·비밀번호 변경 화면은 아래 강제 이동에서 제외(안 하면 무한 리다이렉트)
      const isAccountPath =
        pathname === CHANGE_PASSWORD_PATH || pathname === "/auth/logout";

      // 관리자가 발급한 임시 비밀번호 계정은 새 비밀번호를 정하기 전까지 다른 화면 접근 불가
      if (mustChangePassword(user) && !isAccountPath) {
        return redirect(CHANGE_PASSWORD_PATH, { headers });
      }

      // admin은 seller 정보가 필요없음
      const seller =
        profile.role === "seller" ? await getSellerInfo(client) : null;

      // seller는 승인(APPROVED) 전까지 정보 등록/조회 화면 외 접근 불가
      if (profile.role === "seller") {
        if (
          pathname !== "/seller/information/submit" &&
          !isAccountPath &&
          (!seller || seller.status !== "APPROVED")
        ) {
          return redirect("/seller/information/submit", { headers });
        }
      }

      // 사이드바 배지용 — 관리자만 조회(매 페이지 로드마다 실행되므로 가벼운 count만)
      const adminCounts =
        profile.role === "administrator"
          ? await Promise.all([
              getPendingSellerCount(client),
              getPendingSettlementCount(client),
              getUnansweredGeneralInquiryCount(client),
              getPendingReviewReportCount(client),
              getOpenOpsAlertCount(client),
            ]).then(
              ([pendingSellers, pendingSettlements, unansweredInquiries, pendingReviewReports, openOpsAlerts]) => ({
                pendingSellers,
                pendingSettlements,
                unansweredInquiries,
                pendingReviewReports,
                openOpsAlerts,
              })
            )
          : null;

      return { user, profile, seller, adminCounts };
    } else {
      // 판매자·관리자가 아닌 계정(구매자 등)의 세션 — 로그아웃시키지 않고 비로그인으로 취급한다.
      // 예전엔 signOut({ scope: "global" })라 구매자의 KEND 앱 세션까지 모든 기기에서 끊겼다.
      // 로그인 화면에서 판매자 계정으로 로그인하면 세션이 교체된다.
      const pathname = new URL(request.url).pathname;
      if (!pathname.startsWith("/auth")) {
        return redirect("/auth/login?reason=not-seller", { headers });
      }
      return { user: null, profile: null, seller: null, adminCounts: null };
    }
  } else {
    const url = new URL(request.url);
    const pathname = url.pathname;
    if (!pathname.startsWith("/auth")) {
      return redirect("/auth/login", { headers });
    }
  }
  return { user: null, profile: null, seller: null, adminCounts: null };
};

export default function App({ loaderData }: Route.ComponentProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const navigation = useNavigation();

  const { alert } = useAlert();
  const isAuth = !pathname.includes("/auth/");
  const fetchers = useFetchers();
  const revalidator = useRevalidator();
  // 화면 이동 + fetcher 제출(승인·저장·삭제 등 버튼 동작, 제출 후 재조회 포함) + 수동 재조회
  // fetcher.load(GET 조회)는 화면 안 부분 조회라 제외
  // 재고관리(key "sku-*")는 행마다 저장 표시가 있고 연속 저장이 잦아 제외
  const isFetcherSubmitting = fetchers.some(
    (f) =>
      f.state !== "idle" &&
      !!f.formMethod &&
      f.formMethod.toUpperCase() !== "GET" &&
      !f.key.startsWith("sku-")
  );
  const isLoading =
    navigation.state !== "idle" ||
    isFetcherSubmitting ||
    revalidator.state === "loading";

  console.log("### loaderData => ", loaderData);
  useEffect(() => {
    if (
      loaderData.profile?.role === "seller" &&
      !loaderData.seller &&
      isAuth &&
      pathname !== "/seller/information/submit"
    ) {
      alert({
        title: "알림",
        message: "판매자 정보를 입력해야 합니다.",
        primaryButton: {
          label: "등록하러가기",
          onClick: () => {
            navigate("/seller/information/submit");
          },
        },
      });
    }
  }, [loaderData.seller]);

  return (
    <>
      <LoadingOverlay isLoading={isLoading} />
      <div className={cn(isAuth && "flex")}>
        {isAuth && <Sidebar />}
        <div className={cn(isAuth && "min-w-0 flex-1")}>
          <Outlet />
        </div>
      </div>
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
