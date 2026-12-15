// 브라우저 전용: 긴 변 1280px JPEG로 줄인다. 다시 그리면서 위치 정보(EXIF)가 빠진다.
export async function resizeToJpeg(file: File, maxSide = 1280, quality = 0.8): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("사진을 줄이지 못했어요"))), "image/jpeg", quality),
  );
}
