<script setup lang="ts">
import { computed } from 'vue';
import { ChevronDownIcon, ChevronRightIcon, ArrowPathIcon, CheckCircleSolidIcon, ExclamationCircleSolidIcon, PauseIcon, ClockIcon } from '@/components/shared/icons';
import colors from '@/components/shared/constants';
import type { SubAgent } from '@/components/shared/types';
import ProgressStep from './ProgressStep.vue';

interface Props {
  agent: SubAgent;
  expanded?: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  toggle: [];
  pause: [];
  cancel: [];
  retry: [];
}>();

const completedSteps = computed(() => 
  props.agent.steps.filter(s => s.status === 'done').length
);

const totalSteps = computed(() => props.agent.steps.length);

const statusIcon = computed(() => {
  switch (props.agent.status) {
    case 'running':
      return { component: ArrowPathIcon, class: 'animate-spin', color: colors.fg3 };
    case 'done':
      return { component: CheckCircleSolidIcon, class: '', color: colors.green };
    case 'error':
      return { component: ExclamationCircleSolidIcon, class: '', color: colors.red };
    case 'paused':
      return { component: PauseIcon, class: '', color: colors.yellow };
    case 'pending':
      return { component: ClockIcon, class: '', color: colors.fg4 };
  }
});
</script>

<template>
  <div class="sub-agent-card">
    <div class="card-header" @click="emit('toggle')">
      <ChevronDownIcon v-if="expanded" class="h-3.5 w-3.5" :style="{ color: colors.fg4 }" />
      <ChevronRightIcon v-else class="h-3.5 w-3.5" :style="{ color: colors.fg4 }" />
      <span class="agent-name">{{ agent.name }}</span>
      <span class="step-count">{{ completedSteps }}/{{ totalSteps }}</span>
      <component 
        :is="statusIcon.component" 
        class="h-3 w-3"
        :class="statusIcon.class"
        :style="{ color: statusIcon.color }"
      />
    </div>
    
    <div v-if="expanded" class="card-content">
      <div class="steps-list">
        <ProgressStep 
          v-for="(step, i) in agent.steps" 
          :key="i" 
          :step="step"
        />
      </div>
      
      <div 
        v-if="agent.status === 'running' || agent.status === 'paused' || agent.status === 'error'" 
        class="action-buttons"
      >
        <button 
          v-if="agent.status === 'running'"
          class="action-btn secondary"
          @click.stop="emit('pause')"
        >
          Pause
        </button>
        <button 
          v-if="agent.status === 'paused'"
          class="action-btn primary"
          @click.stop="emit('pause')"
        >
          Resume
        </button>
        <button 
          v-if="agent.status === 'error'"
          class="action-btn secondary"
          @click.stop="emit('retry')"
        >
          Retry
        </button>
        <button 
          class="action-btn ghost"
          @click.stop="emit('cancel')"
        >
          Cancel
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sub-agent-card {
  border-radius: 0.5rem;
  overflow: hidden;
  transition: all 0.2s;
  background-color: v-bind('colors.bg0Soft');
  border: 1px solid v-bind('colors.bg2');
}

.card-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  cursor: pointer;
}

.agent-name {
  font-size: 0.875rem;
  color: v-bind('colors.fg1');
}

.step-count {
  margin-left: auto;
  font-size: 0.75rem;
  color: v-bind('colors.fg4');
}

.card-content {
  padding: 0 0.75rem 0.75rem;
  padding-top: 0.25rem;
  border-top: 1px solid v-bind('colors.bg2');
}

.steps-list {
  margin-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.5rem;
  margin-left: 1.25rem;
}

.action-btn {
  font-size: 0.75rem;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  border: none;
  cursor: pointer;
  transition: opacity 0.2s;
}

.action-btn:hover {
  opacity: 0.8;
}

.action-btn.primary {
  background-color: v-bind('colors.fg1');
  color: v-bind('colors.bg0');
}

.action-btn.secondary {
  background-color: v-bind('colors.bg1');
  color: v-bind('colors.fg3');
}

.action-btn.ghost {
  background: none;
  color: v-bind('colors.red');
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.animate-spin {
  animation: spin 1s linear infinite;
}
</style>
