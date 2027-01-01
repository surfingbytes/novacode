<script setup lang="ts">
/**
 * Setup step 2: connect coding agents (Cursor / Claude login, API keys for Vibe, OpenCode, Codex).
 * Extracted from SetupView.vue; auth state (useAgentAuth) and the key inputs live in the view.
 */

// components
import SetupApiKeyCard from '@/components/setup/SetupApiKeyCard.vue';

// composables
import type {
  AgentAuthAction,
  AgentAuthState,
  ApiKeyAgent,
  AuthAgent
} from '@/composables/useAgentAuth';

// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  status: Record<AuthAgent, AgentAuthState>;
  isBusy: (agent: AuthAgent, action: AgentAuthAction) => boolean;
  cursorAuthMessage: string;
  claudeAuthError: string;
  apiKeyErrors: Record<ApiKeyAgent, string>;
  bClaudeAuthSuccess: boolean;
  bCanProceed: boolean;
}>();

const vibeApiKey = defineModel<string>('vibeApiKey', { required: true });
const openCodeApiKey = defineModel<string>('openCodeApiKey', { required: true });
const codexApiKey = defineModel<string>('codexApiKey', { required: true });

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  (e: 'cursorLogin'): void;
  (e: 'cursorLogout'): void;
  (e: 'claudeLogin'): void;
  (e: 'claudeLogout'): void;
  (e: 'saveApiKey', agent: ApiKeyAgent): void;
  (e: 'clearApiKey', agent: ApiKeyAgent): void;
}>();
</script>

<template>
  <div class="w-full max-w-2xl">
    <div class="text-center mb-10">
      <h1 class="text-3xl font-bold text-text-primary tracking-tight mb-3">
        Connect AI Agents
      </h1>
      <p class="text-text-muted text-base max-w-md mx-auto">
        Connect at least one coding agent. Cursor, Claude, Mistral Vibe, OpenCode, and Codex
        are all supported — you can add more later in Settings.
      </p>
    </div>

    <div class="space-y-4 mb-6">
      <!-- Cursor Card -->
      <div class="bg-fg/[0.02] border border-fg/[0.07] rounded-xl p-5">
        <div class="flex items-start justify-between gap-4 mb-4">
          <div class="min-w-0">
            <p class="font-medium text-text-primary text-sm">Cursor</p>
            <p class="text-xs text-text-muted mt-1">
              Sign in with your Cursor account. A terminal will open for
              <code class="text-[11px]">cursor-agent login</code>.
            </p>
          </div>
          <span
            class="inline-flex items-center text-xs px-2.5 py-1 rounded-full border flex-shrink-0 font-medium"
            :class="status.cursor.authenticated
              ? 'bg-success/10 text-success border-success/20'
              : 'bg-warning/10 text-warning border-warning/20'"
          >
            <span class="w-1.5 h-1.5 rounded-full mr-1.5" :class="status.cursor.authenticated ? 'bg-success' : 'bg-warning'"></span>
            {{ status.cursor.authenticated ? 'Authenticated' : 'Not authenticated' }}
          </span>
        </div>
        <div class="flex items-center gap-3">
          <button
            v-if="!status.cursor.authenticated"
            class="flex items-center gap-2 bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-all"
            :disabled="isBusy('cursor', 'login')"
            @click="emit('cursorLogin')"
          >
            <div v-if="isBusy('cursor', 'login')" class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            Login to Cursor
          </button>
          <button
            v-else
            class="flex items-center gap-2 bg-fg/[0.05] hover:bg-fg/[0.09] disabled:opacity-50 disabled:cursor-not-allowed border border-fg/[0.1] text-text-primary text-sm font-medium px-4 py-2.5 rounded-lg transition-all"
            :disabled="isBusy('cursor', 'logout')"
            @click="emit('cursorLogout')"
          >
            <div v-if="isBusy('cursor', 'logout')" class="w-3.5 h-3.5 border-2 border-fg/30 border-t-fg rounded-full animate-spin"></div>
            Logout
          </button>
          <a
            href="https://cursor.com/dashboard"
            target="_blank"
            rel="noopener noreferrer"
            class="text-xs text-primary hover:text-primary-hover transition-colors"
          >Manage account &rarr;</a>
        </div>
        <p v-if="cursorAuthMessage && !status.cursor.authenticated" class="text-xs text-text-muted mt-2">
          {{ cursorAuthMessage }}
        </p>
      </div>

      <!-- Claude Card -->
      <div class="bg-fg/[0.02] border border-fg/[0.07] rounded-xl p-5">
        <div class="flex items-start justify-between gap-4 mb-4">
          <div class="min-w-0">
            <p class="font-medium text-text-primary text-sm">Claude Code</p>
            <p class="text-xs text-text-muted mt-1">
              Sign in with your Anthropic account. A terminal will open — click the sign-in link, then paste the token shown in your browser.
            </p>
          </div>
          <span
            class="inline-flex items-center text-xs px-2.5 py-1 rounded-full border flex-shrink-0 font-medium"
            :class="status.claude.authenticated
              ? 'bg-success/10 text-success border-success/20'
              : 'bg-warning/10 text-warning border-warning/20'"
          >
            <span class="w-1.5 h-1.5 rounded-full mr-1.5" :class="status.claude.authenticated ? 'bg-success' : 'bg-warning'"></span>
            {{ status.claude.authenticated ? 'Authenticated' : 'Not authenticated' }}
          </span>
        </div>
        <div class="flex items-center gap-3">
          <button
            v-if="!status.claude.authenticated"
            class="flex items-center gap-2 bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-all"
            :disabled="isBusy('claude', 'login')"
            @click="emit('claudeLogin')"
          >
            <div v-if="isBusy('claude', 'login')" class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            Login to Claude
          </button>
          <button
            v-else
            class="flex items-center gap-2 bg-fg/[0.05] hover:bg-fg/[0.09] disabled:opacity-50 disabled:cursor-not-allowed border border-fg/[0.1] text-text-primary text-sm font-medium px-4 py-2.5 rounded-lg transition-all"
            :disabled="isBusy('claude', 'logout')"
            @click="emit('claudeLogout')"
          >
            <div v-if="isBusy('claude', 'logout')" class="w-3.5 h-3.5 border-2 border-fg/30 border-t-fg rounded-full animate-spin"></div>
            Logout
          </button>
          <a
            href="https://claude.ai"
            target="_blank"
            rel="noopener noreferrer"
            class="text-xs text-primary hover:text-primary-hover transition-colors"
          >Manage account &rarr;</a>
        </div>
        <p v-if="bClaudeAuthSuccess" class="text-xs text-success mt-2">
          Claude token saved. You're ready to use Claude Code.
        </p>
        <p v-if="claudeAuthError" class="text-xs text-destructive mt-2">{{ claudeAuthError }}</p>
      </div>

      <!-- Mistral Vibe Card -->
      <SetupApiKeyCard
        v-model:api-key="vibeApiKey"
        title="Mistral Vibe"
        placeholder="Mistral API key"
        manage-url="https://console.mistral.ai/api-keys"
        :error="apiKeyErrors.vibe"
        :b-configured="status.vibe.authenticated"
        :b-saving="isBusy('vibe', 'save')"
        :b-clearing="isBusy('vibe', 'clear')"
        @save="emit('saveApiKey', 'vibe')"
        @clear="emit('clearApiKey', 'vibe')"
      >
        Enter your Mistral API key to use Mistral's coding agent.
      </SetupApiKeyCard>

      <!-- OpenCode Card -->
      <SetupApiKeyCard
        v-model:api-key="openCodeApiKey"
        title="OpenCode"
        placeholder="OpenCode API key"
        :error="apiKeyErrors.opencode"
        :b-configured="status.opencode.authenticated"
        :b-saving="isBusy('opencode', 'save')"
        :b-clearing="isBusy('opencode', 'clear')"
        @save="emit('saveApiKey', 'opencode')"
        @clear="emit('clearApiKey', 'opencode')"
      >
        Optional API key for OpenCode. Add Moonshot/Kimi or custom providers later in
        Settings.
      </SetupApiKeyCard>

      <!-- Codex Card -->
      <SetupApiKeyCard
        v-model:api-key="codexApiKey"
        title="OpenAI Codex"
        placeholder="OpenAI API key"
        manage-url="https://platform.openai.com/api-keys"
        :error="apiKeyErrors.codex"
        :b-configured="status.codex.authenticated"
        :b-saving="isBusy('codex', 'save')"
        :b-clearing="isBusy('codex', 'clear')"
        @save="emit('saveApiKey', 'codex')"
        @clear="emit('clearApiKey', 'codex')"
      >
        API key for Codex ACP. Stored in
        <code class="text-[11px]">~/.codex/auth.json</code>.
      </SetupApiKeyCard>
    </div>

    <p v-if="!bCanProceed" class="text-center text-sm text-text-muted italic">
      Connect at least one agent to continue, or skip for now.
    </p>
  </div>
</template>
