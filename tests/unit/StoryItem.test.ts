import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import StoryItem from '@/components/sidebar/StoryItem.vue';
import type { Story } from '@/components/shared/types';

describe('StoryItem', () => {
  const baseStory: Story = {
    id: '1',
    title: 'Test Story',
    status: 'running',
  };

  it('renders story title', () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: baseStory,
      },
    });
    
    expect(wrapper.text()).toContain('Test Story');
  });

  it('displays running status icon', () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: { ...baseStory, status: 'running' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-loader-2');
    expect(wrapper.find('.animate-spin').exists()).toBe(true);
  });

  it('displays done status icon', () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: { ...baseStory, status: 'done' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-check-circle');
    expect(wrapper.find('.status-done').exists()).toBe(true);
  });

  it('displays review status icon', () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: { ...baseStory, status: 'review' },
      },
    });
    
    expect(wrapper.html()).toContain('lucide-eye');
    expect(wrapper.find('.status-review').exists()).toBe(true);
  });

  it('displays time when provided', () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: { ...baseStory, time: '2m ago' },
      },
    });
    
    expect(wrapper.text()).toContain('2m ago');
  });

  it('displays diff when provided', () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: { 
          ...baseStory, 
          diff: { add: 10, del: 5 },
        },
      },
    });
    
    expect(wrapper.text()).toContain('+10');
    expect(wrapper.text()).toContain('-5');
  });

  it('emits click event', async () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: baseStory,
      },
    });
    
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toBeTruthy();
    expect(wrapper.emitted('click')?.length).toBe(1);
  });

  it('applies active class when active prop is true', () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: baseStory,
        active: true,
      },
    });
    
    expect(wrapper.find('.story-item').classes()).toContain('active');
  });

  it('does not apply active class when active prop is false', () => {
    const wrapper = mount(StoryItem, {
      props: {
        story: baseStory,
        active: false,
      },
    });
    
    expect(wrapper.find('.story-item').classes()).not.toContain('active');
  });
});
