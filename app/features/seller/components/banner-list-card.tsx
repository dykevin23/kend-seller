import { ArrowUp, ArrowDown, X } from "lucide-react";
import { useAlert } from "~/hooks/useAlert";
import { useFetcher, useRevalidator } from "react-router";
import Card from "~/common/components/card";
import { Button } from "~/common/components/ui/button";
import { Checkbox } from "~/common/components/ui/checkbox";
import { browserClient } from "~/supa-client";
import { deleteSellerBanner } from "../storage";

interface Banner {
  id: string;
  title: string;
  image_url: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

interface BannerListCardProps {
  banners: Banner[];
}

export default function BannerListCard({ banners }: BannerListCardProps) {
  const { notice, confirm } = useAlert();
  const fetcher = useFetcher();
  const revalidator = useRevalidator();

  if (banners.length === 0) {
    return (
      <Card>
        <h2 className="text-lg font-bold mb-2">등록된 배너</h2>
        <p className="text-sm text-muted-foreground">
          등록된 배너가 없습니다.
        </p>
      </Card>
    );
  }

  const handleSwap = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= banners.length) return;

    const current = banners[index];
    const target = banners[targetIndex];

    fetcher.submit(
      {
        intent: "swap",
        bannerIdA: current.id,
        orderA: String(current.display_order),
        bannerIdB: target.id,
        orderB: String(target.display_order),
      },
      { method: "post", action: "/seller/banners/post" }
    );
    revalidator.revalidate();
  };

  const handleToggleActive = (bannerId: string, currentActive: boolean) => {
    fetcher.submit(
      {
        intent: "update",
        bannerId,
        isActive: String(!currentActive),
      },
      { method: "post", action: "/seller/banners/post" }
    );
    revalidator.revalidate();
  };

  const handleDelete = (bannerId: string, imageUrl: string) => {
    confirm({
      title: "배너 삭제",
      message: "배너를 삭제하시겠습니까?",
      primaryButton: { label: "삭제", onClick: () => deleteBanner(bannerId, imageUrl) },
      secondaryButton: { label: "취소", onClick: () => {} },
    });
  };

  const deleteBanner = async (bannerId: string, imageUrl: string) => {
    try {
      await deleteSellerBanner(browserClient, imageUrl);

      fetcher.submit(
        {
          intent: "delete",
          bannerId,
        },
        { method: "post", action: "/seller/banners/post" }
      );

      revalidator.revalidate();
    } catch (error) {
      console.error("배너 삭제 실패:", error);
      notice("배너 삭제에 실패했습니다.");
    }
  };

  return (
    <Card>
      <h2 className="text-lg font-bold mb-1">등록된 배너</h2>
      <p className="text-sm text-muted-foreground mb-4">
        스토어에 실제로 노출되는 5:2 비율로 표시됩니다. 기존 16:9 등 다른 비율의
        배너는 위아래가 잘려 보일 수 있으니, 글자·로고가 잘렸다면 다시 등록해
        주세요.
      </p>
      <div className="flex flex-col gap-4">
        {banners.map((banner, index) => (
          <div
            key={banner.id}
            className="flex items-center gap-4 p-3 border rounded-lg"
          >
            {/* 순서 변경 버튼 */}
            <div className="flex flex-col gap-1 shrink-0">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                disabled={index === 0}
                onClick={() => handleSwap(index, "up")}
              >
                <ArrowUp className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                disabled={index === banners.length - 1}
                onClick={() => handleSwap(index, "down")}
              >
                <ArrowDown className="w-4 h-4" />
              </Button>
            </div>

            {/* 배너 이미지 프리뷰 — 실제 노출과 같은 5:2 + object-cover */}
            <div className="w-60 shrink-0 aspect-5/2 overflow-hidden rounded border">
              <img
                src={banner.image_url}
                alt={banner.title}
                className="w-full h-full object-cover"
              />
            </div>

            {/* 제목 + 순서 정보 */}
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{banner.title}</p>
              <p className="text-sm text-muted-foreground">
                순서 {banner.display_order}
              </p>
            </div>

            {/* 활성 토글 */}
            <div className="flex items-center gap-2 shrink-0">
              <Checkbox
                checked={banner.is_active}
                onCheckedChange={() =>
                  handleToggleActive(banner.id, banner.is_active)
                }
              />
              <span className="text-sm">
                {banner.is_active ? "활성" : "비활성"}
              </span>
            </div>

            {/* 삭제 버튼 */}
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="shrink-0"
              onClick={() => handleDelete(banner.id, banner.image_url)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        ))}
      </div>
    </Card>
  );
}
