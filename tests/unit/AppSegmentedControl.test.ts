import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import AppSegmentedControl from '@/components/app/AppSegmentedControl.vue';

describe('AppSegmentedControl', () => {
  const options = [
    { value: 'option1', label: 'Option 1' },
    { value: 'option2', label: 'Option 2' },
    { value: 'option3', label: 'Option 3' },
  ];

  it('renders all options', () => {
    const wrapper = mount(AppSegmentedControl, {
      props: {
        modelValue: 'option1',
        options,
      },
    });
    
    const buttons = wrapper.findAll('.segment-option');
    expect(buttons).toHaveLength(3);
    expect(buttons[0].text()).toBe('Option 1');
    expect(buttons[1].text()).toBe('Option 2');
    expect(buttons[2].text()).toBe('Option 3');
  });

  it('applies active class to selected option', () => {
    const wrapper = mount(AppSegmentedControl, {
      props: {
        modelValue: 'option2',
        options,
      },
    });
    
    const buttons = wrapper.findAll('.segment-option');
    expect(buttons[0].classes()).not.toContain('active');
    expect(buttons[1].classes()).toContain('active');
    expect(buttons[2].classes()).not.toContain('active');
  });

  it('emits update:modelValue when option clicked', async () => {
    const wrapper = mount(AppSegmentedControl, {
      props: {
        modelValue: 'option1',
        options,
      },
    });
    
    const buttons = wrapper.findAll('.segment-option');
    await buttons[2].trigger('click');
    
    expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['option3']);
  });

  it('supports v-model two-way binding', async () => {
    const wrapper = mount(AppSegmentedControl, {
      props: {
        modelValue: 'option1',
        options,
        'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
      },
    });
    
    const buttons = wrapper.findAll('.segment-option');
    await buttons[1].trigger('click');
    
    await wrapper.vm.$nextTick();
    expect(buttons[1].classes()).toContain('active');
  });
});
