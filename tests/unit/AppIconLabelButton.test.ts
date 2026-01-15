import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import AppIconLabelButton from '@/components/app/AppIconLabelButton.vue';
import { Play } from 'lucide-vue-next';
import colors from '@/components/shared/constants';

describe('AppIconLabelButton', () => {
  it('renders label', () => {
    const wrapper = mount(AppIconLabelButton, {
      props: {
        label: 'Click Me',
      },
    });
    
    expect(wrapper.text()).toContain('Click Me');
  });

  it('renders icon slot', () => {
    const wrapper = mount(AppIconLabelButton, {
      props: {
        label: 'Play',
      },
      slots: {
        icon: Play,
      },
    });
    
    expect(wrapper.html()).toContain('lucide-play');
  });

  it('emits click event', async () => {
    const wrapper = mount(AppIconLabelButton, {
      props: {
        label: 'Click Me',
      },
    });
    
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toBeTruthy();
    expect(wrapper.emitted('click')?.length).toBe(1);
  });

  it('applies primary variant styling', () => {
    const wrapper = mount(AppIconLabelButton, {
      props: {
        label: 'Primary',
        variant: 'primary',
      },
    });
    
    const button = wrapper.find('.icon-label-button');
    const style = button.attributes('style');
    expect(style).toContain(colors.fg1);
    expect(style).toContain(colors.bg0);
  });

  it('applies secondary variant styling (default)', () => {
    const wrapper = mount(AppIconLabelButton, {
      props: {
        label: 'Secondary',
      },
    });
    
    const button = wrapper.find('.icon-label-button');
    const style = button.attributes('style');
    expect(style).toContain(colors.bg1);
    expect(style).toContain(colors.fg3);
  });

  it('applies ghost variant styling', () => {
    const wrapper = mount(AppIconLabelButton, {
      props: {
        label: 'Ghost',
        variant: 'ghost',
      },
    });
    
    const button = wrapper.find('.icon-label-button');
    const style = button.attributes('style');
    expect(style).toContain('transparent');
    expect(style).toContain(colors.red);
  });
});
