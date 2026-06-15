<script setup lang="ts">
import { showDialog, showToast } from '@nutui/nutui';
import {
  ArrowRight,
  Category,
  CheckNormal,
  Edit,
  HeartFill,
  Link,
  PlayStart,
  PlayStop,
  PoweroffCircleFill,
  Service,
  Setting,
  Tips,
} from '@nutui/icons-vue';
import { computed, h, onBeforeUnmount, ref, watchEffect } from 'vue';
import { myFiles, type MyFileItem, type MyFileType } from '@/data/myFiles';

type ViewKey = 'home' | 'settings' | 'devices' | 'security' | 'preferences' | 'help' | 'task-edit' | 'task-records' | 'file-folder';
type SecurityMode = 'basic' | 'explore' | 'developer';
type TabKey = 'tasks' | 'files';
type DeviceType = '云上' | '电脑';
type PreferenceKey = 'tone';
type ScheduleMode = 'daily' | 'interval' | 'once';
type IntervalUnit = 'hours' | 'minutes';
type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

interface NavPayload {
  title: string;
  canBack: boolean;
}

interface ReferencedFilePayload {
  name: string;
  path: string;
}

interface TaskItem {
  id: string;
  title: string;
  name: string;
  device: DeviceType;
  schedule: string;
  executedCount: number;
  frequency: string;
  cycle: string;
  requirements: string;
  steps: string[];
  notes: string;
  records: TaskExecutionRecord[];
  paused?: boolean;
  running?: boolean;
}

interface TaskExecutionRecord {
  id: string;
  time: string;
  status: 'success' | 'failed';
  summary: string;
  process: string[];
  outputType: 'file' | 'result';
  outputTitle: string;
  outputDetail: string;
}

interface ManagedDevice {
  id: string;
  name: string;
  status: 'online' | 'offline';
  desc: string;
}

interface ActiveHelpDoc {
  sectionTitle: string;
  title: string;
}

const emit = defineEmits<{
  'update-nav': [payload: NavPayload];
  'quote-file': [payload: ReferencedFilePayload];
}>();

const view = ref<ViewKey>('home');
const activeTab = ref<TabKey>('tasks');
const savedSecurityMode = ref<SecurityMode>('basic');
const draftSecurityMode = ref<SecurityMode>('basic');
const exploreAuthorized = ref(false);
const developerAuthorized = ref(false);
const currentFolder = ref<string | null>(null);
const activeTaskId = ref<string | null>(null);
const activeFileActionName = ref<string | null>(null);
const actionSheetTaskId = ref<string | null>(null);
const editingTaskId = ref<string | null>(null);
const isMinePaneScrolling = ref(false);
const expandedRecordIds = ref<string[]>([]);
const taskDraft = ref({
  title: '',
  requirements: '',
  scheduleMode: 'daily' as ScheduleMode,
  dailyTime: '09:00',
  weekdays: [] as WeekdayKey[],
  startDate: '',
  endDate: '',
  intervalValue: 1,
  intervalUnit: 'hours' as IntervalUnit,
  onceDate: '',
  onceTime: '09:00',
});
const expandedTaskSections = ref({
  description: false,
  records: false,
});
let minePaneScrollTimer: number | null = null;
const cloudDevices = ref<ManagedDevice[]>([
  {
    id: 'cloud-default',
    name: '福小智云端环境',
    status: 'online',
    desc: '用于云端会话、轻量任务与跨端同步。',
  },
]);
const desktopDevices = ref<ManagedDevice[]>([
  {
    id: 'desktop-office',
    name: '办公电脑 MacBook Pro',
    status: 'offline',
    desc: '最近使用：今天 09:24',
  },
  {
    id: 'desktop-home',
    name: '家用电脑 Windows',
    status: 'online',
    desc: '最近使用：昨天 21:18',
  },
  {
    id: 'desktop-meeting',
    name: '会议室电脑',
    status: 'offline',
    desc: '最近使用：05/28 14:02',
  },
]);
const weekdayOptions: { key: WeekdayKey; label: string; shortLabel: string }[] = [
  { key: 'mon', label: '周一', shortLabel: '一' },
  { key: 'tue', label: '周二', shortLabel: '二' },
  { key: 'wed', label: '周三', shortLabel: '三' },
  { key: 'thu', label: '周四', shortLabel: '四' },
  { key: 'fri', label: '周五', shortLabel: '五' },
  { key: 'sat', label: '周六', shortLabel: '六' },
  { key: 'sun', label: '周日', shortLabel: '日' },
];
const allWeekdays = weekdayOptions.map((item) => item.key);
const workdayKeys: WeekdayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
const draggingDesktopDeviceId = ref<string | null>(null);
const expandedHelpSections = ref<string[]>(['产品入门']);
const activeHelpDoc = ref<ActiveHelpDoc | null>(null);
const preferenceDraft = ref<Record<PreferenceKey, string>>({
  tone: '专业简洁',
});

const preferenceGroups = [
  {
    title: '回复偏好',
    items: [
      {
        key: 'tone',
        label: '表达语气',
        desc: '影响 AI 回复的默认措辞风格',
        options: ['专业简洁', '自然友好', '正式严谨'],
      },
    ],
  },
] as const;

const longTermMemoryStorageKey = 'fxz-long-term-memory';
const defaultLongTermMemory = [
  '# 长期记忆',
  '',
  '## 已记住的信息',
  '- 回复语气：专业简洁',
  '- 常用场景：对话问答、文件处理、定时任务',
  '',
  '## 使用边界',
  '- 长期记忆会用于后续会话中的偏好参考。',
  '- 涉及账号、密码、证件号等敏感信息不会主动写入长期记忆。',
  '- 当偏好发生变化时，可以在本页更新后重新保存。',
  '',
  '## 记忆来源',
  '- 用户在设置中保存的偏好项。',
  '- 用户明确要求福小智记住的长期习惯。',
  '- 持续出现且不含敏感信息的常用工作方式。',
].join('\n');
const savedLongTermMemory = ref(loadLongTermMemory());
const longTermMemoryDraft = ref(savedLongTermMemory.value);

const helpMenu = [
  {
    title: '产品入门',
    children: ['产品简介', '使用限制', '安装和登录'],
  },
  { title: '功能介绍', children: [] },
  { title: '场景探索', children: [] },
  { title: '技能开发培训', children: [] },
  { title: '专家开发培训', children: [] },
  { title: 'BOT连接', children: [] },
  { title: '版本升级记录', children: [] },
  { title: '技能上新预告', children: [] },
  { title: '常见问题', children: [] },
  { title: '意见反馈', children: [] },
];

const tasks = ref<TaskItem[]>([
  {
    id: 'task-daily-brief',
    title: '晚间销售简报汇总',
    name: '晚间销售简报汇总',
    device: '云上',
    schedule: '每日 21:00',
    executedCount: 28,
    frequency: '每日执行 1 次',
    cycle: '04.13-长期',
    requirements: '用户要求系统每天晚上 21:00 自动汇总当日销售核心数据，输出适合管理层快速阅读的晚间简报。',
    steps: [
      '拉取当天销售额、订单数、退款与异常订单数据。',
      '汇总渠道表现与重点波动，识别异常指标。',
      '生成摘要结论并发送至指定群组。',
    ],
    notes: '若当天数据源延迟同步，任务会在 10 分钟后自动补跑一次；如遇节假日大促，需重点核对异常订单和退款口径。',
    records: [
      {
        id: 'daily-20260512',
        time: '2026-05-12 21:00',
        status: 'success',
        summary: '已生成晚间销售简报并同步至运营群',
        process: ['读取销售看板与订单明细', '核对退款、异常订单和渠道波动', '生成管理层摘要并推送运营群'],
        outputType: 'file',
        outputTitle: '晚间销售简报_20260512.pdf',
        outputDetail: '包含销售额、订单数、退款率和渠道波动说明。',
      },
      {
        id: 'daily-20260511',
        time: '2026-05-11 21:00',
        status: 'success',
        summary: '已汇总销售额、退款与渠道波动',
        process: ['抓取当日交易数据', '对比昨日与近 7 日均值', '整理异常原因和处理建议'],
        outputType: 'result',
        outputTitle: '简报结论',
        outputDetail: '销售额环比上涨 6.8%，退款率稳定，重点渠道无异常。',
      },
      {
        id: 'daily-20260510',
        time: '2026-05-10 21:00',
        status: 'success',
        summary: '已完成日报归档，未发现异常订单',
        process: ['同步日报模板', '检查异常订单列表', '归档日报到销售简报目录'],
        outputType: 'file',
        outputTitle: '晚间销售简报_20260510.docx',
        outputDetail: '日报已归档至销售/日报/2026-05。',
      },
    ],
    running: true,
  },
  {
    id: 'task-weekly-report',
    title: '周投放复盘生成',
    name: '周投放复盘生成',
    device: '电脑',
    schedule: '每周五 18:00',
    executedCount: 11,
    frequency: '每周执行 1 次',
    cycle: '04.13-长期',
    requirements: '用户要求每周五下班前自动生成一份投放复盘，方便团队在周会前统一查看本周广告效果。',
    steps: [
      '抓取本周各渠道消耗、转化与 ROI 数据。',
      '生成预算变化说明，归纳核心表现波动。',
      '输出最佳与最弱渠道，并给出下周预算调整建议。',
    ],
    notes: '如当周存在临时大促活动，需在复盘中额外说明活动影响；渠道数据未回传完整时，应标记为待补充。',
    records: [
      {
        id: 'weekly-20260508',
        time: '2026-05-08 18:00',
        status: 'success',
        summary: '已生成周投放复盘，包含渠道 ROI 排名',
        process: ['拉取广告平台消耗与转化数据', '计算各渠道 ROI 和预算变化', '生成复盘结论与下周建议'],
        outputType: 'file',
        outputTitle: '周投放复盘_2026W19.pptx',
        outputDetail: '包含渠道 ROI 排名、预算变化说明和下周投放建议。',
      },
      {
        id: 'weekly-20260501',
        time: '2026-05-01 18:00',
        status: 'success',
        summary: '已输出预算变化说明和下周建议',
        process: ['汇总本周消耗', '标记预算调整项', '生成下周渠道建议'],
        outputType: 'result',
        outputTitle: '下周建议',
        outputDetail: '提高搜索渠道预算 12%，暂停 ROI 连续两周偏低的素材组。',
      },
    ],
  },
  {
    id: 'task-workday-sync',
    title: '工作日晨会材料准备',
    name: '工作日晨会材料准备',
    device: '云上',
    schedule: '工作日 8:00',
    executedCount: 46,
    frequency: '工作日执行 1 次',
    cycle: '04.13-长期',
    requirements: '用户要求在每个工作日 8:00 前准备晨会材料，涵盖昨日进展、待办变化以及今日需重点关注事项。',
    steps: [
      '汇总前一日任务完成情况与关键进展。',
      '提取今日待办和风险提醒。',
      '生成一页式晨会提纲供负责人直接使用。',
    ],
    notes: '节假日与周末不执行；如前一天没有新增事项，也要保留固定结构并标注“无新增异常”。',
    records: [
      {
        id: 'workday-20260513',
        time: '2026-05-13 08:00',
        status: 'success',
        summary: '已生成晨会材料并标记今日重点',
        process: ['同步项目看板', '提取昨日完成项和延期项', '生成今日重点与风险提醒'],
        outputType: 'file',
        outputTitle: '晨会材料_20260513.pdf',
        outputDetail: '包含昨日进展、今日重点和风险提醒。',
      },
      {
        id: 'workday-20260512',
        time: '2026-05-12 08:00',
        status: 'success',
        summary: '已汇总昨日进展与风险提醒',
        process: ['读取待办变化', '聚合风险标签', '生成负责人视角摘要'],
        outputType: 'result',
        outputTitle: '晨会摘要',
        outputDetail: '2 项延期需跟进，3 项今日完成目标已标记负责人。',
      },
      {
        id: 'workday-20260511',
        time: '2026-05-11 08:00',
        status: 'success',
        summary: '已生成一页式晨会提纲',
        process: ['整理周初目标', '提取关键里程碑', '生成一页式提纲'],
        outputType: 'file',
        outputTitle: '晨会提纲_20260511.docx',
        outputDetail: '一页式提纲已生成，可直接用于晨会。',
      },
    ],
    paused: true,
  },
  {
    id: 'task-monthly-archive',
    title: '月度合同归档检查',
    name: '月度合同归档检查',
    device: '电脑',
    schedule: '每月 1 日 10:00',
    executedCount: 6,
    frequency: '每月执行 1 次',
    cycle: '04.13-长期',
    requirements: '用户要求在每月初自动完成合同归档检查，确保上月新增合同、附件与审批记录均已入库。',
    steps: [
      '比对合同台账与文件目录。',
      '识别缺失附件、未归档审批单和命名不规范文件。',
      '自动生成缺口清单并通知相关负责人。',
    ],
    notes: '若涉及跨部门共享盘文件，检查结果需要附带来源路径；发现缺失合同时需同步抄送法务和销售负责人。',
    records: [
      {
        id: 'archive-20260501',
        time: '2026-05-01 10:00',
        status: 'success',
        summary: '已完成上月合同附件归档检查',
        process: ['比对合同台账', '检查审批单与附件目录', '生成缺口清单并通知负责人'],
        outputType: 'file',
        outputTitle: '合同归档检查_202605.xlsx',
        outputDetail: '检查 126 份合同，发现 3 个附件命名需修正。',
      },
      {
        id: 'archive-20260401',
        time: '2026-04-01 10:00',
        status: 'success',
        summary: '已输出缺口清单并通知负责人',
        process: ['扫描共享盘目录', '识别缺失审批单', '发送负责人提醒'],
        outputType: 'result',
        outputTitle: '归档结果',
        outputDetail: '缺失 2 份审批单，已通知对应销售负责人补齐。',
      },
    ],
  },
]);

const currentFiles = computed(() => {
  if (!currentFolder.value) {
    return myFiles;
  }

  return myFiles.find((item) => item.name === currentFolder.value)?.children ?? [];
});

const activeTask = computed(() => tasks.value.find((task) => task.id === activeTaskId.value) ?? null);
const recordTask = computed(() => tasks.value.find((task) => task.id === activeTaskId.value) ?? null);
const actionSheetTask = computed(() => tasks.value.find((task) => task.id === actionSheetTaskId.value) ?? null);
const editingTask = computed(() => tasks.value.find((task) => task.id === editingTaskId.value) ?? null);
const currentFolderLabel = computed(() => currentFolder.value ?? '我的文件');
const activeFolderFiles = computed(() => {
  if (!currentFolder.value) return [];
  return myFiles.find((item) => item.name === currentFolder.value)?.children ?? [];
});

const viewTitle = computed(() => {
  if (view.value === 'task-edit') {
    return '编辑任务';
  }

  if (view.value === 'task-records') {
    return '执行记录';
  }

  if (view.value === 'file-folder') {
    return currentFolder.value ?? '文件夹';
  }

  if (view.value === 'help' && activeHelpDoc.value) {
    return activeHelpDoc.value.title;
  }

  if (activeTask.value) {
    return '任务详情';
  }

  switch (view.value) {
    case 'settings':
      return '设置';
    case 'devices':
      return '设备管理';
    case 'security':
      return '安全控制';
    case 'preferences':
      return '我的偏好';
    case 'help':
      return '帮助中心';
    default:
      return '我的';
  }
});

watchEffect(() => {
  emit('update-nav', {
    title: viewTitle.value,
    canBack: !!activeTask.value || view.value !== 'home',
  });
});

onBeforeUnmount(() => {
  if (minePaneScrollTimer !== null) {
    window.clearTimeout(minePaneScrollTimer);
  }
});

function openView(next: ViewKey) {
  if (next === 'help') {
    activeHelpDoc.value = null;
  }

  view.value = next;
}

function handleNavBack() {
  if (activeTask.value) {
    if (view.value === 'task-records') {
      closeTaskRecords();
      return;
    }

    closeTaskDetail();
    return;
  }

  if (view.value === 'task-edit') {
    view.value = 'home';
    editingTaskId.value = null;
    return;
  }

  if (view.value === 'file-folder') {
    closeFolder();
    return;
  }

  if (view.value === 'help' && activeHelpDoc.value) {
    activeHelpDoc.value = null;
    return;
  }

  if (view.value === 'devices' || view.value === 'security' || view.value === 'preferences' || view.value === 'help') {
    view.value = 'settings';
    return;
  }

  if (view.value === 'settings') {
    view.value = 'home';
  }
}

function handleModeChange(value: string | number | boolean) {
  draftSecurityMode.value = value as SecurityMode;
}

function setPreference(key: PreferenceKey, value: string) {
  preferenceDraft.value = {
    ...preferenceDraft.value,
    [key]: value,
  };
}

function savePreferences() {
  savedLongTermMemory.value = longTermMemoryDraft.value;
  saveLongTermMemory(savedLongTermMemory.value);
  showToast.success('偏好已保存');
}

function loadLongTermMemory() {
  if (typeof window === 'undefined') return defaultLongTermMemory;
  return window.localStorage.getItem(longTermMemoryStorageKey) ?? defaultLongTermMemory;
}

function saveLongTermMemory(value: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(longTermMemoryStorageKey, value);
}

function isHelpSectionExpanded(title: string) {
  return expandedHelpSections.value.includes(title);
}

function toggleHelpSection(title: string) {
  if (isHelpSectionExpanded(title)) {
    expandedHelpSections.value = expandedHelpSections.value.filter((item) => item !== title);
    return;
  }

  expandedHelpSections.value = [...expandedHelpSections.value, title];
}

function openHelpDoc(sectionTitle: string, title: string) {
  activeHelpDoc.value = {
    sectionTitle,
    title,
  };
}

function openFolder(item: MyFileItem) {
  if (item.type === 'folder') {
    currentFolder.value = item.name;
    activeTab.value = 'files';
    view.value = 'file-folder';
  }

  activeFileActionName.value = null;
}

function closeFolder() {
  currentFolder.value = null;
  activeFileActionName.value = null;
  activeTab.value = 'files';
  view.value = 'home';
}

function handleMinePaneScroll() {
  isMinePaneScrolling.value = true;

  if (minePaneScrollTimer !== null) {
    window.clearTimeout(minePaneScrollTimer);
  }

  minePaneScrollTimer = window.setTimeout(() => {
    isMinePaneScrolling.value = false;
    minePaneScrollTimer = null;
  }, 800);
}

function openTaskDetail(taskId: string) {
  activeTaskId.value = taskId;
  expandedTaskSections.value = {
    description: false,
    records: false,
  };
}

function closeTaskDetail() {
  activeTaskId.value = null;
}

function openTaskRecords(taskId: string) {
  activeTaskId.value = taskId;
  actionSheetTaskId.value = null;
  expandedRecordIds.value = [];
  view.value = 'task-records';
}

function closeTaskRecords() {
  activeTaskId.value = null;
  view.value = 'home';
}

function openTaskEditor(task: TaskItem) {
  actionSheetTaskId.value = null;
  activeTaskId.value = null;
  editingTaskId.value = task.id;
  const scheduleDraft = parseScheduleDraft(task.schedule);
  taskDraft.value = {
    title: task.title,
    requirements: task.requirements,
    ...scheduleDraft,
  };
  view.value = 'task-edit';
}

function saveTaskEditor() {
  const task = editingTask.value;
  if (!task) return;

  task.title = taskDraft.value.title.trim() || task.title;
  task.name = task.title;
  task.schedule = buildScheduleLabel();
  task.requirements = taskDraft.value.requirements.trim() || task.requirements;
  showToast.success('任务已保存');
  view.value = 'home';
  editingTaskId.value = null;
}

function parseScheduleDraft(schedule: string) {
  const time = normalizeTime(schedule.match(/(\d{1,2}:\d{2})/)?.[1] ?? '09:00');
  const draft = {
    scheduleMode: 'daily' as ScheduleMode,
    dailyTime: time,
    weekdays: [...allWeekdays] as WeekdayKey[],
    startDate: '',
    endDate: '',
    intervalValue: 1,
    intervalUnit: 'hours' as IntervalUnit,
    onceDate: '',
    onceTime: time,
  };

  if (/工作日/.test(schedule)) {
    draft.weekdays = [...workdayKeys];
  }

  const singleWeekday = schedule.match(/每周([一二三四五六日天])/);
  if (singleWeekday?.[1]) {
    const weekdayMap: Record<string, WeekdayKey> = {
      一: 'mon',
      二: 'tue',
      三: 'wed',
      四: 'thu',
      五: 'fri',
      六: 'sat',
      日: 'sun',
      天: 'sun',
    };
    draft.weekdays = [weekdayMap[singleWeekday[1]]];
  }

  const intervalMatch = schedule.match(/每\s*(\d+)\s*(小时|分钟)/);
  if (intervalMatch) {
    draft.scheduleMode = 'interval';
    draft.intervalValue = Number(intervalMatch[1]) || 1;
    draft.intervalUnit = intervalMatch[2] === '分钟' ? 'minutes' : 'hours';
  }

  const onceMatch = schedule.match(/(\d{4}-\d{2}-\d{2})/);
  if (/单次/.test(schedule) || onceMatch) {
    draft.scheduleMode = 'once';
    draft.onceDate = onceMatch?.[1] ?? '';
    draft.onceTime = time;
  }

  return draft;
}

function normalizeTime(value: string) {
  const [hour = '09', minute = '00'] = value.split(':');
  return `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
}

function setScheduleMode(mode: ScheduleMode) {
  taskDraft.value.scheduleMode = mode;
  if (!taskDraft.value.weekdays.length) {
    taskDraft.value.weekdays = [...allWeekdays];
  }
}

function toggleWeekday(weekday: WeekdayKey) {
  const selected = taskDraft.value.weekdays;
  taskDraft.value.weekdays = selected.includes(weekday)
    ? selected.filter((item) => item !== weekday)
    : [...selected, weekday];
}

function formatWeekdayLabel(weekdays: WeekdayKey[]) {
  if (weekdays.length === allWeekdays.length) return '';
  if (weekdays.length === workdayKeys.length && workdayKeys.every((day) => weekdays.includes(day))) {
    return '，工作日';
  }
  return `，${weekdayOptions.filter((item) => weekdays.includes(item.key)).map((item) => item.label).join('、')}`;
}

function formatDateRange() {
  const { startDate, endDate } = taskDraft.value;
  if (!startDate && !endDate) return '';
  if (startDate && endDate) return `，${startDate} 至 ${endDate}`;
  if (startDate) return `，自 ${startDate} 起`;
  return `，至 ${endDate}`;
}

function buildScheduleLabel() {
  if (taskDraft.value.scheduleMode === 'once') {
    return `单次 ${[taskDraft.value.onceDate, taskDraft.value.onceTime].filter(Boolean).join(' ')}`.trim();
  }

  if (taskDraft.value.scheduleMode === 'interval') {
    const value = Math.max(1, Number(taskDraft.value.intervalValue) || 1);
    const unit = taskDraft.value.intervalUnit === 'minutes' ? '分钟' : '小时';
    return `每 ${value} ${unit}${formatWeekdayLabel(taskDraft.value.weekdays)}${formatDateRange()}`;
  }

  return `每天 ${taskDraft.value.dailyTime}${formatWeekdayLabel(taskDraft.value.weekdays)}${formatDateRange()}`;
}

function toggleTaskActions(taskId: string) {
  actionSheetTaskId.value = taskId;
}

function closeTaskActions() {
  actionSheetTaskId.value = null;
}

function isRecordExpanded(recordId: string) {
  return expandedRecordIds.value.includes(recordId);
}

function toggleRecordSteps(recordId: string) {
  if (isRecordExpanded(recordId)) {
    expandedRecordIds.value = expandedRecordIds.value.filter((id) => id !== recordId);
    return;
  }

  expandedRecordIds.value = [...expandedRecordIds.value, recordId];
}

async function deleteTask(task: TaskItem) {
  actionSheetTaskId.value = null;
  const ok = await openConfirmDialog('删除任务', [`确认删除「${task.title}」吗？`, '删除后将不再展示该任务及其执行记录。']);
  if (!ok) return;

  const index = tasks.value.findIndex((item) => item.id === task.id);
  if (index >= 0) {
    tasks.value.splice(index, 1);
    if (activeTaskId.value === task.id) activeTaskId.value = null;
    showToast.success('任务已删除');
  }
}

function toggleTaskPaused(task: TaskItem) {
  actionSheetTaskId.value = null;
  task.paused = !task.paused;
  if (task.paused) {
    task.running = false;
  }
  showToast.text(task.paused ? '任务已暂停' : '任务已恢复');
}

function runTaskNow(task: TaskItem) {
  actionSheetTaskId.value = null;
  task.paused = false;
  task.running = true;
  showToast.text('任务已加入立即执行队列');
}

function taskDeviceLabel(device: DeviceType) {
  return device === '云上' ? '云端' : '电脑';
}

function handleDesktopDeviceDragStart(deviceId: string, event: DragEvent) {
  draggingDesktopDeviceId.value = deviceId;
  event.dataTransfer?.setData('text/plain', deviceId);
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
  }
}

function handleDesktopDeviceDrop(targetDeviceId: string) {
  const sourceDeviceId = draggingDesktopDeviceId.value;
  draggingDesktopDeviceId.value = null;

  if (!sourceDeviceId || sourceDeviceId === targetDeviceId) return;

  const sourceIndex = desktopDevices.value.findIndex((device) => device.id === sourceDeviceId);
  const targetIndex = desktopDevices.value.findIndex((device) => device.id === targetDeviceId);
  if (sourceIndex < 0 || targetIndex < 0) return;

  const [device] = desktopDevices.value.splice(sourceIndex, 1);
  desktopDevices.value.splice(targetIndex, 0, device);
  showToast.text('连接顺序已更新');
}

function handleDesktopDeviceDragEnd() {
  draggingDesktopDeviceId.value = null;
}

function toggleFileActions(item: MyFileItem) {
  activeFileActionName.value = activeFileActionName.value === item.name ? null : item.name;
  actionSheetTaskId.value = null;
}

function downloadFile(item: MyFileItem) {
  activeFileActionName.value = null;
  showToast.text(`开始下载：${item.name}`);
}

function quoteFileToChat(item: MyFileItem) {
  activeFileActionName.value = null;
  emit('quote-file', {
    name: item.name,
    path: `${currentFolderLabel.value}/${item.name}`,
  });
}

function toggleTaskDescription() {
  expandedTaskSections.value.description = !expandedTaskSections.value.description;
}

function toggleTaskRecords() {
  expandedTaskSections.value.records = !expandedTaskSections.value.records;
}

const hasPendingSecurityChange = computed(() => savedSecurityMode.value !== draftSecurityMode.value);
const canSaveSecurityMode = computed(() => {
  if (!hasPendingSecurityChange.value) return false;
  if (draftSecurityMode.value === 'explore') return exploreAuthorized.value;
  if (draftSecurityMode.value === 'developer') return developerAuthorized.value;
  return true;
});

async function confirmSaveSecurityMode() {
  if (!hasPendingSecurityChange.value) {
    return;
  }

  if (draftSecurityMode.value === 'basic') {
    const ok = await openConfirmDialog(
      '切换至对话模式',
      ['切换后将恢复为安全、稳定的通用问答服务，无额外权限调用。', '确认切换并保存吗？'],
    );

    if (!ok) return;
  }

  if (draftSecurityMode.value === 'explore') {
    const ok = await openConfirmDialog(
      '确认开启任务模式',
      [
        '切换至【任务模式】后，将可使用平台提供的官方工具与技能，可能涉及：',
        '- 信息查询与处理',
        '- 业务流程执行',
        '请确认授权后保存。',
      ],
    );

    if (!ok) return;
  }

  if (draftSecurityMode.value === 'developer') {
    const ok = await openConfirmDialog(
      '确认开启开发模式',
      [
        '【开发模式】为专业模式，支持自主导入第三方/自定义技能，可能带来：',
        '- 数据安全与隐私风险',
        '- 功能不稳定',
        '- 误操作导致业务异常',
        '请仅在具备相关知识的情况下使用，确认后再保存。',
      ],
    );

    if (!ok) return;
  }

  savedSecurityMode.value = draftSecurityMode.value;
  showToast.success('安全模式已保存');
}

function openConfirmDialog(title: string, lines: string[]) {
  return new Promise<boolean>((resolve) => {
    let settled = false;

    showDialog({
      title,
      content: h(
        'div',
        { class: 'security-dialog__content' },
        lines.map((line, index) =>
          h(
            'p',
            {
              class: line.startsWith('-') ? 'security-dialog__item' : 'security-dialog__text',
              key: `${title}-${index}`,
            },
            line,
          ),
        ),
      ),
      cancelText: '取消',
      okText: '确认',
      textAlign: 'left',
      closeOnClickOverlay: false,
      onCancel: () => {
        if (settled) return;
        settled = true;
        resolve(false);
      },
      onOk: () => {
        if (settled) return;
        settled = true;
        resolve(true);
      },
      onClosed: () => {
        if (settled) return;
        settled = true;
        resolve(false);
      },
    });
  });
}

defineExpose({
  handleNavBack,
});
</script>

<template>
  <section class="page profile-page" :class="{ 'profile-page--home': view === 'home' }">
    <template v-if="view === 'task-records' && recordTask">
      <section class="task-records-page">
        <div
          class="mine-pane-scroll"
          :class="{ 'mine-pane-scroll--scrolling': isMinePaneScrolling }"
          @scroll.passive="handleMinePaneScroll"
        >
          <div class="task-records-panel">
            <header class="task-records-header">
              <div class="task-records-header__label">任务名称</div>
              <div class="task-records-header__title">{{ recordTask.title }}</div>
            </header>
            <section class="task-records-section">
              <div class="task-records-section__title">执行记录</div>
              <article
                v-for="record in recordTask.records"
                :key="record.id"
                class="task-record-detail"
              >
                <div class="task-record-detail__top">
                  <div>
                    <div class="task-record-detail__time">{{ record.time }}</div>
                    <div class="task-record-detail__summary">{{ record.summary }}</div>
                  </div>
                  <span class="task-record-detail__status" :class="`task-record-detail__status--${record.status}`">
                    {{ record.status === 'success' ? '执行成功' : '执行失败' }}
                  </span>
                </div>
                <div class="task-record-detail__block">
                  <button class="task-record-detail__step-toggle" type="button" @click="toggleRecordSteps(record.id)">
                    <span>已完成 {{ record.process.length }} 个步骤</span>
                    <span>{{ isRecordExpanded(record.id) ? '收起' : '展开' }}</span>
                  </button>
                  <ol v-if="isRecordExpanded(record.id)" class="task-record-detail__steps">
                    <li v-for="step in record.process" :key="step">{{ step }}</li>
                  </ol>
                </div>
                <div class="task-record-detail__block">
                  <div class="task-record-detail__label">
                    {{ record.outputType === 'file' ? '生成文件' : '生成结果' }}
                  </div>
                  <div class="task-record-detail__output">
                    <div class="task-record-detail__output-title">{{ record.outputTitle }}</div>
                    <div class="task-record-detail__output-desc">{{ record.outputDetail }}</div>
                  </div>
                </div>
              </article>
            </section>
          </div>
        </div>
      </section>
    </template>
    <template v-else-if="activeTask">
      <section class="task-detail-page">
        <div
          class="mine-pane-scroll"
          :class="{ 'mine-pane-scroll--scrolling': isMinePaneScrolling }"
          @scroll.passive="handleMinePaneScroll"
        >
          <section class="task-detail-panel task-detail-panel--page">
            <article class="task-detail-card">
              <div class="task-detail-card__top">
                <div>
                  <div class="task-detail-card__title">{{ activeTask.title }}</div>
                  <div class="task-detail-card__meta">
                    <span>{{ activeTask.paused ? '已暂停' : activeTask.running ? '执行中' : '待执行' }}</span>
                  </div>
                </div>
                <div class="task-detail-card__quick-actions" aria-label="任务操作">
                  <button type="button" aria-label="立即执行" @click="runTaskNow(activeTask)">
                    <PlayStart width="16" height="16" color="#3B6FF5" />
                  </button>
                  <button type="button" :aria-label="activeTask.paused ? '恢复任务' : '暂停任务'" @click="toggleTaskPaused(activeTask)">
                    <PlayStop width="16" height="16" color="#6B7280" />
                  </button>
                  <button type="button" aria-label="编辑任务" @click="openTaskEditor(activeTask)">
                    <Edit width="16" height="16" color="#6B7280" />
                  </button>
                </div>
              </div>
              <div class="task-detail-card__grid">
                <div class="task-detail-card__item">
                  <div class="task-detail-card__label">执行频率</div>
                  <div class="task-detail-card__value">{{ activeTask.frequency }}</div>
                </div>
                <div class="task-detail-card__item">
                  <div class="task-detail-card__label">执行周期</div>
                  <div class="task-detail-card__value">{{ activeTask.cycle }}</div>
                </div>
                <div class="task-detail-card__item task-detail-card__item--full task-detail-card__item--compact">
                  <button class="task-section-toggle" type="button" @click="toggleTaskDescription">
                    <span>描述</span>
                    <span>{{ expandedTaskSections.description ? '收起' : '展开详情' }}</span>
                  </button>
                  <div class="task-detail-card__value task-detail-card__summary">
                    {{ activeTask.requirements }}
                  </div>
                  <div v-if="expandedTaskSections.description" class="task-detail-card__rich">
                    <div class="task-detail-card__rich-section">
                      <div class="task-detail-card__rich-title">实际执行步骤</div>
                      <ul class="task-detail-card__steps">
                        <li v-for="step in activeTask.steps" :key="step" class="task-detail-card__step">
                          {{ step }}
                        </li>
                      </ul>
                    </div>
                    <div class="task-detail-card__rich-section">
                      <div class="task-detail-card__rich-title">注意事项</div>
                      <div class="task-detail-card__value">{{ activeTask.notes }}</div>
                    </div>
                  </div>
                </div>
                <div class="task-detail-card__item task-detail-card__item--full task-detail-card__item--compact">
                  <button class="task-section-toggle" type="button" @click="toggleTaskRecords">
                    <span>执行记录</span>
                    <span>{{ expandedTaskSections.records ? '收起' : `展开 ${activeTask.records.length} 条` }}</span>
                  </button>
                  <div v-if="expandedTaskSections.records" class="task-record-list">
                    <article
                      v-for="record in activeTask.records"
                      :key="record.id"
                      class="task-record"
                    >
                      <div class="task-record__status" :class="`task-record__status--${record.status}`"></div>
                      <div class="task-record__body">
                        <div class="task-record__top">
                          <span>{{ record.time }}</span>
                          <span>{{ record.status === 'success' ? '执行成功' : '执行失败' }}</span>
                        </div>
                        <div class="task-record__summary">{{ record.summary }}</div>
                      </div>
                    </article>
                  </div>
                </div>
              </div>
            </article>
          </section>
        </div>
      </section>
    </template>
    <template v-else-if="view === 'task-edit' && editingTask">
      <section class="task-edit-page">
        <div
          class="mine-pane-scroll"
          :class="{ 'mine-pane-scroll--scrolling': isMinePaneScrolling }"
          @scroll.passive="handleMinePaneScroll"
        >
          <form class="task-edit-form" @submit.prevent="saveTaskEditor">
            <label class="task-edit-field">
              <span>任务标题</span>
              <input v-model="taskDraft.title" type="text" autocomplete="off" />
            </label>
            <label class="task-edit-field">
              <span>任务描述</span>
              <textarea v-model="taskDraft.requirements" rows="6"></textarea>
            </label>
            <section class="task-edit-field task-schedule-config">
              <span>执行频率配置</span>
              <div class="task-schedule-mode" aria-label="执行频率">
                <button
                  class="task-schedule-mode__option"
                  :class="{ 'task-schedule-mode__option--active': taskDraft.scheduleMode === 'daily' }"
                  type="button"
                  @click="setScheduleMode('daily')"
                >
                  每天
                </button>
                <button
                  class="task-schedule-mode__option"
                  :class="{ 'task-schedule-mode__option--active': taskDraft.scheduleMode === 'interval' }"
                  type="button"
                  @click="setScheduleMode('interval')"
                >
                  按间隔
                </button>
                <button
                  class="task-schedule-mode__option"
                  :class="{ 'task-schedule-mode__option--active': taskDraft.scheduleMode === 'once' }"
                  type="button"
                  @click="setScheduleMode('once')"
                >
                  单次
                </button>
              </div>

              <template v-if="taskDraft.scheduleMode === 'daily'">
                <label class="task-schedule-control">
                  <span>执行时间</span>
                  <input v-model="taskDraft.dailyTime" type="time" />
                </label>
                <div class="task-schedule-block">
                  <div class="task-schedule-block__label">执行星期</div>
                  <div class="task-weekday-grid">
                    <button
                      v-for="weekday in weekdayOptions"
                      :key="weekday.key"
                      class="task-weekday"
                      :class="{ 'task-weekday--active': taskDraft.weekdays.includes(weekday.key) }"
                      type="button"
                      @click="toggleWeekday(weekday.key)"
                    >
                      {{ weekday.shortLabel }}
                    </button>
                  </div>
                </div>
                <div class="task-schedule-range">
                  <label class="task-schedule-control">
                    <span>开始时间</span>
                    <input v-model="taskDraft.startDate" type="date" />
                  </label>
                  <label class="task-schedule-control">
                    <span>结束时间</span>
                    <input v-model="taskDraft.endDate" type="date" />
                  </label>
                </div>
              </template>

              <template v-else-if="taskDraft.scheduleMode === 'interval'">
                <div class="task-schedule-interval">
                  <label class="task-schedule-control task-schedule-control--number">
                    <span>间隔</span>
                    <input v-model.number="taskDraft.intervalValue" min="1" type="number" inputmode="numeric" />
                  </label>
                  <label class="task-schedule-control task-schedule-control--unit">
                    <span>单位</span>
                    <select v-model="taskDraft.intervalUnit" aria-label="间隔单位">
                      <option value="hours">小时</option>
                      <option value="minutes">分钟</option>
                    </select>
                  </label>
                </div>
                <div class="task-schedule-block">
                  <div class="task-schedule-block__label">执行星期</div>
                  <div class="task-weekday-grid">
                    <button
                      v-for="weekday in weekdayOptions"
                      :key="weekday.key"
                      class="task-weekday"
                      :class="{ 'task-weekday--active': taskDraft.weekdays.includes(weekday.key) }"
                      type="button"
                      @click="toggleWeekday(weekday.key)"
                    >
                      {{ weekday.shortLabel }}
                    </button>
                  </div>
                </div>
                <div class="task-schedule-range">
                  <label class="task-schedule-control">
                    <span>开始时间</span>
                    <input v-model="taskDraft.startDate" type="date" />
                  </label>
                  <label class="task-schedule-control">
                    <span>结束时间</span>
                    <input v-model="taskDraft.endDate" type="date" />
                  </label>
                </div>
              </template>

              <template v-else>
                <div class="task-schedule-range">
                  <label class="task-schedule-control">
                    <span>选择日期</span>
                    <input v-model="taskDraft.onceDate" type="date" />
                  </label>
                  <label class="task-schedule-control">
                    <span>时间</span>
                    <input v-model="taskDraft.onceTime" type="time" />
                  </label>
                </div>
              </template>
            </section>
            <button class="task-edit-save" type="submit">保存</button>
          </form>
        </div>
      </section>
    </template>
    <template v-else-if="view === 'file-folder'">
      <section class="file-folder-page">
        <div
          class="mine-pane-scroll"
          :class="{ 'mine-pane-scroll--scrolling': isMinePaneScrolling }"
          @scroll.passive="handleMinePaneScroll"
        >
          <div class="file-panel file-panel--page">
            <article
              v-for="item in activeFolderFiles"
              :key="item.name"
              class="file-item"
              @click="openFolder(item)"
            >
              <div class="file-item__left">
                <span class="file-type-icon" :class="`file-type-icon--${item.type}`" aria-hidden="true">
                  <span v-if="item.type !== 'folder'" class="file-type-icon__label">{{ item.type }}</span>
                </span>
                <span class="file-item__text">
                  <span class="file-item__name">{{ item.name }}</span>
                  <span v-if="item.type !== 'folder'" class="file-item__time">创建于 {{ item.createdAt }}</span>
                </span>
              </div>
              <ArrowRight
                v-if="item.type === 'folder'"
                width="14"
                height="14"
                color="#9CA3AF"
              />
              <div v-else class="file-item__actions" @click.stop>
                <button
                  class="file-item__more"
                  type="button"
                  aria-label="文件操作"
                  @click="toggleFileActions(item)"
                >
                  ...
                </button>
                <div v-if="activeFileActionName === item.name" class="file-action-menu">
                  <button type="button" @click="downloadFile(item)">下载</button>
                  <button type="button" @click="quoteFileToChat(item)">引用到对话</button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>
    </template>
    <template v-else-if="view === 'home'">
      <div class="profile-home">
        <article class="profile-card">
          <div class="profile-card__avatar">福</div>
          <div class="profile-card__info">
            <div class="profile-card__name">福小智用户</div>
            <div class="profile-card__id">市场运营部</div>
            <div class="profile-card__device">
              <span class="profile-card__device-dot" aria-hidden="true"></span>
              <span>已连接：MacBook Pro</span>
            </div>
          </div>
          <button class="profile-card__setting" type="button" @click="openView('settings')">
            <Setting width="18" height="18" color="#64748B" />
          </button>
        </article>

        <div class="mine-tabs">
          <div class="mine-segment" aria-label="我的页面分类">
            <button
              class="mine-segment__option"
              :class="{ 'mine-segment__option--active': activeTab === 'tasks' }"
              type="button"
              @click="activeTab = 'tasks'"
            >
              任务
            </button>
            <button
              class="mine-segment__option"
              :class="{ 'mine-segment__option--active': activeTab === 'files' }"
              type="button"
              @click="activeTab = 'files'"
            >
              文件
            </button>
          </div>

          <div
            v-if="activeTab === 'tasks'"
            class="mine-pane-scroll"
            :class="{ 'mine-pane-scroll--scrolling': isMinePaneScrolling }"
            @scroll.passive="handleMinePaneScroll"
          >
            <div class="task-list">
              <article
                v-for="task in tasks"
                :key="task.id"
                class="task-card"
                @click="openTaskDetail(task.id)"
              >
                <div class="task-card__header">
                  <div class="task-card__title-row">
                    <div class="task-card__title">{{ task.title }}</div>
                    <span v-if="task.running" class="task-card__status">执行中</span>
                    <span
                      class="task-card__device"
                      :class="`task-card__device--${task.device === '云上' ? 'cloud' : 'desktop'}`"
                    >
                      {{ taskDeviceLabel(task.device) }}
                    </span>
                  </div>
                  <div class="task-card__actions" @click.stop>
                    <button
                      class="task-card__more"
                      type="button"
                      aria-label="任务操作"
                      @click="toggleTaskActions(task.id)"
                    >
                      <span class="task-card__more-dots" aria-hidden="true"></span>
                    </button>
                  </div>
                </div>
                <div class="task-card__meta">
                  <span>{{ task.schedule }}</span>
                  <button class="task-card__record-link" type="button" @click.stop="openTaskRecords(task.id)">
                    <span>已执行 {{ task.executedCount }} 次</span>
                    <ArrowRight width="13" height="13" color="#64748B" />
                  </button>
                </div>
              </article>
            </div>
          </div>

          <div
            v-else
            class="mine-pane-scroll"
            :class="{ 'mine-pane-scroll--scrolling': isMinePaneScrolling }"
            @scroll.passive="handleMinePaneScroll"
          >
            <div class="file-panel">
              <article
                v-for="item in currentFiles"
                :key="item.name"
                class="file-item"
                @click="openFolder(item)"
              >
                <div class="file-item__left">
                  <span class="file-type-icon" :class="`file-type-icon--${item.type}`" aria-hidden="true">
                    <span v-if="item.type !== 'folder'" class="file-type-icon__label">{{ item.type }}</span>
                  </span>
                  <span class="file-item__text">
                    <span class="file-item__name">{{ item.name }}</span>
                    <span v-if="item.type !== 'folder'" class="file-item__time">创建于 {{ item.createdAt }}</span>
                  </span>
                </div>
                <ArrowRight
                  v-if="item.type === 'folder'"
                  width="14"
                  height="14"
                  color="#9CA3AF"
                />
                <div v-else class="file-item__actions" @click.stop>
                  <button
                    class="file-item__more"
                    type="button"
                    aria-label="文件操作"
                    @click="toggleFileActions(item)"
                  >
                    ...
                  </button>
                  <div v-if="activeFileActionName === item.name" class="file-action-menu">
                    <button type="button" @click="downloadFile(item)">下载</button>
                    <button type="button" @click="quoteFileToChat(item)">引用到对话</button>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template v-else-if="view === 'settings'">
      <div class="settings-panel">
        <section class="settings-group">
          <div class="settings-group__title">设备</div>
          <div class="settings-group__body">
            <button class="settings-row" type="button" @click="openView('devices')">
              <span class="settings-row__icon settings-row__icon--blue">
                <Service width="18" height="18" color="#3B6FF5" />
              </span>
              <span class="settings-row__main">
                <span class="settings-row__title">设备管理</span>
                <span class="settings-row__desc">管理云端与电脑设备连接顺序</span>
              </span>
              <ArrowRight width="16" height="16" color="#9CA3AF" />
            </button>
          </div>
        </section>

        <section class="settings-group">
          <div class="settings-group__title">通用</div>
          <div class="settings-group__body">
            <button class="settings-row" type="button" @click="openView('preferences')">
              <span class="settings-row__icon settings-row__icon--pink">
                <HeartFill width="16" height="16" color="#b05cff" />
              </span>
              <span class="settings-row__main">
                <span class="settings-row__title">我的偏好</span>
                <span class="settings-row__desc">回复风格与记忆设置</span>
              </span>
              <ArrowRight width="16" height="16" color="#9CA3AF" />
            </button>
            <button class="settings-row" type="button" @click="openView('security')">
              <span class="settings-row__icon settings-row__icon--green">
                <CheckNormal width="16" height="16" color="#3B6FF5" />
              </span>
              <span class="settings-row__main">
                <span class="settings-row__title">安全控制</span>
              </span>
              <ArrowRight width="16" height="16" color="#9CA3AF" />
            </button>
          </div>
        </section>

        <section class="settings-group">
          <div class="settings-group__title">关于</div>
          <div class="settings-group__body">
            <button class="settings-row" type="button" @click="openView('help')">
              <span class="settings-row__icon settings-row__icon--purple">
                <Tips width="16" height="16" color="#a357ff" />
              </span>
              <span class="settings-row__main">
                <span class="settings-row__title">帮助中心</span>
              </span>
              <ArrowRight width="16" height="16" color="#9CA3AF" />
            </button>
            <button class="settings-row" type="button">
              <span class="settings-row__icon settings-row__icon--blue">
                <Link width="16" height="16" color="#3B6FF5" />
              </span>
              <span class="settings-row__main">
                <span class="settings-row__title">隐私政策</span>
              </span>
              <ArrowRight width="16" height="16" color="#9CA3AF" />
            </button>
            <button class="settings-row" type="button">
              <span class="settings-row__icon settings-row__icon--green">
                <Category width="16" height="16" color="#2fb36d" />
              </span>
              <span class="settings-row__main">
                <span class="settings-row__title">用户协议</span>
              </span>
              <ArrowRight width="16" height="16" color="#9CA3AF" />
            </button>
          </div>
        </section>

        <nut-button class="settings-logout" block type="danger" shape="round">
          <template #icon>
            <PoweroffCircleFill width="16" height="16" />
          </template>
          退出登录
        </nut-button>
      </div>
    </template>

    <template v-else-if="view === 'devices'">
      <div class="settings-panel">
        <section class="device-section">
          <div class="settings-group__title">云端</div>
          <div class="device-list">
            <article v-for="device in cloudDevices" :key="device.id" class="device-card device-card--managed">
              <div class="device-card__top">
                <div>
                  <div class="device-card__title">{{ device.name }}</div>
                  <div class="device-card__desc">{{ device.desc }}</div>
                </div>
                <span class="device-card__status" :class="`device-card__status--${device.status}`">
                  {{ device.status === 'online' ? '在线' : '离线' }}
                </span>
              </div>
            </article>
          </div>
        </section>

        <section class="device-section">
          <div class="settings-group__title">电脑</div>
          <div class="device-section__hint">多台电脑将按以下顺序进行连接，可长按拖动调整顺序。</div>
          <div class="device-list">
            <article
              v-for="(device, index) in desktopDevices"
              :key="device.id"
              class="device-card device-card--managed device-card--draggable"
              :class="{ 'device-card--dragging': draggingDesktopDeviceId === device.id }"
              draggable="true"
              @dragstart="handleDesktopDeviceDragStart(device.id, $event)"
              @dragover.prevent
              @drop.prevent="handleDesktopDeviceDrop(device.id)"
              @dragend="handleDesktopDeviceDragEnd"
            >
              <div class="device-card__drag" aria-hidden="true">⋮⋮</div>
              <div class="device-card__order">{{ index + 1 }}</div>
              <div class="device-card__main">
                <div class="device-card__top">
                  <div>
                    <div class="device-card__title">{{ device.name }}</div>
                    <div class="device-card__desc">{{ device.desc }}</div>
                  </div>
                  <span class="device-card__status" :class="`device-card__status--${device.status}`">
                    {{ device.status === 'online' ? '在线' : '离线' }}
                  </span>
                </div>
              </div>
            </article>
          </div>
        </section>
      </div>
    </template>

    <template v-else-if="view === 'preferences'">
      <div class="settings-panel settings-panel--preferences">
        <div class="settings-panel__scroll">
          <section v-for="group in preferenceGroups" :key="group.title" class="preference-group">
            <div class="settings-group__title">{{ group.title }}</div>
            <div class="preference-group__body">
              <article v-for="item in group.items" :key="item.key" class="preference-item">
                <div class="preference-item__header">
                  <div>
                    <div class="preference-item__title">{{ item.label }}</div>
                    <div class="preference-item__desc">{{ item.desc }}</div>
                  </div>
                  <div class="preference-item__value">{{ preferenceDraft[item.key] }}</div>
                </div>

                <div class="preference-segment" :aria-label="item.label">
                  <button
                    v-for="option in item.options"
                    :key="option"
                    class="preference-segment__option"
                    :class="{ 'preference-segment__option--active': preferenceDraft[item.key] === option }"
                    type="button"
                    @click="setPreference(item.key, option)"
                  >
                    {{ option }}
                  </button>
                </div>
              </article>
            </div>
          </section>

          <section class="preference-group">
            <div class="settings-group__title">长期记忆</div>
            <textarea
              v-model="longTermMemoryDraft"
              class="long-term-memory-editor"
              aria-label="长期记忆 Markdown 文档"
              spellcheck="false"
            ></textarea>
          </section>
        </div>

        <div class="preference-save-bar">
          <button class="preference-save" type="button" @click="savePreferences">保存偏好</button>
        </div>
      </div>
    </template>

    <template v-else-if="view === 'help'">
      <div class="help-center">
        <section v-if="!activeHelpDoc" class="help-nav help-nav--directory" aria-label="帮助中心目录">
          <div class="help-nav__title">目录</div>
          <div class="help-nav__list">
            <article
              v-for="section in helpMenu"
              :key="section.title"
              class="help-nav__section"
              :class="{ 'help-nav__section--open': isHelpSectionExpanded(section.title) }"
            >
              <button class="help-nav__section-title" type="button" @click="toggleHelpSection(section.title)">
                <span class="help-nav__arrow">{{ isHelpSectionExpanded(section.title) ? '▾' : '▸' }}</span>
                <span class="help-nav__doc"></span>
                <span>{{ section.title }}</span>
              </button>
              <button
                v-show="isHelpSectionExpanded(section.title)"
                v-for="child in section.children"
                :key="child"
                class="help-nav__child"
                type="button"
                @click="openHelpDoc(section.title, child)"
              >
                <span class="help-nav__doc help-nav__doc--small"></span>
                <span>{{ child }}</span>
              </button>
            </article>
          </div>
        </section>

        <article v-else class="help-doc">
          <div class="help-doc__breadcrumb">‹ {{ activeHelpDoc.sectionTitle }}</div>

          <template v-if="activeHelpDoc.title === '产品简介'">
            <h1>产品简介</h1>
            <p>
              福小智是面向内部员工打造的企业级 AI Agent 助手，实现从传统的对话式问答向任务执行的核心升级。他是公司内部的
              “豆包”，一问即答。他还是你的全场景工作搭子，一说即办，下达指令就可以自主规划并交付多模态复杂任务结果。
            </p>

            <h2>产品交流群</h2>
            <img class="help-community-image" src="/product-intro-community.png" alt="群聊：福小智功能体验交流群（福诺）二维码" />
          </template>

          <template v-else>
            <h1>{{ activeHelpDoc.title }}</h1>
            <p>内容建设中，后续将在这里补充对应说明。</p>
          </template>
        </article>
      </div>
    </template>

    <template v-else-if="view === 'security'">
      <div class="settings-panel settings-panel--security">
        <div class="security-panel">
          <nut-radio-group
            :model-value="draftSecurityMode"
            direction="vertical"
            text-position="right"
            @update:model-value="handleModeChange"
          >
            <div
              class="security-card"
              :class="{
                'security-card--active': draftSecurityMode === 'basic',
                'security-card--saved': savedSecurityMode === 'basic',
              }"
            >
              <nut-radio label="basic" icon-size="18">对话模式（推荐）</nut-radio>
              <div class="security-card__tagline">安全稳定，适合日常问答与内容处理</div>
              <p class="security-card__desc">
                当前为【对话模式】，提供安全、稳定的通用问答服务，无额外权限调用，适合日常使用。
              </p>
            </div>

            <div
              class="security-card"
              :class="{
                'security-card--active': draftSecurityMode === 'explore',
                'security-card--saved': savedSecurityMode === 'explore',
              }"
            >
              <nut-radio label="explore" icon-size="18">任务模式</nut-radio>
              <div class="security-card__tagline">支持平台官方工具与技能协同执行</div>
              <p class="security-card__desc">
                切换至【任务模式】后，将可使用平台提供的官方工具与技能，可能涉及：
              </p>
              <div class="security-card__list">- 信息查询与处理</div>
              <div class="security-card__list">- 业务流程执行</div>
              <nut-checkbox v-if="draftSecurityMode === 'explore'" v-model="exploreAuthorized" icon-size="18">
                我已阅读并同意，授权「福小智」在任务模式下调用官方工具与技能完成任务。
              </nut-checkbox>
            </div>

            <div
              class="security-card security-card--danger"
              :class="{
                'security-card--active': draftSecurityMode === 'developer',
                'security-card--saved': savedSecurityMode === 'developer',
              }"
            >
              <nut-radio label="developer" icon-size="18">开发模式</nut-radio>
              <div class="security-card__tagline">高风险专业模式，请谨慎开启</div>
              <p class="security-card__desc">
                【开发模式】为专业模式，支持自主导入第三方/自定义技能，可能带来：
              </p>
              <div class="security-card__list">- 数据安全与隐私风险</div>
              <div class="security-card__list">- 功能不稳定</div>
              <div class="security-card__list">- 误操作导致业务异常</div>
              <div class="security-card__meta">请仅在具备相关知识的情况下使用。</div>
              <nut-checkbox v-if="draftSecurityMode === 'developer'" v-model="developerAuthorized" icon-size="18">
                我已充分知晓【开发模式】的安全风险，自愿承担自主导入技能带来的全部责任，同意开启并使用。
              </nut-checkbox>
            </div>
          </nut-radio-group>
        </div>
        <div class="security-save-bar">
          <nut-button
            class="security-save-bar__button"
            block
            shape="round"
            type="primary"
            :disabled="!canSaveSecurityMode"
            @click="confirmSaveSecurityMode"
          >
            保存设置
          </nut-button>
        </div>
      </div>
    </template>

    <div v-if="actionSheetTask" class="task-action-sheet" role="dialog" aria-label="任务操作">
      <button class="task-action-sheet__mask" type="button" aria-label="关闭任务操作" @click="closeTaskActions"></button>
      <div class="task-action-sheet__panel">
        <div class="task-action-sheet__handle" aria-hidden="true"></div>
        <div class="task-action-sheet__title">{{ actionSheetTask.title }}</div>
        <button type="button" @click="openTaskEditor(actionSheetTask)">编辑任务</button>
        <button type="button" @click="toggleTaskPaused(actionSheetTask)">
          {{ actionSheetTask.paused ? '恢复任务' : '暂停任务' }}
        </button>
        <button type="button" class="task-action-sheet__danger" @click="deleteTask(actionSheetTask)">删除任务</button>
        <button class="task-action-sheet__cancel" type="button" @click="closeTaskActions">取消</button>
      </div>
    </div>
  </section>
</template>
