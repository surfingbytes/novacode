<script setup lang="ts">
/**
 * Setup step 4: desktop notifications toggle and closing summary.
 * Extracted from SetupView.vue; permission handling lives in the view.
 */

// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  notificationPermission: NotificationPermission | 'unsupported';
  bNotifications: boolean;
}>();

// -------------------------------------------------- Emits --------------------------------------------------

const emit = defineEmits<{
  (e: 'toggleNotifications'): void;
}>();
</script>

<template>
  <div class="w-full max-w-2xl">
    <div class="text-center mb-10">
      <h1 class="text-3xl font-bold text-text-primary tracking-tight mb-3">
        Almost there!
      </h1>
      <p class="text-text-muted text-base max-w-md mx-auto">
        Your setup is complete. Optionally enable desktop notifications to stay on top of your
        AI's progress.
      </p>
    </div>

    <div class="bg-surface border border-border rounded-xl p-8 mb-6">
      <div class="flex items-start gap-6">
        <div
          class="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center shrink-0"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="28" height="28" class="text-primary" aria-hidden="true"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/></svg>
        </div>
        <div class="flex-1">
          <h2 class="text-base font-bold text-text-primary mb-1">Desktop Notifications</h2>
          <p class="text-sm text-text-muted leading-relaxed mb-5">
            Get notified when sessions complete, agents hit milestones, or tasks need
            attention. Recommended for the best experience.
          </p>

          <div
            class="flex items-center justify-between bg-bg border border-border rounded-lg px-4 py-3.5"
          >
            <div>
              <p class="text-sm font-semibold text-text-primary">Enable Real-Time Alerts</p>
              <p class="text-xs text-text-muted mt-0.5">
                Browser push notifications for critical updates
              </p>
            </div>
            <button
              class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none"
              :class="bNotifications ? 'bg-primary' : 'bg-border'"
              :disabled="notificationPermission === 'denied'"
              :title="
                notificationPermission === 'denied'
                  ? 'Notifications blocked in browser settings'
                  : ''
              "
              aria-label="Enable real-time alerts"
              role="switch"
              :aria-checked="bNotifications"
              @click="emit('toggleNotifications')"
            >
              <span
                class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200"
                :class="bNotifications ? 'translate-x-5' : 'translate-x-0'"
              ></span>
            </button>
          </div>

          <p
            v-if="notificationPermission === 'denied'"
            class="text-xs text-warning mt-3 flex items-center gap-1.5"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            Notifications are blocked. Enable them in your browser settings to use this
            feature.
          </p>
        </div>
      </div>
    </div>

    <!-- Summary -->
    <div class="bg-primary/5 border border-primary/15 rounded-xl px-6 py-4">
      <div class="flex gap-3">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" class="text-primary shrink-0" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        <p class="text-sm text-text-muted leading-relaxed">
          By finishing setup you agree to use this software responsibly. All settings can be
          changed at any time from
          <strong class="text-text-primary">Settings</strong>.
        </p>
      </div>
    </div>
  </div>
</template>
