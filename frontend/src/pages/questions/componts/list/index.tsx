import { map } from 'lodash-es';
import { ReactNode } from 'react';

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
    <ol>
      {map(list, ({ title, des }, index) => (
        <li key={index}>
          <span>{index + 1}</span>
          <div>
            <h2>{title}</h2>
            <p>{des}</p>
          </div>
        </li>
      ))}
    </ol>
  );
};

export default List;
