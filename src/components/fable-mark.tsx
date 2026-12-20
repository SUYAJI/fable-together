import { cn } from "@/lib/utils"

interface FableMarkProps {
  className?: string
  /** Show only the initials. */
  compact?: boolean
}

/** Brand lockup: the lowercase wordmark. */
export function FableMark({ className, compact = false }: FableMarkProps) {
  return (
    <span className={cn("inline-flex items-center", className)}>
      <span className="text-[1.75rem] leading-none font-extrabold tracking-[-0.02em] whitespace-nowrap">
        {compact ? "ft" : "fable together"}
      </span>
    </span>
  )
}
