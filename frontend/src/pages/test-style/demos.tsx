import type { ComponentType } from 'react';
import { ButtonDisplay } from './components/button-display';
import { ComboboxDisplay } from './components/combobox-display';
import { InputDisplay } from './components/input-display';
import { PageHeaderDisplay } from './components/page-header-display';
import { SpinnerDisplay } from './components/spinner-display';
import { ToastDisplay } from './components/toast-display';

export type StyleDemo = {
  id: string;
  label: string;
  Component: ComponentType;
};

/** 组件示例目录。新增 demo 时在这里登记，页面会生成对应跳转。 */
export const styleDemos: StyleDemo[] = [
  { id: 'button', label: 'button', Component: ButtonDisplay },
  { id: 'input', label: 'input', Component: InputDisplay },
  { id: 'combobox', label: 'combobox', Component: ComboboxDisplay },
  { id: 'page-header', label: 'page-header', Component: PageHeaderDisplay },
  { id: 'toast', label: 'toast', Component: ToastDisplay },
  { id: 'spinner', label: 'spinner', Component: SpinnerDisplay },
];
