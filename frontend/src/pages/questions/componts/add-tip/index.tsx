import List from '../list';

const list = [
  {
    title: '整段内容是一道题',
    des: '题目换行只用于排版，不会拆成多题。',
  },
];
const AddTip = () => {
  return (
    <div>
      <h3>录入小建议</h3>
      <List list={list} />
    </div>
  );
};

export default AddTip;
