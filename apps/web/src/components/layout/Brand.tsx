/** Logo mark + wordmark. `compact` hides the wordmark on small screens. */
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-7" />
      <span className={`font-mono text-[0.95rem] font-semibold tracking-tight ${compact ? "hidden sm:inline" : ""}`}>
        repo<span className="text-primary">/</span>index
      </span>
    </span>
  );
}
