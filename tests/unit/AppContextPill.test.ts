import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import AppContextPill from '@/components/app/AppContextPill.vue';

describe('AppContextPill', () => {
  it('renders file icon for file type', () => {
    const wrapper = mount(AppContextPill, {
      props: {
        name: 'test.ts',
        type: 'file',
      },
    });
    
    expect(wrapper.html()).toContain('lucide-file');
  });

  it('renders folder icon for folder type', () => {
    const wrapper = mount(AppContextPill, {
      props: {
        name: 'src',
        type: 'folder',
      },
    });
    
    expect(wrapper.html()).toContain('lucide-folder');
  });

  it('displays the name', () => {
    const wrapper = mount(AppContextPill, {
      props: {
        name: 'test-file.ts',
        type: 'file',
      },
    });
    
    expect(wrapper.text()).toContain('test-file.ts');
  });

  it('emits remove event when button clicked', async () => {
    const wrapper = mount(AppContextPill, {
      props: {
        name: 'test.ts',
        type: 'file',
      },
    });
    
    await wrapper.find('.remove-btn').trigger('click');
    expect(wrapper.emitted('remove')).toBeTruthy();
    expect(wrapper.emitted('remove')?.length).toBe(1);
  });

  it('has remove button with opacity transition', () => {
    const wrapper = mount(AppContextPill, {
      props: {
        name: 'test.ts',
        type: 'file',
      },
    });
    
    const removeBtn = wrapper.find('.remove-btn');
    expect(removeBtn.exists()).toBe(true);
  });
});
