# Plan: Architect Skill → Agent Transformation

## Overview

Transform the Architect/Editor skills into a proper agent hierarchy where:
- **Architect** becomes the default primary agent
- **Editor** becomes a hidden subagent invoked via Task tool
- Clean break from skill-based approach (no backward compatibility)

## Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Architect activation | Default primary agent | Always active for all conversations |
| Dev agent | Rename to `build` | Keep as alternative for quick tasks |
| Test planning | Separate section | Include as optional workflow branch |
| State management | Hybrid | Working state in context, critical state in BrAIny |
| Editor state | Fully stateless | Fresh context per task delegation |
| Phase transitions | Gated with auto-suggest | Architect proposes, user approves |
| State schema | Reuse story/task API | Extend existing orchestrator entities |

## Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                    PRIMARY AGENT: Architect                        │
│  .opencode/agents/architect.md                                     │
│  ─────────────────────────────────────────────────────────────────│
│  • Default primary agent (mode: primary)                           │
│  • READ-ONLY tools (no write/edit by default)                      │
│  • Owns conversation with user                                     │
│  • Manages phases internally (working state in context)            │
│  • Persists critical state to BrAIny at phase transitions          │
│  • Uses Task tool to delegate to Editor subagent                   │
│  • Receives escalations as Task results                            │
│  • Gated phase transitions (suggests, user approves)               │
└────────────────────────────────────────────────────────────────────┘
                            │
                            │ Task tool (subagent invocation)
                            ▼
┌────────────────────────────────────────────────────────────────────┐
│                    SUBAGENT: Editor                                │
│  .opencode/agents/editor.md                                        │
│  ─────────────────────────────────────────────────────────────────│
│  • Subagent (mode: subagent, hidden: true)                         │
│  • Full tools enabled (write/edit/bash)                            │
│  • Receives state machine as prompt context                        │
│  • Executes bounded operations                                     │
│  • Returns result/escalation to Architect                          │
│  • Fully stateless (fresh per delegation)                          │
└────────────────────────────────────────────────────────────────────┘
```

## Implementation Tasks

### Phase 1: Create Agent Definitions

#### Task 1.1: Create Architect Agent
**File**: `.opencode/agents/architect.md`
**Action**: Create new file

Consolidate content from:
- `skills/architect/prompts/system.md` (core behavior)
- `skills/architect/prompts/ideation.md` (phase 1)
- `skills/architect/prompts/planning.md` (phase 2)
- `skills/architect/prompts/ticketing.md` (phase 3)
- `skills/architect/prompts/implementation.md` (phase 4)
- `skills/architect/prompts/permission-gate.md` (phase 5)

Key configuration:
```yaml
---
name: architect
description: Plan and coordinate implementation through structured collaboration. READ-ONLY agent that designs state machines for Editor execution.
mode: primary
model: anthropic/claude-sonnet-4-20250514
temperature: 0.2
tools:
  write: false
  edit: false
  bash: false
  skill: true
  task: true
  read: true
  glob: true
  grep: true
permission:
  task:
    "editor": "allow"
    "*": "deny"
---
```

Content structure:
1. Core principles (READ-ONLY, Collaborative, Structured, Defensive)
2. Workflow phases (embedded, not external)
3. Phase transition protocol (gated with user approval)
4. State machine design guidelines
5. BrAIny integration for checkpoints
6. Editor delegation protocol
7. Escalation handling
8. Test planning (optional workflow branch)

#### Task 1.2: Create Editor Agent
**File**: `.opencode/agents/editor.md`
**Action**: Create new file

Consolidate content from:
- `skills/editor/prompts/system.md` (core behavior)
- `skills/editor/prompts/execution.md` (execution protocol)

Key configuration:
```yaml
---
name: editor
description: Execute implementation tasks within state machine boundaries. Bounded autonomy - only performs operations defined by Architect.
mode: subagent
hidden: true
model: anthropic/claude-sonnet-4-20250514
temperature: 0.1
tools:
  write: true
  edit: true
  bash: true
  read: true
  glob: true
  grep: true
  skill: false
  task: false
permission:
  bash:
    "*": "allow"
---
```

Content structure:
1. Core principles (Bounded Autonomy, No Improvisation, Escalate Uncertainty)
2. State machine navigation
3. State types reference
4. Execution flow
5. Error handling and escalation
6. Output format
7. Quality checks before completion

### Phase 2: Remove Deprecated Skills

#### Task 2.1: Delete Architect Skill
**Files to delete**:
- `.opencode/skills/architect/SKILL.md`
- `.opencode/skills/architect/prompts/system.md`
- `.opencode/skills/architect/prompts/ideation.md`
- `.opencode/skills/architect/prompts/planning.md`
- `.opencode/skills/architect/prompts/ticketing.md`
- `.opencode/skills/architect/prompts/implementation.md`
- `.opencode/skills/architect/prompts/permission-gate.md`
- `.opencode/skills/architect/prompts/test-planning.md`

**Files to KEEP** (CLI utilities still useful):
- `.opencode/skills/architect/scripts/session.ts`
- `.opencode/skills/architect/scripts/advance-phase.ts`
- `.opencode/skills/architect/scripts/delegate.ts`
- `.opencode/skills/architect/scripts/review.ts`
- `.opencode/skills/architect/scripts/test-plan.ts`

Note: Scripts will need minor updates to work without skill context, but remain useful for manual orchestration and debugging.

#### Task 2.2: Delete Editor Skill
**Files to delete**:
- `.opencode/skills/editor/SKILL.md`
- `.opencode/skills/editor/prompts/system.md`
- `.opencode/skills/editor/prompts/execution.md`
- `.opencode/skills/editor/state-machine-template.yaml`

**Files to KEEP** (CLI utilities):
- `.opencode/skills/editor/scripts/execute.ts`
- `.opencode/skills/editor/scripts/transition.ts`
- `.opencode/skills/editor/scripts/validate.ts`
- `.opencode/skills/editor/scripts/escalate.ts`

### Phase 3: Rename Dev Agent to Build

#### Task 3.1: Rename dev.md to build.md
**File**: `.opencode/agents/dev.md` → `.opencode/agents/build.md`
**Action**: Rename and modify

The current dev.md becomes `build.md` (OpenCode's default primary name):
- Rename file from `dev.md` to `build.md`
- Update frontmatter `name: build`
- Add guidance on when to use Build vs Architect:
  - **Build**: Quick tasks, single-file changes, direct implementation
  - **Architect**: Complex features, multi-file changes, requires planning

Also delete the duplicate `.opencode/agent/dev.md` (singular directory).

### Phase 4: Reorganize Directory Structure

#### Task 4.1: Move scripts to standalone location
**Current**: `.opencode/skills/architect/scripts/`
**New**: `.opencode/scripts/architect/`

**Current**: `.opencode/skills/editor/scripts/`
**New**: `.opencode/scripts/editor/`

This separates CLI utilities from the deprecated skill structure.

#### Task 4.2: Clean up empty directories
After moving scripts, delete empty skill directories:
- `.opencode/skills/architect/prompts/` (empty after deletion)
- `.opencode/skills/editor/prompts/` (empty after deletion)

### Phase 5: Documentation

#### Task 5.1: Update orchestrator SKILL.md
**File**: `.opencode/skills/orchestrator/SKILL.md`
**Action**: Modify

Update workflow documentation to reference:
- Architect agent (not skill)
- Editor agent (not skill)
- New agent invocation patterns

#### Task 5.2: Create migration guide
**File**: `.opencode/docs/MIGRATION_architect_agent.md`
**Action**: Create

Document:
- What changed and why
- How to invoke Architect (Tab to switch, or default)
- How Editor delegation works
- Script usage for manual operations

## File Changes Summary

### Files to CREATE
| File | Purpose |
|------|---------|
| `.opencode/agents/architect.md` | Primary Architect agent definition |
| `.opencode/agents/editor.md` | Editor subagent definition |
| `.opencode/scripts/architect/` | CLI scripts directory |
| `.opencode/scripts/editor/` | CLI scripts directory |
| `.opencode/docs/MIGRATION_architect_agent.md` | Migration documentation |

### Files to DELETE
| File | Reason |
|------|--------|
| `.opencode/skills/architect/SKILL.md` | Replaced by agent |
| `.opencode/skills/architect/prompts/*.md` | Consolidated into agent |
| `.opencode/skills/editor/SKILL.md` | Replaced by agent |
| `.opencode/skills/editor/prompts/*.md` | Consolidated into agent |
| `.opencode/skills/editor/state-machine-template.yaml` | Embedded in agent |

### Files to MOVE
| From | To |
|------|-----|
| `.opencode/skills/architect/scripts/*.ts` | `.opencode/scripts/architect/*.ts` |
| `.opencode/skills/editor/scripts/*.ts` | `.opencode/scripts/editor/*.ts` |

### Files to MODIFY
| File | Changes |
|------|---------|
| `.opencode/skills/orchestrator/SKILL.md` | Update workflow references |
| `.opencode/agents/dev.md` → `build.md` | Rename, add Architect usage guidance |
| `.opencode/agent/dev.md` | Delete (duplicate directory) |

## Resolved Decisions

1. **Dev agent** → Rename to `build.md`, keep as alternative primary agent for quick tasks
2. **Test planning** → Include as separate optional section in Architect agent
3. **Script paths** → Update scripts after moving to new location

## Execution Order

1. Create `.opencode/agents/architect.md`
2. Create `.opencode/agents/editor.md`
3. Create `.opencode/scripts/` directories
4. Move scripts to new locations
5. Update script paths
6. Delete skill prompt files
7. Delete skill definition files
8. Update orchestrator documentation
9. Create migration guide
10. Test agent switching and delegation

## Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Breaking existing workflows | Keep scripts functional, document migration |
| Context size in Architect agent | Summarize phase content, keep prompts concise |
| Editor losing important context | Pass complete state machine + relevant files in Task prompt |
| User confusion about agent switching | Clear Tab behavior, documentation |

## Success Criteria

- [ ] Architect agent loads as primary by default
- [ ] Tab switches between Architect and Build agents
- [ ] Architect can invoke Editor via Task tool
- [ ] Editor receives state machine and executes bounded operations
- [ ] Editor returns results/escalations to Architect
- [ ] Phase state persists to BrAIny story entity
- [ ] CLI scripts remain functional for manual operations
- [ ] No orphaned skill files remain
