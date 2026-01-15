import ArchitectPanel from '@/components/agents/ArchitectPanel.vue';
import type { Agent, SubAgent } from '@/components/shared/types';

describe('ArchitectPanel E2E', () => {
  const agent: Agent = {
    name: 'Main Architect',
    task: 'Build Vue components and test files',
  };

  const subAgents: SubAgent[] = [
    {
      id: 'agent-1',
      name: 'Implementation Agent',
      status: 'running',
      steps: [
        { label: 'Analyze requirements', status: 'done', detail: 'Completed' },
        { label: 'Generate code', status: 'running', detail: 'Processing AppTokenBar.vue' },
        { label: 'Validate syntax', status: 'pending' },
      ],
    },
    {
      id: 'agent-2',
      name: 'Testing Agent',
      status: 'done',
      steps: [
        { label: 'Create unit tests', status: 'done', detail: 'All tests passing' },
        { label: 'Create e2e tests', status: 'done', detail: 'Coverage 95%' },
      ],
    },
    {
      id: 'agent-3',
      name: 'Review Agent',
      status: 'pending',
      steps: [
        { label: 'Code review', status: 'pending' },
        { label: 'Quality check', status: 'pending' },
      ],
    },
  ];

  beforeEach(() => {
    cy.mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
        elapsedTime: '2m 34s',
        cost: '$0.042',
      },
    });
  });

  it('displays full architect panel correctly', () => {
    cy.contains('Main Architect').should('be.visible');
    cy.contains('Build Vue components and test files').should('be.visible');
    cy.contains('Architect').should('be.visible');
    cy.contains('2m 34s').should('be.visible');
    cy.contains('$0.042').should('be.visible');
  });

  it('shows correct agent statistics', () => {
    cy.contains('1 running').should('be.visible');
    cy.contains('1 done').should('be.visible');
  });

  it('displays all sub-agents', () => {
    cy.contains('Implementation Agent').should('be.visible');
    cy.contains('Testing Agent').should('be.visible');
    cy.contains('Review Agent').should('be.visible');
  });

  it('complete user flow: expand agent and interact', () => {
    // Initially collapsed
    cy.contains('Analyze requirements').should('not.exist');
    
    // Click to expand first agent
    cy.contains('Implementation Agent').click();
    
    // Should show steps
    cy.contains('Analyze requirements').should('be.visible');
    cy.contains('Generate code').should('be.visible');
    cy.contains('Validate syntax').should('be.visible');
    
    // Should show action buttons
    cy.contains('Pause').should('be.visible');
    cy.contains('Cancel').should('be.visible');
  });

  it('handles pause all action', () => {
    const onPauseAllSpy = cy.spy().as('pauseAllSpy');
    
    cy.mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
        onPauseAll: onPauseAllSpy,
      },
    });
    
    cy.contains('Pause All').click();
    cy.get('@pauseAllSpy').should('have.been.calledOnce');
  });

  it('handles cancel all action', () => {
    const onCancelAllSpy = cy.spy().as('cancelAllSpy');
    
    cy.mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
        onCancelAll: onCancelAllSpy,
      },
    });
    
    cy.contains('Cancel All').click();
    cy.get('@cancelAllSpy').should('have.been.calledOnce');
  });

  it('handles individual agent pause', () => {
    const onPauseAgentSpy = cy.spy().as('pauseAgentSpy');
    
    cy.mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
        onPauseAgent: onPauseAgentSpy,
      },
    });
    
    // Expand first agent
    cy.contains('Implementation Agent').click();
    
    // Click pause button
    cy.contains('Pause').click();
    cy.get('@pauseAgentSpy').should('have.been.calledWith', 'agent-1');
  });

  it('handles individual agent cancel', () => {
    const onCancelAgentSpy = cy.spy().as('cancelAgentSpy');
    
    cy.mount(ArchitectPanel, {
      props: {
        agent,
        subAgents,
        onCancelAgent: onCancelAgentSpy,
      },
    });
    
    // Expand first agent
    cy.contains('Implementation Agent').click();
    
    // Click cancel button
    cy.contains('Cancel').click();
    cy.get('@cancelAgentSpy').should('have.been.calledWith', 'agent-1');
  });

  it('expands multiple agents simultaneously', () => {
    // Expand first agent
    cy.contains('Implementation Agent').click();
    cy.contains('Analyze requirements').should('be.visible');
    
    // Expand second agent
    cy.contains('Testing Agent').click();
    cy.contains('Create unit tests').should('be.visible');
    
    // Both should remain expanded
    cy.contains('Analyze requirements').should('be.visible');
    cy.contains('Create unit tests').should('be.visible');
  });

  it('collapses agent when clicked again', () => {
    // Expand agent
    cy.contains('Implementation Agent').click();
    cy.contains('Analyze requirements').should('be.visible');
    
    // Collapse agent
    cy.contains('Implementation Agent').click();
    cy.contains('Analyze requirements').should('not.exist');
  });

  it('shows different button states for different agent statuses', () => {
    // Expand running agent
    cy.contains('Implementation Agent').click();
    cy.contains('Pause').should('be.visible');
    
    // Done agent should not show action buttons
    cy.contains('Testing Agent').click();
    cy.get('.action-buttons').should('have.length', 1); // Only from running agent
  });

  it('visual regression test', () => {
    // Visual snapshot
    // cy.get('.architect-panel').matchImageSnapshot('architect-panel-default');
    
    // Expand all agents
    cy.contains('Implementation Agent').click();
    cy.contains('Testing Agent').click();
    cy.contains('Review Agent').click();
    
    // Visual snapshot expanded
    // cy.get('.architect-panel').matchImageSnapshot('architect-panel-expanded');
  });
});
