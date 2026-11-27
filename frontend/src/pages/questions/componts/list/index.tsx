import { map } from 'lodash-es';
import { ReactNode } from 'react';
import { ThemeBox } from '@/components/common/theme-box';
import './list.css';

type Item = {
  title: ReactNode;

  des: ReactNode;
};
type Props = {
  list: Item[];
};

const List = (props: Props) => {
  const { list } = props;
  return (
    <ol className="bread-list">
      {map(list, ({ title, des }, index) => (
        <li className="bread-list-item" key={index}>
          <ThemeBox className="bread-list-index" theme="lightcoral">{index + 1}</ThemeBox>
          <div>
            <p className="bread-list-title">{title}</p>
            <p className="bread-list-des">{des}</p>
          </div>
        </li>
      ))}
    </ol>
  );
};

export default List;
