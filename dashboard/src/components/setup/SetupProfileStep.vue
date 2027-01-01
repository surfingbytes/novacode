<script setup lang="ts">
/**
 * Setup step 1: admin credentials and interface theme.
 * Extracted from SetupView.vue; validation and account creation live in the view.
 */

// classes
import { themes } from '@/lib/themes';

// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  selectedThemeId: string;
  profileError: string;
  passwordError?: string;
  bPasswordMismatch: boolean;
  bAccountCreated: boolean;
}>();

const username = defineModel<string>('username', { required: true });
const password = defineModel<string>('password', { required: true });
const passwordConfirm = defineModel<string>('passwordConfirm', { required: true });

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  (e: 'submit'): void;
  (e: 'selectTheme', themeId: string): void;
}>();
</script>

<template>
  <div class="w-full max-w-2xl">
    <div class="text-center mb-10">
      <h1 class="text-3xl font-bold text-text-primary tracking-tight mb-3">
        Create your account
      </h1>
      <p class="text-text-muted text-base max-w-md mx-auto">
        Set up your admin credentials and personalize your experience.
      </p>
    </div>

    <div class="space-y-8">
      <!-- Account Fields -->
      <div class="bg-surface border border-border rounded-xl p-6 space-y-5">
        <h3 class="text-sm font-bold text-text-muted uppercase tracking-wider">
          Credentials
        </h3>

        <div class="field" :class="{ 'has-error': profileError }">
          <label class="label">Username</label>
          <div class="input-wrap">
            <span class="icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </span>
            <input
              v-model="username"
              type="text"
              autocomplete="username"
              placeholder="admin"
              :readonly="bAccountCreated"
              @keydown.enter="emit('submit')"
            />
          </div>
          <p v-if="bAccountCreated" class="hint text-success">Account created</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div class="field">
            <label class="label">Password</label>
            <div class="input-wrap">
              <span class="icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
              </span>
              <input
                v-model="password"
                type="password"
                autocomplete="new-password"
                placeholder="••••••••"
                :readonly="bAccountCreated"
              />
            </div>
            <p v-if="passwordError" class="hint is-error">
              {{ passwordError }}
            </p>
          </div>

          <div class="field" :class="{ 'has-error': bPasswordMismatch }">
            <label class="label">Confirm Password</label>
            <div class="input-wrap">
              <span class="icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 018-4.47"/><path d="M17 3l2 2-2 2"/></svg>
              </span>
              <input
                v-model="passwordConfirm"
                type="password"
                autocomplete="new-password"
                placeholder="••••••••"
                :readonly="bAccountCreated"
                @keydown.enter="emit('submit')"
              />
            </div>
            <p v-if="bPasswordMismatch" class="hint is-error">Passwords do not match</p>
          </div>
        </div>

        <p v-if="profileError" class="message is-error" role="alert">{{ profileError }}</p>
      </div>

      <!-- Theme Selection -->
      <div class="space-y-4">
        <h3 class="text-sm font-bold text-text-muted uppercase tracking-wider">
          Interface Theme
        </h3>
        <div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
          <button
            v-for="theme in themes"
            :key="theme.id"
            class="group relative rounded-xl border-2 transition-all duration-200 p-0.5 overflow-hidden focus:outline-none"
            :class="
              selectedThemeId === theme.id
                ? 'border-primary shadow-lg shadow-primary/20'
                : 'border-transparent hover:border-border'
            "
            @click="emit('selectTheme', theme.id)"
          >
            <!-- Color preview swatch -->
            <div
              class="rounded-lg h-12 w-full flex flex-col gap-1 items-stretch p-1.5"
              :style="{ backgroundColor: theme.bg }"
            >
              <div
                class="h-1.5 rounded-full w-3/4"
                :style="{ backgroundColor: theme.primary }"
              ></div>
              <div
                class="h-1 rounded-full w-full opacity-60"
                :style="{ backgroundColor: theme.textMuted }"
              ></div>
              <div
                class="h-1 rounded-full w-2/3 opacity-40"
                :style="{ backgroundColor: theme.textMuted }"
              ></div>
            </div>
            <!-- Check badge -->
            <div
              v-if="selectedThemeId === theme.id"
              class="absolute top-1 right-1 w-4 h-4 bg-primary rounded-full flex items-center justify-center"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="10" height="10" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <!-- Label tooltip -->
            <p class="text-center text-[10px] font-semibold text-text-muted mt-1.5 truncate px-1">
              {{ theme.name }}
            </p>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
