"use client";

import AppImage from "./AppImage";

/**
 * شعار SignSight — يد + شخصية داخل حلقة بألوان الموقع (تركواز/بنفسجي).
 */
export default function SignSightLogo({
  className = "size-9",
  showBackground = false,
  title = "SignSight",
}) {
  return (
    <AppImage
      src="/signsight-brand.png"
      alt={title}
      width={48}
      height={48}
      className={`shrink-0 object-contain ${className} ${
        showBackground ? "rounded-xl bg-white/80 p-1 shadow-lg shadow-primary/20" : ""
      }`}
      draggable={false}
    />
  );
}
