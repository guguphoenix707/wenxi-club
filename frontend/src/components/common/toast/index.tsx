import { CircleCheck, CircleX, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import styles from './toast.module.css';

export function Toaster({ position = 'top-right' }: Pick<ToasterProps, 'position'>) {
  return (
    <Sonner
      className={styles['bread-toaster']}
      theme="light"
      position={position}
      offset={24}
      mobileOffset={16}
      gap={10}
      duration={4500}
      closeButton
      containerAriaLabel="温习社通知"
      toastOptions={{ closeButtonAriaLabel: '关闭通知' }}
      icons={{
        success: <CircleCheck size={18} aria-hidden="true" />,
        info: <Info size={18} aria-hidden="true" />,
        warning: <TriangleAlert size={18} aria-hidden="true" />,
        error: <CircleX size={18} aria-hidden="true" />,
        loading: (
          <LoaderCircle className={styles['bread-toaster-spinner']} size={18} aria-hidden="true" />
        ),
      }}
    />
  );
}
