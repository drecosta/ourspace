import { useMemo, useState } from 'react'
import { CalendarDays, Check, CircleCheck, Pencil, Plus, Trash2 } from 'lucide-react'
import { destroy, logActivity, notify, patch, stamp } from '../firebase/app'
import { useApp } from '../lib/context'
import { capitalise, dateKey, formatDate } from '../lib/utils'
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, IconButton, ProgressBar, Stage, Tabs, useToast,
} from '../components/UI'

const PRIORITY = {
  low: { label: 'Low', tone: 'neutral' },
  medium: { label: 'Medium', tone: 'blue' },
  high: { label: 'High', tone: 'danger' },
}

function celebrate() {
  const container = document.createElement('div')
  container.className = 'confetti'
  const colors = ['#cdea7a', '#143a2c', '#ffb27a', '#ffb3cb', '#a8c4ff']
  for (let i = 0; i < 28; i += 1) {
    const piece = document.createElement('i')
    piece.style.left = `${45 + Math.random() * 10}%`
    piece.style.top = '50%'
    piece.style.background = colors[i % colors.length]
    piece.style.animationDelay = `${Math.random() * 0.25}s`
    piece.style.transform = `translate(${Math.random() * 160 - 80}px, ${Math.random() * 60 - 30}px)`
    container.appendChild(piece)
  }
  document.body.appendChild(container)
  setTimeout(() => container.remove(), 1300)
}

export default function Tasks() {
  const { data, me, partner, householdId, openForm } = useApp()
  const toast = useToast()
  const [filter, setFilter] = useState('all')
  const [confirm, setConfirm] = useState(null)
  const tasks = useMemo(() => data.tasks || [], [data.tasks])
  const today = dateKey()

  const toggle = async (task) => {
    const completed = !task.completed
    try {
      await patch(`households/${householdId}/tasks/${task.id}`, {
        completed, completedAt: completed ? stamp() : null, updatedAt: stamp(),
      })
      if (completed) {
        celebrate()
        await logActivity(householdId, me?.uid, 'completed a task', task.title, 'check')
        if (task.assignee === 'both' || (task.assignee && task.assignee !== me?.uid)) {
          await notify({
            householdId, recipient: partner?.uid, type: 'taskDone', entityId: task.id,
            title: 'Task completed', body: `${me?.name || 'Your partner'} finished “${task.title}”`,
          })
        }
      }
    } catch (err) { toast(err.message, 'error') }
  }

  const remove = async () => {
    try { await destroy(`households/${householdId}/tasks/${confirm.id}`); toast('Task deleted') }
    catch (err) { toast(err.message, 'error') }
    setConfirm(null)
  }

  const counts = {
    all: tasks.length,
    mine: tasks.filter((task) => task.assignee === me?.uid || task.assignee === 'both').length,
    partner: tasks.filter((task) => task.assignee === partner?.uid || task.assignee === 'both').length,
    shared: tasks.filter((task) => task.assignee === 'both').length,
    completed: tasks.filter((task) => task.completed).length,
    overdue: tasks.filter((task) => !task.completed && task.dueDate && task.dueDate < today).length,
  }
  const done = counts.completed
  const progress = tasks.length ? (done / tasks.length) * 100 : 0
  const visible = useMemo(() => {
    const filtered = tasks.filter((task) => {
      if (filter === 'mine') return task.assignee === me?.uid || task.assignee === 'both'
      if (filter === 'partner') return task.assignee === partner?.uid || task.assignee === 'both'
      if (filter === 'shared') return task.assignee === 'both'
      if (filter === 'completed') return task.completed
      if (filter === 'overdue') return !task.completed && task.dueDate && task.dueDate < today
      if (filter === 'open') return !task.completed
      return true
    })
    const priority = { high: 0, medium: 1, low: 2 }
    return filtered.sort((a, b) => Number(a.completed) - Number(b.completed) || (priority[a.priority] ?? 1) - (priority[b.priority] ?? 1) || String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')))
  }, [tasks, filter, me?.uid, partner?.uid, today])

  const groups = [
    { id: 'overdue', title: 'Overdue', items: visible.filter((task) => !task.completed && task.dueDate && task.dueDate < today) },
    { id: 'today', title: 'Today', items: visible.filter((task) => !task.completed && task.dueDate === today) },
    { id: 'later', title: 'Coming up', items: visible.filter((task) => !task.completed && task.dueDate > today) },
    { id: 'anytime', title: 'Any time', items: visible.filter((task) => !task.completed && !task.dueDate) },
    { id: 'done', title: 'Done', items: visible.filter((task) => task.completed) },
  ].filter((group) => group.items.length > 0)

  return (
    <>
      <Stage title={tasks.length === 0 ? 'Nothing to do' : tasks.length === done ? 'All done' : `${tasks.length - done} to do`}
        subtitle={`${counts.overdue ? `${counts.overdue} overdue. ` : ''}${done} of ${tasks.length} finished together.`}
        actions={<Button variant="pop" icon={Plus} onClick={() => openForm('task')}>New task</Button>}>
        <ProgressBar value={progress} height={14} />
        <Tabs active={filter} onChange={setFilter} tabs={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'mine', label: 'Mine', count: counts.mine },
          { id: 'partner', label: `${partner?.name?.split(' ')[0] || 'Partner'}'s`, count: counts.partner },
          { id: 'shared', label: 'Shared', count: counts.shared },
          { id: 'open', label: 'Open', count: counts.all - counts.completed },
          { id: 'completed', label: 'Completed', count: counts.completed },
          { id: 'overdue', label: 'Overdue', count: counts.overdue },
        ]} />
      </Stage>
      <div className="sheet task-board">
        {groups.length === 0 && (
          <Card><EmptyState icon={CircleCheck} title={filter === 'overdue' ? 'Nothing overdue' : 'All clear here'} message="Add a task or enjoy the calm." action={<Button size="sm" icon={Plus} onClick={() => openForm('task')}>New task</Button>} /></Card>
        )}
        {groups.map((group) => (
          <Card key={group.id} className={`task-group task-group--${group.id}`} title={group.title} action={<span className="task-group__count">{group.items.length}</span>}>
            {group.items.map((task) => {
              const priority = PRIORITY[task.priority] || PRIORITY.medium
              const assignee = task.assignee === 'both' ? 'Both of us' : task.assignee === me?.uid ? 'You' : partner?.name?.split(' ')[0]
              return (
                <div className={`task-row ${task.completed ? 'is-done' : ''}`} key={task.id}>
                  <button type="button" className={`task-check ${task.completed ? 'is-done' : ''}`} onClick={() => toggle(task)} aria-label={task.completed ? 'Reopen task' : 'Complete task'}><Check size={15} strokeWidth={3} /></button>
                  <span className="task-row__main">
                    <span className="task-row__title">{task.title}</span>
                    {task.description && <span className="task-row__desc">{task.description}</span>}
                    <span className="task-meta">
                      {task.priority === 'high' && <Badge tone={priority.tone}>High priority</Badge>}
                      {task.priority === 'low' && <Badge>Low priority</Badge>}
                      <Badge>{assignee || 'Shared'}</Badge>
                      {task.category && <Badge>{capitalise(task.category)}</Badge>}
                      {task.dueDate && <Badge><CalendarDays size={12} />{formatDate(task.dueDate)}</Badge>}
                    </span>
                  </span>
                  <span className="task-row__actions">
                    <IconButton icon={Pencil} size={16} label="Edit task" onClick={() => openForm('task', { item: task })} />
                    <IconButton icon={Trash2} size={16} label="Delete task" onClick={() => setConfirm(task)} />
                  </span>
                </div>
              )
            })}
          </Card>
        ))}
      </div>
      <ConfirmDialog open={Boolean(confirm)} onClose={() => setConfirm(null)} onConfirm={remove} title="Delete this task?" message="It will disappear from both of your lists." />
    </>
  )
}
