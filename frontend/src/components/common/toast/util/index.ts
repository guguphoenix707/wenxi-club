import { toast } from 'sonner';

export function failToast(message: string) {
  toast.error(message);
}

export function successToast(message: string) {
  toast.success(message);
}
