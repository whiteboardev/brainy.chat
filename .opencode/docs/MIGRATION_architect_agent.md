# Migration Guide: Architect Skill to Agent

This document describes the transformation of the Architect/Editor system from skills to agents.

## What Changed

| Before | After |
|--------|-------|
| Architect skill (`.opencode/skills/architect/`) | Architect primary agent (`.opencode/agents/architect.md`) |
| Editor skill (`.opencode/skills/editor/`) | Editor subagent (`.opencode/agents/editor.md`) |
| `dev.md` primary agent | `build.md` primary agent |
| Scripts in skill directories | Scripts at `.opencode/scripts/` |

### File Structure Changes

```
Before:
.opencode/
├── skills/
│   ├── architect/
│   │   ├── SKILL.md
│   │   ├── prompts/*.md
│   │   └── scripts/*.ts
│   └── editor/
│       ├── SKILL.md
│       ├── prompts/*.md
│       └── scripts/*.ts
└── agents/
    └── dev.md

After:
.opencode/
├── agents/
│   ├── architect.md      # Primary agent (READ-ONLY)
│   ├── editor.md         # Hidden subagent
│   └── build.md          # Alternative primary (renamed from dev.md)
├── scripts/
│   ├── architect/        # CLI utilities
│   │   ├── session.ts
│   │   ├── advance-phase.ts
│   │   ├── delegate.ts
│   │   ├── review.ts
│   │   └── test-plan.ts
│   └── editor/           # CLI utilities
│       ├── execute.ts
│       ├── transition.ts
│       ├── validate.ts
│       └── escalate.ts
└── skills/
    └── orchestrator/     # API skill (unchanged)
```

## Why This Changed

### Problem: Skills Lack Persistent Context

The skill-based approach had fundamental limitations:

1. **No Persistent Context**: Skills are invoked fresh each time, losing phase state between invocations
2. **Awkward Delegation**: Skill-to-skill delegation required manual context passing
3. **No Internal State**: Skills couldn't manage multi-phase workflows internally
4. **Escalations Were Lost**: Editor couldn't return results to Architect naturally

### Solution: Agent Pattern

The agent pattern provides:

1. **Persistent Conversation Context**: Architect maintains phase state throughout the conversation
2. **Native Delegation**: Task tool enables proper parent-child agent relationship
3. **Working State in Context**: Phase transitions managed internally, critical state persisted to BrAIny
4. **Natural Escalation**: Editor returns results as Task tool output to Architect

## How to Use the New Agents

### Agent Switching

Use **Tab** to switch between available primary agents:

| Agent | Purpose |
|-------|---------|
| **Architect** | Complex, multi-phase work requiring planning and coordination |
| **Build** | Quick, direct implementation tasks (single-file changes) |

### Architect Agent

The Architect is a **READ-ONLY** primary agent that:

- Owns the conversation with the user
- Explores codebase using read-only tools (Read, Glob, Grep)
- Designs state machines that define Editor's execution bounds
- Manages workflow phases internally
- Persists critical state to BrAIny at phase transitions
- Delegates bounded work to Editor via Task tool
- Receives escalations as Task results

**When to use Architect**:
- Multi-file changes
- Features requiring exploration
- Work needing human collaboration
- Complex refactoring
- Any task benefiting from planning

### Build Agent

The Build agent (formerly `dev.md`) is for quick, direct implementation:

- Full write/edit/bash permissions
- No phase structure
- Direct implementation without planning overhead

**When to use Build**:
- Single-file fixes
- Quick bug fixes
- Simple additions
- Tasks with clear, bounded scope

### Editor Agent

The Editor is a **hidden subagent** that:

- Is NOT directly accessible to users
- Receives state machines from Architect via Task tool
- Executes bounded operations within state machine constraints
- Returns results or escalations to Architect
- Is fully stateless (fresh context per delegation)

**Editor is invoked only by Architect** using the Task tool:

```
Task tool → subagent_type: "editor" → prompt: state machine + context
```

## For Manual Operations

CLI scripts remain available for debugging, recovery, and advanced workflows.

### Architect Scripts

Location: `.opencode/scripts/architect/`

| Script | Purpose |
|--------|---------|
| `session.ts` | Manage Architect sessions |
| `advance-phase.ts` | Manually advance workflow phase |
| `delegate.ts` | Manually delegate task to Editor |
| `review.ts` | Review Editor output |
| `test-plan.ts` | Generate test plan |

```bash
# Examples
bun .opencode/scripts/architect/session.ts start <storyId>
bun .opencode/scripts/architect/advance-phase.ts <storyId> implementation
bun .opencode/scripts/architect/delegate.ts <taskId> --machine machine.yaml
```

### Editor Scripts

Location: `.opencode/scripts/editor/`

| Script | Purpose |
|--------|---------|
| `execute.ts` | Execute state machine |
| `transition.ts` | Transition to next state |
| `validate.ts` | Validate state machine syntax |
| `escalate.ts` | Manually escalate to Architect |

```bash
# Examples
bun .opencode/scripts/editor/validate.ts machine.yaml
bun .opencode/scripts/editor/execute.ts <taskId>
bun .opencode/scripts/editor/transition.ts <taskId> step_2 "Step 1 complete"
bun .opencode/scripts/editor/escalate.ts <taskId> "Encountered unexpected dependency"
```

### When Manual Scripts Are Useful

1. **Debugging**: Inspect state machine execution step-by-step
2. **Recovery**: Resume from a failed state without restarting
3. **Testing**: Validate state machines before agent execution
4. **Advanced Workflows**: Custom orchestration beyond standard patterns
5. **CI/CD Integration**: Script-driven automation

## Breaking Changes

### Old Skill Invocations No Longer Work

The following patterns are **broken**:

```bash
# These no longer work
/architect        # Skill not found
/editor           # Skill not found (was never user-accessible)
```

### Skill Tool Cannot Find Architect/Editor

The Skill tool will return "skill not found" for:
- `architect`
- `editor`

These are now **agents**, not skills.

### Direct Editor Invocation Is Blocked

Users cannot directly invoke the Editor agent:
- Editor is marked `hidden: true` in its configuration
- Editor is a subagent, not a primary agent
- Only Architect can delegate to Editor via Task tool

### Migration Path

| Old Pattern | New Pattern |
|-------------|-------------|
| `/architect` | Tab → select Architect |
| `/editor` (never worked) | N/A - Editor is internal |
| Skill scripts in skill dir | Scripts at `.opencode/scripts/` |

## Summary

The Architect/Editor transformation moves from a stateless skill model to a stateful agent model:

- **Architect** = Primary agent with persistent context, READ-ONLY tools
- **Editor** = Hidden subagent for bounded execution
- **Build** = Alternative primary for quick tasks (renamed from dev)
- **Scripts** = CLI utilities at `.opencode/scripts/` for manual operations

This enables proper multi-phase workflows with natural delegation and escalation.
