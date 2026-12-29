"use client";

export function StorageWarning({ compact = false, onBackup }: { compact?: boolean; onBackup: () => void }) {
  return (
    <div
      role="alert"
      data-control="storage-warning"
      className={
        "rounded-2xl border-2 border-og-danger bg-og-surface text-og-text flex flex-wrap items-center justify-between gap-2 " +
        (compact ? "px-3 py-1 text-xs" : "p-4 text-sm")
      }
    >
      <span className="font-semibold">Not saved on this phone — </span>
      <button
        type="button"
        data-control="storage-backup-now"
        onClick={onBackup}
        className={
          "shrink-0 rounded-xl bg-og-accent text-og-on-accent font-bold " +
          (compact ? "px-3 py-2" : "px-4 py-3")
        }
      >
        Back up now
      </button>
    </div>
  );
}
