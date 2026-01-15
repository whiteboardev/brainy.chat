<script setup lang="ts">
import { DocumentIcon, FolderIcon, XMarkIcon } from '@/components/shared/icons';
import colors from '@/components/shared/constants';
import type { ContextType } from '@/components/shared/types';

interface Props {
  name: string;
  type: ContextType;
}

defineProps<Props>();

const emit = defineEmits<{
  remove: [];
}>();
</script>

<template>
  <div class="context-pill">
    <DocumentIcon v-if="type === 'file'" class="h-3 w-3" :style="{ color: colors.fg4 }" />
    <FolderIcon v-else class="h-3 w-3" :style="{ color: colors.yellow }" />
    <span class="pill-name">{{ name }}</span>
    <button class="remove-btn" @click="emit('remove')">
      <XMarkIcon class="h-3 w-3" />
    </button>
  </div>
</template>

<style scoped>
.context-pill {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  background-color: v-bind('colors.bg1');
  color: v-bind('colors.fg2');
}

.pill-name {
  max-width: 8rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.remove-btn {
  opacity: 0;
  transition: opacity 0.2s;
  color: v-bind('colors.fg4');
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  display: flex;
  align-items: center;
}

.context-pill:hover .remove-btn {
  opacity: 1;
}
</style>
