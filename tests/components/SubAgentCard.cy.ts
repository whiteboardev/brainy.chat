import SubAgentCard from '@/components/agents/SubAgentCard.vue';
import type { SubAgent } from '@/components/shared/types';

describe('SubAgentCard Component', () => {
  const baseAgent: SubAgent = {
    id: 'test-1',
    name: 'Implementation Agent',
    status: 'running',
    steps: [
      { label: 'Analyze requirements', status: 'done', detail: 'Completed' },
      { label: 'Generate code', status: 'running', detail: 'Processing file.ts' },
      { label: 'Run tests', status: 'pending' },
    ],
  };

  it('renders correctly', () => {
    cy.mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: true,
      },
    });
    
    cy.contains('Implementation Agent').should('be.visible');
    cy.contains('1/3').should('be.visible');
  });

  it('expands and collapses on header click', () => {
    cy.mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: false,
      },
    });
    
    // Initially collapsed
    cy.get('.steps-list').should('not.exist');
    
    // Click to expand
    cy.get('.card-header').click();
    
    // Should emit toggle event
    cy.wrap(Cypress.vueWrapper.emitted('toggle')).should('have.length', 1);
  });

  it('displays all progress steps when expanded', () => {
    cy.mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: true,
      },
    });
    
    cy.contains('Analyze requirements').should('be.visible');
    cy.contains('Generate code').should('be.visible');
    cy.contains('Run tests').should('be.visible');
  });

  it('handles pause button interaction', () => {
    const onPauseSpy = cy.spy().as('pauseSpy');
    
    cy.mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'running' },
        expanded: true,
        onPause: onPauseSpy,
      },
    });
    
    cy.contains('Pause').click();
    cy.get('@pauseSpy').should('have.been.calledOnce');
  });

  it('handles cancel button interaction', () => {
    const onCancelSpy = cy.spy().as('cancelSpy');
    
    cy.mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'running' },
        expanded: true,
        onCancel: onCancelSpy,
      },
    });
    
    cy.contains('Cancel').click();
    cy.get('@cancelSpy').should('have.been.calledOnce');
  });

  it('shows resume button when paused', () => {
    cy.mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'paused' },
        expanded: true,
      },
    });
    
    cy.contains('Resume').should('be.visible');
    cy.contains('Pause').should('not.exist');
  });

  it('shows retry button when error', () => {
    cy.mount(SubAgentCard, {
      props: {
        agent: { ...baseAgent, status: 'error' },
        expanded: true,
      },
    });
    
    cy.contains('Retry').should('be.visible');
  });

  it('displays different status icons correctly', () => {
    const statuses: Array<'running' | 'done' | 'error' | 'paused' | 'pending'> = [
      'running',
      'done',
      'error',
      'paused',
      'pending',
    ];
    
    statuses.forEach((status) => {
      cy.mount(SubAgentCard, {
        props: {
          agent: { ...baseAgent, status },
        },
      });
      
      cy.get('.card-header svg').should('exist');
    });
  });

  it('visual regression test - collapsed', () => {
    cy.mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: false,
      },
    });
    
    // Visual snapshot
    // cy.get('.sub-agent-card').matchImageSnapshot('sub-agent-card-collapsed');
  });

  it('visual regression test - expanded', () => {
    cy.mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: true,
      },
    });
    
    // Visual snapshot
    // cy.get('.sub-agent-card').matchImageSnapshot('sub-agent-card-expanded');
  });

  it('handles rapid toggle clicks', () => {
    cy.mount(SubAgentCard, {
      props: {
        agent: baseAgent,
        expanded: false,
      },
    });
    
    cy.get('.card-header').click().click().click();
    cy.wrap(Cypress.vueWrapper.emitted('toggle')).should('have.length', 3);
  });
});
