import type { MouseEvent } from "react";
import { busy, downloadFile, useJob } from "../downloads";
import type { Share } from "../link";
import { megaFileUrl } from "../link";
import type { Item } from "../mega";

/** Saves one file in the page. Progress shows in the download tray. */
export function DownloadButton({
  item,
  share,
  className,
  compact = false,
}: {
  item: Item;
  share: Share;
  className?: string;
  compact?: boolean;
}) {
  const job = useJob();
  const mine = job?.status === "running" && job.label === item.name;
  const blocked = busy() && !mine;

  const start = (event: MouseEvent) => {
    event.stopPropagation();
    if (busy()) return;
    downloadFile(item, megaFileUrl(share, item.id));
  };

  const label = mine
    ? `${Math.round((job.loaded / Math.max(1, job.total)) * 100)}%`
    : "Download";

  return (
    <button
      type="button"
      className={className}
      onClick={start}
      disabled={blocked}
      aria-label={`${label}: ${item.name}`}
      data-phase={mine ? "busy" : "idle"}
    >
      {compact && !mine ? <Arrow /> : label}
    </button>
  );
}

function Arrow() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}
