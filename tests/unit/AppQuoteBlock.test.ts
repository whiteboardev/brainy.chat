import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import AppQuoteBlock from '@/components/app/AppQuoteBlock.vue';

describe('AppQuoteBlock', () => {
  it('renders with slot content', () => {
    const wrapper = mount(AppQuoteBlock, {
      slots: {
        default: 'Test quote content',
      },
    });
    
    expect(wrapper.text()).toContain('Test quote content');
  });

  it('applies correct styles', () => {
    const wrapper = mount(AppQuoteBlock, {
      slots: {
        default: 'Test content',
      },
    });
    
    const element = wrapper.find('.quote-block');
    expect(element.exists()).toBe(true);
  });
});
