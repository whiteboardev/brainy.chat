<script setup lang="ts">
import { computed } from 'vue';
import colors from '@/components/shared/constants';
import type { ButtonVariant } from '@/components/shared/types';

interface Props {
  label: string;
  variant?: ButtonVariant;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'secondary',
});

const emit = defineEmits<{
  click: [];
}>();

const buttonStyles = computed(() => {
  switch (props.variant) {
    case 'primary':
      return {
        backgroundColor: colors.fg1,
        color: colors.bg0,
      };
    case 'ghost':
      return {
        backgroundColor: 'transparent',
        color: colors.red,
      };
    default:
      return {
        backgroundColor: colors.bg1,
        color: colors.fg3,
      };
  }
});
</script>

<template>
  <button 
    class="icon-label-button"
    :style="buttonStyles"
    @click="emit('click')"
  >
    <slot name="icon" />
    {{ label }}
  </button>
</template>

<style scoped>
.icon-label-button {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  border: none;
  cursor: pointer;
  transition: opacity 0.2s;
}

.icon-label-button:hover {
  opacity: 0.8;
}
</style>
