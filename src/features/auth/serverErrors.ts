import type { AxiosError } from 'axios';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { errorMessage } from '../../api/client';

type ApiErrorBody = { error?: string; details?: { field: string; message: string }[] };

// Puts the server's per-field validation errors under the matching inputs.
// Returns a message for a toast when the error is not about a field.
export function applyServerErrors<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | undefined {
  const details = (err as AxiosError<ApiErrorBody>).response?.data?.details ?? [];
  let handled = false;
  for (const d of details) {
    const field = d.field.replace(/^body\./, '') as Path<T>;
    if (fields.includes(field)) {
      setError(field, { message: d.message });
      handled = true;
    }
  }
  return handled ? undefined : errorMessage(err);
}
