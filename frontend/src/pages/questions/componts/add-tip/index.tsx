import List from '../list';
import './add-tip.css';

const list = [
  {
    title: '整段内容是一道题',
    des: '题目换行只用于排版，不会拆成多题。',
  },
  {
    title: '答案按结构分行',
    des: '步骤、要点和代码说明可以各占一行。',
  },
  {
    title: '答案可以稍后补',
    des: '先建立题库，不要卡在整理上。',
  },
];

const AddTip = () => {
  return (
    <aside className="bread-paper-card bread-add-tip">
      <div className="bread-add-tip-art" aria-hidden="true">
        <span>✎</span>
        <b>?</b>
      </div>
      <h3>录入小建议</h3>
      <List list={list} />
    </aside>
  );
};

export default AddTip;
