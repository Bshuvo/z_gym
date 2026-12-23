import { ApiError } from '../services/api';

// Turns any thrown value into a message that is safe to show the user.
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.fieldErrors.length > 0) {
      return `${error.message} ${error.fieldErrors.map((e) => `${e.field}: ${e.message}`).join('; ')}`;
    }
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}
