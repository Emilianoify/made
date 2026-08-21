import axios from "axios";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse } from "@/types";

/**
 * Pulls out the message the API actually sent.
 *
 * axios rejects the promise on any 4xx/5xx, so `if (!res.data.success)` never
 * runs for a validation failure — control jumps straight to `catch`. A catch
 * block that assumes a thrown error means "network down" therefore reports a
 * connection problem for every 400 the server explains perfectly well, which
 * makes real validation errors undiagnosable from the UI.
 *
 * Falls back to the connection message only when there genuinely is no
 * response, or when the body is not one of our error envelopes.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback: string = ERROR_MESSAGES.CONNECTION_ERROR
): string {
  if (!axios.isAxiosError(error)) return fallback;

  const body = error.response?.data as ApiResponse<unknown> | undefined;

  if (body && body.success === false && typeof body.error === "string") {
    return body.error;
  }

  return fallback;
}
