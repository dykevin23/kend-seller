import Card from "~/common/components/card";
import { Label } from "~/common/components/ui/label";
import { Plus, X, Loader } from "lucide-react";
import { useRef, useState } from "react";
import { useAlert } from "~/hooks/useAlert";
import { Button } from "~/common/components/ui/button";
import { browserClient } from "~/supa-client";
import { uploadProductImage, getFileExtension } from "../storage";

export interface SizeChartImage {
  url: string;
  fileName: string;
}

/**
 * 사이즈표 이미지 — 패션 도메인 상품에만 노출, 선택 입력, 여러 장 가능.
 * product_images에 type=SIZE_CHART로 저장된다(저장은 등록/수정 action에서).
 *
 * 빼기는 화면 목록에서만 뺀다(스토리지 파일은 지우지 않음) — 수정 화면에서 빼고
 * 저장하지 않고 나가면 DB에는 그 주소가 남아 있으므로, 파일을 먼저 지우면 깨진 이미지가 된다.
 */
export default function ProductSizeChartCard({
  storageFolder,
  images,
  setImages,
}: {
  storageFolder: string;
  images: SizeChartImage[];
  setImages: (images: SizeChartImage[]) => void;
}) {
  const { notice } = useAlert();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleChangeImages = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const uploaded: SizeChartImage[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        // 순번 대신 시각을 써서, 뺐다 다시 넣어도 기존 파일을 덮어쓰지 않게 한다
        const fileName = `size_chart_${Date.now()}_${i}.${getFileExtension(file)}`;
        const url = await uploadProductImage(
          browserClient,
          file,
          storageFolder,
          "size-charts",
          fileName
        );
        uploaded.push({ url, fileName });
      }
      setImages([...images, ...uploaded]);
    } catch (error) {
      console.error("사이즈표 업로드 실패:", error);
      notice("사이즈표 이미지 업로드에 실패했습니다.");
    } finally {
      setIsUploading(false);
      // 같은 파일을 다시 고를 수 있게 비운다
      event.target.value = "";
    }
  };

  return (
    <Card>
      <div>
        <h2 className="text-xl font-bold">사이즈표</h2>
        <p className="text-sm text-muted-foreground">
          사이즈별 실측(총장·가슴단면 등)을 담은 이미지를 올려주세요. 구매자 상품
          상세의 사이즈 정보에 그대로 보입니다. 선택 항목이며 여러 장 올릴 수 있습니다.
        </p>
      </div>
      <div className="flex flex-col gap-2 pt-2">
        <Label>사이즈표 이미지</Label>
        <div
          className="flex h-32 w-full cursor-pointer items-center justify-center rounded border border-dashed border-border bg-muted transition-colors hover:bg-accent"
          onClick={() => fileInputRef.current?.click()}
        >
          {isUploading ? (
            <Loader className="size-6 animate-spin text-muted-foreground" />
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Plus className="size-6 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                사이즈표 이미지를 추가하세요
              </span>
            </div>
          )}
        </div>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          ref={fileInputRef}
          multiple
          onChange={handleChangeImages}
        />

        {images.length > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            {images.map((image, index) => (
              <div
                key={image.url}
                className="group relative h-64 w-full overflow-hidden rounded border border-border"
              >
                <img
                  src={image.url}
                  alt={`사이즈표 ${index + 1}`}
                  className="h-full w-full bg-muted object-contain"
                />
                <Button
                  type="button"
                  size="icon"
                  className="absolute top-2 right-2 size-8 cursor-pointer rounded-full border border-border bg-card/90 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-card"
                  onClick={() => setImages(images.filter((_, i) => i !== index))}
                >
                  <X className="size-5 text-foreground" />
                </Button>
                <div className="absolute bottom-2 left-2 rounded bg-black/50 px-2 py-1 text-xs text-white">
                  {index + 1}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
