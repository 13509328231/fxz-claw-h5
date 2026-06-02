<script setup lang="ts">
import { CheckNormal, Horizontal, Link, Left } from '@nutui/icons-vue';
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, ref } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import AppShell from '@/components/AppShell.vue';
import BottomNav from '@/components/BottomNav.vue';

type TabKey = 'chat' | 'mine';
type StartupStage = 'login' | 'home';
type ChatConnectionMode = 'cloud' | 'desktop';

interface TabItem {
  key: TabKey;
  label: string;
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

const tabs: TabItem[] = [
  { key: 'chat', label: '对话' },
  { key: 'mine', label: '我的' },
];

const activeTab = ref<TabKey>('chat');
const isChatInputFocused = ref(false);
const chatNavTitle = ref('福小智');
const chatConnectionMode = ref<ChatConnectionMode>('desktop');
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
const showPairingPopup = ref(false);
const pairingLoadingStep = ref(0);
const verificationCountdown = ref(0);
const downloadUrl = 'http://qub.ai.fj.cmcc:48802/fxz-download/';
let pairingLoadingTimer: number | null = null;
let verificationTimer: number | null = null;

const currentTab = computed(() => tabs.find((tab) => tab.key === activeTab.value) ?? tabs[0]);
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
const chatConnectionLabel = computed(() => (chatConnectionMode.value === 'cloud' ? '云端' : '电脑'));
const pairingDetectText = computed(() => `检测中${'.'.repeat(pairingLoadingStep.value + 1)}`);

function handleTabChange(nextTab: TabKey) {
  if (!tabs.some((tab) => tab.key === nextTab)) {
    return;
  }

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
      <div class="login-statusbar" aria-hidden="true">
        <span class="login-statusbar__time">9:41</span>
        <span class="login-statusbar__icons">
          <span class="login-signal">
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </span>
          <span class="login-wifi"></span>
          <span class="login-battery"></span>
        </span>
      </div>

      <h1 class="login-heading">登录</h1>

      <div class="startup-brand" aria-label="福小智">
        <img class="startup-brand__bot" src="/chat-bot.png" alt="" aria-hidden="true" />
        <div class="startup-brand__copy">
          <div class="startup-brand__title">福小智</div>
          <div class="startup-brand__subtitle">欢迎登录使用AI办公助手</div>
        </div>
      </div>

      <label class="login-field">
        <span class="login-field__icon login-field__icon--phone" aria-hidden="true"></span>
        <input v-model="loginPhone" type="tel" inputmode="tel" placeholder="请输入手机号" />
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
        </span>
      </label>

      <button class="login-submit" type="button" @click="handleLogin">登录</button>

      <div class="login-copyright">Copyright©2026-2030&nbsp;&nbsp;福小智&nbsp;&nbsp;版权所有</div>
    </div>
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
        <button v-else class="shell-icon-btn" type="button" aria-label="菜单" @click="handleChatMenuClick">
          <Horizontal width="24" height="24" color="#111827" />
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
        <span
          v-if="chatNavTitle !== '专家中心'"
          class="shell-connection-badge"
          :class="`shell-connection-badge--${chatConnectionMode}`"
        >
          <span class="shell-connection-badge__dot" aria-hidden="true"></span>
          {{ chatConnectionLabel }}
        </span>
      </div>
      <template v-else>{{ navTitle }}</template>
    </template>

    <ChatPage
      v-if="activeTab === 'chat'"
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
