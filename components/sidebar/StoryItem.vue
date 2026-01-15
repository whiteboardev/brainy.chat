<script setup lang="ts">
import { ArrowPathIcon, CheckCircleSolidIcon, EyeIcon } from '@/components/shared/icons';
import colors from '@/components/shared/constants';
import type { Story } from '@/components/shared/types';

interface Props {
  story: Story;
  active?: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  click: [];
}>();
</script>

<template>
  <div 
    class="story-item"
    :class="{ active }"
    @click="emit('click')"
  >
    <div class="story-header">
      <ArrowPathIcon 
        v-if="story.status === 'running'" 
        class="h-3 w-3 animate-spin status-icon"
      />
      <CheckCircleSolidIcon 
        v-else-if="story.status === 'done'" 
        class="h-3 w-3 status-icon status-done"
      />
      <EyeIcon 
        v-else-if="story.status === 'review'" 
        class="h-3 w-3 status-icon status-review"
      />
      <span class="story-title">{{ story.title }}</span>
    </div>
    <div v-if="story.time || story.diff" class="story-meta">
      <span v-if="story.time" class="meta-time">{{ story.time }}</span>
      <span v-if="story.diff" class="meta-diff">
        <span class="diff-add">+{{ story.diff.add }}</span>
        <span class="diff-del">-{{ story.diff.del }}</span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.story-item {
  padding: 0.5rem 0.75rem;
  cursor: pointer;
  transition: background-color 0.2s;
}

.story-item.active {
  background-color: v-bind('colors.bg1');
}

.story-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.status-icon {
  color: v-bind('colors.fg4');
  flex-shrink: 0;
}

.status-done {
  color: v-bind('colors.green');
}

.status-review {
  color: v-bind('colors.yellow');
}

.story-title {
  font-size: 0.875rem;
  color: v-bind('colors.fg1');
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.story-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.125rem;
  margin-left: 1.25rem;
}

.meta-time {
  font-size: 0.75rem;
  color: v-bind('colors.fg4');
}

.meta-diff {
  font-size: 0.75rem;
}

.diff-add {
  color: v-bind('colors.green');
}

.diff-del {
  color: v-bind('colors.red');
  margin-left: 0.25rem;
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
