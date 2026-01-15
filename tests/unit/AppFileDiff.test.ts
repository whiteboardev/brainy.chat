import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import AppFileDiff from '@/components/app/AppFileDiff.vue';

describe('AppFileDiff', () => {
  it('displays filename', () => {
    const wrapper = mount(AppFileDiff, {
      props: {
        filename: 'test.ts',
        additions: 10,
        deletions: 5,
      },
    });
    
    expect(wrapper.text()).toContain('test.ts');
  });

  it('shows additions in green', () => {
    const wrapper = mount(AppFileDiff, {
      props: {
        filename: 'test.ts',
        additions: 10,
        deletions: 0,
      },
    });
    
    const additions = wrapper.find('.additions');
    expect(additions.exists()).toBe(true);
    expect(additions.text()).toBe('+10');
  });

  it('shows deletions in red', () => {
    const wrapper = mount(AppFileDiff, {
      props: {
        filename: 'test.ts',
        additions: 0,
        deletions: 5,
      },
    });
    
    const deletions = wrapper.find('.deletions');
    expect(deletions.exists()).toBe(true);
    expect(deletions.text()).toBe('-5');
  });

  it('hides additions when zero', () => {
    const wrapper = mount(AppFileDiff, {
      props: {
        filename: 'test.ts',
        additions: 0,
        deletions: 5,
      },
    });
    
    expect(wrapper.find('.additions').exists()).toBe(false);
  });

  it('hides deletions when zero', () => {
    const wrapper = mount(AppFileDiff, {
      props: {
        filename: 'test.ts',
        additions: 10,
        deletions: 0,
      },
    });
    
    expect(wrapper.find('.deletions').exists()).toBe(false);
  });

  it('renders file icon', () => {
    const wrapper = mount(AppFileDiff, {
      props: {
        filename: 'test.ts',
        additions: 10,
        deletions: 5,
      },
    });
    
    expect(wrapper.html()).toContain('lucide-file');
  });
});
