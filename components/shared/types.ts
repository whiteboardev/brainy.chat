export type AgentStatus = 'running' | 'done' | 'error' | 'paused' | 'pending';

export type ContextType = 'file' | 'folder';

export interface ProgressStep {
  label: string;
  status: AgentStatus;
  detail?: string;
}

export interface SubAgent {
  id: string;
  name: string;
  status: AgentStatus;
  steps: ProgressStep[];
}

export interface Agent {
  name: string;
  task: string;
}

export interface FileDiff {
  filename: string;
  additions: number;
  deletions: number;
}

export interface StoryDiff {
  add: number;
  del: number;
}

export interface Story {
  id: string;
  title: string;
  status: 'running' | 'done' | 'review';
  time?: string;
  diff?: StoryDiff;
}

export interface SegmentedOption {
  value: string;
  label: string;
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
