<script setup lang="ts">
import { CheckCircleSolidIcon, ArrowPathIcon, CircleIcon, ExclamationCircleSolidIcon, PauseIcon } from '@/components/shared/icons';
import { statusConfig } from '@/components/shared/constants';
import type { ProgressStep as ProgressStepType } from '@/components/shared/types';

interface Props {
  step: ProgressStepType;
}

defineProps<Props>();
</script>

<template>
  <div class="progress-step">
    <div class="step-icon">
      <CheckCircleSolidIcon 
        v-if="step.status === 'done'" 
        class="h-3.5 w-3.5" 
        :style="{ color: statusConfig.done.color }"
      />
      <ArrowPathIcon 
        v-else-if="step.status === 'running'" 
        class="h-3.5 w-3.5 animate-spin" 
        :style="{ color: statusConfig.running.color }"
      />
      <CircleIcon 
        v-else-if="step.status === 'pending'" 
        class="h-3.5 w-3.5" 
        :style="{ color: statusConfig.pending.color }"
      />
      <ExclamationCircleSolidIcon 
        v-else-if="step.status === 'error'" 
        class="h-3.5 w-3.5" 
        :style="{ color: statusConfig.error.color }"
      />
      <PauseIcon 
        v-else-if="step.status === 'paused'" 
        class="h-3.5 w-3.5" 
        :style="{ color: statusConfig.paused.color }"
      />
    </div>
    <div class="step-content">
      <div 
        class="step-label"
        :class="{ pending: step.status === 'pending' }"
      >
        {{ step.label }}
      </div>
      <div 
        v-if="step.detail && step.status !== 'pending'" 
        class="step-detail"
      >
        {{ step.detail }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.progress-step {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.125rem 0;
}

.step-icon {
  margin-top: 0.125rem;
  flex-shrink: 0;
}

.step-content {
  flex: 1;
  min-width: 0;
}

.step-label {
  font-size: 0.875rem;
  color: v-bind('statusConfig.running.color');
}

.step-label.pending {
  color: v-bind('statusConfig.pending.color');
}

.step-detail {
  font-size: 0.75rem;
  color: v-bind('statusConfig.pending.color');
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
