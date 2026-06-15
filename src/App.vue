<script setup lang="ts">
import { CheckNormal, Horizontal, Link, Left, Right } from '@nutui/icons-vue';
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, ref } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import AppShell from '@/components/AppShell.vue';
import BottomNav from '@/components/BottomNav.vue';

type TabKey = 'space' | 'chat' | 'mine';
type StartupStage = 'login' | 'onboarding' | 'home';
type OnboardingStep = 'welcome' | 'identity' | 'interest' | 'finish';
type ChatConnectionMode = 'cloud' | 'desktop';

interface TabItem {
  key: TabKey;
  label: string;
}

interface DesktopConnection {
  id: string;
  name: string;
  status: 'online' | 'offline';
}

interface OnboardingOption {
  key: string;
  label: string;
  icon: string;
}

interface ProfileNavState {
  title: string;
  canBack: boolean;
}

interface ProfilePageExpose extends ComponentPublicInstance {
  handleNavBack: () => void;
}

interface ChatPageExpose extends ComponentPublicInstance {
  handleNavBack: () => void;
  toggleHistoryDrawer: () => void;
  attachReferencedFile: (file: ReferencedFilePayload) => void;
}

interface ReferencedFilePayload {
  name: string;
  path: string;
}

const ChatPage = defineAsyncComponent(() => import('@/pages/ChatPage.vue'));
const ProfilePage = defineAsyncComponent(() => import('@/pages/ProfilePage.vue'));
const SpacePage = defineAsyncComponent(() => import('@/pages/SpacePage.vue'));

const tabs: TabItem[] = [
  { key: 'space', label: '移空间' },
  { key: 'chat', label: '对话' },
  { key: 'mine', label: '我的' },
];

const activeTab = ref<TabKey>('chat');
const isChatInputFocused = ref(false);
const chatNavTitle = ref('福小智');
const chatConnectionMode = ref<ChatConnectionMode>('desktop');
const showConnectionMenu = ref(false);
const selectedDesktopId = ref('desktop-office');
const chatPageRef = ref<ChatPageExpose | null>(null);
const profilePageRef = ref<ProfilePageExpose | null>(null);
const profileNav = ref<ProfileNavState>({
  title: '我的',
  canBack: false,
});
const pendingReferencedFile = ref<ReferencedFilePayload | null>(null);
const startupStage = ref<StartupStage>('login');
const loginPhone = ref('');
const loginCode = ref('');
const loginAgreementAccepted = ref(false);
const onboardingStep = ref<OnboardingStep>('welcome');
const selectedIdentity = ref('');
const selectedInterest = ref('');
const assistantName = ref('');
const showPairingPopup = ref(false);
const pairingLoadingStep = ref(0);
const verificationCountdown = ref(0);
const downloadUrl = 'http://qub.ai.fj.cmcc:48802/fxz-download/';
let pairingLoadingTimer: number | null = null;
let verificationTimer: number | null = null;

const desktopConnections: DesktopConnection[] = [
  { id: 'desktop-office', name: '办公电脑 MacBook Pro', status: 'offline' },
  { id: 'desktop-home', name: '家用电脑 Windows', status: 'online' },
  { id: 'desktop-meeting', name: '会议室电脑', status: 'offline' },
];

const onboardingSteps: OnboardingStep[] = ['welcome', 'identity', 'interest', 'finish'];
const identityOptions: OnboardingOption[] = [
  { key: 'grid-manager', label: '网格经理', icon: 'chart' },
  { key: 'account-manager', label: '客户经理', icon: 'user' },
  { key: 'solution-manager', label: '解方经理', icon: 'layers' },
  { key: 'department-lead', label: '部门主管', icon: 'screen' },
  { key: 'frontline-staff', label: '一线员工', icon: 'pulse' },
  { key: 'delivery-manager', label: '交付经理', icon: 'briefcase' },
  { key: 'project-manager', label: '项目经理', icon: 'database' },
  { key: 'dev-manager', label: '开发经理', icon: 'code' },
  { key: 'business-specialist', label: '业务专员', icon: 'book' },
  { key: 'channel-manager', label: '渠道经理', icon: 'globe' },
];
const interestOptions: OnboardingOption[] = [
  { key: 'ai', label: 'AI 人工智能', icon: 'chip' },
  { key: 'uiux', label: 'UI/UX 设计', icon: 'screen' },
  { key: 'music', label: '音乐创作', icon: 'music' },
  { key: 'travel', label: '旅行探索', icon: 'globe' },
  { key: 'food', label: '美食生活', icon: 'cup' },
  { key: 'fitness', label: '运动健身', icon: 'dumbbell' },
  { key: 'reading', label: '阅读写作', icon: 'book' },
  { key: 'photo', label: '摄影摄像', icon: 'camera' },
  { key: 'game', label: '游戏电竞', icon: 'game' },
  { key: 'movie', label: '电影动漫', icon: 'film' },
  { key: 'tech', label: '前沿科技', icon: 'layers' },
  { key: 'business', label: '创业商业', icon: 'growth' },
];

const currentTab = computed(() => tabs.find((tab) => tab.key === activeTab.value) ?? tabs[0]);
const isSpaceTab = computed(() => activeTab.value === 'space');
const isChatTab = computed(() => activeTab.value === 'chat');
const isMineTab = computed(() => activeTab.value === 'mine');
const showBottomNav = computed(() => {
  if (isChatTab.value && isChatInputFocused.value) {
    return false;
  }

  if (isChatTab.value && chatNavTitle.value === '专家中心') {
    return false;
  }

  if (isMineTab.value && profileNav.value.canBack) {
    return false;
  }

  return true;
});
const navTitle = computed(() => {
  if (isChatTab.value) return chatNavTitle.value;
  if (isMineTab.value) return profileNav.value.title;
  return currentTab.value.label;
});
const selectedDesktop = computed(
  () => desktopConnections.find((device) => device.id === selectedDesktopId.value) ?? desktopConnections[0],
);
const chatConnectionLabel = computed(() =>
  chatConnectionMode.value === 'cloud' ? '云端' : selectedDesktop.value.name,
);
const pairingDetectText = computed(() => `检测中${'.'.repeat(pairingLoadingStep.value + 1)}`);
const onboardingStepIndex = computed(() => onboardingSteps.indexOf(onboardingStep.value));
const selectedIdentityLabel = computed(
  () => identityOptions.find((option) => option.key === selectedIdentity.value)?.label ?? '',
);
const selectedInterestLabel = computed(
  () => interestOptions.find((option) => option.key === selectedInterest.value)?.label ?? '',
);
const canContinueOnboarding = computed(() => {
  if (onboardingStep.value === 'identity') return Boolean(selectedIdentity.value);
  if (onboardingStep.value === 'interest') return Boolean(selectedInterest.value);
  return true;
});

function handleTabChange(nextTab: TabKey) {
  if (!tabs.some((tab) => tab.key === nextTab)) {
    return;
  }

  showConnectionMenu.value = false;
  activeTab.value = nextTab;
}

function updateProfileNav(next: ProfileNavState) {
  profileNav.value = next;
}

function handleProfileBack() {
  profilePageRef.value?.handleNavBack();
}

function handleChatInputFocusChange(focused: boolean) {
  isChatInputFocused.value = focused;
}

function handleChatMenuClick() {
  showConnectionMenu.value = false;
  chatPageRef.value?.toggleHistoryDrawer();
}

function handleChatBack() {
  chatPageRef.value?.handleNavBack();
}

function handleChatTitleChange(title: string) {
  chatNavTitle.value = title || '福小智';
}

function handleChatConnectionChange(nextMode: ChatConnectionMode) {
  chatConnectionMode.value = nextMode;
  showConnectionMenu.value = false;
}

function toggleConnectionMenu() {
  if (chatNavTitle.value === '专家中心') return;
  showConnectionMenu.value = !showConnectionMenu.value;
}

function selectDesktopConnection(deviceId: string) {
  selectedDesktopId.value = deviceId;
  chatConnectionMode.value = 'desktop';
  showConnectionMenu.value = false;
}

function closeConnectionMenu() {
  showConnectionMenu.value = false;
}

async function flushPendingReferencedFile() {
  if (!pendingReferencedFile.value || !chatPageRef.value) return;
  chatPageRef.value.attachReferencedFile(pendingReferencedFile.value);
  pendingReferencedFile.value = null;
}

async function handleQuoteFile(file: ReferencedFilePayload) {
  pendingReferencedFile.value = file;
  activeTab.value = 'chat';
  await nextTick();
  await flushPendingReferencedFile();
}

function handleLogin() {
  startupStage.value = 'home';
  showPairingPopup.value = false;
  clearPairingLoadingTimer();
}

function skipOnboarding() {
  startupStage.value = 'home';
}

function goToOnboardingStep(step: OnboardingStep) {
  onboardingStep.value = step;
}

function goToNextOnboardingStep() {
  if (!canContinueOnboarding.value) return;

  const nextIndex = onboardingStepIndex.value + 1;
  if (nextIndex >= onboardingSteps.length) {
    startupStage.value = 'home';
    return;
  }

  onboardingStep.value = onboardingSteps[nextIndex];
}

function goToPreviousOnboardingStep() {
  const prevIndex = onboardingStepIndex.value - 1;
  if (prevIndex < 0) {
    onboardingStep.value = 'welcome';
    return;
  }

  onboardingStep.value = onboardingSteps[prevIndex];
}

function selectIdentity(identity: string) {
  selectedIdentity.value = identity;
}

function selectInterest(interest: string) {
  selectedInterest.value = interest;
}

function startPairingLoading() {
  clearPairingLoadingTimer();
  pairingLoadingStep.value = 2;
  pairingLoadingTimer = window.setInterval(() => {
    pairingLoadingStep.value = (pairingLoadingStep.value + 1) % 3;
  }, 500);
}

function clearPairingLoadingTimer() {
  if (!pairingLoadingTimer) return;
  window.clearInterval(pairingLoadingTimer);
  pairingLoadingTimer = null;
}

function dismissPairingPopup() {
  showPairingPopup.value = false;
  clearPairingLoadingTimer();
}

function startVerificationCountdown() {
  if (verificationCountdown.value > 0) return;

  verificationCountdown.value = 60;
  clearVerificationTimer();
  verificationTimer = window.setInterval(() => {
    verificationCountdown.value -= 1;

    if (verificationCountdown.value <= 0) {
      clearVerificationTimer();
    }
  }, 1000);
}

function clearVerificationTimer() {
  if (!verificationTimer) return;
  window.clearInterval(verificationTimer);
  verificationTimer = null;
}

async function copyDownloadUrl() {
  try {
    await navigator.clipboard?.writeText(downloadUrl);
  } catch {
    // Clipboard support can vary in embedded webviews; the visible URL remains selectable.
  }
}

onBeforeUnmount(() => {
  clearPairingLoadingTimer();
  clearVerificationTimer();
});
</script>

<template>
  <section v-if="startupStage === 'login'" class="startup-page startup-page--login" aria-label="登录">
    <div class="startup-panel login-panel">
      <header class="login-nav" aria-label="登录页导航">
        <h1>登录</h1>
      </header>

      <div class="login-hero" aria-label="福小智">
        <div class="login-hero__scene" aria-hidden="true">
          <div class="login-cubes">
            <span v-for="cube in 12" :key="cube"></span>
          </div>
          <img class="login-hero__bot" src="/chat-bot.png" alt="" />
        </div>
        <div class="login-slogan">
          <span>有了<strong>福小智</strong></span>
          <span><strong>生活</strong>更省事</span>
        </div>
      </div>

      <label class="login-field">
        <span class="login-field__icon login-field__icon--phone" aria-hidden="true"></span>
        <input v-model="loginPhone" type="tel" inputmode="tel" placeholder="请输入您的移动手机号" />
      </label>

      <label class="login-field">
        <span class="login-field__icon login-field__icon--shield" aria-hidden="true"></span>
        <div class="login-code-row">
          <input v-model="loginCode" type="text" inputmode="numeric" placeholder="请输入验证码" />
          <button
            class="login-code-btn"
            type="button"
            :disabled="verificationCountdown > 0"
            @click="startVerificationCountdown"
          >
            {{ verificationCountdown > 0 ? `${verificationCountdown}s` : '获取验证码' }}
          </button>
        </div>
      </label>

      <label class="login-agreement">
        <input v-model="loginAgreementAccepted" type="checkbox" />
        <span class="login-agreement__box" aria-hidden="true"></span>
        <span class="login-agreement__text">
          我已阅读同意
          <a href="javascript:void(0)">《用户协议》</a>
          及
          <a href="javascript:void(0)">《隐私政策》</a>
          、
          <a href="javascript:void(0)">《服务协议》</a>
          和
          <a href="javascript:void(0)">《AI 服务与算法公示》</a>
        </span>
      </label>

      <button class="login-submit" type="button" @click="handleLogin">登录</button>

      <div class="login-copyright">仅限特定人群登录并进行登录后账号鉴权</div>
    </div>
  </section>

  <section
    v-else-if="startupStage === 'onboarding'"
    class="startup-page onboarding-page"
    :class="`onboarding-page--${onboardingStep}`"
    aria-label="偏好引导"
  >
    <div class="onboarding-decor onboarding-decor--stripe"></div>
    <div class="onboarding-decor onboarding-decor--dots"></div>
    <div class="onboarding-decor onboarding-decor--blur onboarding-decor--blur-left"></div>
    <div class="onboarding-decor onboarding-decor--blur onboarding-decor--blur-right"></div>

    <div class="onboarding-progress" aria-label="引导进度">
      <button
        v-for="step in onboardingSteps"
        :key="step"
        class="onboarding-progress__dot"
        :class="{ 'onboarding-progress__dot--active': step === onboardingStep }"
        type="button"
        :aria-label="`第 ${onboardingSteps.indexOf(step) + 1} 步`"
        @click="goToOnboardingStep(step)"
      ></button>
    </div>

    <button
      v-if="onboardingStep !== 'welcome'"
      class="onboarding-back"
      type="button"
      aria-label="返回上一步"
      @click="goToPreviousOnboardingStep"
    >
      <Left width="22" height="22" color="#153768" />
    </button>

    <template v-if="onboardingStep === 'welcome'">
      <div class="onboarding-hero" aria-hidden="true">
        <div class="onboarding-hero__card">
          <div class="onboarding-hero__circle">
            <div class="onboarding-hero__doc">
              <span></span>
              <span></span>
            </div>
          </div>
          <div class="onboarding-hero__check">
            <CheckNormal width="34" height="34" color="#ffffff" />
          </div>
          <div class="onboarding-hero__orbit onboarding-hero__orbit--one"></div>
          <div class="onboarding-hero__orbit onboarding-hero__orbit--two"></div>
        </div>
      </div>

      <div class="onboarding-copy">
        <h1>欢迎来到福小智</h1>
        <p>选择你的偏好，我们会为你<br />打造专属的内容和体验</p>
      </div>

      <div class="onboarding-actions onboarding-actions--welcome">
        <button class="onboarding-primary" type="button" @click="goToNextOnboardingStep">
          <span>开始选择</span>
          <Right width="16" height="16" color="#ffffff" />
        </button>
        <button class="onboarding-skip" type="button" @click="skipOnboarding">跳过，稍后设置</button>
      </div>
    </template>

    <template v-else-if="onboardingStep === 'identity'">
      <div class="onboarding-copy onboarding-copy--compact">
        <h1>你是谁?</h1>
        <p>选择最符合你身份的标签<br />我们会为你精准匹配合适的助理</p>
      </div>

      <section class="onboarding-select-section" aria-label="身份标签">
        <div class="onboarding-section-title">
          <span>身份标签</span>
        </div>
        <div class="onboarding-option-grid">
          <button
            v-for="option in identityOptions"
            :key="option.key"
            class="onboarding-option"
            :class="{ 'onboarding-option--selected': selectedIdentity === option.key }"
            type="button"
            @click="selectIdentity(option.key)"
          >
            <span class="onboarding-option__icon" :class="`onboarding-icon--${option.icon}`"></span>
            <span>{{ option.label }}</span>
          </button>
        </div>
      </section>

      <button
        class="onboarding-primary onboarding-primary--bottom"
        :disabled="!canContinueOnboarding"
        type="button"
        @click="goToNextOnboardingStep"
      >
        下一步
      </button>
    </template>

    <template v-else-if="onboardingStep === 'interest'">
      <div class="onboarding-copy onboarding-copy--compact">
        <h1>你的兴趣?</h1>
        <p>选择感兴趣的话题<br />我们会按你的兴趣匹配技能</p>
      </div>

      <section class="onboarding-select-section" aria-label="兴趣标签">
        <div class="onboarding-section-title">
          <span>兴趣标签</span>
        </div>
        <div class="onboarding-option-grid">
          <button
            v-for="option in interestOptions"
            :key="option.key"
            class="onboarding-option"
            :class="{ 'onboarding-option--selected': selectedInterest === option.key }"
            type="button"
            @click="selectInterest(option.key)"
          >
            <span class="onboarding-option__icon" :class="`onboarding-icon--${option.icon}`"></span>
            <span>{{ option.label }}</span>
          </button>
        </div>
      </section>

      <button
        class="onboarding-primary onboarding-primary--bottom"
        :disabled="!canContinueOnboarding"
        type="button"
        @click="goToNextOnboardingStep"
      >
        下一步
      </button>
    </template>

    <template v-else>
      <div class="onboarding-complete" aria-hidden="true">
        <div class="onboarding-complete__ribbons">
          <span v-for="piece in 28" :key="piece"></span>
        </div>
        <div class="onboarding-complete__confetti">
          <span v-for="piece in 18" :key="piece"></span>
        </div>
        <div class="onboarding-complete__bot">
          <img src="/chat-bot.png" alt="" />
        </div>
      </div>

      <div class="onboarding-copy onboarding-copy--finish">
        <h1>一切就绪 !</h1>
        <p>你的偏好已记录，开始探索吧</p>
      </div>

      <div class="onboarding-summary">
        <div class="onboarding-summary__group">
          <h2>你的身份</h2>
          <span>
            <span class="onboarding-summary__icon onboarding-icon--user"></span>
            {{ selectedIdentityLabel || '客户经理' }}
          </span>
        </div>
        <div class="onboarding-summary__group">
          <h2>感兴趣的内容</h2>
          <span>
            <span class="onboarding-summary__icon onboarding-icon--briefcase"></span>
            {{ selectedInterestLabel || '旅行探索' }}
          </span>
        </div>
      </div>

      <label class="onboarding-name-field">
        <span>给你的助理取个名字</span>
        <span class="onboarding-name-field__input">
          <span class="onboarding-icon--smile" aria-hidden="true"></span>
          <input v-model="assistantName" maxlength="16" type="text" placeholder="输入你的昵称..." />
        </span>
      </label>

      <button class="onboarding-primary onboarding-primary--bottom" type="button" @click="skipOnboarding">
        <span>激活我的专属助理</span>
        <Right width="18" height="18" color="#ffffff" />
      </button>
    </template>
  </section>

  <AppShell v-else :title="currentTab.label" :hide-bottom-spacing="!showBottomNav">
    <template #nav-left>
      <div v-if="isChatTab" class="shell-nav-left">
        <button
          v-if="chatNavTitle === '专家中心'"
          class="shell-back-btn"
          type="button"
          aria-label="返回"
          @click="handleChatBack"
        >
          <Left width="16" height="16" color="#6B7280" />
        </button>
        <button
          v-else
          class="shell-icon-btn shell-icon-btn--menu"
          type="button"
          aria-label="菜单"
          @click="handleChatMenuClick"
        >
          <Horizontal width="18" height="18" color="#1f3f73" />
        </button>
      </div>
      <button
        v-else-if="isMineTab && profileNav.canBack"
        class="shell-back-btn"
        type="button"
        aria-label="返回"
        @click="handleProfileBack"
      >
        <Left width="16" height="16" color="#6B7280" />
      </button>
    </template>

    <template #nav-title>
      <div v-if="isChatTab" class="shell-title-with-status">
        <span class="shell-title-with-status__text">{{ navTitle }}</span>
        <button
          v-if="chatNavTitle !== '专家中心'"
          class="shell-connection-badge"
          :class="`shell-connection-badge--${chatConnectionMode}`"
          type="button"
          :aria-expanded="showConnectionMenu"
          aria-label="切换连接设备"
          @click.stop="toggleConnectionMenu"
        >
          <span class="shell-connection-badge__dot" aria-hidden="true"></span>
          <span class="shell-connection-badge__label">{{ chatConnectionLabel }}</span>
          <span class="shell-connection-badge__arrow" aria-hidden="true"></span>
        </button>
      </div>
      <template v-else>{{ navTitle }}</template>
    </template>

    <SpacePage v-if="isSpaceTab" />
    <ChatPage
      v-else-if="activeTab === 'chat'"
      ref="chatPageRef"
      @input-focus-change="handleChatInputFocusChange"
      @title-change="handleChatTitleChange"
      @connection-change="handleChatConnectionChange"
      @vue:mounted="flushPendingReferencedFile"
    />
    <ProfilePage
      v-else-if="activeTab === 'mine'"
      ref="profilePageRef"
      @update-nav="updateProfileNav"
      @quote-file="handleQuoteFile"
    />

    <template #bottom>
      <BottomNav
        v-if="showBottomNav"
        :items="tabs"
        :active-key="activeTab"
        @change="handleTabChange"
      />
    </template>

    <button
      v-if="isChatTab && showConnectionMenu"
      class="connection-menu-mask"
      type="button"
      aria-label="关闭连接设备菜单"
      @click="closeConnectionMenu"
    ></button>
    <div v-if="isChatTab && showConnectionMenu" class="connection-menu" role="menu" aria-label="连接设备">
      <button
        type="button"
        class="connection-menu__item connection-menu__item--cloud"
        :class="{ 'connection-menu__item--active': chatConnectionMode === 'cloud' }"
        role="menuitemradio"
        :aria-checked="chatConnectionMode === 'cloud'"
        @click="handleChatConnectionChange('cloud')"
      >
        <span class="connection-menu__main">云端</span>
        <span class="connection-menu__meta">云端环境</span>
        <CheckNormal v-if="chatConnectionMode === 'cloud'" width="14" height="14" color="#3B6FF5" />
      </button>
      <button
        v-for="device in desktopConnections"
        :key="device.id"
        type="button"
        class="connection-menu__item"
        :class="{ 'connection-menu__item--active': chatConnectionMode === 'desktop' && selectedDesktopId === device.id }"
        role="menuitemradio"
        :aria-checked="chatConnectionMode === 'desktop' && selectedDesktopId === device.id"
        @click="selectDesktopConnection(device.id)"
      >
        <span class="connection-menu__main">{{ device.name }}</span>
        <span class="connection-menu__meta">{{ device.status === 'online' ? '在线' : '离线' }}</span>
        <CheckNormal
          v-if="chatConnectionMode === 'desktop' && selectedDesktopId === device.id"
          width="14"
          height="14"
          color="#3B6FF5"
        />
      </button>
    </div>

    <transition name="pairing-popup-slide">
      <div
        v-if="showPairingPopup"
        class="pairing-popup-overlay"
        aria-label="未连接电脑提示"
        @pointerdown.stop
        @mousedown.stop
        @touchstart.stop
        @click.stop
      >
        <section
          class="startup-panel pairing-panel pairing-panel--popup"
          @pointerdown.stop
          @mousedown.stop
          @touchstart.stop
          @click.stop
        >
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
                <button class="pairing-link" type="button" @click="copyDownloadUrl">
                  <span>{{ downloadUrl }}</span>
                  <Link width="15" height="15" color="#3B6FF5" />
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

          <button class="pairing-detect" type="button" disabled>
            {{ pairingDetectText }}
          </button>

          <button class="pairing-skip" type="button" @click.stop="dismissPairingPopup">
            暂不连接，进入首页
          </button>
        </section>
      </div>
    </transition>
  </AppShell>
</template>
