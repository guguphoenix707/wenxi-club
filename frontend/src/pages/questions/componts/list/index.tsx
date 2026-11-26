import { map } from 'lodash-es';
import { ReactNode } from 'react';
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
          <span className="bread-list-index">{index + 1}</span>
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
