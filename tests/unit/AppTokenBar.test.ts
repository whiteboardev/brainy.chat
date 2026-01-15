import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import AppTokenBar from '@/components/app/AppTokenBar.vue';
import colors from '@/components/shared/constants';

describe('AppTokenBar', () => {
  it('calculates percentage correctly', () => {
    const wrapper = mount(AppTokenBar, {
      props: {
        used: 50000,
        total: 100000,
      },
    });
    
    const barFill = wrapper.find('.bar-fill');
    expect(barFill.attributes('style')).toContain('width: 50%');
  });

  it('shows correct color based on threshold - normal', () => {
    const wrapper = mount(AppTokenBar, {
      props: {
        used: 70000,
        total: 100000,
      },
    });
    
    const barFill = wrapper.find('.bar-fill');
    expect(barFill.attributes('style')).toContain(colors.fg4);
  });

  it('shows correct color based on threshold - warning', () => {
    const wrapper = mount(AppTokenBar, {
      props: {
        used: 85000,
        total: 100000,
      },
    });
    
    const barFill = wrapper.find('.bar-fill');
    expect(barFill.attributes('style')).toContain(colors.orange);
  });

  it('shows correct color based on threshold - critical', () => {
    const wrapper = mount(AppTokenBar, {
      props: {
        used: 96000,
        total: 100000,
      },
    });
    
    const barFill = wrapper.find('.bar-fill');
    expect(barFill.attributes('style')).toContain(colors.red);
  });

  it('displays token count in thousands', () => {
    const wrapper = mount(AppTokenBar, {
      props: {
        used: 45678,
        total: 100000,
      },
    });
    
    expect(wrapper.text()).toContain('46k');
  });
});
