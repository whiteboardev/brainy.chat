import React, { useState } from 'react';
import { ChevronDown, ChevronRight, File, Folder, X, Check, Copy, Play, Square, Eye, GitBranch, Zap, MessageSquare, Settings, Search, Plus, CheckCircle, Clock, AlertCircle, Pause, RotateCcw, Bot, FileSearch, TestTube, PenTool, CircleDot, Loader2, Sparkles } from 'lucide-react';

// Cursor-style light palette - very clean, minimal warmth
const colors = {
  bg0: '#ffffff',      // pure white - main bg
  bg0Soft: '#fafafa',  // very light gray
  bg1: '#f5f5f4',      // light warm gray - secondary
  bg2: '#e7e5e4',      // borders
  bg3: '#d6d3d1',      // muted elements
  fg: '#1c1917',       // near black - primary text
  fg1: '#292524',      // secondary text
  fg2: '#44403c',      // tertiary text
  fg3: '#78716c',      // muted text
  fg4: '#a8a29e',      // very muted
  red: '#dc2626',
  green: '#16a34a',
  yellow: '#ca8a04',
  blue: '#2563eb',
  purple: '#9333ea',
  aqua: '#0d9488',
  orange: '#ea580c',
};

// Token usage bar component
const TokenBar = ({ used, total }) => {
  const percentage = (used / total) * 100;
  const barColor = percentage > 95 ? colors.red : percentage > 80 ? colors.orange : colors.fg4;
  return (
    <div className="flex items-center gap-2 text-xs" style={{ color: colors.fg4 }}>
      <div className="w-20 h-1 rounded-full overflow-hidden" style={{ backgroundColor: colors.bg2 }}>
        <div 
          className="h-full rounded-full transition-all"
          style={{ width: `${percentage}%`, backgroundColor: barColor }} 
        />
      </div>
      <span>{(used/1000).toFixed(0)}k</span>
    </div>
  );
};

// Context pill component
const ContextPill = ({ name, type, onRemove }) => (
  <div 
    className="flex items-center gap-1.5 px-2 py-1 rounded text-xs group"
    style={{ backgroundColor: colors.bg1, color: colors.fg2 }}
  >
    {type === 'file' ? <File size={12} style={{ color: colors.fg4 }} /> : <Folder size={12} style={{ color: colors.yellow }} />}
    <span className="max-w-32 truncate">{name}</span>
    <button onClick={onRemove} className="opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: colors.fg4 }}>
      <X size={12} />
    </button>
  </div>
);

// Progress step item
const ProgressStep = ({ label, status, detail }) => {
  const statusConfig = {
    done: { icon: <CheckCircle size={14} />, color: colors.green },
    running: { icon: <Loader2 size={14} className="animate-spin" />, color: colors.fg3 },
    pending: { icon: <CircleDot size={14} />, color: colors.bg3 },
    error: { icon: <AlertCircle size={14} />, color: colors.red },
    paused: { icon: <Pause size={14} />, color: colors.yellow }
  };
  
  const config = statusConfig[status];
  
  return (
    <div className="flex items-start gap-2 py-0.5">
      <div className="mt-0.5" style={{ color: config.color }}>{config.icon}</div>
      <div className="flex-1 min-w-0">
        <div className="text-sm" style={{ color: status === 'pending' ? colors.fg4 : colors.fg2 }}>{label}</div>
        {detail && status !== 'pending' && (
          <div className="text-xs truncate" style={{ color: colors.fg4 }}>{detail}</div>
        )}
      </div>
    </div>
  );
};

// Sub-agent card component - minimal style
const SubAgentCard = ({ agent, onPause, onCancel, onRetry, expanded, onToggle }) => {
  const completedSteps = agent.steps.filter(s => s.status === 'done').length;
  const totalSteps = agent.steps.length;
  
  const statusIcon = {
    running: <Loader2 size={12} className="animate-spin" style={{ color: colors.fg3 }} />,
    done: <CheckCircle size={12} style={{ color: colors.green }} />,
    error: <AlertCircle size={12} style={{ color: colors.red }} />,
    paused: <Pause size={12} style={{ color: colors.yellow }} />,
    pending: <Clock size={12} style={{ color: colors.fg4 }} />
  };
  
  return (
    <div 
      className="rounded-lg overflow-hidden transition-all"
      style={{ backgroundColor: colors.bg0Soft, border: `1px solid ${colors.bg2}` }}
    >
      <div 
        className="flex items-center gap-2 px-3 py-2 cursor-pointer"
        onClick={onToggle}
      >
        {expanded ? <ChevronDown size={14} style={{ color: colors.fg4 }} /> : <ChevronRight size={14} style={{ color: colors.fg4 }} />}
        <span className="text-sm" style={{ color: colors.fg1 }}>{agent.name}</span>
        <span className="ml-auto text-xs" style={{ color: colors.fg4 }}>{completedSteps}/{totalSteps}</span>
        {statusIcon[agent.status]}
      </div>
      
      {expanded && (
        <div className="px-3 pb-3 pt-1" style={{ borderTop: `1px solid ${colors.bg2}` }}>
          <div className="space-y-0.5 ml-5">
            {agent.steps.map((step, i) => (
              <ProgressStep key={i} {...step} />
            ))}
          </div>
          
          {(agent.status === 'running' || agent.status === 'paused' || agent.status === 'error') && (
            <div className="flex items-center gap-2 mt-2 ml-5">
              {agent.status === 'running' && (
                <button 
                  onClick={(e) => { e.stopPropagation(); onPause(); }}
                  className="text-xs px-2 py-1 rounded"
                  style={{ color: colors.fg3, backgroundColor: colors.bg1 }}
                >
                  Pause
                </button>
              )}
              {agent.status === 'paused' && (
                <button 
                  onClick={(e) => { e.stopPropagation(); onPause(); }}
                  className="text-xs px-2 py-1 rounded"
                  style={{ color: colors.bg0, backgroundColor: colors.fg1 }}
                >
                  Resume
                </button>
              )}
              {agent.status === 'error' && (
                <button 
                  onClick={(e) => { e.stopPropagation(); onRetry(); }}
                  className="text-xs px-2 py-1 rounded"
                  style={{ color: colors.fg3, backgroundColor: colors.bg1 }}
                >
                  Retry
                </button>
              )}
              <button 
                onClick={(e) => { e.stopPropagation(); onCancel(); }}
                className="text-xs px-2 py-1 rounded"
                style={{ color: colors.red }}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Main Architect panel with sub-agents
const ArchitectPanel = ({ agent, subAgents, onPauseAll, onCancelAll }) => {
  const [expandedAgents, setExpandedAgents] = useState(new Set(['implement']));
  
  const toggleExpand = (id) => {
    const next = new Set(expandedAgents);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedAgents(next);
  };
  
  const runningCount = subAgents.filter(a => a.status === 'running').length;
  const doneCount = subAgents.filter(a => a.status === 'done').length;
  
  return (
    <div 
      className="rounded-lg overflow-hidden my-4"
      style={{ border: `1px solid ${colors.bg2}` }}
    >
      {/* Architect header */}
      <div className="px-4 py-3" style={{ backgroundColor: colors.bg0Soft, borderBottom: `1px solid ${colors.bg2}` }}>
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded" style={{ backgroundColor: colors.bg1 }}>
            <Bot size={16} style={{ color: colors.fg2 }} />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium" style={{ color: colors.fg }}>{agent.name}</span>
              <span className="text-xs px-1.5 py-0.5 rounded" style={{ backgroundColor: colors.bg2, color: colors.fg3 }}>Architect</span>
            </div>
            <div className="text-xs" style={{ color: colors.fg4 }}>{agent.task}</div>
          </div>
          <div className="text-xs" style={{ color: colors.fg4 }}>
            <span style={{ color: colors.fg3 }}>{runningCount}</span> running
            <span className="mx-1">·</span>
            <span style={{ color: colors.green }}>{doneCount}</span> done
          </div>
        </div>
        
        {/* Global controls */}
        <div className="flex items-center gap-2 mt-3 pt-3" style={{ borderTop: `1px solid ${colors.bg2}` }}>
          <button 
            onClick={onPauseAll}
            className="flex items-center gap-1.5 px-2 py-1 rounded text-xs"
            style={{ backgroundColor: colors.bg1, color: colors.fg3 }}
          >
            <Pause size={12} />
            Pause All
          </button>
          <button 
            onClick={onCancelAll}
            className="flex items-center gap-1.5 px-2 py-1 rounded text-xs"
            style={{ color: colors.red }}
          >
            <Square size={12} />
            Cancel All
          </button>
          <div className="ml-auto flex items-center gap-2 text-xs" style={{ color: colors.fg4 }}>
            <Clock size={12} />
            <span>2m 34s</span>
            <span>·</span>
            <span>$0.042</span>
          </div>
        </div>
      </div>
      
      {/* Sub-agents list */}
      <div className="p-3 space-y-2" style={{ backgroundColor: colors.bg0 }}>
        {subAgents.map((subAgent) => (
          <SubAgentCard
            key={subAgent.id}
            agent={subAgent}
            expanded={expandedAgents.has(subAgent.id)}
            onToggle={() => toggleExpand(subAgent.id)}
            onPause={() => console.log('pause', subAgent.id)}
            onCancel={() => console.log('cancel', subAgent.id)}
            onRetry={() => console.log('retry', subAgent.id)}
          />
        ))}
      </div>
    </div>
  );
};

// File diff reference - Cursor style
const FileDiff = ({ filename, additions, deletions }) => (
  <div 
    className="inline-flex items-center gap-2 px-2 py-1 rounded text-sm"
    style={{ backgroundColor: colors.bg1 }}
  >
    <File size={14} style={{ color: colors.fg4 }} />
    <span style={{ color: colors.fg2 }}>{filename}</span>
    {additions > 0 && <span style={{ color: colors.green }}>+{additions}</span>}
    {deletions > 0 && <span style={{ color: colors.red }}>-{deletions}</span>}
  </div>
);

// Quote block for user context
const QuoteBlock = ({ children }) => (
  <div 
    className="px-3 py-2 rounded-lg text-sm my-2"
    style={{ backgroundColor: colors.bg1, color: colors.fg2 }}
  >
    {children}
  </div>
);

// Sidebar story item
const StoryItem = ({ id, title, status, time, diff, active, onClick }) => (
  <div 
    className="px-3 py-2 cursor-pointer transition-colors"
    style={{ 
      backgroundColor: active ? colors.bg1 : 'transparent',
    }}
    onClick={onClick}
  >
    <div className="flex items-center gap-2">
      {status === 'running' && <Loader2 size={12} className="animate-spin" style={{ color: colors.fg4 }} />}
      {status === 'done' && <CheckCircle size={12} style={{ color: colors.green }} />}
      {status === 'review' && <Eye size={12} style={{ color: colors.yellow }} />}
      <span className="text-sm truncate" style={{ color: colors.fg1 }}>{title}</span>
    </div>
    <div className="flex items-center gap-2 mt-0.5 ml-5">
      {time && <span className="text-xs" style={{ color: colors.fg4 }}>{time}</span>}
      {diff && (
        <span className="text-xs">
          <span style={{ color: colors.green }}>+{diff.add}</span>
          {' '}
          <span style={{ color: colors.red }}>-{diff.del}</span>
        </span>
      )}
    </div>
  </div>
);

// Main Chat UI Component
export default function ChatUI() {
  const [inputValue, setInputValue] = useState('');
  const [agentMode, setAgentMode] = useState(true);
  const [autonomyLevel, setAutonomyLevel] = useState(1);
  const [contextFiles, setContextFiles] = useState([
    { name: 'src/api/handler.ts', type: 'file' },
    { name: 'src/utils/validate.ts', type: 'file' },
  ]);
  
  const subAgents = [
    {
      id: 'research',
      name: 'Research Agent',
      icon: FileSearch,
      status: 'done',
      steps: [
        { label: 'Scan project structure', status: 'done', detail: 'Found 47 files' },
        { label: 'Identify related files', status: 'done', detail: '5 files related' },
        { label: 'Analyze dependencies', status: 'done' },
      ]
    },
    {
      id: 'implement',
      name: 'Editor',
      icon: PenTool,
      status: 'running',
      steps: [
        { label: 'Generate validation schema', status: 'done', detail: 'Created RequestSchema' },
        { label: 'Update handler function', status: 'running', detail: 'Modifying handler.ts...' },
        { label: 'Add error handling', status: 'pending' },
      ]
    },
    {
      id: 'test',
      name: 'Test Editor',
      icon: TestTube,
      status: 'pending',
      steps: [
        { label: 'Generate unit tests', status: 'pending' },
        { label: 'Run test suite', status: 'pending' },
      ]
    },
  ];
  
  const mainAgent = {
    name: 'Architect',
    task: 'Fix API handler validation and add error handling'
  };

  const removeContext = (name) => {
    setContextFiles(contextFiles.filter(f => f.name !== name));
  };

  return (
    <div className="flex h-screen" style={{ backgroundColor: colors.bg0, color: colors.fg }}>
      {/* Sidebar */}
      <div className="w-64 flex flex-col" style={{ borderRight: `1px solid ${colors.bg2}` }}>
        {/* In Progress */}
        <div className="pt-4">
          <div className="px-3 mb-2 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: colors.fg4 }}>In Progress</span>
            <span className="text-xs" style={{ color: colors.fg4 }}>3</span>
          </div>
          <StoryItem 
            title="Enterprise Order Managem..." 
            status="running"
            active={false}
          />
          <StoryItem 
            title="PyTorch MNIST Experiments" 
            status="running"
            active={false}
          />
          <StoryItem 
            title="Fix API handler validation" 
            status="running"
            active={true}
          />
        </div>
        
        {/* Ready for Review */}
        <div className="pt-4">
          <div className="px-3 mb-2 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: colors.fg4 }}>Ready for Review</span>
            <span className="text-xs" style={{ color: colors.fg4 }}>3</span>
          </div>
          <StoryItem 
            title="Analyze Tab vs Agent ..." 
            status="review"
            time="now"
            diff={{ add: 0, del: 0 }}
            active={false}
          />
          <StoryItem 
            title="Set up Cursor Rules fo..." 
            status="review"
            time="30m"
            diff={{ add: 37, del: 0 }}
            active={false}
          />
          <StoryItem 
            title="Bioinformatics Tools" 
            status="review"
            time="45m"
            diff={{ add: 135, del: 21 }}
            active={false}
          />
        </div>
        
        {/* Spacer */}
        <div className="flex-1" />
        
        {/* Context bar at bottom */}
        <div className="p-3" style={{ borderTop: `1px solid ${colors.bg2}` }}>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: colors.fg4 }}>Context</span>
            <TokenBar used={67000} total={128000} />
          </div>
        </div>
      </div>
      
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header - minimal */}
        <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: `1px solid ${colors.bg2}` }}>
          <span className="font-medium" style={{ color: colors.fg }}>Fix API handler validation</span>
          <div className="flex items-center gap-1">
            <button className="p-2 rounded-lg transition-colors" style={{ color: colors.fg4 }}>
              <Search size={16} />
            </button>
            <button className="p-2 rounded-lg transition-colors" style={{ color: colors.fg4 }}>
              <Settings size={16} />
            </button>
          </div>
        </div>
        
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* User Message */}
          <div className="mb-4">
            <QuoteBlock>
              The API handler in src/api/handler.ts isn't validating the request body properly. Can you fix it, add proper error handling, and write tests?
            </QuoteBlock>
          </div>
          
          {/* Assistant response with Architect panel */}
          <div className="mb-4">
            <p className="text-sm mb-3" style={{ color: colors.fg2 }}>
              I'll fix the validation issue, add error handling, and create tests. Spinning up specialized agents:
            </p>
            
            {/* Architect/Editor Panel */}
            <ArchitectPanel 
              agent={mainAgent}
              subAgents={subAgents}
              onPauseAll={() => console.log('pause all')}
              onCancelAll={() => console.log('cancel all')}
            />
            
            <p className="text-sm my-3" style={{ color: colors.fg2 }}>
              Found validation middleware pattern. Updating handler with zod schema:
            </p>
            
            <div className="flex items-center gap-2 my-3">
              <FileDiff filename="handler.ts" additions={24} deletions={3} />
            </div>
            
            <p className="text-sm my-3" style={{ color: colors.fg2 }}>
              Adding comprehensive error handling:
            </p>
            
            <div className="flex items-center gap-2 my-3">
              <FileDiff filename="errors.ts" additions={45} deletions={0} />
            </div>
          </div>
        </div>
        
        {/* Input Area - Cursor style with our additions */}
        <div className="p-4" style={{ borderTop: `1px solid ${colors.bg2}` }}>
          <div 
            className="rounded-lg overflow-hidden"
            style={{ border: `1px solid ${colors.bg2}` }}
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Plan, search, build anything..."
              className="w-full px-4 py-3 outline-none text-sm"
              style={{ 
                backgroundColor: colors.bg0,
                color: colors.fg,
              }}
            />
            
            {/* Context files */}
            {contextFiles.length > 0 && (
              <div className="flex items-center gap-2 px-3 py-2 flex-wrap" style={{ backgroundColor: colors.bg0, borderTop: `1px solid ${colors.bg2}` }}>
                {contextFiles.map(f => (
                  <ContextPill key={f.name} {...f} onRemove={() => removeContext(f.name)} />
                ))}
              </div>
            )}
            
            {/* Bottom toolbar */}
            <div 
              className="flex items-center justify-between px-3 py-2"
              style={{ backgroundColor: colors.bg0Soft }}
            >
              <div className="flex items-center gap-3">
                {/* Agent toggle */}
                <button 
                  className="flex items-center gap-1.5 px-2 py-1 rounded text-xs transition-colors"
                  style={{ 
                    backgroundColor: agentMode ? colors.fg1 : colors.bg1,
                    color: agentMode ? colors.bg0 : colors.fg3
                  }}
                  onClick={() => setAgentMode(!agentMode)}
                >
                  <Sparkles size={12} />
                  Agent
                </button>
                
                {/* Model selector */}
                <button 
                  className="flex items-center gap-1 px-2 py-1 rounded text-xs"
                  style={{ color: colors.fg4 }}
                >
                  Claude 4
                  <ChevronDown size={12} />
                </button>
                
                <div style={{ width: 1, height: 16, backgroundColor: colors.bg2 }} />
                
                {/* Autonomy toggle */}
                <div className="flex items-center gap-1">
                  <span className="text-xs" style={{ color: colors.fg4 }}>Autonomy:</span>
                  <div className="flex gap-0.5 rounded p-0.5" style={{ backgroundColor: colors.bg1 }}>
                    {['Ask', 'Confirm', 'Auto'].map((label, i) => (
                      <button
                        key={label}
                        onClick={() => setAutonomyLevel(i)}
                        className="px-2 py-0.5 text-xs rounded transition-colors"
                        style={{ 
                          backgroundColor: autonomyLevel === i ? colors.bg0 : 'transparent',
                          color: autonomyLevel === i ? colors.fg1 : colors.fg4,
                          boxShadow: autonomyLevel === i ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                
                <div style={{ width: 1, height: 16, backgroundColor: colors.bg2 }} />
                
                {/* Add files */}
                <button 
                  className="flex items-center gap-1 px-2 py-1 rounded text-xs"
                  style={{ color: colors.fg4 }}
                >
                  <Plus size={12} />
                  Add file
                </button>
              </div>
              
              <div className="flex items-center gap-2">
                {/* Cost indicator */}
                <span className="text-xs" style={{ color: colors.fg4 }}>$0.042</span>
                
                {/* Send button */}
                <button 
                  className="w-7 h-7 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: colors.fg1, color: colors.bg0 }}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
