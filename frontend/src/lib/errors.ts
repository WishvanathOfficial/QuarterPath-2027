import axios from 'axios';

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error?.message ?? 'Could not reach QuarterPath. Please try again.';
  }
  return typeof error === 'string'
    ? error
    : error instanceof Error
      ? error.message
      : 'An unexpected error occurred.';
}
