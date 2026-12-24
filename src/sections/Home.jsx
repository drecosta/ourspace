import { useState } from 'react'
import {
  ArrowRight, CalendarDays, CheckCircle2, ListTodo, NotebookPen, PiggyBank, Receipt, Send, Sparkles, Wallet,
} from 'lucide-react'
import { patch } from '../firebase/app'
import { useApp } from '../lib/context'
import {
  DAILY_QUESTIONS, EVENT_CATEGORIES, categoryMeta, clamp, dateKey, daysUntil,
  formatDate, money, relativeTime, sum, timeLabel, untilLabel,
} from '../lib/utils'
import {
  Avatar, Badge, Button, Card, EmptyState, Input, ProgressBar, Stage, useToast,
} from '../components/UI'

const INSPIRATIONS = [
  'Small routines make a beautiful shared life. You are doing better than you think.',
  'A calm home starts with two people who talk about the little things.',
  'Today is a good day to make something easier for each other.',
  'Love is often just remembering the milk and asking how the day went.',
  'You do not have to do it all today. Just the next small thing.',
]

const ACTIVITY_ICONS = { calendar: CalendarDays, notebook: NotebookPen, wallet: Wallet, check: CheckCircle2, piggy: PiggyBank, sparkles: Sparkles }

const QUICK_ACTIONS = [
  { label: 'Event', icon: CalendarDays, type: 'event' },
  { label: 'Note', icon: NotebookPen, type: 'note' },
  { label: 'Expense', icon: Receipt, type: 'expense' },
  { label: 'Task', icon: ListTodo, type: 'task' },
]

/* Who is carrying what: open tasks for each of you, and the ones you share in the middle */
function SharedCircles({ mine, both, theirs, partnerName, onOpen }) {
  return (
    <button type="button" className="circles" onClick={onOpen} aria-label={`Open tasks: ${mine} yours, ${both} shared, ${theirs} for ${partnerName}`}>
      <svg viewBox="0 0 440 270" aria-hidden="true">
        <circle className="circles__side" cx="137" cy="135" r="133" />
        <circle className="circles__side" cx="303" cy="135" r="133" />
        <path className="circles__both" d="M220 31.1a133 133 0 0 1 0 207.8a133 133 0 0 1 0-207.8Z" />
      </svg>
      <span className="circles__label" style={{ left: '18%' }}><strong>{mine}</strong>You</span>
      <span className="circles__label circles__label--both" style={{ left: '50%' }}><strong>{both}</strong>Together</span>
      <span className="circles__label" style={{ left: '82%' }}><strong>{theirs}</strong>{partnerName}</span>
    </button>
  )
}

const More = ({ children, onClick }) => <button type="button" className="card__link" onClick={onClick}>{children} <ArrowRight size={14} /></button>

export default function Home() {
  const { data, me, partner, navigate, openForm } = useApp()
  const toast = useToast()
  const today = dateKey()
  const [answer, setAnswer] = useState('')
  const events = data.calendar || []
  const tasks = data.tasks || []
  const notes = data.notes || []
  const tx = data.transactions || []
  const goals = data.savings || []
  const activity = data.activity || []
  const partnerOnline = Boolean((data.presence || []).find((p) => p.id === partner?.uid)?.online)
  const firstName = (me?.name || 'there').split(' ')[0]
  const partnerFirst = partner?.name?.split(' ')[0] || 'Partner'

  const open = tasks.filter((task) => !task.completed)
  const todayTasks = open.filter((task) => !task.dueDate || task.dueDate === today)
  const outstanding = open.filter((task) => task.dueDate && task.dueDate < today)
  const focusTasks = [...outstanding, ...todayTasks]
  const ahead = events.filter((event) => event.startDate >= today).sort((a, b) => `${a.startDate}${a.startTime || ''}`.localeCompare(`${b.startDate}${b.startTime || ''}`))
  const upcoming = ahead.slice(0, 4)
  const recentNotes = [...notes].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 3)
  const unreadNotes = notes.filter((note) => note.author === partner?.uid && !note.read && note.kind === 'partner')
  const month = today.slice(0, 7)
  const monthTx = tx.filter((item) => (item.date || '').startsWith(month))
  const income = sum(monthTx.filter((item) => item.kind === 'income'))
  const expenses = sum(monthTx.filter((item) => item.kind === 'expense'))
  const budget = (data.budgets || []).find((item) => item.month === month)
  const limit = Number(budget?.limit) || 0
  const spentPercent = limit ? clamp((expenses / limit) * 100) : 0
  const recentExpenses = monthTx.filter((item) => item.kind === 'expense').sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3)
  const questionIndex = Math.floor(new Date(`${today}T00:00:00`).getTime() / 86400000) % DAILY_QUESTIONS.length
  const answers = (data.questions || []).find((item) => item.id === today)?.answers || {}
  const nextImportant = ahead.find((event) => event.important || ['birthday', 'anniversary'].includes(event.category))
  const countdown = nextImportant ? Math.max(0, daysUntil(nextImportant.startDate)) : 0

  const saveAnswer = async (event) => {
    event.preventDefault()
    if (!answer.trim()) return
    try {
      await patch(`households/${me.householdId}/questions/${today}`, { date: today, [`answers/${me.uid}`]: answer.trim() })
      setAnswer('')
      toast('Answer saved')
    } catch (err) { toast(err.message, 'error') }
  }

  return (
    <>
      <Stage className="stage--home">
        <div className="stage__split">
          <div>
            <p className="stage__sub">{new Date().toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1>Hello,<br />{firstName}.</h1>
            <p className="stage__sub">{partner ? `${partnerFirst} is ${partnerOnline ? 'online right now' : 'away at the moment'}.` : 'Invite your partner to share this space.'}</p>
            <div className="stage__actions">
              {QUICK_ACTIONS.map(({ label, icon, type }) => <Button key={type} variant={type === 'event' ? 'pop' : 'glass'} icon={icon} aria-label={`Add ${label.toLowerCase()}`} onClick={() => openForm(type)}>{label}</Button>)}
            </div>
          </div>
          <div className="stage__figure">
            <SharedCircles partnerName={partnerFirst} onOpen={() => navigate('tasks')}
              mine={open.filter((task) => task.assignee === me?.uid).length}
              both={open.filter((task) => task.assignee === 'both').length}
              theirs={open.filter((task) => partner && task.assignee === partner.uid).length} />
            <p>Open tasks between you</p>
          </div>
        </div>
      </Stage>

      <div className="sheet bento">
        <Card className={nextImportant ? 'span-5' : 'span-7'} title="Coming up" action={<More onClick={() => navigate('calendar')}>{ahead.length > 4 ? `All ${ahead.length}` : 'Calendar'}</More>}>
          {upcoming.length === 0 ? <EmptyState icon={CalendarDays} title="Nothing scheduled" message="Enjoy the open space." /> : (
            <div className="agenda">
              {upcoming.map((event) => (
                <button type="button" className="agenda__row" key={event.id} style={{ '--cat': categoryMeta(event.category, EVENT_CATEGORIES).color }} onClick={() => navigate('calendar')}>
                  <span className="date-block"><strong>{formatDate(event.startDate, { day: 'numeric' })}</strong>{formatDate(event.startDate, { month: 'short' })}</span>
                  <span className="agenda__text"><strong>{event.title}</strong><small>{untilLabel(event.startDate)} · {timeLabel(event.startTime) || 'All day'}</small></span>
                </button>
              ))}
            </div>
          )}
        </Card>

        {nextImportant && (
          <button type="button" className="card card--pop span-3 countdown-tile" onClick={() => navigate('calendar')}>
            <span className="countdown-tile__n">{countdown}</span>
            <span><strong>{countdown === 1 ? 'day' : 'days'} until</strong>{nextImportant.title}<small>{formatDate(nextImportant.startDate, { weekday: 'long', day: 'numeric', month: 'long' })}</small></span>
          </button>
        )}

        <Card className={nextImportant ? 'span-4' : 'span-5'} title="Money this month" action={<More onClick={() => navigate('budget')}>Budget</More>}>
          <div className="figure">{money(expenses)}</div>
          <p className="muted" style={{ marginBottom: 14 }}>spent{limit ? ` of ${money(limit)}` : ', no limit set'} · {money(income)} in</p>
          <ProgressBar value={spentPercent} height={10} tone={limit && expenses > limit ? 'danger' : spentPercent > 80 ? 'amber' : 'sage'} />
          <div className="plain-rows">
            {recentExpenses.map((item) => <div key={item.id}><span className="truncate">{item.title}</span><strong>{money(item.amount)}</strong></div>)}
          </div>
        </Card>

        <Card className="span-7" title="On the fridge" action={<More onClick={() => navigate('notes')}>Notes</More>} badge={unreadNotes.length > 0 && <Badge tone="pop">{unreadNotes.length} new from {partnerFirst}</Badge>}>
          {recentNotes.length === 0 ? <EmptyState icon={NotebookPen} title="No notes yet" message="Leave the first one." /> : (
            <div className="fridge">
              {recentNotes.map((note) => (
                <button type="button" key={note.id} className="sticky note-tone" style={{ '--note': note.color || '#F7F4EE' }} onClick={() => navigate('notes')}>
                  <strong>{note.title}</strong><span>{note.body}</span><small>{note.authorName?.split(' ')[0] || 'Someone'} · {relativeTime(note.createdAt)}</small>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="span-5 card--tint" title="Question of the day">
          <p className="question">{DAILY_QUESTIONS[questionIndex]}</p>
          <div className="answers">
            <div><Avatar name={me?.name} src={me?.photoURL} size={34} /><p className={answers[me?.uid] ? '' : 'muted'}>{answers[me?.uid] || 'You have not answered yet'}</p></div>
            <div><Avatar name={partnerFirst} src={partner?.photoURL} size={34} /><p className={answers[partner?.uid] ? '' : 'muted'}>{answers[partner?.uid] || `${partnerFirst} has not answered yet`}</p></div>
          </div>
          <form className="row" onSubmit={saveAnswer}>
            <Input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer…" aria-label="Daily question answer" />
            <Button type="submit" className="btn--round" icon={Send} disabled={!answer.trim()} aria-label="Save answer" />
          </form>
        </Card>

        <Card className="span-4" title="For today" action={<More onClick={() => navigate('tasks')}>All tasks</More>}>
          {focusTasks.length === 0 ? <EmptyState icon={CheckCircle2} title="You're all caught up" message="No tasks needing attention today." /> : (
            <div className="plain-rows plain-rows--tall">
              {focusTasks.slice(0, 5).map((task) => (
                <div key={task.id}>
                  <span><strong>{task.title}</strong><small>{task.assignee === 'both' ? 'Both of us' : task.assignee === me?.uid ? 'Yours' : partnerFirst}</small></span>
                  {task.dueDate && task.dueDate < today && <Badge tone="danger">Overdue</Badge>}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="span-4" title="Saving for" action={<More onClick={() => navigate('budget')}>Goals</More>}>
          {goals.length === 0 ? <EmptyState icon={PiggyBank} title="No goals yet" message="Start saving for something you both want." /> : (
            <div className="stack">
              {goals.slice(0, 3).map((goal) => {
                const saved = sum(Object.values(goal.contributions || {}))
                return (
                  <div className="goal-line" key={goal.id}>
                    <span className="goal-line__icon">{goal.emoji || '🎯'}</span>
                    <div><strong>{goal.title}</strong><ProgressBar value={clamp((saved / (Number(goal.target) || 1)) * 100)} height={8} /><small>{money(saved)} of {money(goal.target)}</small></div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        <Card className="span-4" title="Lately">
          {activity.length === 0 ? <EmptyState icon={Sparkles} title="A fresh start" message="Your shared activity will appear here." /> : (
            <div className="stack" style={{ gap: 14 }}>
              {[...activity].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5).map((item) => {
                const person = item.actor === me?.uid ? me : partner
                const Icon = ACTIVITY_ICONS[item.icon] || Sparkles
                return (
                  <div className="activity" key={item.id}>
                    <span className="activity__icon"><Icon size={16} /></span>
                    <span><strong>{person?.name?.split(' ')[0] || 'Someone'}</strong> {item.action}<small>{item.detail} · {relativeTime(item.createdAt)}</small></span>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        <p className="inspiration">{INSPIRATIONS[questionIndex % INSPIRATIONS.length]}</p>
      </div>
    </>
  )
}
