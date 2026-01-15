import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import ProgressStep from '@/components/agents/ProgressStep.vue';
import type { ProgressStep as ProgressStepType } from '@/components/shared/types';

describe('ProgressStep', () => {
  const baseStep: ProgressStepType = {
    label: 'Test Step',
    status: 'running',
  };

  it('renders step label', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: baseStep,
      },
    });
    
    expect(wrapper.text()).toContain('Test Step');
  });

  it('displays done status icon', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { ...baseStep, status: 'done' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-check-circle');
  });

  it('displays running status icon with animation', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { ...baseStep, status: 'running' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-loader-2');
    expect(wrapper.find('.animate-spin').exists()).toBe(true);
  });

  it('displays pending status icon', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { ...baseStep, status: 'pending' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-circle-dot');
  });

  it('displays error status icon', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { ...baseStep, status: 'error' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-alert-circle');
  });

  it('displays paused status icon', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { ...baseStep, status: 'paused' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-pause');
  });

  it('displays detail when provided and not pending', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { 
          ...baseStep, 
          status: 'running',
          detail: 'Processing file.ts',
        },
      },
    });
    
    expect(wrapper.text()).toContain('Processing file.ts');
  });

  it('hides detail when status is pending', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { 
          ...baseStep, 
          status: 'pending',
          detail: 'Should not show',
        },
      },
    });
    
    expect(wrapper.text()).not.toContain('Should not show');
  });

  it('applies pending class to label when status is pending', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { ...baseStep, status: 'pending' },
      },
    });
    
    expect(wrapper.find('.step-label').classes()).toContain('pending');
  });

  it('does not apply pending class when status is not pending', () => {
    const wrapper = mount(ProgressStep, {
      props: {
        step: { ...baseStep, status: 'running' },
      },
    });
    
    expect(wrapper.find('.step-label').classes()).not.toContain('pending');
  });
});
