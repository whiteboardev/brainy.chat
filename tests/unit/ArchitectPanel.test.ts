import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import ArchitectPanel from '@/components/agents/ArchitectPanel.vue';
import type { Agent, SubAgent } from '@/components/shared/types';

describe('ArchitectPanel', () => {
  const agent: Agent = {
    name: 'Main Architect',
    task: 'Build Vue components',
  };

  const subAgents: SubAgent[] = [
    {
      id: 'agent-1',
      name: 'Implementation Agent',
      status: 'running',
      steps: [
        { label: 'Step 1', status: 'done' },
        { label: 'Step 2', status: 'running' },
      ],
    },
    {
      id: 'agent-2',
      name: 'Testing Agent',
      status: 'done',
      steps: [
        { label: 'Step 1', status: 'done' },
        { label: 'Step 2', status: 'done' },
      ],
    },
    {
      id: 'agent-3',
      name: 'Review Agent',
      status: 'pending',
      steps: [
        { label: 'Step 1', status: 'pending' },
      ],
    },
  ];

  it('renders agent name and task', () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    expect(wrapper.text()).toContain('Main Architect');
    expect(wrapper.text()).toContain('Build Vue components');
  });

  it('displays architect badge', () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    expect(wrapper.text()).toContain('Architect');
  });

  it('calculates running count correctly', () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    expect(wrapper.text()).toContain('1 running');
  });

  it('calculates done count correctly', () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    expect(wrapper.text()).toContain('1 done');
  });

  it('displays elapsed time', () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
        elapsedTime: '2m 34s',
      },
    });
    
    expect(wrapper.text()).toContain('2m 34s');
  });

  it('displays cost', () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
        cost: '$0.042',
      },
    });
    
    expect(wrapper.text()).toContain('$0.042');
  });

  it('emits pauseAll when pause all button clicked', async () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    const pauseBtn = wrapper.findAll('.control-btn').find(btn => btn.text().includes('Pause All'));
    await pauseBtn?.trigger('click');
    expect(wrapper.emitted('pauseAll')).toBeTruthy();
  });

  it('emits cancelAll when cancel all button clicked', async () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    const cancelBtn = wrapper.findAll('.control-btn').find(btn => btn.text().includes('Cancel All'));
    await cancelBtn?.trigger('click');
    expect(wrapper.emitted('cancelAll')).toBeTruthy();
  });

  it('renders all sub-agents', () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    expect(wrapper.text()).toContain('Implementation Agent');
    expect(wrapper.text()).toContain('Testing Agent');
    expect(wrapper.text()).toContain('Review Agent');
  });

  it('emits pauseAgent with correct id', async () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    // Find the first sub-agent card and trigger its pause event
    const subAgentCards = wrapper.findAllComponents({ name: 'SubAgentCard' });
    await subAgentCards[0].vm.$emit('pause');
    
    expect(wrapper.emitted('pauseAgent')).toBeTruthy();
    expect(wrapper.emitted('pauseAgent')?.[0]).toEqual(['agent-1']);
  });

  it('emits cancelAgent with correct id', async () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    const subAgentCards = wrapper.findAllComponents({ name: 'SubAgentCard' });
    await subAgentCards[0].vm.$emit('cancel');
    
    expect(wrapper.emitted('cancelAgent')).toBeTruthy();
    expect(wrapper.emitted('cancelAgent')?.[0]).toEqual(['agent-1']);
  });

  it('emits retryAgent with correct id', async () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    const subAgentCards = wrapper.findAllComponents({ name: 'SubAgentCard' });
    await subAgentCards[0].vm.$emit('retry');
    
    expect(wrapper.emitted('retryAgent')).toBeTruthy();
    expect(wrapper.emitted('retryAgent')?.[0]).toEqual(['agent-1']);
  });

  it('toggles sub-agent expansion', async () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    const subAgentCards = wrapper.findAllComponents({ name: 'SubAgentCard' });
    
    // Initially not expanded
    expect(subAgentCards[0].props('expanded')).toBe(false);
    
    // Trigger toggle
    await subAgentCards[0].vm.$emit('toggle');
    await wrapper.vm.$nextTick();
    
    // Should be expanded now
    expect(subAgentCards[0].props('expanded')).toBe(true);
  });

  it('renders bot icon', () => {
    const wrapper = mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
      },
    });
    
    expect(wrapper.html()).toContain('lucide-bot');
  });
});
