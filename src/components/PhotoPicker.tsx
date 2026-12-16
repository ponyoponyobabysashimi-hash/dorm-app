"use client";

import { useEffect, useRef, useState } from "react";
import { resizeToJpeg } from "@/lib/client/resize";
import { Camera, X } from "lucide-react";

/** 사진을 줄여서 숨은 file input(name="photo")에 담는다. 폼은 그대로 서버 함수로 보낸다. */
export function PhotoPicker({ max = 4 }: { max?: number }) {
  const hidden = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    if (hidden.current) hidden.current.files = dt.files;
    const u = files.map((f) => URL.createObjectURL(f));
    setUrls(u);
    return () => u.forEach(URL.revokeObjectURL);
  }, [files]);

  async function pick(list: FileList | null) {
    if (!list) return;
    setBusy(true);
    const out: File[] = [];
    for (const f of Array.from(list).slice(0, max - files.length)) {
      try {
        out.push(new File([await resizeToJpeg(f)], "photo.jpg", { type: "image/jpeg" }));
      } catch { /* 읽을 수 없는 파일은 건너뛴다 */ }
    }
    setFiles((prev) => [...prev, ...out].slice(0, max));
    setBusy(false);
  }

  return (
    <div className="thumbs">
      <input ref={hidden} type="file" name="photo" multiple hidden readOnly />
      {urls.map((u, i) => (
        <div key={u}>
          <img src={u} alt={`첨부 ${i + 1}`} />
          <button type="button" aria-label="사진 빼기" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}><X size={14} aria-hidden /></button>
        </div>
      ))}
      {files.length < max && (
        <label className="add-photo" aria-label="사진 추가">
          {busy ? "…" : <Camera size={22} strokeWidth={1.75} aria-hidden />}
          <input type="file" accept="image/*" multiple hidden onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
        </label>
      )}
    </div>
  );
}
