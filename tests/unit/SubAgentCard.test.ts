import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import SubAgentCard from '@/components/agents/SubAgentCard.vue';
import type { SubAgent } from '@/components/shared/types';

describe('SubAgentCard', () => {
  const baseAgent: SubAgent = {
    id: 'test-1',
    name: 'Test Agent',
    status: 'running',
    steps: [
      { label: 'Step 1', status: 'done' },
      { label: 'Step 2', status: 'running' },
      { label: 'Step 3', status: 'pending' },
    ],
  };

  it('renders agent name', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: baseAgent,
      },
    });
    
    expect(wrapper.text()).toContain('Test Agent');
  });

  it('displays step count correctly', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: baseAgent,
      },
    });
    
    expect(wrapper.text()).toContain('1/3');
  });

  it('emits toggle event when header clicked', async () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: baseAgent,
      },
    });
    
    await wrapper.find('.card-header').trigger('click');
    expect(wrapper.emitted('toggle')).toBeTruthy();
  });

  it('shows chevron down when expanded', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: true,
      },
    });
    
    expect(wrapper.html()).toContain('lucide-chevron-down');
  });

  it('shows chevron right when collapsed', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: false,
      },
    });
    
    expect(wrapper.html()).toContain('lucide-chevron-right');
  });

  it('displays progress steps when expanded', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: true,
      },
    });
    
    expect(wrapper.text()).toContain('Step 1');
    expect(wrapper.text()).toContain('Step 2');
    expect(wrapper.text()).toContain('Step 3');
  });

  it('hides progress steps when collapsed', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: false,
      },
    });
    
    expect(wrapper.find('.steps-list').exists()).toBe(false);
  });

  it('shows pause button when status is running', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'running' },
        expanded: true,
      },
    });
    
    const pauseBtn = wrapper.findAll('.action-btn').find(btn => btn.text() === 'Pause');
    expect(pauseBtn).toBeDefined();
  });

  it('shows resume button when status is paused', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'paused' },
        expanded: true,
      },
    });
    
    const resumeBtn = wrapper.findAll('.action-btn').find(btn => btn.text() === 'Resume');
    expect(resumeBtn).toBeDefined();
  });

  it('shows retry button when status is error', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'error' },
        expanded: true,
      },
    });
    
    const retryBtn = wrapper.findAll('.action-btn').find(btn => btn.text() === 'Retry');
    expect(retryBtn).toBeDefined();
  });

  it('always shows cancel button when expanded and active', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'running' },
        expanded: true,
      },
    });
    
    const cancelBtn = wrapper.findAll('.action-btn').find(btn => btn.text() === 'Cancel');
    expect(cancelBtn).toBeDefined();
  });

  it('emits pause event when pause button clicked', async () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'running' },
        expanded: true,
      },
    });
    
    const pauseBtn = wrapper.findAll('.action-btn').find(btn => btn.text() === 'Pause');
    await pauseBtn?.trigger('click');
    expect(wrapper.emitted('pause')).toBeTruthy();
  });

  it('emits cancel event when cancel button clicked', async () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'running' },
        expanded: true,
      },
    });
    
    const cancelBtn = wrapper.findAll('.action-btn').find(btn => btn.text() === 'Cancel');
    await cancelBtn?.trigger('click');
    expect(wrapper.emitted('cancel')).toBeTruthy();
  });

  it('emits retry event when retry button clicked', async () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'error' },
        expanded: true,
      },
    });
    
    const retryBtn = wrapper.findAll('.action-btn').find(btn => btn.text() === 'Retry');
    await retryBtn?.trigger('click');
    expect(wrapper.emitted('retry')).toBeTruthy();
  });

  it('displays correct status icon for running', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'running' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-loader-2');
  });

  it('displays correct status icon for done', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'done' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-check-circle');
  });

  it('displays correct status icon for error', () => {
    const wrapper = mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'error' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-alert-circle');
  });
});
