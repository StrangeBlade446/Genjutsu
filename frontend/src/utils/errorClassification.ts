export type OperationalErrorCategory =
  | "invalid_input"
  | "permission_denied"
  | "missing_model"
  | "backend_disconnected"
  | "processing_failed"
  | "unsupported_feature"
  | "no_matches";

export interface ClassifiedError {
  category: OperationalErrorCategory;
  title: string;
  message: string;
  recoveryHint: string;
}

export function classifyOperationalError(raw: unknown): ClassifiedError {
  const message =
    typeof raw === "string"
      ? raw
      : raw instanceof Error
      ? raw.message
      : "An unexpected operation error occurred.";

  const lower = message.toLowerCase();

  if (
    lower.includes("unsupported format") ||
    lower.includes("empty (0 bytes)") ||
    lower.includes("at least 8") ||
    lower.includes("invalid")
  ) {
    return {
      category: "invalid_input",
      title: "Invalid Input",
      message,
      recoveryHint: "Check the file format or input requirements and try again.",
    };
  }

  if (
    lower.includes("permission") ||
    lower.includes("denied") ||
    lower.includes("403") ||
    lower.includes("restricted") ||
    lower.includes("consent") ||
    lower.includes("elevated")
  ) {
    return {
      category: "permission_denied",
      title: "Permission Required",
      message,
      recoveryHint: "Review Monitoring Scope or local Windows session permissions.",
    };
  }

  if (
    lower.includes("weights") ||
    lower.includes("not cached") ||
    lower.includes("not loaded") ||
    lower.includes("missing model") ||
    lower.includes("no module")
  ) {
    return {
      category: "missing_model",
      title: "Detector or Dependency Unavailable",
      message,
      recoveryHint: "Check detector availability and load status in Governance.",
    };
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("econnrefused") ||
    lower.includes("disconnected") ||
    lower.includes("offline")
  ) {
    return {
      category: "backend_disconnected",
      title: "Local Core Disconnected",
      message,
      recoveryHint: "Verify the local Genjutsu backend is running on 127.0.0.1 and retry.",
    };
  }

  if (
    lower.includes("unsupported") ||
    lower.includes("unavailable") ||
    lower.includes("isolation")
  ) {
    return {
      category: "unsupported_feature",
      title: "Feature Unavailable",
      message,
      recoveryHint: "This capability is not supported on the current host or browser.",
    };
  }

  if (lower.includes("no ") && lower.includes("match")) {
    return {
      category: "no_matches",
      title: "No Matching Results",
      message,
      recoveryHint: "Reset active search or filter criteria.",
    };
  }

  return {
    category: "processing_failed",
    title: "Operation Failed",
    message,
    recoveryHint: "Retry the operation or inspect local core logs.",
  };
}
