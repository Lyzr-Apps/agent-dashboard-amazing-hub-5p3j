'use client'

import React, { useState, useCallback, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  HiChartBar,
  HiUsers,
  HiClipboardDocumentList,
  HiAcademicCap,
  HiChartPie,
  HiBell,
  HiArrowTrendingUp,
  HiArrowTrendingDown,
  HiPaperAirplane,
  HiPlus,
  HiXMark,
  HiClock,
  HiExclamationTriangle,
  HiChevronDown,
  HiChevronUp,
  HiChatBubbleLeftRight,
  HiSignal,
  HiUserGroup,
  HiBookOpen,
  HiFunnel,
} from 'react-icons/hi2'
import { FiLoader, FiActivity, FiTarget } from 'react-icons/fi'

// --- Agent IDs ---
const COORDINATION_AGENT_ID = '699b9f4da672b9b9376d7ea9'
const DATA_COLLECTION_AGENT_ID = '699b9f4dac313b176acde9f0'
const TRAINING_AGENT_ID = '699b9f4dac313b176acde9f2'

// --- Type Interfaces ---
interface AssignedMember {
  name: string
  status: string
  response_time: string
}

interface Escalation {
  member: string
  severity: string
  reason: string
}

interface WhatsAppMessage {
  recipient: string
  message: string
}

interface CoordinationResponse {
  task_id?: string
  task_title?: string
  task_description?: string
  priority?: string
  assigned_members?: AssignedMember[]
  messages_sent?: number
  response_rate?: string
  escalations?: Escalation[]
  overall_status?: string
  summary?: string
  whatsapp_messages?: WhatsAppMessage[]
}

interface Question {
  id: string
  text: string
  type: string
}

interface Recipient {
  name: string
  status: string
  response: string
}

interface CollectedData {
  member: string
  answers: string
}

interface DataCollectionResponse {
  campaign_id?: string
  campaign_title?: string
  campaign_description?: string
  questions?: Question[]
  recipients?: Recipient[]
  total_responses?: number
  completion_rate?: string
  engagement_score?: string
  collected_data?: CollectedData[]
  pending_members?: string[]
  summary?: string
  whatsapp_messages?: WhatsAppMessage[]
}

interface TrainingModule {
  id: string
  title: string
  description: string
  duration: string
}

interface Trainee {
  name: string
  progress_percent: number
  quiz_score: number
  status: string
  completed_modules: string
}

interface KnowledgeGap {
  topic: string
  gap_severity: string
}

interface QuizQuestion {
  question: string
  options: string
  correct_answer: string
}

interface TrainingResponse {
  program_id?: string
  program_title?: string
  program_description?: string
  program_type?: string
  modules?: TrainingModule[]
  trainees?: Trainee[]
  total_enrolled?: number
  completion_rate?: string
  average_score?: string
  knowledge_gaps?: KnowledgeGap[]
  quiz_questions?: QuizQuestion[]
  summary?: string
  whatsapp_messages?: WhatsAppMessage[]
}

interface ActivityItem {
  id: string
  agent: string
  member: string
  action: string
  status: string
  timestamp: string
}

// --- Helpers ---
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-2 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-2 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-3 mb-1">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm leading-snug">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm leading-snug">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-snug">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getStatusColor(status: string): string {
  const s = (status ?? '').toLowerCase()
  if (s === 'active' || s === 'completed' || s === 'responded' || s === 'in_progress' || s === 'enrolled') return 'bg-[hsl(160,70%,45%)] text-white'
  if (s === 'pending' || s === 'waiting' || s === 'in-progress') return 'bg-[hsl(35,85%,55%)] text-white'
  if (s === 'escalated' || s === 'failed' || s === 'overdue') return 'bg-[hsl(0,75%,55%)] text-white'
  if (s === 'high') return 'bg-[hsl(0,75%,55%)] text-white'
  if (s === 'medium') return 'bg-[hsl(35,85%,55%)] text-white'
  if (s === 'low') return 'bg-[hsl(160,70%,45%)] text-white'
  return 'bg-secondary text-secondary-foreground'
}

function getSeverityColor(severity: string): string {
  const s = (severity ?? '').toLowerCase()
  if (s === 'high' || s === 'critical') return 'bg-[hsl(0,75%,55%)] text-white'
  if (s === 'medium') return 'bg-[hsl(35,85%,55%)] text-white'
  if (s === 'low') return 'bg-[hsl(160,70%,45%)] text-white'
  return 'bg-secondary text-secondary-foreground'
}

// --- Error Boundary ---
class PageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-sm text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Agent Info ---
const AGENTS = [
  { id: COORDINATION_AGENT_ID, name: 'Team Coordination', desc: 'Task assignment & follow-ups via WhatsApp', color: 'hsl(220,80%,60%)' },
  { id: DATA_COLLECTION_AGENT_ID, name: 'Data Collection', desc: 'Surveys & structured data gathering', color: 'hsl(160,70%,50%)' },
  { id: TRAINING_AGENT_ID, name: 'Training & Onboarding', desc: 'Training modules & knowledge checks', color: 'hsl(280,60%,60%)' },
]

// --- Navigation Items ---
const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: HiChartBar },
  { id: 'coordination', label: 'Coordination', icon: HiUsers },
  { id: 'collection', label: 'Data Collection', icon: HiClipboardDocumentList },
  { id: 'training', label: 'Training', icon: HiAcademicCap },
  { id: 'analytics', label: 'Analytics', icon: HiChartPie },
]

// --- Sample Data ---
const SAMPLE_COORDINATION: CoordinationResponse = {
  task_id: 'TASK-2024-001',
  task_title: 'Q4 Sales Report Review',
  task_description: 'Review and validate quarterly sales figures across all regional teams',
  priority: 'high',
  assigned_members: [
    { name: 'Sarah Chen', status: 'completed', response_time: '12m' },
    { name: 'Marcus Lee', status: 'active', response_time: '25m' },
    { name: 'Priya Sharma', status: 'pending', response_time: '-' },
    { name: 'Alex Johnson', status: 'escalated', response_time: '45m' },
  ],
  messages_sent: 12,
  response_rate: '75%',
  escalations: [
    { member: 'Alex Johnson', severity: 'high', reason: 'No response after 3 follow-ups' },
  ],
  overall_status: 'active',
  summary: '**Task Progress:** 3 of 4 members have been contacted. Sarah Chen completed her review. Marcus Lee is actively working on his section. Priya Sharma has not yet responded. Alex Johnson has been escalated due to non-responsiveness.\n\n### Next Steps\n- Follow up with Priya Sharma in 2 hours\n- Escalate Alex Johnson to team lead\n- Compile completed sections',
  whatsapp_messages: [
    { recipient: 'Sarah Chen', message: 'Hi Sarah, please review the Q4 sales figures for APAC region by EOD.' },
    { recipient: 'Marcus Lee', message: 'Hi Marcus, your section on North America Q4 sales is pending. Please submit ASAP.' },
  ],
}

const SAMPLE_COLLECTION: DataCollectionResponse = {
  campaign_id: 'CAMP-2024-015',
  campaign_title: 'Employee Satisfaction Survey Q4',
  campaign_description: 'Quarterly pulse check on employee satisfaction and engagement metrics',
  questions: [
    { id: 'q1', text: 'How satisfied are you with your current role?', type: 'numeric' },
    { id: 'q2', text: 'What improvements would you suggest for team communication?', type: 'text' },
    { id: 'q3', text: 'Rate your work-life balance', type: 'multiple-choice' },
  ],
  recipients: [
    { name: 'Sarah Chen', status: 'responded', response: 'Completed all questions' },
    { name: 'Marcus Lee', status: 'responded', response: 'Completed all questions' },
    { name: 'Priya Sharma', status: 'pending', response: '-' },
    { name: 'Alex Johnson', status: 'responded', response: 'Partially completed' },
  ],
  total_responses: 3,
  completion_rate: '75%',
  engagement_score: '82%',
  collected_data: [
    { member: 'Sarah Chen', answers: 'Role satisfaction: 9/10, Communication: More async tools needed, Work-life: Good' },
    { member: 'Marcus Lee', answers: 'Role satisfaction: 7/10, Communication: Weekly standup too long, Work-life: Fair' },
    { member: 'Alex Johnson', answers: 'Role satisfaction: 8/10, Communication: N/A, Work-life: N/A' },
  ],
  pending_members: ['Priya Sharma'],
  summary: '**Campaign Status:** 75% completion rate with 3 out of 4 responses received.\n\n### Key Findings\n- Average role satisfaction: **8/10**\n- Communication improvement requested by 67% of respondents\n- Work-life balance rated as "Good" by majority',
  whatsapp_messages: [
    { recipient: 'Priya Sharma', message: 'Hi Priya, please complete the Employee Satisfaction Survey. It only takes 5 minutes.' },
  ],
}

const SAMPLE_TRAINING: TrainingResponse = {
  program_id: 'PROG-2024-008',
  program_title: 'New Product Launch Training',
  program_description: 'Comprehensive training program for the upcoming product launch, covering features, sales strategies, and customer FAQs',
  program_type: 'training',
  modules: [
    { id: 'm1', title: 'Product Overview', description: 'Core features and value proposition', duration: '30min' },
    { id: 'm2', title: 'Sales Techniques', description: 'Effective selling strategies for the new product', duration: '45min' },
    { id: 'm3', title: 'Customer FAQ Handling', description: 'Common questions and recommended responses', duration: '25min' },
  ],
  trainees: [
    { name: 'Sarah Chen', progress_percent: 100, quiz_score: 95, status: 'completed', completed_modules: 'm1, m2, m3' },
    { name: 'Marcus Lee', progress_percent: 66, quiz_score: 82, status: 'in_progress', completed_modules: 'm1, m2' },
    { name: 'Priya Sharma', progress_percent: 33, quiz_score: 70, status: 'in_progress', completed_modules: 'm1' },
    { name: 'Alex Johnson', progress_percent: 0, quiz_score: 0, status: 'enrolled', completed_modules: '' },
  ],
  total_enrolled: 4,
  completion_rate: '25%',
  average_score: '61.75%',
  knowledge_gaps: [
    { topic: 'Sales Techniques', gap_severity: 'medium' },
    { topic: 'Customer FAQ Handling', gap_severity: 'high' },
  ],
  quiz_questions: [
    { question: 'What is the key differentiator of our new product?', options: 'A) Price, B) AI Integration, C) Design, D) Speed', correct_answer: 'B' },
    { question: 'Which sales approach is recommended for enterprise clients?', options: 'A) Cold calling, B) Solution selling, C) Direct mail, D) Social selling', correct_answer: 'B' },
  ],
  summary: '**Training Progress:** 1 of 4 trainees has completed all modules. Overall completion rate is 25%.\n\n### Knowledge Gaps Identified\n- **Customer FAQ Handling** -- High severity gap. Most trainees have not yet reached this module.\n- **Sales Techniques** -- Medium severity. Quiz scores indicate need for reinforcement.',
  whatsapp_messages: [
    { recipient: 'Alex Johnson', message: 'Hi Alex, you have been enrolled in the New Product Launch Training. Please begin Module 1: Product Overview.' },
  ],
}

const SAMPLE_ACTIVITIES: ActivityItem[] = [
  { id: 'a1', agent: 'Coordination', member: 'Sarah Chen', action: 'Completed task review', status: 'completed', timestamp: '2 min ago' },
  { id: 'a2', agent: 'Data Collection', member: 'Marcus Lee', action: 'Submitted survey response', status: 'active', timestamp: '5 min ago' },
  { id: 'a3', agent: 'Training', member: 'Priya Sharma', action: 'Completed Module 1', status: 'active', timestamp: '12 min ago' },
  { id: 'a4', agent: 'Coordination', member: 'Alex Johnson', action: 'Escalated - no response', status: 'escalated', timestamp: '18 min ago' },
  { id: 'a5', agent: 'Data Collection', member: 'Sarah Chen', action: 'Survey completed', status: 'completed', timestamp: '25 min ago' },
]

// --- Sub-components ---

function KpiCard({ label, value, trend }: { label: string; value: string; trend: number }) {
  const isPositive = trend >= 0
  return (
    <div className="bg-card border border-border rounded-sm p-4">
      <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-semibold text-foreground font-mono mt-1">{value}</p>
      <div className={`flex items-center gap-1 mt-2 text-xs ${isPositive ? 'text-[hsl(160,70%,45%)]' : 'text-[hsl(0,75%,55%)]'}`}>
        {isPositive ? <HiArrowTrendingUp className="w-3.5 h-3.5" /> : <HiArrowTrendingDown className="w-3.5 h-3.5" />}
        <span>{isPositive ? '+' : ''}{trend}%</span>
      </div>
    </div>
  )
}

function AgentStatusCard({ agentName, color, isActive }: { agentName: string; color: string; isActive: boolean }) {
  return (
    <div className="flex items-center gap-2 py-1.5">
      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: isActive ? color : 'hsl(220,15%,20%)' }} />
      <span className="text-xs text-muted-foreground">{agentName}</span>
      {isActive && <FiLoader className="w-3 h-3 animate-spin text-primary" />}
    </div>
  )
}

function WhatsAppMessageList({ messages }: { messages: WhatsAppMessage[] }) {
  const safeMessages = Array.isArray(messages) ? messages : []
  if (safeMessages.length === 0) return null
  return (
    <div className="mt-3">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
        <HiChatBubbleLeftRight className="w-3.5 h-3.5" /> WhatsApp Messages
      </p>
      <div className="space-y-2">
        {safeMessages.map((msg, i) => (
          <div key={i} className="bg-secondary/50 border border-border rounded-sm p-2.5">
            <p className="text-xs font-medium text-foreground mb-1">To: {msg?.recipient ?? 'Unknown'}</p>
            <p className="text-xs text-muted-foreground leading-snug">{msg?.message ?? ''}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// --- Coordination Screen ---
function CoordinationScreen({
  tasks,
  loading,
  error,
  onSubmit,
}: {
  tasks: CoordinationResponse[]
  loading: boolean
  error: string | null
  onSubmit: (form: { description: string; members: string; priority: string }) => void
  activeAgentId?: string | null
}) {
  const [formData, setFormData] = useState({ description: '', members: '', priority: 'medium' })
  const [expandedTask, setExpandedTask] = useState<number | null>(null)

  const handleSubmit = () => {
    if (!formData.description.trim()) return
    onSubmit(formData)
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full">
      <div className="flex flex-col gap-4">
        <div className="bg-card border border-border rounded-sm p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <HiPaperAirplane className="w-4 h-4 text-primary" /> Task Composer
          </h3>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Task Description *</Label>
              <Textarea placeholder="Describe the coordination task..." value={formData.description} onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))} rows={4} className="bg-input border-border text-sm" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Team Members (comma-separated) *</Label>
              <Input placeholder="Sarah Chen, Marcus Lee, Priya Sharma" value={formData.members} onChange={(e) => setFormData(prev => ({ ...prev, members: e.target.value }))} className="bg-input border-border text-sm" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Priority</Label>
              <div className="flex gap-2">
                {['low', 'medium', 'high'].map(p => (
                  <button key={p} onClick={() => setFormData(prev => ({ ...prev, priority: p }))} className={`px-3 py-1.5 text-xs rounded-sm border transition-colors capitalize ${formData.priority === p ? 'bg-primary text-primary-foreground border-primary' : 'bg-secondary border-border text-secondary-foreground hover:bg-muted'}`}>{p}</button>
                ))}
              </div>
            </div>
            <Button onClick={handleSubmit} disabled={loading || !formData.description.trim() || !formData.members.trim()} className="w-full text-sm">
              {loading ? <><FiLoader className="mr-2 h-4 w-4 animate-spin" /> Sending...</> : <><HiPaperAirplane className="mr-2 h-4 w-4" /> Send Coordination Task</>}
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
        </div>

        {tasks.length > 0 && (
          <div className="bg-card border border-border rounded-sm p-4">
            <h3 className="text-sm font-semibold mb-2">Latest Response</h3>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <Badge className={getStatusColor(tasks[tasks.length - 1]?.overall_status ?? '')}>{tasks[tasks.length - 1]?.overall_status ?? 'N/A'}</Badge>
              <Badge className={getStatusColor(tasks[tasks.length - 1]?.priority ?? '')}>{tasks[tasks.length - 1]?.priority ?? 'N/A'}</Badge>
              <span className="text-xs text-muted-foreground font-mono">{tasks[tasks.length - 1]?.task_id ?? ''}</span>
            </div>
            <h4 className="text-sm font-medium mb-1">{tasks[tasks.length - 1]?.task_title ?? ''}</h4>
            <p className="text-xs text-muted-foreground mb-2">{tasks[tasks.length - 1]?.task_description ?? ''}</p>
            <div className="flex gap-4 text-xs text-muted-foreground mb-2">
              <span>Messages: <span className="text-foreground font-mono">{tasks[tasks.length - 1]?.messages_sent ?? 0}</span></span>
              <span>Response Rate: <span className="text-foreground font-mono">{tasks[tasks.length - 1]?.response_rate ?? '-'}</span></span>
            </div>
            {tasks[tasks.length - 1]?.summary && (
              <div className="bg-secondary/30 border border-border rounded-sm p-3 mt-2">
                {renderMarkdown(tasks[tasks.length - 1]?.summary ?? '')}
              </div>
            )}
            <WhatsAppMessageList messages={tasks[tasks.length - 1]?.whatsapp_messages ?? []} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <div className="bg-card border border-border rounded-sm p-4 flex-1">
          <h3 className="text-sm font-semibold mb-3">Active Tasks</h3>
          {tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <HiUsers className="w-10 h-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">No active tasks yet</p>
              <p className="text-xs text-muted-foreground mt-1">Create a coordination task to get started</p>
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <div className="space-y-3 pr-2">
                {tasks.map((task, idx) => {
                  const members = Array.isArray(task?.assigned_members) ? task.assigned_members : []
                  const escalations = Array.isArray(task?.escalations) ? task.escalations : []
                  const isExpanded = expandedTask === idx
                  return (
                    <div key={idx} className="border border-border rounded-sm">
                      <button onClick={() => setExpandedTask(isExpanded ? null : idx)} className="w-full p-3 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors">
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge className={getStatusColor(task?.overall_status ?? '')}>{task?.overall_status ?? 'N/A'}</Badge>
                          <span className="text-sm font-medium truncate">{task?.task_title ?? 'Untitled'}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs text-muted-foreground">{members.length} members</span>
                          {escalations.length > 0 && <HiExclamationTriangle className="w-3.5 h-3.5 text-[hsl(0,75%,55%)]" />}
                          {isExpanded ? <HiChevronUp className="w-4 h-4 text-muted-foreground" /> : <HiChevronDown className="w-4 h-4 text-muted-foreground" />}
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="px-3 pb-3 border-t border-border">
                          <div className="mt-2">
                            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1.5">Members</p>
                            <div className="space-y-1">
                              {members.map((m, mi) => (
                                <div key={mi} className="flex items-center justify-between text-xs py-1">
                                  <span className="text-foreground">{m?.name ?? 'Unknown'}</span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground font-mono">{m?.response_time ?? '-'}</span>
                                    <Badge className={`${getStatusColor(m?.status ?? '')} text-[10px] px-1.5 py-0`}>{m?.status ?? 'N/A'}</Badge>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                          {escalations.length > 0 && (
                            <div className="mt-2">
                              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1.5">Escalations</p>
                              {escalations.map((e, ei) => (
                                <div key={ei} className="flex items-center gap-2 text-xs py-1 bg-[hsl(0,75%,55%)]/10 rounded-sm px-2">
                                  <HiExclamationTriangle className="w-3 h-3 text-[hsl(0,75%,55%)] flex-shrink-0" />
                                  <span className="text-foreground">{e?.member ?? 'Unknown'}</span>
                                  <Badge className={getSeverityColor(e?.severity ?? '')}>{e?.severity ?? 'N/A'}</Badge>
                                  <span className="text-muted-foreground truncate">{e?.reason ?? ''}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
                            <span>Response Rate: <span className="text-foreground font-mono">{task?.response_rate ?? '-'}</span></span>
                            <span>Messages: <span className="text-foreground font-mono">{task?.messages_sent ?? 0}</span></span>
                          </div>
                          <WhatsAppMessageList messages={task?.whatsapp_messages ?? []} />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </div>
  )
}

// --- Data Collection Screen ---
function DataCollectionScreen({
  collections,
  loading,
  error,
  onSubmit,
}: {
  collections: DataCollectionResponse[]
  loading: boolean
  error: string | null
  onSubmit: (form: { name: string; questions: { text: string; type: string }[]; recipients: string }) => void
}) {
  const [formData, setFormData] = useState({ name: '', recipients: '' })
  const [questions, setQuestions] = useState<{ text: string; type: string }[]>([{ text: '', type: 'text' }])
  const [expandedCampaign, setExpandedCampaign] = useState<number | null>(null)

  const addQuestion = () => setQuestions(prev => [...prev, { text: '', type: 'text' }])
  const removeQuestion = (idx: number) => setQuestions(prev => prev.filter((_, i) => i !== idx))
  const updateQuestion = (idx: number, field: 'text' | 'type', value: string) => {
    setQuestions(prev => prev.map((q, i) => i === idx ? { ...q, [field]: value } : q))
  }

  const handleSubmit = () => {
    if (!formData.name.trim() || !formData.recipients.trim()) return
    const validQuestions = questions.filter(q => q.text.trim())
    if (validQuestions.length === 0) return
    onSubmit({ name: formData.name, questions: validQuestions, recipients: formData.recipients })
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full">
      <div className="flex flex-col gap-4">
        <div className="bg-card border border-border rounded-sm p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <HiClipboardDocumentList className="w-4 h-4 text-[hsl(160,70%,50%)]" /> Campaign Setup
          </h3>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Campaign Name *</Label>
              <Input placeholder="Employee Satisfaction Survey" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} className="bg-input border-border text-sm" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label className="text-xs text-muted-foreground">Questions *</Label>
                <button onClick={addQuestion} className="text-xs text-primary hover:underline flex items-center gap-1"><HiPlus className="w-3 h-3" /> Add</button>
              </div>
              <div className="space-y-2">
                {questions.map((q, i) => (
                  <div key={i} className="flex gap-2 items-start">
                    <Input placeholder={`Question ${i + 1}`} value={q.text} onChange={(e) => updateQuestion(i, 'text', e.target.value)} className="bg-input border-border text-sm flex-1" />
                    <select value={q.type} onChange={(e) => updateQuestion(i, 'type', e.target.value)} className="bg-input border border-border rounded-sm px-2 py-2 text-xs text-foreground h-9">
                      <option value="text">Text</option>
                      <option value="numeric">Numeric</option>
                      <option value="multiple-choice">Multi-Choice</option>
                    </select>
                    {questions.length > 1 && (
                      <button onClick={() => removeQuestion(i)} className="p-2 text-muted-foreground hover:text-destructive"><HiXMark className="w-4 h-4" /></button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Recipients (comma-separated) *</Label>
              <Input placeholder="Sarah Chen, Marcus Lee, Priya Sharma" value={formData.recipients} onChange={(e) => setFormData(prev => ({ ...prev, recipients: e.target.value }))} className="bg-input border-border text-sm" />
            </div>
            <Button onClick={handleSubmit} disabled={loading || !formData.name.trim() || !formData.recipients.trim()} className="w-full text-sm">
              {loading ? <><FiLoader className="mr-2 h-4 w-4 animate-spin" /> Starting...</> : <><FiTarget className="mr-2 h-4 w-4" /> Start Collection</>}
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
        </div>

        {collections.length > 0 && (
          <div className="bg-card border border-border rounded-sm p-4">
            <h3 className="text-sm font-semibold mb-2">Latest Campaign Response</h3>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs text-muted-foreground font-mono">{collections[collections.length - 1]?.campaign_id ?? ''}</span>
              <span className="text-xs text-foreground font-medium">{collections[collections.length - 1]?.campaign_title ?? ''}</span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">{collections[collections.length - 1]?.campaign_description ?? ''}</p>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <div className="bg-secondary/30 rounded-sm p-2 text-center">
                <p className="text-lg font-mono font-semibold text-foreground">{collections[collections.length - 1]?.total_responses ?? 0}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Responses</p>
              </div>
              <div className="bg-secondary/30 rounded-sm p-2 text-center">
                <p className="text-lg font-mono font-semibold text-foreground">{collections[collections.length - 1]?.completion_rate ?? '-'}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Completion</p>
              </div>
              <div className="bg-secondary/30 rounded-sm p-2 text-center">
                <p className="text-lg font-mono font-semibold text-foreground">{collections[collections.length - 1]?.engagement_score ?? '-'}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Engagement</p>
              </div>
            </div>
            {collections[collections.length - 1]?.summary && (
              <div className="bg-secondary/30 border border-border rounded-sm p-3 mt-2">
                {renderMarkdown(collections[collections.length - 1]?.summary ?? '')}
              </div>
            )}
            <WhatsAppMessageList messages={collections[collections.length - 1]?.whatsapp_messages ?? []} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <div className="bg-card border border-border rounded-sm p-4 flex-1">
          <h3 className="text-sm font-semibold mb-3">Campaigns</h3>
          {collections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <HiClipboardDocumentList className="w-10 h-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">No campaigns yet</p>
              <p className="text-xs text-muted-foreground mt-1">Create a data collection campaign to start gathering responses</p>
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <div className="space-y-3 pr-2">
                {collections.map((coll, idx) => {
                  const recipients = Array.isArray(coll?.recipients) ? coll.recipients : []
                  const collectedData = Array.isArray(coll?.collected_data) ? coll.collected_data : []
                  const pendingMembers = Array.isArray(coll?.pending_members) ? coll.pending_members : []
                  const campaignQuestions = Array.isArray(coll?.questions) ? coll.questions : []
                  const isExpanded = expandedCampaign === idx
                  return (
                    <div key={idx} className="border border-border rounded-sm">
                      <button onClick={() => setExpandedCampaign(isExpanded ? null : idx)} className="w-full p-3 flex items-center justify-between text-left hover:bg-secondary/30 transition-colors">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-medium truncate">{coll?.campaign_title ?? 'Untitled'}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs text-muted-foreground font-mono">{coll?.completion_rate ?? '-'}</span>
                          {isExpanded ? <HiChevronUp className="w-4 h-4 text-muted-foreground" /> : <HiChevronDown className="w-4 h-4 text-muted-foreground" />}
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="px-3 pb-3 border-t border-border space-y-2">
                          <p className="text-xs text-muted-foreground mt-2">{coll?.campaign_description ?? ''}</p>
                          {campaignQuestions.length > 0 && (
                            <div>
                              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Questions</p>
                              {campaignQuestions.map((q, qi) => (
                                <div key={qi} className="flex items-center gap-2 text-xs py-0.5">
                                  <span className="text-foreground">{q?.text ?? ''}</span>
                                  <Badge variant="outline" className="text-[10px] px-1.5">{q?.type ?? 'text'}</Badge>
                                </div>
                              ))}
                            </div>
                          )}
                          {recipients.length > 0 && (
                            <div>
                              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Recipients</p>
                              {recipients.map((r, ri) => (
                                <div key={ri} className="flex items-center justify-between text-xs py-0.5">
                                  <span className="text-foreground">{r?.name ?? 'Unknown'}</span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground truncate max-w-[150px]">{r?.response ?? ''}</span>
                                    <Badge className={`${getStatusColor(r?.status ?? '')} text-[10px] px-1.5 py-0`}>{r?.status ?? 'N/A'}</Badge>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                          {collectedData.length > 0 && (
                            <div>
                              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Collected Data</p>
                              {collectedData.map((d, di) => (
                                <div key={di} className="bg-secondary/30 rounded-sm p-2 mb-1">
                                  <p className="text-xs font-medium text-foreground">{d?.member ?? 'Unknown'}</p>
                                  <p className="text-xs text-muted-foreground">{d?.answers ?? ''}</p>
                                </div>
                              ))}
                            </div>
                          )}
                          {pendingMembers.length > 0 && (
                            <div>
                              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Pending</p>
                              <div className="flex gap-1 flex-wrap">
                                {pendingMembers.map((m, mi) => (
                                  <Badge key={mi} variant="outline" className="text-[10px]">{m ?? 'Unknown'}</Badge>
                                ))}
                              </div>
                            </div>
                          )}
                          <WhatsAppMessageList messages={coll?.whatsapp_messages ?? []} />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </div>
  )
}

// --- Training Screen ---
function TrainingScreen({
  programs,
  loading,
  error,
  onSubmit,
}: {
  programs: TrainingResponse[]
  loading: boolean
  error: string | null
  onSubmit: (form: { title: string; description: string; duration: string; type: string; trainees: string }) => void
}) {
  const [formData, setFormData] = useState({ title: '', description: '', duration: '30min', type: 'training', trainees: '' })

  const handleSubmit = () => {
    if (!formData.title.trim() || !formData.trainees.trim()) return
    onSubmit(formData)
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full">
      <div className="flex flex-col gap-4">
        <div className="bg-card border border-border rounded-sm p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <HiAcademicCap className="w-4 h-4 text-[hsl(280,60%,60%)]" /> Training Setup
          </h3>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Module Title *</Label>
              <Input placeholder="Product Training Module" value={formData.title} onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))} className="bg-input border-border text-sm" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Description</Label>
              <Textarea placeholder="Describe the training content..." value={formData.description} onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))} rows={3} className="bg-input border-border text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Duration</Label>
                <Input placeholder="30min" value={formData.duration} onChange={(e) => setFormData(prev => ({ ...prev, duration: e.target.value }))} className="bg-input border-border text-sm" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Type</Label>
                <div className="flex gap-2">
                  {['training', 'onboarding'].map(t => (
                    <button key={t} onClick={() => setFormData(prev => ({ ...prev, type: t }))} className={`px-3 py-2 text-xs rounded-sm border transition-colors capitalize flex-1 ${formData.type === t ? 'bg-primary text-primary-foreground border-primary' : 'bg-secondary border-border text-secondary-foreground hover:bg-muted'}`}>{t}</button>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Trainees (comma-separated) *</Label>
              <Input placeholder="Sarah Chen, Marcus Lee, Priya Sharma" value={formData.trainees} onChange={(e) => setFormData(prev => ({ ...prev, trainees: e.target.value }))} className="bg-input border-border text-sm" />
            </div>
            <Button onClick={handleSubmit} disabled={loading || !formData.title.trim() || !formData.trainees.trim()} className="w-full text-sm">
              {loading ? <><FiLoader className="mr-2 h-4 w-4 animate-spin" /> Launching...</> : <><HiBookOpen className="mr-2 h-4 w-4" /> Launch Training</>}
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
        </div>

        {programs.length > 0 && (
          <div className="bg-card border border-border rounded-sm p-4">
            <h3 className="text-sm font-semibold mb-2">Latest Program</h3>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="text-xs text-muted-foreground font-mono">{programs[programs.length - 1]?.program_id ?? ''}</span>
              <Badge variant="outline" className="text-[10px] capitalize">{programs[programs.length - 1]?.program_type ?? 'training'}</Badge>
            </div>
            <h4 className="text-sm font-medium mb-1">{programs[programs.length - 1]?.program_title ?? ''}</h4>
            <p className="text-xs text-muted-foreground mb-2">{programs[programs.length - 1]?.program_description ?? ''}</p>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <div className="bg-secondary/30 rounded-sm p-2 text-center">
                <p className="text-lg font-mono font-semibold text-foreground">{programs[programs.length - 1]?.total_enrolled ?? 0}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Enrolled</p>
              </div>
              <div className="bg-secondary/30 rounded-sm p-2 text-center">
                <p className="text-lg font-mono font-semibold text-foreground">{programs[programs.length - 1]?.completion_rate ?? '-'}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Completion</p>
              </div>
              <div className="bg-secondary/30 rounded-sm p-2 text-center">
                <p className="text-lg font-mono font-semibold text-foreground">{programs[programs.length - 1]?.average_score ?? '-'}</p>
                <p className="text-[10px] text-muted-foreground uppercase">Avg Score</p>
              </div>
            </div>
            {programs[programs.length - 1]?.summary && (
              <div className="bg-secondary/30 border border-border rounded-sm p-3 mt-2">
                {renderMarkdown(programs[programs.length - 1]?.summary ?? '')}
              </div>
            )}
            <WhatsAppMessageList messages={programs[programs.length - 1]?.whatsapp_messages ?? []} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {programs.length === 0 ? (
          <div className="bg-card border border-border rounded-sm p-4 flex-1 flex flex-col items-center justify-center">
            <HiAcademicCap className="w-10 h-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No training programs yet</p>
            <p className="text-xs text-muted-foreground mt-1">Launch a training program to track progress</p>
          </div>
        ) : (
          <>
            <div className="bg-card border border-border rounded-sm p-4">
              <h3 className="text-sm font-semibold mb-3">Trainee Progress</h3>
              <ScrollArea className="h-[220px]">
                <div className="space-y-2 pr-2">
                  {programs.flatMap((prog) => Array.isArray(prog?.trainees) ? prog.trainees : []).map((trainee, ti) => (
                    <div key={ti} className="flex items-center gap-3 py-1.5 border-b border-border/50 last:border-0">
                      <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-medium text-foreground flex-shrink-0">{(trainee?.name ?? 'U').charAt(0)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-xs font-medium text-foreground truncate">{trainee?.name ?? 'Unknown'}</span>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-xs text-muted-foreground font-mono">{trainee?.quiz_score ?? 0}pts</span>
                            <Badge className={`${getStatusColor(trainee?.status ?? '')} text-[10px] px-1.5 py-0`}>{trainee?.status ?? 'N/A'}</Badge>
                          </div>
                        </div>
                        <Progress value={trainee?.progress_percent ?? 0} className="h-1.5" />
                        <div className="flex justify-between mt-0.5">
                          <span className="text-[10px] text-muted-foreground truncate">{trainee?.completed_modules || 'None'}</span>
                          <span className="text-[10px] text-muted-foreground font-mono">{trainee?.progress_percent ?? 0}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <div className="bg-card border border-border rounded-sm p-4">
              <h3 className="text-sm font-semibold mb-3">Knowledge Gaps</h3>
              {programs.flatMap((p) => Array.isArray(p?.knowledge_gaps) ? p.knowledge_gaps : []).length === 0 ? (
                <p className="text-xs text-muted-foreground">No gaps identified yet</p>
              ) : (
                <div className="space-y-1.5">
                  {programs.flatMap((p) => Array.isArray(p?.knowledge_gaps) ? p.knowledge_gaps : []).map((gap, gi) => (
                    <div key={gi} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                      <span className="text-xs text-foreground">{gap?.topic ?? 'Unknown Topic'}</span>
                      <Badge className={getSeverityColor(gap?.gap_severity ?? '')}>{gap?.gap_severity ?? 'N/A'}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-card border border-border rounded-sm p-4">
              <h3 className="text-sm font-semibold mb-3">Training Modules</h3>
              <div className="space-y-2">
                {programs.flatMap((p) => Array.isArray(p?.modules) ? p.modules : []).map((mod, mi) => (
                  <div key={mi} className="bg-secondary/30 border border-border rounded-sm p-2.5">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-xs font-medium text-foreground">{mod?.title ?? 'Untitled'}</span>
                      <span className="text-[10px] text-muted-foreground font-mono flex items-center gap-1"><HiClock className="w-3 h-3" />{mod?.duration ?? '-'}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{mod?.description ?? ''}</p>
                  </div>
                ))}
              </div>
            </div>

            {programs.flatMap((p) => Array.isArray(p?.quiz_questions) ? p.quiz_questions : []).length > 0 && (
              <div className="bg-card border border-border rounded-sm p-4">
                <h3 className="text-sm font-semibold mb-3">Quiz Questions</h3>
                <div className="space-y-2">
                  {programs.flatMap((p) => Array.isArray(p?.quiz_questions) ? p.quiz_questions : []).map((qq, qi) => (
                    <div key={qi} className="bg-secondary/30 border border-border rounded-sm p-2.5">
                      <p className="text-xs font-medium text-foreground mb-1">{qq?.question ?? ''}</p>
                      <p className="text-[11px] text-muted-foreground">{qq?.options ?? ''}</p>
                      <p className="text-[10px] text-[hsl(160,70%,45%)] mt-0.5">Answer: {qq?.correct_answer ?? '-'}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// --- Analytics Screen ---
function AnalyticsScreen({
  tasks,
  collections,
  programs,
}: {
  tasks: CoordinationResponse[]
  collections: DataCollectionResponse[]
  programs: TrainingResponse[]
}) {
  const [dateRange, setDateRange] = useState('30d')

  const totalEscalations = tasks.reduce((sum, t) => sum + (Array.isArray(t?.escalations) ? t.escalations.length : 0), 0)
  const totalMembers = tasks.reduce((sum, t) => sum + (Array.isArray(t?.assigned_members) ? t.assigned_members.length : 0), 0)
  const totalResponses = collections.reduce((sum, c) => sum + (c?.total_responses ?? 0), 0)
  const totalTrainees = programs.reduce((sum, p) => sum + (Array.isArray(p?.trainees) ? p.trainees.length : 0), 0)

  const allEscalations = tasks.flatMap(t => Array.isArray(t?.escalations) ? t.escalations.map(e => ({ ...e, taskTitle: t?.task_title ?? 'Unknown', taskId: t?.task_id ?? '' })) : [])

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-sm p-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HiFunnel className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Date Range:</span>
          {['7d', '30d', '90d'].map(d => (
            <button key={d} onClick={() => setDateRange(d)} className={`px-3 py-1 text-xs rounded-sm border transition-colors ${dateRange === d ? 'bg-primary text-primary-foreground border-primary' : 'bg-secondary border-border text-secondary-foreground hover:bg-muted'}`}>{d}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-sm p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'hsl(220,80%,60%)' }} />
            <h3 className="text-sm font-semibold">Coordination</h3>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Tasks Created</span><span className="text-foreground font-mono">{tasks.length}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Total Members</span><span className="text-foreground font-mono">{totalMembers}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Escalations</span><span className="text-foreground font-mono">{totalEscalations}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Avg Response Rate</span><span className="text-foreground font-mono">{tasks.length > 0 ? tasks[tasks.length - 1]?.response_rate ?? '-' : '-'}</span></div>
            <div className="mt-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground uppercase">Activity Level</span>
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <div key={n} className="w-4 h-1.5 rounded-sm" style={{ backgroundColor: n <= Math.min(tasks.length, 5) ? 'hsl(220,80%,60%)' : 'hsl(220,15%,20%)' }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-sm p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'hsl(160,70%,50%)' }} />
            <h3 className="text-sm font-semibold">Data Collection</h3>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Campaigns</span><span className="text-foreground font-mono">{collections.length}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Total Responses</span><span className="text-foreground font-mono">{totalResponses}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Avg Completion</span><span className="text-foreground font-mono">{collections.length > 0 ? collections[collections.length - 1]?.completion_rate ?? '-' : '-'}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Engagement Score</span><span className="text-foreground font-mono">{collections.length > 0 ? collections[collections.length - 1]?.engagement_score ?? '-' : '-'}</span></div>
            <div className="mt-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground uppercase">Activity Level</span>
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <div key={n} className="w-4 h-1.5 rounded-sm" style={{ backgroundColor: n <= Math.min(collections.length, 5) ? 'hsl(160,70%,50%)' : 'hsl(220,15%,20%)' }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-sm p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'hsl(280,60%,60%)' }} />
            <h3 className="text-sm font-semibold">Training</h3>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Programs</span><span className="text-foreground font-mono">{programs.length}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Total Trainees</span><span className="text-foreground font-mono">{totalTrainees}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Completion Rate</span><span className="text-foreground font-mono">{programs.length > 0 ? programs[programs.length - 1]?.completion_rate ?? '-' : '-'}</span></div>
            <div className="flex justify-between text-xs"><span className="text-muted-foreground">Avg Score</span><span className="text-foreground font-mono">{programs.length > 0 ? programs[programs.length - 1]?.average_score ?? '-' : '-'}</span></div>
            <div className="mt-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground uppercase">Activity Level</span>
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <div key={n} className="w-4 h-1.5 rounded-sm" style={{ backgroundColor: n <= Math.min(programs.length, 5) ? 'hsl(280,60%,60%)' : 'hsl(220,15%,20%)' }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-sm p-3 text-center">
          <p className="text-2xl font-mono font-semibold text-foreground">{tasks.length + collections.length + programs.length}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-1">Total Operations</p>
        </div>
        <div className="bg-card border border-border rounded-sm p-3 text-center">
          <p className="text-2xl font-mono font-semibold text-foreground">{totalMembers + totalTrainees}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-1">People Reached</p>
        </div>
        <div className="bg-card border border-border rounded-sm p-3 text-center">
          <p className="text-2xl font-mono font-semibold text-foreground">{totalResponses}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-1">Data Points</p>
        </div>
        <div className="bg-card border border-border rounded-sm p-3 text-center">
          <p className="text-2xl font-mono font-semibold text-[hsl(0,75%,55%)]">{totalEscalations}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-1">Escalations</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-sm p-4">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <HiExclamationTriangle className="w-4 h-4 text-[hsl(0,75%,55%)]" /> Escalation Log
        </h3>
        {allEscalations.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">No escalations recorded</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="pb-2 pr-4 font-medium">Member</th>
                  <th className="pb-2 pr-4 font-medium">Task</th>
                  <th className="pb-2 pr-4 font-medium">Severity</th>
                  <th className="pb-2 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody>
                {allEscalations.map((esc, i) => (
                  <tr key={i} className="border-b border-border/50 last:border-0">
                    <td className="py-2 pr-4 text-foreground">{esc?.member ?? 'Unknown'}</td>
                    <td className="py-2 pr-4 text-muted-foreground">{esc?.taskTitle ?? ''}</td>
                    <td className="py-2 pr-4"><Badge className={getSeverityColor(esc?.severity ?? '')}>{esc?.severity ?? 'N/A'}</Badge></td>
                    <td className="py-2 text-muted-foreground">{esc?.reason ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}


// --- Main Page ---
export default function Page() {
  const [activeScreen, setActiveScreen] = useState('dashboard')
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const [coordinationTasks, setCoordinationTasks] = useState<CoordinationResponse[]>([])
  const [collections, setCollections] = useState<DataCollectionResponse[]>([])
  const [trainingPrograms, setTrainingPrograms] = useState<TrainingResponse[]>([])
  const [activities, setActivities] = useState<ActivityItem[]>([])

  const [coordLoading, setCoordLoading] = useState(false)
  const [coordError, setCoordError] = useState<string | null>(null)
  const [collectionLoading, setCollectionLoading] = useState(false)
  const [collectionError, setCollectionError] = useState<string | null>(null)
  const [trainingLoading, setTrainingLoading] = useState(false)
  const [trainingError, setTrainingError] = useState<string | null>(null)

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const kpiData = {
    responseTime: { value: '2.4m', trend: -8, label: 'Avg Response Time' },
    qualityScore: { value: '94%', trend: 5, label: 'Quality Score' },
    taskCompletion: { value: '87%', trend: 3, label: 'Task Completion' },
    engagementRate: { value: '91%', trend: 2, label: 'Engagement Rate' },
    escalationCount: { value: '3', trend: -15, label: 'Escalations' },
  }

  useEffect(() => {
    if (sampleMode) {
      setCoordinationTasks([SAMPLE_COORDINATION])
      setCollections([SAMPLE_COLLECTION])
      setTrainingPrograms([SAMPLE_TRAINING])
      setActivities(SAMPLE_ACTIVITIES)
    } else {
      setCoordinationTasks([])
      setCollections([])
      setTrainingPrograms([])
      setActivities([])
    }
  }, [sampleMode])

  const escalationCount = coordinationTasks.reduce(
    (sum, t) => sum + (Array.isArray(t?.escalations) ? t.escalations.length : 0), 0
  )

  const handleCoordinationSubmit = useCallback(async (form: { description: string; members: string; priority: string }) => {
    setCoordLoading(true)
    setCoordError(null)
    setActiveAgentId(COORDINATION_AGENT_ID)
    try {
      const message = `Coordinate the following task with the team members.\n\nTask: ${form.description}\nTeam Members: ${form.members}\nPriority: ${form.priority}\n\nPlease assign the task, send WhatsApp messages to each member, track their responses, and report the coordination status.`
      const result = await callAIAgent(message, COORDINATION_AGENT_ID)
      if (result.success && result?.response?.result) {
        const data = result.response.result as CoordinationResponse
        setCoordinationTasks(prev => [...prev, data])
        const newActivity: ActivityItem = {
          id: `a-${Date.now()}`,
          agent: 'Coordination',
          member: form.members.split(',')[0]?.trim() ?? 'Team',
          action: (data?.task_title as string) ?? form.description.slice(0, 40),
          status: (data?.overall_status as string) ?? 'active',
          timestamp: 'Just now',
        }
        setActivities(prev => [newActivity, ...prev])
      } else {
        setCoordError(result?.error ?? result?.response?.message ?? 'Failed to coordinate task')
      }
    } catch {
      setCoordError('Network error. Please try again.')
    } finally {
      setCoordLoading(false)
      setActiveAgentId(null)
    }
  }, [])

  const handleCollectionSubmit = useCallback(async (form: { name: string; questions: { text: string; type: string }[]; recipients: string }) => {
    setCollectionLoading(true)
    setCollectionError(null)
    setActiveAgentId(DATA_COLLECTION_AGENT_ID)
    try {
      const questionsText = form.questions.map((q, i) => `${i + 1}. ${q.text} (${q.type})`).join('\n')
      const message = `Start a data collection campaign.\n\nCampaign Name: ${form.name}\nRecipients: ${form.recipients}\n\nQuestions:\n${questionsText}\n\nPlease create the campaign, send WhatsApp messages to each recipient with the questions, collect their responses, and provide a summary with completion metrics.`
      const result = await callAIAgent(message, DATA_COLLECTION_AGENT_ID)
      if (result.success && result?.response?.result) {
        const data = result.response.result as DataCollectionResponse
        setCollections(prev => [...prev, data])
        const newActivity: ActivityItem = {
          id: `a-${Date.now()}`,
          agent: 'Data Collection',
          member: form.recipients.split(',')[0]?.trim() ?? 'Team',
          action: (data?.campaign_title as string) ?? form.name,
          status: 'active',
          timestamp: 'Just now',
        }
        setActivities(prev => [newActivity, ...prev])
      } else {
        setCollectionError(result?.error ?? result?.response?.message ?? 'Failed to start campaign')
      }
    } catch {
      setCollectionError('Network error. Please try again.')
    } finally {
      setCollectionLoading(false)
      setActiveAgentId(null)
    }
  }, [])

  const handleTrainingSubmit = useCallback(async (form: { title: string; description: string; duration: string; type: string; trainees: string }) => {
    setTrainingLoading(true)
    setTrainingError(null)
    setActiveAgentId(TRAINING_AGENT_ID)
    try {
      const message = `Launch a ${form.type} program.\n\nTitle: ${form.title}\nDescription: ${form.description}\nDuration: ${form.duration}\nTrainees: ${form.trainees}\n\nPlease create the training modules, enroll the trainees, send WhatsApp messages with instructions, set up knowledge checks, and track their progress.`
      const result = await callAIAgent(message, TRAINING_AGENT_ID)
      if (result.success && result?.response?.result) {
        const data = result.response.result as TrainingResponse
        setTrainingPrograms(prev => [...prev, data])
        const newActivity: ActivityItem = {
          id: `a-${Date.now()}`,
          agent: 'Training',
          member: form.trainees.split(',')[0]?.trim() ?? 'Team',
          action: (data?.program_title as string) ?? form.title,
          status: 'active',
          timestamp: 'Just now',
        }
        setActivities(prev => [newActivity, ...prev])
      } else {
        setTrainingError(result?.error ?? result?.response?.message ?? 'Failed to launch training')
      }
    } catch {
      setTrainingError('Network error. Please try again.')
    } finally {
      setTrainingLoading(false)
      setActiveAgentId(null)
    }
  }, [])

  const renderDashboard = () => {
    const displayActivities = activities

    const leaderboard: { name: string; status: string }[] = []
    coordinationTasks.forEach(t => {
      const members = Array.isArray(t?.assigned_members) ? t.assigned_members : []
      members.forEach(m => {
        if (m?.name && !leaderboard.find(l => l.name === m.name)) {
          leaderboard.push({ name: m.name, status: m.status })
        }
      })
    })
    collections.forEach(c => {
      const recipients = Array.isArray(c?.recipients) ? c.recipients : []
      recipients.forEach(r => {
        if (r?.name && !leaderboard.find(l => l.name === r.name)) {
          leaderboard.push({ name: r.name, status: r.status })
        }
      })
    })
    trainingPrograms.forEach(p => {
      const trainees = Array.isArray(p?.trainees) ? p.trainees : []
      trainees.forEach(t => {
        if (t?.name && !leaderboard.find(l => l.name === t.name)) {
          leaderboard.push({ name: t.name, status: t.status })
        }
      })
    })

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <KpiCard label={kpiData.responseTime.label} value={kpiData.responseTime.value} trend={kpiData.responseTime.trend} />
          <KpiCard label={kpiData.qualityScore.label} value={kpiData.qualityScore.value} trend={kpiData.qualityScore.trend} />
          <KpiCard label={kpiData.taskCompletion.label} value={kpiData.taskCompletion.value} trend={kpiData.taskCompletion.trend} />
          <KpiCard label={kpiData.engagementRate.label} value={kpiData.engagementRate.value} trend={kpiData.engagementRate.trend} />
          <KpiCard label={kpiData.escalationCount.label} value={String(escalationCount > 0 ? escalationCount : kpiData.escalationCount.value)} trend={kpiData.escalationCount.trend} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-sm p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <FiActivity className="w-4 h-4 text-primary" /> Recent Activity
            </h3>
            {displayActivities.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <FiActivity className="w-8 h-8 text-muted-foreground/30 mb-2" />
                <p className="text-xs text-muted-foreground">No activity yet. Start using the workspaces to see updates here.</p>
              </div>
            ) : (
              <ScrollArea className="h-[320px]">
                <div className="space-y-1 pr-2">
                  {displayActivities.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.agent === 'Coordination' ? 'hsl(220,80%,60%)' : item.agent === 'Data Collection' ? 'hsl(160,70%,50%)' : 'hsl(280,60%,60%)' }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-foreground">{item.member}</span>
                          <span className="text-[10px] text-muted-foreground truncate">{item.action}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Badge className={`${getStatusColor(item.status)} text-[9px] px-1 py-0`}>{item.status}</Badge>
                          <span className="text-[10px] text-muted-foreground">{item.timestamp}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          <div className="space-y-4">
            <div className="bg-card border border-border rounded-sm p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <HiUserGroup className="w-4 h-4 text-[hsl(35,85%,55%)]" /> Team Members
              </h3>
              {leaderboard.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No team members tracked yet</p>
              ) : (
                <div className="space-y-1">
                  {leaderboard.slice(0, 8).map((member, i) => (
                    <div key={i} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground font-mono w-4">{i + 1}</span>
                        <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-[10px] font-medium text-foreground">{(member?.name ?? 'U').charAt(0)}</div>
                        <span className="text-xs text-foreground">{member?.name ?? 'Unknown'}</span>
                      </div>
                      <Badge className={`${getStatusColor(member?.status ?? '')} text-[10px] px-1.5 py-0`}>{member?.status ?? 'N/A'}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-card border border-border rounded-sm p-4">
              <h3 className="text-sm font-semibold mb-3">Quick Actions</h3>
              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => setActiveScreen('coordination')} className="bg-secondary/50 hover:bg-secondary border border-border rounded-sm p-3 text-center transition-colors group">
                  <HiUsers className="w-5 h-5 mx-auto text-[hsl(220,80%,60%)] mb-1 group-hover:scale-110 transition-transform" />
                  <p className="text-[10px] text-muted-foreground">New Task</p>
                </button>
                <button onClick={() => setActiveScreen('collection')} className="bg-secondary/50 hover:bg-secondary border border-border rounded-sm p-3 text-center transition-colors group">
                  <HiClipboardDocumentList className="w-5 h-5 mx-auto text-[hsl(160,70%,50%)] mb-1 group-hover:scale-110 transition-transform" />
                  <p className="text-[10px] text-muted-foreground">New Survey</p>
                </button>
                <button onClick={() => setActiveScreen('training')} className="bg-secondary/50 hover:bg-secondary border border-border rounded-sm p-3 text-center transition-colors group">
                  <HiAcademicCap className="w-5 h-5 mx-auto text-[hsl(280,60%,60%)] mb-1 group-hover:scale-110 transition-transform" />
                  <p className="text-[10px] text-muted-foreground">New Training</p>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const renderScreen = () => {
    switch (activeScreen) {
      case 'dashboard':
        return renderDashboard()
      case 'coordination':
        return (
          <CoordinationScreen
            tasks={coordinationTasks}
            loading={coordLoading}
            error={coordError}
            onSubmit={handleCoordinationSubmit}
          />
        )
      case 'collection':
        return (
          <DataCollectionScreen
            collections={collections}
            loading={collectionLoading}
            error={collectionError}
            onSubmit={handleCollectionSubmit}
          />
        )
      case 'training':
        return (
          <TrainingScreen
            programs={trainingPrograms}
            loading={trainingLoading}
            error={trainingError}
            onSubmit={handleTrainingSubmit}
          />
        )
      case 'analytics':
        return (
          <AnalyticsScreen
            tasks={coordinationTasks}
            collections={collections}
            programs={trainingPrograms}
          />
        )
      default:
        return renderDashboard()
    }
  }

  const screenTitles: Record<string, string> = {
    dashboard: 'Dashboard',
    coordination: 'Coordination Workspace',
    collection: 'Data Collection Workspace',
    training: 'Training Workspace',
    analytics: 'Analytics',
  }

  return (
    <PageErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        <aside className={`${sidebarCollapsed ? 'w-16' : 'w-60'} bg-[hsl(220,24%,8%)] border-r border-[hsl(220,18%,15%)] flex flex-col flex-shrink-0 transition-all duration-200 fixed inset-y-0 left-0 z-30`}>
          <div className={`p-4 border-b border-[hsl(220,18%,15%)] flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-2'}`}>
            <HiSignal className="w-6 h-6 text-primary flex-shrink-0" />
            {!sidebarCollapsed && <span className="text-sm font-semibold text-foreground tracking-tight">AgentHub</span>}
          </div>

          <nav className="flex-1 py-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activeScreen === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveScreen(item.id)}
                  className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-2' : 'px-4'} py-2.5 text-xs transition-colors ${isActive ? 'bg-[hsl(220,15%,15%)] text-foreground border-r-2 border-primary' : 'text-muted-foreground hover:text-foreground hover:bg-[hsl(220,15%,12%)]'}`}
                  title={item.label}
                >
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-primary' : ''}`} />
                  {!sidebarCollapsed && <span className="ml-3">{item.label}</span>}
                </button>
              )
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className="p-4 border-t border-[hsl(220,18%,15%)]">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest mb-2">Agents</p>
              {AGENTS.map(agent => (
                <AgentStatusCard
                  key={agent.id}
                  agentName={agent.name}
                  color={agent.color}
                  isActive={activeAgentId === agent.id}
                />
              ))}
            </div>
          )}

          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-3 border-t border-[hsl(220,18%,15%)] text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center"
          >
            {sidebarCollapsed ? <HiChevronDown className="w-4 h-4 -rotate-90" /> : <HiChevronDown className="w-4 h-4 rotate-90" />}
          </button>
        </aside>

        <div className={`flex-1 flex flex-col ${sidebarCollapsed ? 'ml-16' : 'ml-60'} transition-all duration-200`}>
          <header className="h-12 bg-[hsl(220,24%,8%)] border-b border-[hsl(220,18%,15%)] flex items-center justify-between px-4 flex-shrink-0 sticky top-0 z-20">
            <div className="flex items-center gap-3">
              <h1 className="text-sm font-semibold text-foreground">{screenTitles[activeScreen] ?? 'Dashboard'}</h1>
              {activeAgentId && (
                <div className="flex items-center gap-1.5 text-xs text-primary">
                  <FiLoader className="w-3 h-3 animate-spin" />
                  <span>Processing...</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-[10px] text-muted-foreground uppercase tracking-wide cursor-pointer">Sample Data</Label>
                <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
              </div>
              <button className="relative p-1.5 text-muted-foreground hover:text-foreground transition-colors">
                <HiBell className="w-5 h-5" />
                {escalationCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[hsl(0,75%,55%)] text-white text-[9px] font-bold rounded-full flex items-center justify-center">{escalationCount}</span>
                )}
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4">
            {renderScreen()}
          </main>
        </div>
      </div>
    </PageErrorBoundary>
  )
}
