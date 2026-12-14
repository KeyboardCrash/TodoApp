import { toast } from 'react-toastify';

export function notifyError(error, fallback = 'Something went wrong.') {
  toast.error(error?.message || fallback, {
    toastId: `error-${error?.code ?? 'unknown'}`,
  });
}

export function notifySuccess(message, toastId = 'success') {
  toast.success(message, { toastId });
}
