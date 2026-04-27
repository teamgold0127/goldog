import { Badge } from "@/components/ui/badge";
import {
  isBuildingStatus,
  isFailedStatus,
  isHealthyStatus,
  isSuspendedStatus,
  statusLabel,
} from "@/lib/sync";

export function StatusBadge({ status }: { status: string | null | undefined }) {
  if (isHealthyStatus(status)) return <Badge variant="success">{statusLabel(status)}</Badge>;
  if (isBuildingStatus(status)) return <Badge variant="info">{statusLabel(status)}</Badge>;
  if (isFailedStatus(status)) return <Badge variant="danger">{statusLabel(status)}</Badge>;
  if (isSuspendedStatus(status)) return <Badge variant="warning">{statusLabel(status)}</Badge>;
  if (status === "canceled") return <Badge variant="warning">{statusLabel(status)}</Badge>;
  return <Badge variant="outline">{statusLabel(status)}</Badge>;
}
