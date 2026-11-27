import { Link } from 'react-router';
import { cn } from 'cn';
import type { Size } from '@/components/common/size';
import './brand.css';

type BrandProps = {
  to: string;
  size?: Size;
  className?: string;
  subtitle?: string;
};

export function Brand({ to, size = 'm', className, subtitle }: BrandProps) {
  return (
    <Link to={to} data-size={size} className={cn('bread-brand', className)}>
      <img className="bread-brand-logo" src={`${import.meta.env.BASE_URL}brand-logo.svg`} width={44} height={44} alt="" aria-hidden="true" />
      <span className="bread-brand-text">
        <span>温习社</span>
        {subtitle && <small>{subtitle}</small>}
      </span>
    </Link>
  );
}
