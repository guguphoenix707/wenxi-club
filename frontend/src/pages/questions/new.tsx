import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { NavLink } from 'react-router';

export default function NewQuestion() {
    return (<PageHeader
        title="添加题目" subtitle="一次添加一道题，题目和答案都支持多行。"
        bottom={<div>
            批量添加请移步
            <Button variant="link"  size='xs'>
            <NavLink target="_blank" to="/questions/import">批量导入</NavLink>
            </Button>
            </div>}
    />)


        ;
}
