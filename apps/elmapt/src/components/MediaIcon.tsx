import type { ReactNode } from "react";

/** Line drawings of the media the archival page covers. Stroked in
 * currentColor so they follow the surrounding text colour. */
export type MediaKind =
  | "disc"
  | "disc-mini"
  | "floppy"
  | "vhs"
  | "vhs-c"
  | "sdcard"
  | "drive"
  | "browser"
  | "phone"
  | "terminal"
  | "camera"
  | "video"
  | "mic";

export function MediaIcon({
  kind,
  className,
}: {
  kind: MediaKind;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {SHAPES[kind]}
    </svg>
  );
}

const SHAPES: Record<MediaKind, ReactNode> = {
  disc: (
    <>
      <circle cx="16" cy="16" r="13" />
      <circle cx="16" cy="16" r="3.5" />
      <path d="M16 6.5a9.5 9.5 0 0 1 9.5 9.5" opacity="0.55" />
    </>
  ),
  "disc-mini": (
    <>
      <circle cx="16" cy="16" r="8.5" />
      <circle cx="16" cy="16" r="2.5" />
      <path d="M16 10a6 6 0 0 1 6 6" opacity="0.55" />
    </>
  ),
  floppy: (
    <>
      <path d="M6 4h17l3 3v19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4z" />
      <rect x="10" y="4" width="12" height="8" rx="1" />
      <rect x="17" y="5.5" width="3" height="5" />
      <rect x="9.5" y="17" width="13" height="11" rx="1" />
      <path d="M12 20.5h8M12 23.5h8" opacity="0.55" />
    </>
  ),
  vhs: (
    <>
      <rect x="2.5" y="8" width="27" height="16" rx="2" />
      <rect x="8" y="11" width="16" height="8" rx="1.5" />
      <circle cx="12" cy="15" r="2.5" />
      <circle cx="20" cy="15" r="2.5" />
      <path d="M6 21.5h20" opacity="0.55" />
    </>
  ),
  sdcard: (
    <>
      <path d="M10 4h12a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10l6-6z" />
      <path d="M13 8v4M16 8v4M19 8v4" />
      <path d="M12 21h8" opacity="0.55" />
    </>
  ),
  drive: (
    <>
      <rect x="4" y="9" width="24" height="14" rx="3" />
      <path d="M8.5 18.5h8" opacity="0.55" />
      <circle cx="23" cy="18.5" r="1" />
    </>
  ),
  browser: (
    <>
      <rect x="3" y="6" width="26" height="20" rx="2" />
      <path d="M3 11h26" />
      <path d="M6.5 8.5h.01M9 8.5h.01M11.5 8.5h.01" />
      <path d="M8 16h10M8 19.5h16M8 23h12" opacity="0.55" />
    </>
  ),
  phone: (
    <>
      <rect x="9" y="3" width="14" height="26" rx="2.5" />
      <path d="M14 6h4" />
      <path d="M15 25.5h2" opacity="0.55" />
    </>
  ),
  terminal: (
    <>
      <rect x="3" y="6" width="26" height="20" rx="2" />
      <path d="M8 13l4 3-4 3" />
      <path d="M14.5 20h7" opacity="0.55" />
    </>
  ),
  camera: (
    <>
      <path d="M4 11a2 2 0 0 1 2-2h4l2-3h8l2 3h4a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V11z" />
      <circle cx="16" cy="17" r="5" />
      <path d="M24 12.5h.01" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="9" width="18" height="14" rx="2" />
      <path d="M21 14l8-4v12l-8-4" />
      <path d="M7 13h4" opacity="0.55" />
    </>
  ),
  mic: (
    <>
      <rect x="12" y="3" width="8" height="15" rx="4" />
      <path d="M8 15a8 8 0 0 0 16 0" />
      <path d="M16 23v6M12 29h8" />
    </>
  ),
  "vhs-c": (
    <>
      <rect x="7" y="10" width="18" height="12" rx="1.5" />
      <rect x="10" y="12.5" width="12" height="6" rx="1.2" />
      <circle cx="13.5" cy="15.5" r="1.8" />
      <circle cx="18.5" cy="15.5" r="1.8" />
    </>
  ),
};
