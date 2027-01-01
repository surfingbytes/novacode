<script setup lang="ts">
/**
 * Progress stepper of the first-run setup (Profile, AI Agents, Git, Finalize).
 * Extracted from SetupView.vue; the current step lives in the view.
 */

// node_modules
import { computed } from 'vue';

// -------------------------------------------------- Props --------------------------------------------------

const props = defineProps<{
  step: 1 | 2 | 3 | 4;
}>();

// -------------------------------------------------- Computed --------------------------------------------------

const stepStatuses = computed<Record<1 | 2 | 3 | 4, 'complete' | 'active' | 'pending'>>(() => ({
  1: props.step > 1 ? 'complete' : props.step === 1 ? 'active' : 'pending',
  2: props.step > 2 ? 'complete' : props.step === 2 ? 'active' : 'pending',
  3: props.step > 3 ? 'complete' : props.step === 3 ? 'active' : 'pending',
  4: props.step === 4 ? 'active' : 'pending'
}));
</script>

<template>
  <div class="shrink-0 bg-surface border-b border-border px-6 py-6">
    <div class="max-w-2xl mx-auto">
      <div class="relative flex items-center justify-between">
        <!-- Progress line background -->
        <div class="absolute top-5 left-0 w-full h-0.5 bg-border -z-10"></div>
        <!-- Progress line fill -->
        <div
          class="absolute top-5 left-0 h-0.5 bg-primary -z-10 transition-all duration-500"
          :style="{ width: `${((step - 1) / 3) * 100}%` }"
        ></div>

        <!-- Step indicators -->
        <template v-for="(label, i) in ['Profile', 'AI Agents', 'Git', 'Finalize']" :key="i">
          <div class="flex flex-col items-center gap-2">
            <div
              class="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ring-4"
              :class="{
                'bg-success text-on-accent ring-success/20 shadow-lg':
                  stepStatuses[((i + 1) as 1 | 2 | 3 | 4)] === 'complete',
                'bg-primary text-on-accent ring-primary/20 shadow-lg shadow-primary/30':
                  stepStatuses[((i + 1) as 1 | 2 | 3 | 4)] === 'active',
                'bg-surface border-2 border-border text-text-muted ring-transparent':
                  stepStatuses[((i + 1) as 1 | 2 | 3 | 4)] === 'pending'
              }"
            >
              <svg
                v-if="stepStatuses[((i + 1) as 1 | 2 | 3 | 4)] === 'complete'"
                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
                width="18" height="18" aria-hidden="true"
              ><polyline points="20 6 9 17 4 12"/></svg>
              <span v-else>{{ i + 1 }}</span>
            </div>
            <span
              class="text-[11px] font-bold uppercase tracking-wider transition-colors duration-300"
              :class="{
                'text-success': stepStatuses[((i + 1) as 1 | 2 | 3 | 4)] === 'complete',
                'text-primary': stepStatuses[((i + 1) as 1 | 2 | 3 | 4)] === 'active',
                'text-text-muted': stepStatuses[((i + 1) as 1 | 2 | 3 | 4)] === 'pending'
              }"
            >
              {{ label }}
            </span>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
