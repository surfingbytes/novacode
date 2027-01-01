<script setup lang="ts">
// node_modules
import { ref, computed, onMounted, defineAsyncComponent } from 'vue';
import { useRouter } from 'vue-router';

// components
import BaseModal from '@/components/BaseModal.vue';
import SetupAgentsStep from '@/components/setup/SetupAgentsStep.vue';
import SetupFinalizeStep from '@/components/setup/SetupFinalizeStep.vue';
import SetupGitStep from '@/components/setup/SetupGitStep.vue';
import SetupProfileStep from '@/components/setup/SetupProfileStep.vue';
import SetupStepper from '@/components/setup/SetupStepper.vue';

// composables
import { useAgentAuth, type ApiKeyAgent } from '@/composables/useAgentAuth';

// stores
import { useAuthStore } from '@/stores/auth';

// api
import { authApi, settingsApi } from '@/classes/api';


// classes
import { applyTheme, DEFAULT_THEME_ID, resolveStoredThemeId } from '@/lib/themes';
import { safeGetItem, safeSetItem } from '@/lib/safeLocalStorage';
import { passwordLengthError } from '@/utils/formValidation';
import {
  isNotificationsEnabled,
  setNotificationsEnabled,
  canRequestPermission,
  getPermissionState,
  requestPermission,
  syncPushSubscription
} from '@/lib/notifications';

// -------------------------------------------------- Components --------------------------------------------------
const AppTerminal = defineAsyncComponent(() => import('@/components/AppTerminal.vue'));

// -------------------------------------------------- Store --------------------------------------------------
const router = useRouter();
const auth = useAuthStore();

// -------------------------------------------------- Refs --------------------------------------------------
const step = ref<1 | 2 | 3 | 4>(1);

// Step 1: Profile
const username = ref<string>('');
const password = ref<string>('');
const passwordConfirm = ref<string>('');
const selectedThemeId = ref<string>(
  resolveStoredThemeId(safeGetItem('theme') ?? DEFAULT_THEME_ID)
);
const profileError = ref<string>('');
const bSavingProfile = ref<boolean>(false);
// Set once authApi.setup succeeds so Back -> Next does not try to create the account again
const bAccountCreated = ref<boolean>(false);

// Step 2: AI Agents
const {
  status: agentStatus,
  cursorAuthMessage,
  refreshAll: refreshAuthStatus,
  isBusy,
  startCursorLogin,
  startClaudeLogin,
  submitAuthCode,
  onAuthTokenFound,
  logoutCursor,
  logoutClaude,
  saveApiKey,
  clearApiKey,
  authSessionId,
  authCode,
  authUrl,
  authTerminalRef,
  bClaudeAuthSuccess,
  claudeAuthError,
  openAuthUrl,
  dismissAuthTerminal,
  onAuthSessionEnded
} = useAgentAuth();
const vibeApiKey = ref<string>('');
const vibeKeyError = ref<string>('');
const openCodeApiKey = ref<string>('');
const openCodeKeyError = ref<string>('');
const codexApiKey = ref<string>('');
const codexKeyError = ref<string>('');

// Step 3: Git Credentials
const gitName = ref<string>('');
const gitEmail = ref<string>('');
const bSavingGit = ref<boolean>(false);
const gitError = ref<string>('');

// Step 4: Finalize
const bNotifications = ref<boolean>(isNotificationsEnabled());
const notificationPermission = ref<NotificationPermission | 'unsupported'>(getPermissionState());
const bFinishing = ref<boolean>(false);

// -------------------------------------------------- Computed --------------------------------------------------
const passwordError = computed((): string | undefined => passwordLengthError(password.value));

const canProceedStep1 = computed((): boolean => {
  return (
    username.value.trim().length > 0 &&
    password.value.length > 0 &&
    !passwordError.value &&
    password.value === passwordConfirm.value
  );
});

const passwordMismatch = computed((): boolean => {
  return passwordConfirm.value.length > 0 && password.value !== passwordConfirm.value;
});

const canProceedStep2 = computed(
  (): boolean =>
    Object.values(agentStatus).some((entry) => entry.authenticated)
);

// -------------------------------------------------- Methods --------------------------------------------------
// --- profile ---
const selectTheme = (themeId: string): void => {
  selectedThemeId.value = themeId;
  safeSetItem('theme', themeId);
  applyTheme(themeId);
};

const handleStep1Next = async (): Promise<void> => {
  if (bAccountCreated.value) {
    step.value = 2;
    return;
  }
  if (!canProceedStep1.value || bSavingProfile.value) {
    return;
  }
  profileError.value = '';
  bSavingProfile.value = true;
  try {
    const response = await authApi.setup(username.value.trim(), password.value);
    bAccountCreated.value = true;
    auth.setToken(response.data.token, username.value.trim());
    await refreshAuthStatus();
    step.value = 2;
  } catch (e: unknown) {
    profileError.value =
      (e as { response?: { data?: { error?: string } } })?.response?.data?.error ??
      'Failed to create account. Please try again.';
  } finally {
    bSavingProfile.value = false;
  }
};

// --- API-key agents (Vibe, OpenCode, Codex) ---
const apiKeyInputs = { vibe: vibeApiKey, opencode: openCodeApiKey, codex: codexApiKey };
const apiKeyErrors = { vibe: vibeKeyError, opencode: openCodeKeyError, codex: codexKeyError };

const saveAgentApiKey = async (agent: ApiKeyAgent): Promise<void> => {
  const key = apiKeyInputs[agent].value.trim();
  if (!key || isBusy(agent, 'save')) return;
  apiKeyErrors[agent].value = '';
  const error = await saveApiKey(agent, key);
  if (error) {
    apiKeyErrors[agent].value = error;
    return;
  }
  apiKeyInputs[agent].value = '';
};


// --- git setup ---
const handleStep3Next = async (): Promise<void> => {
  if (!gitName.value.trim() && !gitEmail.value.trim()) {
    step.value = 4;
    return;
  }
  bSavingGit.value = true;
  gitError.value = '';
  try {
    await settingsApi.update({
      gitUserName: gitName.value.trim() || null,
      gitUserEmail: gitEmail.value.trim() || null
    });
    step.value = 4;
  } catch (e: unknown) {
    gitError.value =
      (e as { response?: { data?: { error?: string } } })?.response?.data?.error ??
      'Failed to save git credentials.';
  } finally {
    bSavingGit.value = false;
  }
};

// --- notifications + finalize ---
const toggleNotifications = async (): Promise<void> => {
  if (!canRequestPermission()) {
    return;
  }
  const enabling = !bNotifications.value;
  if (enabling && Notification.permission !== 'granted') {
    const permissionState = await requestPermission();
    notificationPermission.value = permissionState;
    if (permissionState !== 'granted') {
      return;
    }
  }
  bNotifications.value = enabling;
  setNotificationsEnabled(enabling);
  try {
    await syncPushSubscription();
  } catch {
    // Push is optional; the local notification toggle still applies without it.
  }
};

const handleFinish = async (): Promise<void> => {
  bFinishing.value = true;
  await router.push('/');
};

// -------------------------------------------------- Lifecycle --------------------------------------------------
onMounted((): void => {
  void refreshAuthStatus();
});
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col bg-bg">
    <!-- Header -->
    <header class="border-b border-border bg-surface px-6 py-4 shrink-0">
      <div class="max-w-5xl mx-auto flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <img src="/logo.svg" alt="Nova Code" class="w-8 h-8" />
          <span class="font-bold text-lg text-text-primary tracking-tight">Nova Code</span>
        </div>
        <span class="text-xs font-semibold text-text-muted uppercase tracking-widest hidden sm:block"
          >Initial Setup</span
        >
      </div>
    </header>

    <!-- Stepper -->
    <SetupStepper :step="step" />

    <!-- Main Content (scrolls on short viewports / mobile; shell is fixed + overflow-hidden) -->
    <main
      class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-contain px-6 py-10 [-webkit-overflow-scrolling:touch]"
    >
      <Transition name="step" mode="out-in">
        <SetupProfileStep
          v-if="step === 1"
          key="step1"
          v-model:username="username"
          v-model:password="password"
          v-model:password-confirm="passwordConfirm"
          :selected-theme-id="selectedThemeId"
          :profile-error="profileError"
          :password-error="passwordError"
          :b-password-mismatch="passwordMismatch"
          :b-account-created="bAccountCreated"
          @submit="handleStep1Next"
          @select-theme="selectTheme"
        />

        <SetupAgentsStep
          v-else-if="step === 2"
          key="step2"
          v-model:vibe-api-key="vibeApiKey"
          v-model:open-code-api-key="openCodeApiKey"
          v-model:codex-api-key="codexApiKey"
          :status="agentStatus"
          :is-busy="isBusy"
          :cursor-auth-message="cursorAuthMessage"
          :claude-auth-error="claudeAuthError"
          :api-key-errors="{ vibe: vibeKeyError, opencode: openCodeKeyError, codex: codexKeyError }"
          :b-claude-auth-success="bClaudeAuthSuccess"
          :b-can-proceed="canProceedStep2"
          @cursor-login="startCursorLogin"
          @cursor-logout="logoutCursor"
          @claude-login="startClaudeLogin"
          @claude-logout="logoutClaude"
          @save-api-key="saveAgentApiKey"
          @clear-api-key="clearApiKey"
        />

        <SetupGitStep
          v-else-if="step === 3"
          key="step3"
          v-model:git-name="gitName"
          v-model:git-email="gitEmail"
          :git-error="gitError"
        />

        <SetupFinalizeStep
          v-else-if="step === 4"
          key="step4"
          :notification-permission="notificationPermission"
          :b-notifications="bNotifications"
          @toggle-notifications="toggleNotifications"
        />
      </Transition>
    </main>

    <!-- Footer -->
    <footer class="shrink-0 border-t border-border bg-surface px-6 py-5">
      <div class="max-w-2xl mx-auto flex items-center justify-between">
        <!-- Back button -->
        <button
          v-if="step > 1"
          class="button"
          @click="step = ((step - 1) as 1 | 2 | 3 | 4)"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          Back
        </button>
        <div v-else></div>

        <!-- Next / Finish button -->
        <div class="flex items-center gap-4">
          <!-- Skip for step 2 if no agents connected -->
          <button
            v-if="step === 2 && !canProceedStep2"
            class="text-sm text-text-muted hover:text-text-primary transition-colors font-medium"
            @click="step = 3"
          >
            Skip for now
          </button>

          <button
            v-if="step < 4"
            class="button is-primary has-glow"
            :disabled="
              (step === 1 && !canProceedStep1) ||
              (step === 1 && bSavingProfile) ||
              (step === 3 && bSavingGit)
            "
            @click="
              step === 1
                ? handleStep1Next()
                : step === 3
                  ? handleStep3Next()
                  : (step = ((step + 1) as 2 | 3 | 4))
            "
          >
            <div
              v-if="step === 1 && bSavingProfile"
              class="loading-spinner"
            ></div>
            <div
              v-else-if="step === 3 && bSavingGit"
              class="loading-spinner"
            ></div>
            <span v-else>Next Step</span>
            <svg v-if="!(step === 1 && bSavingProfile) && !(step === 3 && bSavingGit)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </button>

          <button
            v-else
            class="button is-primary has-glow"
            :disabled="bFinishing"
            @click="handleFinish"
          >
            <div v-if="bFinishing" class="loading-spinner"></div>
            <template v-else>
              <span>Launch Nova Code</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 00-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 012-3.95A12.88 12.88 0 0122 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 01-4 2z"/></svg>
            </template>
          </button>
        </div>
      </div>
    </footer>

    <!-- Authentication terminal overlay (Claude/Cursor login) -->
    <BaseModal
      :model-value="authSessionId !== null"
      labelledby="setup-auth-terminal-title"
      panel-class="max-w-3xl"
      @update:model-value="(v: boolean) => { if (!v) dismissAuthTerminal(); }"
    >
            <div class="flex shrink-0 items-center justify-between px-4 py-3 border-b border-fg/[0.08]">
              <p id="setup-auth-terminal-title" class="text-sm font-medium text-text-primary">Authentication terminal</p>
              <button
                class="text-sm px-3 py-2 text-text-muted hover:text-text-primary hover:bg-fg/[0.08] rounded-lg transition-all"
                @click="dismissAuthTerminal"
              >
                Dismiss
              </button>
            </div>

            <div class="flex-1 min-h-0 overflow-y-auto p-4">
              <div class="h-96 rounded-lg overflow-hidden bg-black/40">
                <AppTerminal
                  v-if="authSessionId"
                  ref="authTerminalRef"
                  :session-id="authSessionId"
                  :scan-urls="true"
                  class="w-full h-full"
                  @session-ended="onAuthSessionEnded"
                  @url-found="openAuthUrl"
                  @token-found="onAuthTokenFound"
                  @authentication-stored="dismissAuthTerminal"
                />
              </div>
            </div>

            <div class="flex shrink-0 gap-2 p-4 pt-0">
              <div class="flex-1 flex flex-col gap-2">
                <input
                  v-model="authCode"
                  type="text"
                  class="flex-1 min-w-0 bg-fg/[0.05] border border-fg/[0.1] rounded-lg px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
                  placeholder="Paste the code or token from your browser here"
                  @keydown.enter="submitAuthCode"
                />
                <div
                  v-if="authUrl"
                  class="flex items-center justify-between gap-2 text-xs text-text-muted"
                >
                  <span class="truncate">Browser didn't open? Use this button to open your sign-in link.</span>
                  <button
                    class="shrink-0 bg-fg/[0.08] hover:bg-fg/[0.12] text-text-primary text-xs font-medium px-3 py-1.5 rounded-lg border border-fg/[0.15] transition-all"
                    type="button"
                    @click="openAuthUrl(authUrl)"
                  >
                    Open sign-in link
                  </button>
                </div>
              </div>
              <button
                class="shrink-0 bg-primary hover:bg-primary-hover disabled:opacity-40 text-on-accent text-sm px-4 py-2.5 rounded-lg transition-all"
                :disabled="!authCode.trim()"
                @click="submitAuthCode"
              >
                Submit
              </button>
            </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.step-enter-active,
.step-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.step-enter-from {
  opacity: 0;
  transform: translateX(24px);
}
.step-leave-to {
  opacity: 0;
  transform: translateX(-24px);
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
