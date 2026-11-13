import React from "react";
import { Badge, BadgeVariant } from "./Badge";

export interface StatusIndicatorProps {
  status: "active" | "idle" | "inferring" | "concerning_evidence" | "caution" | "danger" | "offline" | string;
  label?: string;
  size?: "sm" | "md";
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
  size = "sm",
}) => {
  let variant: BadgeVariant = "neutral";
  let displayLabel = label || status;
  let pulsing = false;

  switch (status) {
    case "active":
    case "authentic":
    case "clear":
    case "running":
      variant = "safe";
      displayLabel = label || "Active";
      break;
    case "inferring":
    case "starting":
      variant = "info";
      displayLabel = label || "Inspecting";
      pulsing = true;
      break;
    case "caution":
    case "elevated":
      variant = "warning";
      displayLabel = label || "Caution";
      break;
    case "concerning_evidence":
    case "danger":
    case "critical":
      variant = "danger";
      displayLabel = label || "Alert";
      pulsing = true;
      break;
    case "offline":
    case "degraded":
    case "error":
      variant = "danger";
      displayLabel = label || "Offline";
      break;
    case "idle":
    default:
      variant = "neutral";
      displayLabel = label || "Standby";
      break;
  }

  return (
    <Badge variant={variant} size={size} dot pulsing={pulsing}>
      {displayLabel}
    </Badge>
  );
};
