"use client";

import Image from "next/image";

/**
 * Wrapper around next/image for local + remote URLs (remote uses unoptimized).
 */
export default function AppImage({
  src,
  alt = "",
  className = "",
  width,
  height,
  fill = false,
  sizes,
  priority = false,
  loading,
  onError,
  draggable,
}) {
  if (!src) return null;

  const external =
    typeof src === "string" &&
    (src.startsWith("http://") ||
      src.startsWith("https://") ||
      src.startsWith("data:") ||
      src.startsWith("blob:"));

  if (fill) {
    return (
      <Image
        src={src}
        alt={alt || ""}
        className={className}
        unoptimized={external}
        priority={priority}
        onError={onError}
        draggable={draggable}
        fill
        sizes={sizes || "100vw"}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt || ""}
      className={className}
      unoptimized={external}
      priority={priority}
      onError={onError}
      draggable={draggable}
      width={width ?? 96}
      height={height ?? 96}
      loading={loading}
    />
  );
}
