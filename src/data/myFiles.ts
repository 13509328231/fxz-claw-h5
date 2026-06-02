export type MyFileType = 'folder' | 'pdf' | 'doc' | 'excel' | 'png' | 'ppt';

export interface MyFileItem {
  name: string;
  type: MyFileType;
  createdAt: string;
  children?: MyFileItem[];
}

export interface FlatMyFileItem extends MyFileItem {
  path: string;
  folder?: string;
}

export const myFiles: MyFileItem[] = [
  {
    name: '市场部资料',
    type: 'folder',
    createdAt: '2026-05-08 09:20',
    children: [
      { name: 'Q2_campaign_report.pdf', type: 'pdf', createdAt: '2026-05-12 16:40' },
      { name: '竞品价格对比.xlsx', type: 'excel', createdAt: '2026-05-10 11:25' },
      { name: '宣传排期.ppt', type: 'ppt', createdAt: '2026-05-09 18:05' },
    ],
  },
  {
    name: '会议归档',
    type: 'folder',
    createdAt: '2026-05-06 14:10',
    children: [
      { name: '晨会纪要.doc', type: 'doc', createdAt: '2026-05-13 08:45' },
      { name: '现场照片.png', type: 'png', createdAt: '2026-05-11 17:30' },
    ],
  },
  { name: '产品路线图.pdf', type: 'pdf', createdAt: '2026-05-07 15:15' },
  { name: '客户信息表.xlsx', type: 'excel', createdAt: '2026-05-04 10:00' },
];

export function flattenMyFiles(items: MyFileItem[] = myFiles, parentPath = ''): FlatMyFileItem[] {
  return items.flatMap((item) => {
    const path = parentPath ? `${parentPath}/${item.name}` : item.name;
    const current: FlatMyFileItem = {
      ...item,
      path,
      folder: parentPath || undefined,
    };

    if (item.type !== 'folder') {
      return [current];
    }

    return [current, ...flattenMyFiles(item.children ?? [], path)];
  });
}
