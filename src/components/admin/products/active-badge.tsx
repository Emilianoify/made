import { Badge } from "@/components/ui/badge";

interface ActiveBadgeProps {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
}

/**
 * On/off status for admin lists: a soft green tint when on and muted when off,
 * so the pill never outshouts the row's own name, price or actions.
 */
export default function ActiveBadge({
  active,
  activeLabel = "Activo",
  inactiveLabel = "Inactivo",
}: ActiveBadgeProps) {
  return (
    <Badge
      variant="secondary"
      className={
        active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
      }
    >
      {active ? activeLabel : inactiveLabel}
    </Badge>
  );
}
