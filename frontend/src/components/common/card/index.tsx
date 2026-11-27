import { ReactNode } from 'react';
import { cn } from 'cn';
import './card.css';

type Props = {
  className?: string;
  titleLeft?: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
};
const Card = (props: Props) => {
  const { className, title, description, children, titleLeft } = props;
  return (
    <div className={cn('bread-paper-card bread-card', className)}>
      <div className="bread-card-header">
        {titleLeft}
        <div>
          <h2 className="bread-card-title">{title}</h2>
          {description && <p className="bread-card-description">{description}</p>}
        </div>
      </div>
      <div className="bread-card-content">{children}</div>
    </div>
  );
};

export default Card;
