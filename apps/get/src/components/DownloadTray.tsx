import { useEffect, useState } from "react";
import { cancelJob, dismissJob, useJob } from "../downloads";
import { size } from "../format";

function remaining(job: { loaded: number; total: number; startedAt: number }): string | null {
  const seconds = (Date.now() - job.startedAt) / 1000;
  if (seconds < 3 || job.loaded <= 0) return null;
  const rate = job.loaded / seconds;
  const left = (job.total - job.loaded) / rate;
  if (left < 60) return "less than a minute left";
  const minutes = Math.round(left / 60);
  if (minutes < 90) return `about ${minutes} ${minutes === 1 ? "minute" : "minutes"} left`;
  const hours = Math.round(left / 360) / 10;
  return `about ${hours} hours left`;
}

/** The running download, pinned to the bottom of the screen: what it is,
 * how far along, how long is left, and a way out. */
export function DownloadTray() {
  const job = useJob();
  const [, tick] = useState(0);

  // Keep the time estimate moving between progress updates.
  useEffect(() => {
    if (job?.status !== "running") return;
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [job?.status]);

  if (!job) return null;
  const fraction = job.total ? Math.min(1, job.loaded / job.total) : 0;
  const eta = job.status === "running" ? remaining(job) : null;

  return (
    <div className="get-tray" role="status" aria-live="polite">
      <div className="get-tray__row">
        <span className="get-tray__name">{job.label}</span>
        {job.status === "running" ? (
          <button type="button" className="get-tray__action" onClick={cancelJob}>
            Cancel
          </button>
        ) : (
          <button type="button" className="get-tray__action" onClick={dismissJob}>
            Close
          </button>
        )}
      </div>
      <div className="get-tray__bar">
        <span style={{ width: `${fraction * 100}%` }} />
      </div>
      <p className="get-tray__text">
        {job.status === "running"
          ? `${size(job.loaded)} of ${size(job.total)}${eta ? ` · ${eta}` : ""}. Keep this tab open.`
          : job.status === "done"
            ? "Done. It's in your Downloads."
            : job.status === "cancelled"
              ? "Cancelled."
              : null}
        {job.status === "failed" ? (
          <>
            The download stopped. This can happen when our storage provider's
            download limit is reached. Try again later, or{" "}
            <a href={job.megaUrl} target="_blank" rel="noreferrer">
              continue with MEGA
            </a>
            , which waits out the limit for you.
          </>
        ) : null}
      </p>
    </div>
  );
}
