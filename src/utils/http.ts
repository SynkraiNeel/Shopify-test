import axios, { AxiosError } from "axios";

export const http = axios.create({
  timeout: 15_000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ error?: string; errors?: string }>;
    return (
      axiosError.response?.data?.error ||
      axiosError.response?.data?.errors ||
      axiosError.message
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown error";
}
