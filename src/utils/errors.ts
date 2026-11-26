import { isAxiosError } from 'axios';

export function getErrorMessage(
  error: unknown,
  fallback = 'Algo deu errado. Tente novamente.',
): string {
  if (isAxiosError<{ message?: string }>(error)) {
    if (!error.response) return 'Não foi possível conectar à API.';
    return error.response.data?.message ?? fallback;
  }
  return fallback;
}

export function getErrorStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined;
}
