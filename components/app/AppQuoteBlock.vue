<script setup lang="ts">
import colors from '@/components/shared/constants';
</script>

<template>
  <div class="quote-block">
    <slot />
  </div>
</template>

<style scoped>
.quote-block {
  padding: 0.5rem 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  margin: 0.5rem 0;
  background-color: v-bind('colors.bg1');
  color: v-bind('colors.fg2');
}
</style>
