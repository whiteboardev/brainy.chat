<script setup lang="ts">
import { DocumentIcon } from '@/components/shared/icons';
import colors from '@/components/shared/constants';

interface Props {
  filename: string;
  additions: number;
  deletions: number;
}

defineProps<Props>();
</script>

<template>
  <div class="file-diff">
    <DocumentIcon class="h-3.5 w-3.5" :style="{ color: colors.fg4 }" />
    <span class="filename">{{ filename }}</span>
    <span v-if="additions > 0" class="additions">+{{ additions }}</span>
    <span v-if="deletions > 0" class="deletions">-{{ deletions }}</span>
  </div>
</template>

<style scoped>
.file-diff {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.875rem;
  background-color: v-bind('colors.bg1');
}

.filename {
  color: v-bind('colors.fg2');
}

.additions {
  color: v-bind('colors.green');
}

.deletions {
  color: v-bind('colors.red');
}
</style>
