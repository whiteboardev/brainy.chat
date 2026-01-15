<script setup lang="ts">
import colors from '@/components/shared/constants';
import type { SegmentedOption } from '@/components/shared/types';

interface Props {
  modelValue: string;
  options: SegmentedOption[];
}

defineProps<Props>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>

<template>
  <div class="segmented-control">
    <button
      v-for="option in options"
      :key="option.value"
      class="segment-option"
      :class="{ active: modelValue === option.value }"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.segmented-control {
  display: inline-flex;
  background-color: v-bind('colors.bg1');
  border-radius: 0.375rem;
  padding: 0.125rem;
}

.segment-option {
  padding: 0.25rem 0.75rem;
  font-size: 0.75rem;
  border: none;
  background: none;
  color: v-bind('colors.fg3');
  cursor: pointer;
  border-radius: 0.25rem;
  transition: all 0.2s;
}

.segment-option:hover {
  color: v-bind('colors.fg1');
}

.segment-option.active {
  background-color: v-bind('colors.bg0');
  color: v-bind('colors.fg');
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}
</style>
