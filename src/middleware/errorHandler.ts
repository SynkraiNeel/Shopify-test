import { Request, Response, NextFunction } from "express";

const CLIENT_ERROR_PATTERNS = [
  /^Invalid /,
  /^Missing /,
  /^Shop mismatch/,
  /expired OAuth state/i,
  /Expected format/,
];

function isClientError(message: string): boolean {
  return CLIENT_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("[error]", err.message);

  const status = isClientError(err.message) ? 400 : 500;

  res.status(status).json({
    success: false,
    message: err.message || "Internal server error",
  });
}
