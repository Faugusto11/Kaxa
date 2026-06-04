import { cn } from "@/lib/utils"
import { CircleNotch } from "@phosphor-icons/react"

function Spinner({ className }: { className?: string }) {
  return (
    <CircleNotch
      role="status"
      aria-label="Loading"
      className={cn("size-4 animate-spin", className)}
    />
  )
}

export { Spinner }
