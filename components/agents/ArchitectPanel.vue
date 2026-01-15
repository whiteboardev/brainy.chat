<script setup lang="ts">
import { ref, computed } from 'vue';
import { CpuChipIcon, PauseIcon, StopIcon, ClockIcon } from '@/components/shared/icons';
import colors from '@/components/shared/constants';
import type { Agent, SubAgent } from '@/components/shared/types';
import SubAgentCard from './SubAgentCard.vue';

interface Props {
  agent: Agent;
  subAgents: SubAgent[];
  elapsedTime?: string;
  cost?: string;
}

const props = withDefaults(defineProps<Props>(), {
  elapsedTime: '0s',
  cost: '$0.00',
});

const emit = defineEmits<{
  pauseAll: [];
  cancelAll: [];
  pauseAgent: [id: string];
  cancelAgent: [id: string];
  retryAgent: [id: string];
}>();

const expandedAgents = ref<Set<string>>(new Set());

const toggleExpand = (id: string) => {
  const next = new Set(expandedAgents.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  expandedAgents.value = next;
};

const runningCount = computed(() => 
  props.subAgents.filter(a => a.status === 'running').length
);

const doneCount = computed(() => 
  props.subAgents.filter(a => a.status === 'done').length
);
</script>

<template>
  <div class="architect-panel">
    <!-- Architect header -->
    <div class="panel-header">
      <div class="header-content">
        <div class="agent-icon">
          <CpuChipIcon class="h-4 w-4" :style="{ color: colors.fg2 }" />
        </div>
        <div class="agent-info">
          <div class="info-title">
            <span class="agent-name">{{ agent.name }}</span>
            <span class="agent-badge">Architect</span>
          </div>
          <div class="agent-task">{{ agent.task }}</div>
        </div>
        <div class="agent-stats">
          <span class="stat-running">{{ runningCount }}</span> running
          <span class="stat-separator">·</span>
          <span class="stat-done">{{ doneCount }}</span> done
        </div>
      </div>
      
      <!-- Global controls -->
      <div class="global-controls">
        <button class="control-btn secondary" @click="emit('pauseAll')">
          <PauseIcon class="h-3 w-3" />
          Pause All
        </button>
        <button class="control-btn ghost" @click="emit('cancelAll')">
          <StopIcon class="h-3 w-3" />
          Cancel All
        </button>
        <div class="time-cost">
          <ClockIcon class="h-3 w-3" />
          <span>{{ elapsedTime }}</span>
          <span class="stat-separator">·</span>
          <span>{{ cost }}</span>
        </div>
      </div>
    </div>
    
    <!-- Sub-agents list -->
    <div class="sub-agents-list">
      <SubAgentCard
        v-for="subAgent in subAgents"
        :key="subAgent.id"
        :agent="subAgent"
        :expanded="expandedAgents.has(subAgent.id)"
        @toggle="toggleExpand(subAgent.id)"
        @pause="emit('pauseAgent', subAgent.id)"
        @cancel="emit('cancelAgent', subAgent.id)"
        @retry="emit('retryAgent', subAgent.id)"
      />
    </div>
  </div>
</template>

<style scoped>
.architect-panel {
  border-radius: 0.5rem;
  overflow: hidden;
  margin: 1rem 0;
  border: 1px solid v-bind('colors.bg2');
}

.panel-header {
  padding: 0.75rem 1rem;
  background-color: v-bind('colors.bg0Soft');
  border-bottom: 1px solid v-bind('colors.bg2');
}

.header-content {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.agent-icon {
  padding: 0.375rem;
  border-radius: 0.25rem;
  background-color: v-bind('colors.bg1');
}

.agent-info {
  flex: 1;
}

.info-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.agent-name {
  font-size: 0.875rem;
  font-weight: 500;
  color: v-bind('colors.fg');
}

.agent-badge {
  font-size: 0.75rem;
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  background-color: v-bind('colors.bg2');
  color: v-bind('colors.fg3');
}

.agent-task {
  font-size: 0.75rem;
  color: v-bind('colors.fg4');
}

.agent-stats {
  font-size: 0.75rem;
  color: v-bind('colors.fg4');
}

.stat-running {
  color: v-bind('colors.fg3');
}

.stat-done {
  color: v-bind('colors.green');
}

.stat-separator {
  margin: 0 0.25rem;
}

.global-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid v-bind('colors.bg2');
}

.control-btn {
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

.control-btn:hover {
  opacity: 0.8;
}

.control-btn.secondary {
  background-color: v-bind('colors.bg1');
  color: v-bind('colors.fg3');
}

.control-btn.ghost {
  background: none;
  color: v-bind('colors.red');
}

.time-cost {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: v-bind('colors.fg4');
}

.sub-agents-list {
  padding: 0.75rem;
  background-color: v-bind('colors.bg0');
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>
