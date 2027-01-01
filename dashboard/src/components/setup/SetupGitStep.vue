<script setup lang="ts">
/**
 * Setup step 3: optional git identity.
 * Extracted from SetupView.vue; saving lives in the view.
 */

// -------------------------------------------------- Props --------------------------------------------------

defineProps<{
  gitError: string;
}>();

const gitName = defineModel<string>('gitName', { required: true });
const gitEmail = defineModel<string>('gitEmail', { required: true });
</script>

<template>
  <div class="w-full max-w-2xl">
    <div class="text-center mb-10">
      <h1 class="text-3xl font-bold text-text-primary tracking-tight mb-3">
        Git Credentials
      </h1>
      <p class="text-text-muted text-base max-w-md mx-auto">
        Configure your identity for version control. These will be used to attribute your
        commits.
      </p>
    </div>

    <div class="bg-surface border border-border rounded-xl p-8">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div class="field">
          <label class="label">Git Username</label>
          <div class="input-wrap">
            <span class="icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </span>
            <input
              v-model="gitName"
              type="text"
              placeholder="e.g. johndoe"
              autocomplete="name"
            />
          </div>
        </div>

        <div class="field">
          <label class="label">Git Email</label>
          <div class="input-wrap">
            <span class="icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
            </span>
            <input
              v-model="gitEmail"
              type="email"
              placeholder="name@example.com"
              autocomplete="email"
            />
          </div>
        </div>
      </div>

      <p v-if="gitError" class="message is-error mt-5">{{ gitError }}</p>
    </div>

    <p class="text-center mt-6 text-sm text-text-muted">
      Both fields are optional — you can configure these later in
      <strong class="text-text-primary">Settings</strong>.
    </p>
  </div>
</template>
