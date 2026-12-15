import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 사진 4장(각 1.5MB 이하)을 서버 함수로 받는다
  experimental: { serverActions: { bodySizeLimit: "7mb" } },
};

export default nextConfig;
