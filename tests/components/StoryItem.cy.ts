import StoryItem from '@/components/sidebar/StoryItem.vue';
import type { Story } from '@/components/shared/types';

describe('StoryItem Component', () => {
  const baseStory: Story = {
    id: '1',
    title: 'Test Story',
    status: 'running',
    time: '2m ago',
    diff: { add: 10, del: 5 },
  };

  it('renders correctly', () => {
    cy.mount(StoryItem, {
      props: {
        story: baseStory,
      },
    });
    
    cy.contains('Test Story').should('be.visible');
    cy.contains('2m ago').should('be.visible');
    cy.contains('+10').should('be.visible');
    cy.contains('-5').should('be.visible');
  });

  it('shows hover state', () => {
    cy.mount(StoryItem, {
      props: {
        story: baseStory,
      },
    });
    
    cy.get('.story-item').trigger('mouseenter');
    cy.get('.story-item').should('have.css', 'cursor', 'pointer');
  });

  it('handles click interaction', () => {
    const onClickSpy = cy.spy().as('clickSpy');
    
    cy.mount(StoryItem, {
      props: {
        story: baseStory,
        onClick: onClickSpy,
      },
    });
    
    cy.get('.story-item').click();
    cy.get('@clickSpy').should('have.been.calledOnce');
  });

  it('displays active state correctly', () => {
    cy.mount(StoryItem, {
      props: {
        story: baseStory,
        active: true,
      },
    });
    
    cy.get('.story-item').should('have.class', 'active');
  });

  it('shows different status icons', () => {
    const statuses: Array<'running' | 'done' | 'review'> = ['running', 'done', 'review'];
    
    statuses.forEach((status) => {
      cy.mount(StoryItem, {
        props: {
          story: { ...baseStory, status },
        },
      });
      
      cy.get('.status-icon').should('exist');
    });
  });

  it('visual regression test', () => {
    cy.mount(StoryItem, {
      props: {
        story: baseStory,
      },
    });
    
    // Visual snapshot (requires cypress-plugin-snapshots or similar)
    // cy.get('.story-item').matchImageSnapshot('story-item-default');
  });
});
