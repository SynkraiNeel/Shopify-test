import crypto from "crypto";

/**
 * Generate a cryptographically random state string for OAuth CSRF protection.
 */
export function generateState(bytes = 16): string {
  return crypto.randomBytes(bytes).toString("hex");
}
