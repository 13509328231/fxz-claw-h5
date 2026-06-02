<script setup lang="ts">
import {
  ArrowUp,
  ArrowRight,
  Ask,
  CheckNormal,
  Category,
  Checked,
  Checklist,
  Clock,
  CircleClose,
  Close,
  Edit,
  Fabulous,
  Link,
  Message,
  Photograph,
  PlayStart,
  Plus,
  Refresh2,
  Search,
  Service,
  Share,
  Top,
} from '@nutui/icons-vue';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';

type TerminalMode = 'cloud' | 'desktop';
type ChatWorkMode = 'dialogue' | 'task';
type StepStatus = 'waiting' | 'active' | 'done';
type TaskStatus = 'running' | 'done';
type ExpertCategory = 'all' | 'office' | 'sales' | 'finance' | 'legal';
type MessageFeedback = 'liked' | 'disliked' | null;

interface CloudStep {
  id: string;
  label: string;
  estimate?: string;
  status: StepStatus;
}

interface ScheduleItem {
  id: string;
  time: string;
  title: string;
  location?: string;
  note?: string;
}

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  type: 'text' | 'schedule' | 'file';
  content?: string;
  schedules?: ScheduleItem[];
  fileName?: string;
  filePath?: string;
  fileUrl?: string;
  feedback?: MessageFeedback;
}

interface ChatHistoryItem {
  id: string;
  title: string;
  time: string;
  mode: TerminalMode;
  pinned?: boolean;
  messages: ChatMessage[];
}

interface MentionSkill {
  id: string;
  label: string;
  icon: 'design' | 'doc' | 'broadcast' | 'table' | 'write' | 'chart';
}

interface MentionTarget {
  id: string;
  label: string;
  kind: 'skill' | 'expert';
  icon?: MentionSkill['icon'];
}

interface ExpertItem {
  id: string;
  name: string;
  category: Exclude<ExpertCategory, 'all'>;
  avatar: string;
  description: string;
}

interface ReferencedFile {
  name: string;
  path: string;
}

interface BackgroundTask {
  id: string;
  name: string;
  status: TaskStatus;
  type: 'ppt' | 'file';
  progress: number;
  createdAt: string;
  finishedAt?: string;
  fileName: string;
  fileSize: string;
  filePath: string;
  fileUrl: string;
}

interface TaskNotice {
  taskId: string;
  text: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: {
    transcript: string;
  };
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: ((this: SpeechRecognitionLike, ev: Event) => any) | null;
  onresult: ((this: SpeechRecognitionLike, ev: SpeechRecognitionEventLike) => any) | null;
  onend: ((this: SpeechRecognitionLike, ev: Event) => any) | null;
  onerror: ((this: SpeechRecognitionLike, ev: Event) => any) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionConstructorLike {
  new (): SpeechRecognitionLike;
}

const emit = defineEmits<{
  'input-focus-change': [focused: boolean];
  'title-change': [title: string];
  'connection-change': [mode: TerminalMode];
}>();

const quickActions = [
  { label: '问一问', icon: Ask, tone: 'ask' },
  { label: '写一写', icon: Edit, tone: 'write' },
  { label: '办一办', icon: Checklist, tone: 'work' },
] as const;

const chatWorkModeOptions = [
  { key: 'dialogue', label: '对话模式', icon: Message },
  { key: 'task', label: '任务模式', icon: Checklist },
] as const;

const mode = ref<TerminalMode>('desktop');
const chatWorkMode = ref<ChatWorkMode>('dialogue');
const draftMessage = ref('');
const queuedMessage = ref('');
const showCloudModal = ref(false);
const showDesktopGuide = ref(false);
const hasEnteredConversation = ref(false);
const conversationTitle = ref('福小智');
const showComposerTools = ref(false);
const showMentionPopup = ref(false);
const showExpertCenter = ref(false);
const showModelSheet = ref(false);
const showWorkModePopover = ref(false);
const isComposerFocused = ref(false);
const mentionKeyword = ref('');
const expertKeyword = ref('');
const activeExpertCategory = ref<ExpertCategory>('all');
const selectedSkill = ref<MentionTarget | null>(null);
const isScheduleSelected = ref(false);
const selectedModel = ref('glm-5.1');
const referencedFile = ref<ReferencedFile | null>(null);
const collapsedTextareaRef = ref<HTMLTextAreaElement | null>(null);
const chatThreadRef = ref<HTMLElement | null>(null);
const messageId = ref(0);
const messages = ref<ChatMessage[]>([]);
const showHistoryDrawer = ref(false);

const showTaskDrawer = ref(false);
const taskNotice = ref<TaskNotice | null>(null);
const tasks = ref<BackgroundTask[]>([]);
const activeTaskDetailId = ref<string | null>(null);
const floatingTaskPosition = ref({ x: 0, y: 300 });
const floatingTaskSide = ref<'left' | 'right'>('right');
const isListening = ref(false);
const speechBaseText = ref('');
const speechFinalText = ref('');
const speechInterimText = ref('');
const recognition = ref<SpeechRecognitionLike | null>(null);
let historyLongPressTimer: number | null = null;
let historyLongPressTriggered = false;
let floatingTaskDragStart: {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  moved: boolean;
} | null = null;

const FLOATING_TASK_SIZE = 50;
const APP_SHELL_MAX_WIDTH = 430;

const mentionSkills: MentionSkill[] = [
  { id: 'ps', label: 'P图', icon: 'design' },
  { id: 'ppt', label: 'PPT', icon: 'doc' },
  { id: 'live', label: '播客', icon: 'broadcast' },
  { id: 'excel', label: 'Excel', icon: 'table' },
  { id: 'write', label: '写作', icon: 'write' },
  { id: 'chart', label: '图表', icon: 'chart' },
];

const modelOptions = [
  { id: 'glm-5.1', label: 'GLM-5.1' },
  { id: 'glm-4.5', label: 'GLM-4.5' },
  { id: 'deepseek', label: 'DeepSeek' },
] as const;
const desktopDownloadUrl = 'http://qub.ai.fj.cmcc:48802/fxz-download/';

const expertCategories: { key: ExpertCategory; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'office', label: '办公效率' },
  { key: 'sales', label: '销售运营' },
  { key: 'finance', label: '财务分析' },
  { key: 'legal', label: '合同法务' },
];

const experts: ExpertItem[] = [
  {
    id: 'expert-meeting',
    name: '会议纪要专家',
    category: 'office',
    avatar: '/experts/expert-meeting.svg',
    description: '擅长从会议录音、聊天记录和零散笔记中提炼结论、待办、负责人和风险提醒。',
  },
  {
    id: 'expert-report',
    name: '周报生成专家',
    category: 'office',
    avatar: '/experts/expert-report.svg',
    description: '根据工作进展、项目看板和聊天上下文自动生成结构清晰的周报、日报和管理汇报。',
  },
  {
    id: 'expert-sales',
    name: '销售复盘专家',
    category: 'sales',
    avatar: '/experts/expert-sales.svg',
    description: '分析销售额、订单、渠道转化和退款数据，快速定位异常波动并输出复盘建议。',
  },
  {
    id: 'expert-growth',
    name: '投放策略专家',
    category: 'sales',
    avatar: '/experts/expert-growth.svg',
    description: '围绕投放消耗、ROI、素材表现和预算变化，生成渠道复盘和下周调整建议。',
  },
  {
    id: 'expert-finance',
    name: '经营分析专家',
    category: 'finance',
    avatar: '/experts/expert-finance.svg',
    description: '汇总收入、成本、毛利和费用趋势，输出适合管理层阅读的经营分析摘要。',
  },
  {
    id: 'expert-contract',
    name: '合同审查专家',
    category: 'legal',
    avatar: '/experts/expert-contract.svg',
    description: '识别合同关键条款、缺失附件、归档风险和审批异常，辅助生成审查意见。',
  },
];

const historyItems = ref<ChatHistoryItem[]>([
  {
    id: 'history-1',
    title: '会议纪要整理',
    time: '今天 10:24',
    mode: 'cloud',
    messages: [
      { id: 1, role: 'user', type: 'text', content: '帮我整理今天晨会的重点结论' },
      { id: 2, role: 'assistant', type: 'text', content: '已整理出会议结论、待办事项和责任人清单。' },
    ],
  },
  {
    id: 'history-2',
    title: '市场分析报告',
    time: '昨天 18:06',
    mode: 'desktop',
    messages: [
      { id: 3, role: 'user', type: 'text', content: '输出一份二季度市场分析简报' },
      { id: 4, role: 'assistant', type: 'text', content: '已生成市场趋势、竞品对比和行动建议摘要。' },
    ],
  },
  {
    id: 'history-3',
    title: '活动海报修改',
    time: '04/11 21:40',
    mode: 'cloud',
    messages: [
      { id: 5, role: 'user', type: 'text', content: '把活动海报文案改得更有号召力' },
      { id: 6, role: 'assistant', type: 'text', content: '已提供 3 版更偏转化导向的主副标题文案。' },
    ],
  },
]);
const activeHistoryActionId = ref<string | null>(null);
const editingHistoryId = ref<string | null>(null);
const historyRenameDraft = ref('');
const pendingDeleteHistoryId = ref<string | null>(null);

const steps = ref<CloudStep[]>([
  { id: 'boot', label: '启动云端电脑', estimate: '预计 30s', status: 'waiting' },
  { id: 'bind', label: '绑定账号启动智能助手', status: 'waiting' },
  { id: 'wechat', label: '连接微信', status: 'waiting' },
]);

const progressText = computed(() => {
  const activeStep = steps.value.find((step) => step.status === 'active');
  if (activeStep) return `${activeStep.label}中...`;
  if (steps.value.every((step) => step.status === 'done')) return '立即进入';
  return '创建中...';
});

const canEnterCloud = computed(() => steps.value.every((step) => step.status === 'done'));
const canSend = computed(() => draftMessage.value.trim().length > 0 || !!referencedFile.value);
const speechSupported = computed(() => {
  if (typeof window === 'undefined') return false;
  return !!getSpeechRecognitionConstructor();
});
const filteredMentionSkills = computed(() =>
  mentionSkills.filter((skill) => skill.label.toLowerCase().includes(mentionKeyword.value.trim().toLowerCase())),
);
const filteredExperts = computed(() => {
  const keyword = expertKeyword.value.trim().toLowerCase();

  return experts.filter((expert) => {
    const matchesCategory = activeExpertCategory.value === 'all' || expert.category === activeExpertCategory.value;
    const matchesKeyword =
      !keyword ||
      expert.name.toLowerCase().includes(keyword) ||
      expert.description.toLowerCase().includes(keyword);

    return matchesCategory && matchesKeyword;
  });
});
const runningTaskCount = computed(() => tasks.value.length);
const processingTaskCount = computed(() => tasks.value.filter((task) => task.status === 'running').length);
const activeTaskDetail = computed(() => tasks.value.find((task) => task.id === activeTaskDetailId.value) ?? null);
const showFloatingTaskButton = computed(() => tasks.value.length > 0 && !showTaskDrawer.value);
const showSendAction = computed(() => canSend.value && !isListening.value);
const pendingDeleteHistoryTitle = computed(() => {
  const item = historyItems.value.find((historyItem) => historyItem.id === pendingDeleteHistoryId.value);
  return item?.title ?? '';
});
const primaryActionLabel = computed(() => {
  if (showSendAction.value) return '发送';
  if (isListening.value) return '停止收听';
  return '语音输入';
});
const activeChatWorkModeOption = computed(
  () => chatWorkModeOptions.find((option) => option.key === chatWorkMode.value) ?? chatWorkModeOptions[0],
);
const isTaskWorkMode = computed(() => chatWorkMode.value === 'task');

let stepTimers: number[] = [];
const taskProgressTimers = new Map<string, number>();
const taskFinishTimers = new Map<string, number>();

function setMode(nextMode: TerminalMode) {
  mode.value = nextMode;
}

function syncConnectionMode() {
  emit('connection-change', mode.value);
}

function openWorkModePopover() {
  showWorkModePopover.value = true;
}

function closeWorkModePopover() {
  showWorkModePopover.value = false;
}

function handleChatHomeClick() {
  if (showWorkModePopover.value) {
    closeWorkModePopover();
  }
}

function selectChatWorkMode(nextMode: ChatWorkMode) {
  chatWorkMode.value = nextMode;
  showWorkModePopover.value = false;

  if (nextMode === 'dialogue') {
    selectedSkill.value = null;
    isScheduleSelected.value = false;
    showMentionPopup.value = false;
    showExpertCenter.value = false;
    showModelSheet.value = false;
    emit('title-change', conversationTitle.value);
  }
}

function sendQuickAction(action: string) {
  draftMessage.value = action;
}

function toggleComposerTools() {
  showModelSheet.value = false;
  showMentionPopup.value = false;
  showComposerTools.value = !showComposerTools.value;
  showWorkModePopover.value = false;
}

function closeComposerTools() {
  showComposerTools.value = false;
}

function openExpertCenter() {
  if (!isTaskWorkMode.value) return;

  showComposerTools.value = false;
  showExpertCenter.value = true;
  expertKeyword.value = '';
  activeExpertCategory.value = 'all';
  emit('title-change', '专家中心');
}

function closeExpertCenter() {
  showExpertCenter.value = false;
  emit('title-change', conversationTitle.value);
}

function handleNavBack() {
  if (showExpertCenter.value) {
    closeExpertCenter();
  }
}

function selectExpertCategory(category: ExpertCategory) {
  activeExpertCategory.value = category;
}

function selectExpert(expert: ExpertItem) {
  selectedSkill.value = {
    id: expert.id,
    label: expert.name,
    kind: 'expert',
  };
  showExpertCenter.value = false;
  showComposerTools.value = false;
  hasEnteredConversation.value = false;
  emit('title-change', conversationTitle.value);

  nextTick(() => {
    syncCollapsedTextareaHeight();
  });
}

function selectModel(modelId: string) {
  if (!isTaskWorkMode.value) return;

  selectedModel.value = modelId;
  showModelSheet.value = false;
}

function openModelSheet() {
  if (!isTaskWorkMode.value) return;

  showModelSheet.value = true;
}

function closeModelSheet() {
  showModelSheet.value = false;
}

function openMentionPopup() {
  if (!isTaskWorkMode.value) return;

  mentionKeyword.value = '';
  showMentionPopup.value = true;
}

function selectSkill(skill: MentionSkill) {
  if (!isTaskWorkMode.value) return;

  selectedSkill.value = {
    ...skill,
    kind: 'skill',
  };
  showMentionPopup.value = false;
  showComposerTools.value = false;
}

function clearSelectedSkill() {
  selectedSkill.value = null;
}

function selectScheduleTask() {
  if (!isTaskWorkMode.value) return;

  isScheduleSelected.value = true;
  showComposerTools.value = false;
}

function clearScheduleTask() {
  isScheduleSelected.value = false;
}

function attachReferencedFile(file: ReferencedFile) {
  referencedFile.value = file;
  draftMessage.value ||= `请基于 ${file.name} 处理`;
  showComposerTools.value = false;
  hasEnteredConversation.value = false;
}

function clearReferencedFile() {
  referencedFile.value = null;
}

function toggleHistoryDrawer() {
  showHistoryDrawer.value = !showHistoryDrawer.value;
  if (showHistoryDrawer.value) {
    showTaskDrawer.value = false;
    activeHistoryActionId.value = null;
    pendingDeleteHistoryId.value = null;
  }
}

function closeHistoryDrawer() {
  showHistoryDrawer.value = false;
  activeHistoryActionId.value = null;
  pendingDeleteHistoryId.value = null;
  cancelHistoryRename();
  clearHistoryLongPressTimer();
}

function toggleTaskDrawer() {
  showTaskDrawer.value = !showTaskDrawer.value;
  if (showTaskDrawer.value) {
    showHistoryDrawer.value = false;
  }
}

function openTaskDrawer() {
  showTaskDrawer.value = true;
  showHistoryDrawer.value = false;
}

function closeTaskDrawer() {
  showTaskDrawer.value = false;
}

function startNewConversation() {
  closeHistoryDrawer();
  closeTaskDrawer();
  mode.value = 'desktop';
  syncConnectionMode();
  hasEnteredConversation.value = false;
  conversationTitle.value = '福小智';
  emit('title-change', conversationTitle.value);
  draftMessage.value = '';
  queuedMessage.value = '';
  messages.value = [];
  selectedSkill.value = null;
  isScheduleSelected.value = false;
  showComposerTools.value = false;
  showMentionPopup.value = false;
  showCloudModal.value = false;
  activeTaskDetailId.value = null;
  resetSteps();
}

function openHistoryConversation(item: ChatHistoryItem) {
  if (historyLongPressTriggered) {
    historyLongPressTriggered = false;
    return;
  }

  if (activeHistoryActionId.value || editingHistoryId.value) {
    activeHistoryActionId.value = null;
    return;
  }

  closeHistoryDrawer();
  mode.value = item.mode;
  syncConnectionMode();
  hasEnteredConversation.value = true;
  conversationTitle.value = item.title;
  emit('title-change', conversationTitle.value);
  draftMessage.value = '';
  queuedMessage.value = '';
  selectedSkill.value = null;
  isScheduleSelected.value = false;
  showComposerTools.value = false;
  showMentionPopup.value = false;
  activeTaskDetailId.value = null;
  messages.value = item.messages.map((message) => ({ ...message }));
  messageId.value = Math.max(...item.messages.map((message) => message.id), 0);
}

function openHistoryActions(itemId: string) {
  activeHistoryActionId.value = itemId;
  pendingDeleteHistoryId.value = null;
  cancelHistoryRename();
}

function historyModeLabel(itemMode: TerminalMode) {
  return itemMode === 'cloud' ? '云端' : '电脑';
}

function startHistoryLongPress(itemId: string) {
  clearHistoryLongPressTimer();
  historyLongPressTriggered = false;
  historyLongPressTimer = window.setTimeout(() => {
    historyLongPressTriggered = true;
    openHistoryActions(itemId);
    historyLongPressTimer = null;
  }, 520);
}

function clearHistoryLongPressTimer() {
  if (!historyLongPressTimer) return;
  window.clearTimeout(historyLongPressTimer);
  historyLongPressTimer = null;
}

function togglePinHistoryConversation(itemId: string) {
  const index = historyItems.value.findIndex((item) => item.id === itemId);
  if (index < 0) {
    activeHistoryActionId.value = null;
    return;
  }

  const [item] = historyItems.value.splice(index, 1);
  const nextPinned = !item.pinned;
  item.pinned = nextPinned;

  if (nextPinned) {
    historyItems.value.unshift(item);
  } else {
    const insertIndex = historyItems.value.findIndex((historyItem) => !historyItem.pinned);
    historyItems.value.splice(insertIndex < 0 ? historyItems.value.length : insertIndex, 0, item);
  }

  activeHistoryActionId.value = null;
}

function requestDeleteHistoryConversation(itemId: string) {
  pendingDeleteHistoryId.value = itemId;
  activeHistoryActionId.value = null;
}

function confirmDeleteHistoryConversation() {
  if (!pendingDeleteHistoryId.value) return;

  const itemId = pendingDeleteHistoryId.value;
  historyItems.value = historyItems.value.filter((item) => item.id !== itemId);

  if (editingHistoryId.value === itemId) {
    cancelHistoryRename();
  }

  pendingDeleteHistoryId.value = null;
}

function cancelDeleteHistoryConversation() {
  pendingDeleteHistoryId.value = null;
}

function startRenameHistoryConversation(itemId: string) {
  const item = historyItems.value.find((historyItem) => historyItem.id === itemId);
  if (!item) return;

  historyRenameDraft.value = item.title;
  editingHistoryId.value = itemId;
  activeHistoryActionId.value = null;

  nextTick(() => {
    const input = document.querySelector<HTMLInputElement>(`[data-history-rename-id="${itemId}"]`);
    input?.focus();
    input?.select();
  });
}

function confirmHistoryRename(itemId: string) {
  if (editingHistoryId.value !== itemId) return;

  const item = historyItems.value.find((historyItem) => historyItem.id === itemId);
  const nextTitle = historyRenameDraft.value.trim();

  if (item && nextTitle) {
    item.title = nextTitle;
  }

  cancelHistoryRename();
}

function cancelHistoryRename() {
  editingHistoryId.value = null;
  historyRenameDraft.value = '';
}

function handleComposerFocus() {
  isComposerFocused.value = true;
  emit('input-focus-change', true);
  scheduleScrollToLatest();
}

function handleComposerBlur() {
  window.setTimeout(() => {
    const active = document.activeElement;
    const tagName = active?.tagName?.toLowerCase();
    const keepVisible = tagName === 'textarea' || tagName === 'input';
    isComposerFocused.value = keepVisible;
    emit('input-focus-change', keepVisible);
  }, 0);
}

function syncCollapsedTextareaHeight() {
  nextTick(() => {
    const el = collapsedTextareaRef.value;
    if (!el) return;

    el.style.height = '0px';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 22), 72)}px`;
  });
}

function getSpeechRecognitionConstructor() {
  const speechWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };

  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

function updateDraftFromSpeech() {
  draftMessage.value = `${speechBaseText.value}${speechFinalText.value}${speechInterimText.value}`.trim();
}

function ensureSpeechRecognition() {
  if (recognition.value) return recognition.value;

  const RecognitionCtor = getSpeechRecognitionConstructor();
  if (!RecognitionCtor) return null;

  const instance = new RecognitionCtor();
  instance.lang = 'zh-CN';
  instance.continuous = true;
  instance.interimResults = true;

  instance.onstart = () => {
    isListening.value = true;
  };

  instance.onresult = (event) => {
    let nextFinal = speechFinalText.value;
    let nextInterim = '';

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      const transcript = result[0]?.transcript ?? '';

      if (result.isFinal) {
        nextFinal += transcript;
      } else {
        nextInterim += transcript;
      }
    }

    speechFinalText.value = nextFinal;
    speechInterimText.value = nextInterim;
    updateDraftFromSpeech();
    syncCollapsedTextareaHeight();
  };

  instance.onend = () => {
    isListening.value = false;
    speechInterimText.value = '';
    updateDraftFromSpeech();
    syncCollapsedTextareaHeight();
  };

  instance.onerror = () => {
    isListening.value = false;
    speechInterimText.value = '';
  };

  recognition.value = instance;
  return instance;
}

function startListening() {
  const recognitionInstance = ensureSpeechRecognition();
  if (!recognitionInstance || isListening.value) return;

  speechBaseText.value = draftMessage.value.trim();
  speechFinalText.value = '';
  speechInterimText.value = '';

  try {
    recognitionInstance.start();
  } catch {
    isListening.value = false;
  }
}

function stopListening() {
  if (!recognition.value || !isListening.value) return;
  recognition.value.stop();
}

function handlePrimaryAction() {
  if (showSendAction.value) {
    handleSend();
    return;
  }

  if (isListening.value) {
    stopListening();
    return;
  }

  startListening();
}

function handleComposerKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;

  event.preventDefault();
  handleSend();
}

function scrollChatToLatest(behavior: ScrollBehavior = 'auto') {
  const el = chatThreadRef.value;
  if (!el) return;

  el.scrollTo({
    top: el.scrollHeight,
    behavior,
  });
}

function scheduleScrollToLatest(behavior: ScrollBehavior = 'auto') {
  nextTick(() => {
    scrollChatToLatest(behavior);
    window.setTimeout(() => scrollChatToLatest(behavior), 120);
  });
}

function handleSend() {
  const message = draftMessage.value.trim() || (referencedFile.value ? `请基于 ${referencedFile.value.name} 处理` : '');
  if (!message) return;

  if (isListening.value) {
    stopListening();
  }

  if (mode.value === 'desktop' && !hasEnteredConversation.value) {
    showDesktopGuide.value = true;
    showComposerTools.value = false;
    showMentionPopup.value = false;
    showWorkModePopover.value = false;
    return;
  }

  if (mode.value === 'cloud' && !hasEnteredConversation.value) {
    queuedMessage.value = message;
    showCloudSetup();
    return;
  }

  dispatchMessage(message);
  draftMessage.value = '';
  referencedFile.value = null;
  hasEnteredConversation.value = true;
  showComposerTools.value = false;
  showMentionPopup.value = false;
  speechBaseText.value = '';
  speechFinalText.value = '';
  speechInterimText.value = '';
}

function closeDesktopGuide() {
  showDesktopGuide.value = false;
  mode.value = 'cloud';
  syncConnectionMode();
}

async function copyDesktopDownloadUrl() {
  try {
    await navigator.clipboard?.writeText(desktopDownloadUrl);
  } catch {
    // Clipboard can be unavailable in embedded webviews; the URL remains visible.
  }
}

function showCloudSetup() {
  resetSteps();
  showCloudModal.value = true;

  stepTimers = [
    window.setTimeout(() => activateStep(0), 180),
    window.setTimeout(() => completeStep(0), 1450),
    window.setTimeout(() => activateStep(1), 1560),
    window.setTimeout(() => completeStep(1), 2780),
    window.setTimeout(() => activateStep(2), 2890),
    window.setTimeout(() => {
      completeStep(2);
      enterConversation();
    }, 4100),
  ];
}

function resetSteps() {
  clearStepTimers();
  steps.value = [
    { id: 'boot', label: '启动云端电脑', estimate: '预计 30s', status: 'waiting' },
    { id: 'bind', label: '绑定账号启动智能助手', estimate: '预计 20s', status: 'waiting' },
    { id: 'wechat', label: '连接微信', estimate: '预计 10s', status: 'waiting' },
  ];
}

function activateStep(index: number) {
  steps.value = steps.value.map((step, currentIndex) => ({
    ...step,
    status:
      currentIndex < index ? 'done' : currentIndex === index ? 'active' : 'waiting',
  }));
}

function completeStep(index: number) {
  steps.value = steps.value.map((step, currentIndex) => ({
    ...step,
    status: currentIndex <= index ? 'done' : 'waiting',
  }));
}

function enterConversation() {
  if (!canEnterCloud.value) return;

  showCloudModal.value = false;
  hasEnteredConversation.value = true;

  if (queuedMessage.value) {
    dispatchMessage(queuedMessage.value);
    queuedMessage.value = '';
    draftMessage.value = '';
  }
}

function dispatchMessage(content: string) {
  const workModePayload = chatWorkMode.value === 'task' ? '[任务模式] ' : '[对话模式] ';
  const skillPayload = isTaskWorkMode.value && selectedSkill.value ? `[@${selectedSkill.value.label}] ` : '';
  const schedulePayload = isTaskWorkMode.value && isScheduleSelected.value ? '[定时任务] ' : '';
  const filePayload = referencedFile.value ? `[文件：${referencedFile.value.name}] ` : '';
  const payload = `${workModePayload}${schedulePayload}${skillPayload}${filePayload}${content}`;
  const visiblePayload = isTaskWorkMode.value ? payload : `${filePayload}${content}`;

  messages.value.push({ id: nextId(), role: 'user', type: 'text', content: visiblePayload });

  if (isTaskWorkMode.value && isFileGenerationRequest(content)) {
    messages.value.push({
      id: nextId(),
      role: 'assistant',
      type: 'text',
      content:
        '好的，我来根据你的要求生成文件。任务已加入后台处理，完成后会在对话中推送文件名称和路径。',
    });
    createFileGenerationTask(content);
    return;
  }

  if (isTodayScheduleRequest(content)) {
    messages.value.push({
      id: nextId(),
      role: 'assistant',
      type: 'schedule',
      schedules: mockTodaySchedules(),
    });
    return;
  }

  messages.value.push({
    id: nextId(),
    role: 'assistant',
    type: 'text',
    content: generateAssistantReply(content, payload),
  });
}

function generateAssistantReply(content: string, payload: string) {
  const normalized = content.trim().toLowerCase();

  if (/天气|气温|下雨|降雨|晴天|阴天|空气质量/.test(content)) {
    const cityMatch = content.match(/([\u4e00-\u9fa5]{2,8})(今天|明天|现在|最近)?(的)?天气/);
    const city = cityMatch?.[1] && !['今天', '明天', '现在', '最近'].includes(cityMatch[1]) ? cityMatch[1] : '';

    if (city) {
      return `${city}的实时天气需要连接天气数据源后查询。你可以继续告诉我想看的维度，比如气温、降雨概率、穿衣建议或未来几天趋势，我会按这个格式帮你整理。`;
    }

    return '你想查哪个城市的天气？可以直接发“福州今天天气”或“上海明天会下雨吗”。如果需要，我也可以按“气温、降雨、穿衣建议、通勤提醒”这几个维度帮你整理。';
  }

  if (/你好|您好|hello|hi/.test(normalized)) {
    return '你好，我在。你可以直接问我问题，也可以让我帮你写文案、整理资料、分析内容。';
  }

  if (/怎么做|如何|怎样|怎么办/.test(content)) {
    return `可以，我先给你一个清晰的处理思路：\n\n1. 先确认目标和约束\n2. 拆成几个可执行步骤\n3. 每一步给出具体操作和注意点\n\n你这句是：“${content}”。如果你补充一下场景或目标，我可以继续给你整理成更完整的方案。`;
  }

  if (/总结|整理|归纳|提炼/.test(content)) {
    return '可以，把需要整理的内容发给我。我会帮你提炼成“核心结论、关键要点、待办事项、风险提醒”这几个部分。';
  }

  if (/写|文案|邮件|通知|方案/.test(content)) {
    return '可以。我可以先帮你起草一版，你也可以告诉我用途、对象、语气和字数要求，这样生成的内容会更贴近实际场景。';
  }

  if (isTaskWorkMode.value) {
    return `任务已理解：${payload.replace(/^\[任务模式\]\s*/, '')}\n\n我会按任务模式继续拆解步骤，并在需要时调用对应工具或生成结果。`;
  }

  return `我理解了。关于“${content}”，你可以继续补充更多背景，我会尽量直接给出可用的回答；如果你希望更简短或更详细，也可以告诉我偏好的回答方式。`;
}

function getMessageText(message: ChatMessage) {
  if (message.type === 'schedule' && message.schedules) {
    return [
      '以下是你今天（2026年4月13日，周一）的日程安排：',
      ...message.schedules.map((item) => {
        const meta = [item.location ? `地点：${item.location}` : '', item.note ? `备注：${item.note}` : '']
          .filter(Boolean)
          .join('，');
        return `${item.time} ${item.title}${meta ? `（${meta}）` : ''}`;
      }),
    ].join('\n');
  }

  if (message.type === 'file') {
    return [message.content, message.fileName, message.filePath].filter(Boolean).join('\n');
  }

  return message.content ?? '';
}

function setMessageFeedback(messageId: number, feedback: Exclude<MessageFeedback, null>) {
  messages.value = messages.value.map((message) => {
    if (message.id !== messageId) return message;
    return {
      ...message,
      feedback: message.feedback === feedback ? null : feedback,
    };
  });
}

async function copyAssistantMessage(message: ChatMessage) {
  const text = getMessageText(message);
  if (!text) return;

  try {
    await navigator.clipboard?.writeText(text);
  } catch {
    // Clipboard can be unavailable in some embedded webviews; the message remains visible.
  }
}

function retryAssistantMessage(messageIndex: number) {
  const previousUserMessage = [...messages.value]
    .slice(0, messageIndex)
    .reverse()
    .find((message) => message.role === 'user' && message.type === 'text');

  if (!previousUserMessage?.content) return;

  messages.value.push({
    id: nextId(),
    role: 'assistant',
    type: 'text',
    content: generateAssistantReply(previousUserMessage.content.replace(/^\[(对话模式|任务模式)\]\s*/, ''), previousUserMessage.content),
  });
}

function isFileGenerationRequest(content: string) {
  const normalized = content.toLowerCase();
  const fileLike = /ppt|幻灯片|演示文稿|文档|报告|表格|excel|word|pdf|文件/.test(normalized);
  const generationLike = /生成|创建|制作|输出|写一份|做一份|整理成/.test(content);
  return fileLike && generationLike;
}

function isTodayScheduleRequest(content: string) {
  return /今天/.test(content) && /(日程|安排|待办)/.test(content);
}

function mockTodaySchedules(): ScheduleItem[] {
  return [
    {
      id: 's1',
      time: '09:00 - 09:30',
      title: '晨会同步（产品/研发）',
      location: '线上会议室 A',
    },
    {
      id: 's2',
      time: '10:00 - 11:00',
      title: '年终复盘PPT框架评审',
      note: '确认目录与数据口径',
    },
    {
      id: 's3',
      time: '13:30 - 14:00',
      title: '客户回访电话（华东区）',
      note: '重点跟进续约意向',
    },
    {
      id: 's4',
      time: '15:00 - 16:00',
      title: '需求评审会（Q2功能池）',
      location: '会议室 3B',
    },
    {
      id: 's5',
      time: '17:30 - 18:00',
      title: '待办清理与明日计划',
      note: '更新任务优先级',
    },
  ];
}

function createFileGenerationTask(content: string) {
  const id = `file-task-${Date.now()}`;
  const isPpt = /ppt|幻灯片|演示文稿/i.test(content);
  const fileName = isPpt ? '智能生成演示文稿.pptx' : '智能生成文件.docx';
  const filePath = `/我的文件/生成任务/${fileName}`;
  const task: BackgroundTask = {
    id,
    name: isPpt ? 'PPT生成任务' : '文件生成任务',
    status: 'running',
    type: isPpt ? 'ppt' : 'file',
    progress: 4,
    createdAt: formatNow(),
    fileName,
    fileSize: isPpt ? '5.2 MB' : '1.4 MB',
    filePath,
    fileUrl: `/generated/${encodeURIComponent(fileName)}`,
  };

  tasks.value = [task, ...tasks.value];
  startTaskProgress(id);
}

function startTaskProgress(taskId: string) {
  const progressTimer = window.setInterval(() => {
    tasks.value = tasks.value.map((task) => {
      if (task.id !== taskId || task.status !== 'running') return task;
      const nextProgress = Math.min(task.progress + Math.floor(Math.random() * 9) + 7, 95);
      return {
        ...task,
        progress: nextProgress,
      };
    });
  }, 6000);

  const finishTimer = window.setTimeout(() => {
    finishTask(taskId);
  }, 15000);

  taskProgressTimers.set(taskId, progressTimer);
  taskFinishTimers.set(taskId, finishTimer);
}

function finishTask(taskId: string) {
  clearTaskTimer(taskId);

  tasks.value = tasks.value.map((task) => {
    if (task.id !== taskId) return task;
    const nextTask: BackgroundTask = {
      ...task,
      status: 'done',
      progress: 100,
      finishedAt: formatNow(),
    };
    return nextTask;
  });

  const finishedTask = tasks.value.find((task) => task.id === taskId);

  if (finishedTask) {
    taskNotice.value = {
      taskId,
      text: `“${finishedTask.name}”任务已完成，点击查看详情`,
    };
    messages.value.push({
      id: nextId(),
      role: 'assistant',
      type: 'file',
      content: '任务已完成，生成文件如下：',
      fileName: finishedTask.fileName,
      filePath: finishedTask.filePath,
      fileUrl: finishedTask.fileUrl,
    });
    hasEnteredConversation.value = true;
    scheduleScrollToLatest('smooth');
  }
}

function deleteTask(taskId: string) {
  clearTaskTimer(taskId);
  tasks.value = tasks.value.filter((task) => task.id !== taskId);

  if (taskNotice.value?.taskId === taskId) {
    taskNotice.value = null;
  }

  if (activeTaskDetailId.value === taskId) {
    activeTaskDetailId.value = null;
  }

  if (!tasks.value.length) {
    showTaskDrawer.value = false;
  }
}

function openTaskDetail(taskId: string) {
  activeTaskDetailId.value = taskId;
  taskNotice.value = null;
  showTaskDrawer.value = false;
  hasEnteredConversation.value = true;
}

function closeTaskNotice() {
  if (!taskNotice.value) return;
  deleteTask(taskNotice.value.taskId);
}

function openTaskDetailFromNotice() {
  if (!taskNotice.value) return;
  openTaskDetail(taskNotice.value.taskId);
}

function backFromTaskDetail() {
  const currentTaskId = activeTaskDetailId.value;
  activeTaskDetailId.value = null;
  if (currentTaskId) {
    deleteTask(currentTaskId);
  }
}

function getAppViewportBounds() {
  if (typeof window === 'undefined') {
    return {
      left: 0,
      right: APP_SHELL_MAX_WIDTH,
      top: 0,
      bottom: 640,
    };
  }

  const shell = document.querySelector<HTMLElement>('.app-shell');
  const rect = shell?.getBoundingClientRect();

  if (rect) {
    return {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
    };
  }

  const width = Math.min(window.innerWidth, APP_SHELL_MAX_WIDTH);
  const left = (window.innerWidth - width) / 2;

  return {
    left,
    right: left + width,
    top: 0,
    bottom: window.innerHeight,
  };
}

function getFloatingTaskDefaultPosition() {
  const bounds = getAppViewportBounds();

  return {
    x: bounds.right - FLOATING_TASK_SIZE,
    y: Math.min(Math.max(floatingTaskPosition.value.y || 300, bounds.top + 80), bounds.bottom - FLOATING_TASK_SIZE - 96),
  };
}

function handleFloatingTaskPointerDown(event: PointerEvent) {
  const target = event.currentTarget as HTMLElement;
  target.setPointerCapture(event.pointerId);
  const currentPosition = floatingTaskPosition.value.x ? floatingTaskPosition.value : getFloatingTaskDefaultPosition();
  floatingTaskDragStart = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: currentPosition.x,
    originY: currentPosition.y,
    moved: false,
  };
}

function handleFloatingTaskPointerMove(event: PointerEvent) {
  if (!floatingTaskDragStart || floatingTaskDragStart.pointerId !== event.pointerId) return;

  const deltaX = event.clientX - floatingTaskDragStart.startX;
  const deltaY = event.clientY - floatingTaskDragStart.startY;
  if (Math.abs(deltaX) + Math.abs(deltaY) > 4) {
    floatingTaskDragStart.moved = true;
  }

  const bounds = getAppViewportBounds();
  const minX = bounds.left;
  const maxX = bounds.right - FLOATING_TASK_SIZE;
  const minY = bounds.top + 80;
  const maxY = bounds.bottom - FLOATING_TASK_SIZE - 96;

  floatingTaskPosition.value = {
    x: Math.min(Math.max(floatingTaskDragStart.originX + deltaX, minX), maxX),
    y: Math.min(Math.max(floatingTaskDragStart.originY + deltaY, minY), maxY),
  };
}

function handleFloatingTaskPointerUp(event: PointerEvent) {
  const dragState = floatingTaskDragStart;
  floatingTaskDragStart = null;
  const target = event.currentTarget as HTMLElement;

  if (target.hasPointerCapture(event.pointerId)) {
    target.releasePointerCapture(event.pointerId);
  }

  if (dragState?.moved) {
    const bounds = getAppViewportBounds();
    const centerX = floatingTaskPosition.value.x + FLOATING_TASK_SIZE / 2;
    const nextSide = centerX < (bounds.left + bounds.right) / 2 ? 'left' : 'right';
    floatingTaskSide.value = nextSide;
    floatingTaskPosition.value = {
      ...floatingTaskPosition.value,
      x: nextSide === 'left' ? bounds.left : bounds.right - FLOATING_TASK_SIZE,
    };
    return;
  }

  if (!dragState?.moved) {
    openTaskDrawer();
  }
}

function handleFloatingTaskPointerCancel() {
  floatingTaskDragStart = null;
}

function nextId() {
  messageId.value += 1;
  return messageId.value;
}

function formatNow() {
  return new Date().toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function clearStepTimers() {
  stepTimers.forEach((timer) => window.clearTimeout(timer));
  stepTimers = [];
}

function clearTaskTimer(taskId: string) {
  const progressTimer = taskProgressTimers.get(taskId);
  const finishTimer = taskFinishTimers.get(taskId);

  if (progressTimer) {
    window.clearInterval(progressTimer);
    taskProgressTimers.delete(taskId);
  }

  if (finishTimer) {
    window.clearTimeout(finishTimer);
    taskFinishTimers.delete(taskId);
  }
}

function clearAllTaskTimers() {
  [...taskProgressTimers.keys()].forEach(clearTaskTimer);
}

onBeforeUnmount(() => {
  if (recognition.value) {
    recognition.value.abort();
  }
  clearHistoryLongPressTimer();
  clearStepTimers();
  clearAllTaskTimers();
});

watch([draftMessage, selectedSkill, isScheduleSelected, referencedFile, showComposerTools], () => {
  if (!showComposerTools.value) {
    syncCollapsedTextareaHeight();
  }
});

watch(
  () => messages.value.length,
  (count) => {
    if (!count || !hasEnteredConversation.value) return;
    scheduleScrollToLatest();
  },
);

watch(isComposerFocused, (focused) => {
  if (!focused || !hasEnteredConversation.value) return;
  scheduleScrollToLatest();
});

watch(mode, syncConnectionMode, { immediate: true });

defineExpose({
  handleNavBack,
  toggleHistoryDrawer,
  closeHistoryDrawer,
  toggleTaskDrawer,
  closeTaskDrawer,
  attachReferencedFile,
});
</script>

<template>
  <section
    class="chat-home"
    :class="{
      'chat-home--conversation': hasEnteredConversation,
      'chat-home--input': isComposerFocused,
    }"
    @click="handleChatHomeClick"
  >
    <transition name="task-notice-fade">
      <div v-if="taskNotice" class="task-notice">
        <button type="button" class="task-notice__main" @click="openTaskDetailFromNotice">
          {{ taskNotice.text }}
        </button>
        <button type="button" class="task-notice__close" aria-label="关闭任务通知" @click="closeTaskNotice">
          <Close color="#3B6FF5" width="14" height="14" />
        </button>
      </div>
    </transition>

    <section v-if="showDesktopGuide" class="startup-panel pairing-panel pairing-panel--popup chat-pairing-panel" aria-label="未连接电脑引导">
      <div class="pairing-status">
        <div class="pairing-status__icon">
          <CheckNormal width="24" height="24" color="#3B6FF5" />
        </div>
        <h1>未连接电脑</h1>
        <p>确认以下几步完成配对</p>
      </div>

      <div class="pairing-steps">
        <article class="pairing-step">
          <div class="pairing-step__index">1</div>
          <div class="pairing-step__body">
            <div class="pairing-step__text">已安装最新版本桌面端应用</div>
            <button class="pairing-link" type="button" @click="copyDesktopDownloadUrl">
              {{ desktopDownloadUrl }}
            </button>
          </div>
        </article>

        <article class="pairing-step">
          <div class="pairing-step__index">2</div>
          <div class="pairing-step__body">
            <div class="pairing-step__text">
              确保桌面端已登录同一手机账号，并开启微信小程序开关，扫码完成绑定。
            </div>
          </div>
        </article>
      </div>

      <button class="pairing-detect" type="button" disabled>检测中...</button>
      <button class="pairing-skip" type="button" @click="closeDesktopGuide">暂不连接电脑，使用云端服务</button>
    </section>

    <section v-else-if="showExpertCenter" class="expert-center" aria-label="专家中心">
      <div class="expert-search">
        <Search class="expert-search__icon" color="#9CA3AF" width="16" height="16" />
        <input v-model="expertKeyword" type="search" placeholder="搜索专家名称或简介" />
      </div>

      <div class="expert-tabs" aria-label="专家分类">
        <button
          v-for="category in expertCategories"
          :key="category.key"
          class="expert-tabs__item"
          :class="{ 'expert-tabs__item--active': activeExpertCategory === category.key }"
          type="button"
          @click="selectExpertCategory(category.key)"
        >
          {{ category.label }}
        </button>
      </div>

      <section class="expert-grid" aria-label="专家列表">
        <button v-for="expert in filteredExperts" :key="expert.id" class="expert-card" type="button" @click="selectExpert(expert)">
          <img class="expert-card__avatar" :src="expert.avatar" :alt="expert.name" />
          <div class="expert-card__name">{{ expert.name }}</div>
          <div class="expert-card__desc">{{ expert.description }}</div>
        </button>
        <div v-if="filteredExperts.length === 0" class="expert-empty">暂无匹配专家</div>
      </section>
    </section>

    <section v-else-if="activeTaskDetail && !isComposerFocused" class="task-detail" aria-label="任务执行详情">
      <header class="task-detail__header">
        <button type="button" class="task-detail__back" @click="backFromTaskDetail">返回</button>
        <div class="task-detail__title">任务执行详情</div>
      </header>

      <article class="task-detail__card">
        <div class="task-detail__name">{{ activeTaskDetail.name }}</div>
        <div class="task-detail__meta">创建时间：{{ activeTaskDetail.createdAt }}</div>
        <div class="task-detail__meta">完成时间：{{ activeTaskDetail.finishedAt || '处理中' }}</div>
      </article>

      <article class="task-detail__card">
        <div class="task-detail__section">生成文件记录</div>
        <div class="task-detail__file-row">
          <a class="task-detail__file-name" :href="activeTaskDetail.fileUrl" target="_blank" rel="noopener">
            {{ activeTaskDetail.fileName }}
          </a>
          <div class="task-detail__file-size">{{ activeTaskDetail.fileSize }}</div>
        </div>
        <div class="task-detail__file-path">{{ activeTaskDetail.filePath }}</div>
        <div class="task-detail__file-status">状态：已生成</div>
      </article>
    </section>

    <div v-else-if="!hasEnteredConversation && !isComposerFocused" class="chat-home__welcome">
      <div class="chat-home__hero">
        <div class="chat-home__bot-wrap">
          <img class="chat-home__bot" src="/chat-bot.png" alt="福小智 AI 形象" />
        </div>

        <h1 class="chat-home__title">AI 办公好伙伴</h1>
        <p class="chat-home__subtitle">创作、分析、修改一步到位</p>

        <div class="mode-switch" aria-label="终端模式切换">
          <button
            class="mode-switch__button"
            :class="{ 'mode-switch__button--active': mode === 'cloud' }"
            type="button"
            @click="setMode('cloud')"
          >
            <span class="mode-switch__icon mode-switch__icon--cloud"></span>
            <span class="mode-switch__label">云端</span>
          </button>
          <button
            class="mode-switch__button"
            :class="{ 'mode-switch__button--active': mode === 'desktop' }"
            type="button"
            @click="setMode('desktop')"
          >
            <span class="mode-switch__icon mode-switch__icon--desktop"></span>
            <span class="mode-switch__label">电脑</span>
          </button>
        </div>
      </div>

    </div>

    <template v-else-if="hasEnteredConversation">
      <section ref="chatThreadRef" class="chat-thread" aria-label="聊天记录">
        <article
          v-for="(message, messageIndex) in messages"
          :key="message.id"
          class="chat-bubble"
          :class="{
            'chat-bubble--user': message.role === 'user',
            'chat-bubble--assistant': message.role === 'assistant',
            'chat-bubble--schedule': message.type === 'schedule',
          }"
        >
          <template v-if="message.type === 'schedule' && message.schedules">
            <div class="chat-bubble__content schedule-card-list">
              <div class="schedule-card-list__title">以下是你今天（2026年4月13日，周一）的日程安排：</div>
              <article v-for="item in message.schedules" :key="item.id" class="schedule-card">
                <div class="schedule-card__time">{{ item.time }}</div>
                <div class="schedule-card__title">{{ item.title }}</div>
                <div v-if="item.location" class="schedule-card__meta">地点：{{ item.location }}</div>
                <div v-if="item.note" class="schedule-card__meta">备注：{{ item.note }}</div>
              </article>
            </div>
          </template>
          <template v-else-if="message.type === 'file'">
            <div class="chat-bubble__content generated-file-message">
              <div>{{ message.content }}</div>
              <a class="generated-file-link" :href="message.fileUrl" target="_blank" rel="noopener">
                <span class="generated-file-link__name">{{ message.fileName }}</span>
                <span class="generated-file-link__path">{{ message.filePath }}</span>
              </a>
            </div>
          </template>
          <template v-else>
            <div class="chat-bubble__content">{{ message.content }}</div>
          </template>

          <div v-if="message.role === 'assistant'" class="assistant-actions" aria-label="AI 回复操作">
            <button
              class="assistant-actions__button"
              :class="{ 'assistant-actions__button--active': message.feedback === 'liked' }"
              type="button"
              aria-label="点赞"
              @click="setMessageFeedback(message.id, 'liked')"
            >
              <Fabulous width="14" height="14" />
            </button>
            <button
              class="assistant-actions__button assistant-actions__button--down"
              :class="{ 'assistant-actions__button--active': message.feedback === 'disliked' }"
              type="button"
              aria-label="点踩"
              @click="setMessageFeedback(message.id, 'disliked')"
            >
              <Fabulous width="14" height="14" />
            </button>
            <button
              class="assistant-actions__button"
              type="button"
              aria-label="重试"
              @click="retryAssistantMessage(messageIndex)"
            >
              <Refresh2 width="14" height="14" />
            </button>
            <button
              class="assistant-actions__button"
              type="button"
              aria-label="复制"
              @click="copyAssistantMessage(message)"
            >
              <Share width="14" height="14" />
            </button>
          </div>
        </article>
      </section>
    </template>

    <div
      v-if="!showDesktopGuide && !showExpertCenter && !activeTaskDetail && !isComposerFocused && !showComposerTools"
      class="quick-action-row"
      :class="{ 'quick-action-row--conversation': hasEnteredConversation }"
    >
      <div class="quick-action-row__mode-wrap">
        <button
          class="quick-action-row__mode-trigger"
          type="button"
          :aria-label="`${activeChatWorkModeOption.label}，点击选择模式`"
          @click.stop="openWorkModePopover"
        >
          <span class="quick-action-row__mode-icon">
            <component :is="activeChatWorkModeOption.icon" width="12" height="12" />
          </span>
          <span>{{ activeChatWorkModeOption.label }}</span>
          <ArrowRight class="quick-action-row__mode-arrow" width="10" height="10" />
        </button>

        <div v-if="showWorkModePopover" class="work-mode-popover" role="menu" aria-label="模式选择" @click.stop>
          <button
            v-for="option in chatWorkModeOptions"
            :key="option.key"
            class="work-mode-popover__item"
            :class="{ 'work-mode-popover__item--active': chatWorkMode === option.key }"
            type="button"
            role="menuitemradio"
            :aria-checked="chatWorkMode === option.key"
            @click="selectChatWorkMode(option.key)"
          >
            <component :is="option.icon" width="14" height="14" />
            <span>{{ option.label }}</span>
            <Checked v-if="chatWorkMode === option.key" width="13" height="13" />
          </button>
        </div>
      </div>
      <nut-button
        v-for="action in quickActions"
        :key="action.label"
        class="quick-action-row__chip"
        shape="round"
        plain
        size="mini"
        @click="sendQuickAction(action.label)"
      >
        <span class="quick-action-row__chip-icon" :class="`quick-action-row__chip-icon--${action.tone}`">
          <component :is="action.icon" width="12" height="12" />
        </span>
        {{ action.label }}
      </nut-button>
    </div>

    <section v-if="!showDesktopGuide && !showExpertCenter" class="composer-dock" aria-label="消息输入区">
      <div
        v-if="!showComposerTools"
        class="composer-card nut-theme-card"
      >
        <div class="composer-card__collapsed">
          <div
            class="composer-card__collapsed-input"
            :class="{ 'composer-card__collapsed-input--with-skill': (isTaskWorkMode && (selectedSkill || isScheduleSelected)) || referencedFile }"
          >
            <div v-if="(isTaskWorkMode && (selectedSkill || isScheduleSelected)) || referencedFile" class="composer-card__chip-row composer-card__chip-row--inline">
              <div v-if="isTaskWorkMode && selectedSkill" class="composer-card__mention-chip composer-card__mention-chip--inline">
                <span class="composer-card__mention-chip-label">{{ selectedSkill.label }}</span>
                <button
                  type="button"
                  class="composer-card__mention-chip-close"
                  aria-label="清除技能"
                  @click="clearSelectedSkill"
                >
                  <CircleClose color="#9CA3AF" width="14" height="14" />
                </button>
              </div>
              <div v-if="isTaskWorkMode && isScheduleSelected" class="composer-card__mention-chip composer-card__mention-chip--inline">
                <span class="composer-card__mention-chip-label">定时任务</span>
                <button
                  type="button"
                  class="composer-card__mention-chip-close"
                  aria-label="清除定时任务"
                  @click="clearScheduleTask"
                >
                  <CircleClose color="#9CA3AF" width="14" height="14" />
                </button>
              </div>
              <div v-if="referencedFile" class="composer-card__mention-chip composer-card__mention-chip--inline">
                <span class="composer-card__mention-chip-label">{{ referencedFile.name }}</span>
                <button
                  type="button"
                  class="composer-card__mention-chip-close"
                  aria-label="移除文件"
                  @click="clearReferencedFile"
                >
                  <CircleClose color="#9CA3AF" width="14" height="14" />
                </button>
              </div>
            </div>
            <textarea
              ref="collapsedTextareaRef"
              v-model="draftMessage"
              class="composer-card__collapsed-textarea"
              placeholder=""
              rows="1"
              @focus="handleComposerFocus"
              @blur="handleComposerBlur"
              @input="syncCollapsedTextareaHeight"
              @keydown="handleComposerKeydown"
            />
          </div>
          <div v-if="isListening" class="composer-card__listening-tip" aria-live="polite">
            <span class="composer-card__listening-dot"></span>
            <span>聆听中</span>
          </div>
          <div class="composer-card__collapsed-footer">
            <div class="composer-card__footer-left">
              <button class="composer-card__icon-btn" type="button" aria-label="添加" @click="toggleComposerTools">
                <Plus color="#1F2A37" width="18" height="18" />
              </button>
              <button v-if="isTaskWorkMode" class="composer-card__model-trigger" type="button" aria-label="模型切换" @click="openModelSheet">
                <span class="composer-card__model-mark">Z</span>
                <span>{{ modelOptions.find((model) => model.id === selectedModel)?.label }}</span>
                <span class="composer-card__model-arrow" aria-hidden="true"></span>
              </button>
            </div>
            <div class="composer-card__actions">
              <button
                class="composer-card__primary-action"
                :class="{
                  'composer-card__primary-action--send': showSendAction,
                  'composer-card__primary-action--listening': isListening,
                  'composer-card__primary-action--voice': !showSendAction && !isListening,
                }"
                type="button"
                :aria-label="primaryActionLabel"
                :disabled="!speechSupported && !showSendAction"
                @click="handlePrimaryAction"
              >
                <ArrowUp v-if="showSendAction" color="#fff" width="14" height="14" />
                <span v-else class="composer-card__voice-icon" aria-hidden="true"></span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="showComposerTools" class="composer-tool-panel" aria-label="附件操作">
        <button class="composer-tool-panel__close" type="button" aria-label="收起附件操作" @click="closeComposerTools">
          <Close color="#1F2A37" width="15" height="15" />
        </button>
        <div class="composer-tool-grid">
          <button class="composer-tool-grid__item" type="button">
            <span class="composer-tool-grid__icon composer-tool-grid__icon--camera">
              <Service color="#3B6FF5" width="18" height="18" />
            </span>
            <span>拍照</span>
          </button>
          <button class="composer-tool-grid__item" type="button">
            <span class="composer-tool-grid__icon composer-tool-grid__icon--album">
              <Photograph color="#22C55E" width="18" height="18" />
            </span>
            <span>相册</span>
          </button>
          <button class="composer-tool-grid__item" type="button">
            <span class="composer-tool-grid__icon composer-tool-grid__icon--file">
              <Link color="#ff9f0a" width="18" height="18" />
            </span>
            <span>手机文件</span>
          </button>
        </div>

        <div class="composer-tool-panel__divider"></div>

        <div class="composer-tool-list">
          <button class="composer-tool-list__item" type="button">
            <span class="composer-tool-list__icon composer-tool-list__icon--wechat">
              <Message color="#22C55E" width="18" height="18" />
            </span>
            <span>微信文件</span>
          </button>
          <button v-if="isTaskWorkMode" class="composer-tool-list__item" type="button" @click="openMentionPopup">
            <span class="composer-tool-list__icon composer-tool-list__icon--skill">
              <Category color="#3B6FF5" width="18" height="18" />
            </span>
            <span>添加技能</span>
          </button>
          <button v-if="isTaskWorkMode" class="composer-tool-list__item" type="button" @click="selectScheduleTask">
            <span class="composer-tool-list__icon composer-tool-list__icon--schedule">
              <Clock color="#8B5CF6" width="18" height="18" />
            </span>
            <span>定时任务</span>
          </button>
          <button v-if="isTaskWorkMode" class="composer-tool-list__item" type="button" @click="openExpertCenter">
            <span class="composer-tool-list__icon composer-tool-list__icon--expert">
              <Service color="#ff9f0a" width="18" height="18" />
            </span>
            <span>专家中心</span>
          </button>
        </div>
      </div>
    </section>

    <div v-if="showModelSheet" class="model-sheet" role="dialog" aria-label="模型切换">
      <button class="model-sheet__mask" type="button" aria-label="关闭模型选择" @click="closeModelSheet"></button>
      <div class="model-sheet__panel">
        <div class="model-sheet__handle" aria-hidden="true"></div>
        <div class="model-sheet__title">选择模型</div>
        <button
          v-for="model in modelOptions"
          :key="model.id"
          class="model-sheet__item"
          :class="{ 'model-sheet__item--active': selectedModel === model.id }"
          type="button"
          @click="selectModel(model.id)"
        >
          <span>{{ model.label }}</span>
          <Checked v-if="selectedModel === model.id" color="#3B6FF5" width="16" height="16" />
        </button>
        <button class="model-sheet__cancel" type="button" @click="closeModelSheet">取消</button>
      </div>
    </div>

    <transition name="history-drawer-fade">
      <div v-if="showHistoryDrawer" class="history-drawer-overlay" @click="closeHistoryDrawer">
        <aside class="history-drawer" @click.stop>
          <div class="history-drawer__header">
            <button class="history-drawer__new" type="button" @click="startNewConversation">
              <Plus width="16" height="16" />
              <span>新建对话</span>
            </button>
          </div>

          <div class="history-drawer__section-title">历史对话</div>

          <div class="history-drawer__list">
            <div
              v-for="item in historyItems"
              :key="item.id"
              class="history-drawer__row"
            >
              <div
                v-if="editingHistoryId === item.id"
                class="history-drawer__item history-drawer__item--editing"
              >
                <input
                  v-model="historyRenameDraft"
                  class="history-drawer__rename-input"
                  type="text"
                  :data-history-rename-id="item.id"
                  @click.stop
                  @pointerdown.stop
                  @keyup.enter="confirmHistoryRename(item.id)"
                  @keyup.esc="cancelHistoryRename"
                  @blur="confirmHistoryRename(item.id)"
                />
              </div>
              <button
                v-else
                class="history-drawer__item"
                type="button"
                @click="openHistoryConversation(item)"
                @contextmenu.prevent="openHistoryActions(item.id)"
                @pointerdown="startHistoryLongPress(item.id)"
                @pointerup="clearHistoryLongPressTimer"
                @pointerleave="clearHistoryLongPressTimer"
                @pointercancel="clearHistoryLongPressTimer"
              >
                <Top v-if="item.pinned" class="history-drawer__pin-icon" color="#3B6FF5" width="13" height="13" />
                <div class="history-drawer__item-title">{{ item.title }}</div>
                <span class="history-drawer__item-mode">{{ historyModeLabel(item.mode) }}</span>
              </button>
              <div v-if="activeHistoryActionId === item.id" class="history-drawer__actions" @click.stop>
                <button type="button" @click="togglePinHistoryConversation(item.id)">
                  {{ item.pinned ? '取消置顶' : '置顶' }}
                </button>
                <button type="button" @click="startRenameHistoryConversation(item.id)">重命名</button>
                <button type="button" @click="requestDeleteHistoryConversation(item.id)">删除</button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </transition>

    <transition name="history-confirm-fade">
      <div v-if="pendingDeleteHistoryId" class="history-confirm-overlay" @click="cancelDeleteHistoryConversation">
        <section class="history-confirm" role="dialog" aria-modal="true" @click.stop>
          <div class="history-confirm__title">删除对话</div>
          <p class="history-confirm__body">确认删除“{{ pendingDeleteHistoryTitle }}”吗？删除后无法恢复。</p>
          <div class="history-confirm__actions">
            <button class="history-confirm__cancel" type="button" @click="cancelDeleteHistoryConversation">取消</button>
            <button class="history-confirm__delete" type="button" @click="confirmDeleteHistoryConversation">删除</button>
          </div>
        </section>
      </div>
    </transition>

    <transition name="task-drawer-fade">
      <div v-if="showTaskDrawer" class="task-drawer-overlay" @click="closeTaskDrawer">
        <aside class="task-drawer" @click.stop>
          <div class="task-drawer__header">
            <div class="task-drawer__title">后台任务</div>
            <button type="button" class="task-drawer__close" @click="closeTaskDrawer">
              <Close color="#6B7280" width="14" height="14" />
            </button>
          </div>
          <div class="task-drawer__meta">进行中 {{ processingTaskCount }} 项，共 {{ runningTaskCount }} 项</div>

          <div v-if="tasks.length" class="task-drawer__list">
            <article v-for="task in tasks" :key="task.id" class="task-item">
              <div class="task-item__top">
                <div class="task-item__icon">
                  <Category width="14" height="14" color="#3B6FF5" />
                </div>
                <button type="button" class="task-item__name" @click="openTaskDetail(task.id)">
                  {{ task.name }}
                </button>
                <button type="button" class="task-item__delete" aria-label="删除任务" @click="deleteTask(task.id)">
                  <Close color="#9CA3AF" width="12" height="12" />
                </button>
              </div>
              <div class="task-item__file">
                <span>{{ task.fileName }}</span>
                <a v-if="task.status === 'done'" :href="task.fileUrl" target="_blank" rel="noopener">打开</a>
              </div>
              <div class="task-item__path">{{ task.filePath }}</div>
              <div class="task-item__progress-track">
                <div class="task-item__progress-fill" :style="{ width: `${task.progress}%` }"></div>
              </div>
              <div class="task-item__footer">
                <span>{{ task.progress }}%</span>
                <span>{{ task.status === 'running' ? '处理中' : '已完成' }}</span>
              </div>
            </article>
          </div>
          <div v-else class="task-drawer__empty">暂无后台任务</div>
        </aside>
      </div>
    </transition>

    <button
      v-if="showFloatingTaskButton"
      class="floating-task-button"
      :class="{ 'floating-task-button--left': floatingTaskSide === 'left' }"
      type="button"
      :style="{
        left: `${floatingTaskPosition.x || getFloatingTaskDefaultPosition().x}px`,
        top: `${floatingTaskPosition.y}px`,
      }"
      aria-label="查看进行中的任务"
      @pointerdown="handleFloatingTaskPointerDown"
      @pointermove="handleFloatingTaskPointerMove"
      @pointerup="handleFloatingTaskPointerUp"
      @pointercancel="handleFloatingTaskPointerCancel"
    >
      <Category width="18" height="18" color="#fff" />
      <span>{{ runningTaskCount }}</span>
    </button>

    <nut-popup
      :visible="showMentionPopup"
      position="bottom"
      round
      safe-area-inset-bottom
      teleport-disable
      pop-class="mention-popup"
      @update:visible="showMentionPopup = $event"
    >
      <section class="mention-sheet" aria-label="选择技能">
        <div class="mention-sheet__header">
          <button type="button" class="mention-sheet__close" aria-label="关闭" @click="showMentionPopup = false">
            <Close color="#1F2A37" width="16" height="16" />
          </button>
        </div>

        <div class="mention-sheet__search">
          <input v-model="mentionKeyword" type="text" placeholder="搜索技能" />
        </div>

        <div class="mention-sheet__list">
          <button
            v-for="skill in filteredMentionSkills"
            :key="skill.id"
            type="button"
            class="mention-sheet__item"
            @click="selectSkill(skill)"
          >
            <span class="mention-sheet__item-icon" :class="`mention-sheet__item-icon--${skill.icon}`"></span>
            <span>{{ skill.label }}</span>
          </button>
        </div>
      </section>
    </nut-popup>

    <nut-popup
      :visible="showCloudModal"
      position="bottom"
      round
      safe-area-inset-bottom
      teleport-disable
      :close-on-click-overlay="false"
      pop-class="cloud-popup"
      @update:visible="showCloudModal = $event"
    >
      <section class="cloud-modal" aria-label="云端环境创建步骤">
        <div class="cloud-modal__handle"></div>
        <h2 class="cloud-modal__title">正在构建云端环境</h2>
        <p class="cloud-modal__desc">一键云端部署，无缝接入微信。创建预计耗时 1 分钟。</p>

        <div class="cloud-steps">
          <article v-for="step in steps" :key="step.id" class="cloud-step">
            <div class="cloud-step__line"></div>
            <div
              class="cloud-step__icon"
              :class="{
                'cloud-step__icon--active': step.status === 'active',
                'cloud-step__icon--done': step.status === 'done',
              }"
            >
              <Checked v-if="step.status === 'done'" color="#fff" width="16" height="16" />
            </div>
            <div class="cloud-step__content">
              <div
                class="cloud-step__label"
                :class="{
                  'cloud-step__label--active': step.status === 'active',
                  'cloud-step__label--done': step.status === 'done',
                }"
              >
                {{ step.label }}
              </div>
            </div>
            <div v-if="step.estimate" class="cloud-step__eta">{{ step.estimate }}</div>
          </article>
        </div>

        <nut-button
          class="cloud-modal__enter"
          block
          shape="round"
          :type="canEnterCloud ? 'primary' : 'default'"
          :disabled="!canEnterCloud"
          @click="enterConversation"
        >
          {{ progressText }}
        </nut-button>
      </section>
    </nut-popup>
  </section>
</template>
