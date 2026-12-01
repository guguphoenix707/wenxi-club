import {PageHeader} from "@/components/common/page-header";
import {Button} from "@/components/common/button";

export default function Stats() {
  return <div>
    <PageHeader
      title="学习统计"
      subtitle="LEARNING REPORT"
      bottom={'看见每一次温习积累起来的变化。'}
      right={<Button size={'s'} variant={'outline'}>导出学习记录</Button>}
    />
  </div>
  ;
}
