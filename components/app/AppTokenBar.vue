<script setup lang="ts">
import { computed } from 'vue';
import colors from '@/components/shared/constants';

interface Props {
  used: number;
  total: number;
}

const props = defineProps<Props>();

const percentage = computed(() => (props.used / props.total) * 100);

const barColor = computed(() => {
  if (percentage.value > 95) return colors.red;
  if (percentage.value > 80) return colors.orange;
  return colors.fg4;
});

const displayUsed = computed(() => (props.used / 1000).toFixed(0));
</script>

<template>
  <div class="token-bar">
    <div class="bar-container">
      <div 
        class="bar-fill"
        :style="{ width: `${percentage}%`, backgroundColor: barColor }"
      />
    </div>
    <span class="token-text">{{ displayUsed }}k</span>
  </div>
</template>

<style scoped>
.token-bar {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: v-bind('colors.fg4');
}

.bar-container {
  width: 5rem;
  height: 0.25rem;
  border-radius: 9999px;
  overflow: hidden;
  background-color: v-bind('colors.bg2');
}

.bar-fill {
  height: 100%;
  border-radius: 9999px;
  transition: all 0.3s;
}

.token-text {
  color: v-bind('colors.fg4');
}
</style>
