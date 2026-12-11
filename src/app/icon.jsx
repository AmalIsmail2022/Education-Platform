import { ImageResponse } from "next/og";
import { iconElement } from "@/lib/appIcon";

// served at /icon/192, /icon/512 and /icon/maskable (see app/manifest.js)
const SIZES = { 192: 192, 512: 512, maskable: 512 };

export function generateImageMetadata() {
  return Object.entries(SIZES).map(([id, side]) => ({
    id,
    contentType: "image/png",
    size: { width: side, height: side },
  }));
}

export default async function Icon({ id }) {
  const key = await id;
  const side = SIZES[key] ?? 192;
  return new ImageResponse(iconElement(side, key === "maskable" ? 0.22 : 0.1), {
    width: side,
    height: side,
  });
}
