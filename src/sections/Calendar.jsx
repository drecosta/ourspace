import { useMemo, useState } from 'react'
import {
  CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Plus, Repeat2, Star, Trash2,
} from 'lucide-react'
import { destroy } from '../firebase/app'
import { useApp } from '../lib/context'
import {
  EVENT_CATEGORIES, addDays, categoryMeta, dateKey, daysUntil, formatDate, parseDate, timeLabel, untilLabel, capitalise,
} from '../lib/utils'
import {
  Badge, Button, Card, ConfirmDialog, Countdown, EmptyState, IconButton, Modal, Stage, Tabs, useToast,
} from '../components/UI'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function EventDetails({ event, onClose }) {
  const { me, partner, openForm, householdId } = useApp()
  const [confirm, setConfirm] = useState(false)
  const toast = useToast()
  if (!event) return null
  const category = categoryMeta(event.category, EVENT_CATEGORIES)
  const creator = event.createdBy === me?.uid ? me : partner
  const assignee = event.assignee === 'both' ? 'both of us' : event.assignee === me?.uid ? me?.name : partner?.name
  const remove = async () => {
    await destroy(`households/${householdId}/calendar/${event.id}`)
    toast('Event deleted')
    setConfirm(false)
    onClose()
  }
  return (
    <>
      <Modal open onClose={onClose} title={event.title} subtitle={formatDate(event.startDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        footer={<>
          <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Delete</Button>
          <span style={{ flex: 1 }} />
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button onClick={() => { onClose(); openForm('event', { item: event }) }}>Edit event</Button>
        </>}>
        <div className="stack" style={{ gap: 14 }}>
          <div className="row row--wrap">
            <Badge tone="sage"><i className="dot" style={{ background: category.color }} />{category.label}</Badge>
            {event.important && <Badge tone="amber"><Star size={12} /> Important</Badge>}
            {event.recurrence && event.recurrence !== 'none' && <Badge tone="blue"><Repeat2 size={12} /> {capitalise(event.recurrence)}</Badge>}
          </div>
          <div className="detail-row"><Clock size={17} /><span>{timeLabel(event.startTime)}{event.endTime ? ` – ${timeLabel(event.endTime)}` : ''}</span></div>
          {event.location && <div className="detail-row"><MapPin size={17} /><span>{event.location}</span></div>}
          <div className="detail-row"><CalendarClock size={17} /><span>For {assignee || 'both of us'}</span></div>
          {event.description && <p className="muted" style={{ lineHeight: 1.6 }}>{event.description}</p>}
          <p className="tiny muted">Added by {creator?.name || 'your partner'}{event.reminder && event.reminder !== 'none' ? ` · Reminder ${event.reminder} before` : ''}</p>
        </div>
      </Modal>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} title="Delete this event?" message="This event will be removed for both of you." />
    </>
  )
}

export default function Calendar() {
  const { data, me, partner, openForm } = useApp()
  const [view, setView] = useState('month')
  const [cursor, setCursor] = useState(() => parseDate(dateKey()))
  const [details, setDetails] = useState(null)

  const events = useMemo(() => [...(data.calendar || [])].sort((a, b) => `${a.startDate}${a.startTime || ''}`.localeCompare(`${b.startDate}${b.startTime || ''}`)), [data.calendar])
  const byDate = useMemo(() => {
    const map = {}
    events.forEach((event) => {
      if (!event.startDate) return
      if (!map[event.startDate]) map[event.startDate] = []
      map[event.startDate].push(event)
    })
    return map
  }, [events])

  const monthLabel = cursor.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' })
  const gridStart = view === 'week'
    ? addDays(cursor, -((cursor.getDay() + 6) % 7))
    : addDays(new Date(cursor.getFullYear(), cursor.getMonth(), 1), -((new Date(cursor.getFullYear(), cursor.getMonth(), 1).getDay() + 6) % 7))
  const cells = view === 'week' ? 7 : 42
  const days = Array.from({ length: cells }, (_, index) => addDays(gridStart, index))
  const today = dateKey()

  const change = (amount) => setCursor((current) => {
    const next = new Date(current)
    if (view === 'day') next.setDate(next.getDate() + amount)
    else if (view === 'week') next.setDate(next.getDate() + amount * 7)
    else next.setMonth(next.getMonth() + amount)
    return next
  })

  const upcoming = events.filter((event) => event.startDate >= today).slice(0, 5)
  const important = events.filter((event) => event.important || ['birthday', 'anniversary'].includes(event.category)).filter((event) => event.startDate >= today).slice(0, 4)
  const title = view === 'day' ? formatDate(dateKey(cursor), { weekday: 'long', day: 'numeric', month: 'long' }) : view === 'week' ? `Week of ${formatDate(dateKey(gridStart))}` : monthLabel

  return (
    <>
      <Stage title={title} actions={
        <>
          <Tabs tabs={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }, { id: 'day', label: 'Day' }]} active={view} onChange={setView} />
          <div className="stepper">
            <IconButton icon={ChevronLeft} label="Previous" onClick={() => change(-1)} />
            <button type="button" onClick={() => setCursor(parseDate(today))}>Today</button>
            <IconButton icon={ChevronRight} label="Next" onClick={() => change(1)} />
          </div>
          <Button variant="pop" icon={Plus} onClick={() => openForm('event', { initial: { startDate: today } })}>New event</Button>
        </>
      } />
      <div className="sheet grid grid--calendar">
          <Card className="card--calendar">
            {view === 'month' && (
              <div className="calendar-grid">
                {WEEKDAYS.map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
                {days.map((day) => {
                  const key = dateKey(day)
                  const dayEvents = byDate[key] || []
                  return (
                    <div key={key} className={`calendar-day ${day.getMonth() !== cursor.getMonth() ? 'is-muted' : ''} ${key === today ? 'is-today' : ''}`}
                      onClick={() => openForm('event', { initial: { startDate: key } })}>
                      <button type="button" className="calendar-day__num" aria-label={`Add an event on ${formatDate(key, { day: 'numeric', month: 'long' })}`}>{day.getDate()}</button>
                      <span className="calendar-day__events">
                        {dayEvents.slice(0, 3).map((event) => (
                          <button type="button" className="event-pill" key={event.id} onClick={(e) => { e.stopPropagation(); setDetails(event) }}
                            style={{ '--cat': categoryMeta(event.category, EVENT_CATEGORIES).color }} title={event.title} aria-label={event.title}>
                            <i /><span>{event.title}</span>
                          </button>
                        ))}
                        {dayEvents.length > 3 && <span className="calendar-day__more">+{dayEvents.length - 3} more</span>}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
            {view === 'week' && (
              <div className="week-grid">
                {days.map((day) => {
                  const key = dateKey(day)
                  return (
                    <div key={key} className={`week-col ${key === today ? 'is-today' : ''}`}>
                      <h4>{WEEKDAYS[(day.getDay() + 6) % 7]}<span>{day.getDate()}</span></h4>
                      <div className="week-col__events">
                        {(byDate[key] || []).map((event) => (
                          <button type="button" key={event.id} className="week-event" style={{ '--cat': categoryMeta(event.category, EVENT_CATEGORIES).color }} onClick={() => setDetails(event)}>
                            <strong>{event.title}</strong>{timeLabel(event.startTime)}
                          </button>
                        ))}
                        <button type="button" className="week-add" aria-label={`Add an event on ${key}`} onClick={() => openForm('event', { initial: { startDate: key } })}><Plus size={16} /></button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            {view === 'day' && (
              <div className="agenda-list">
                {(byDate[dateKey(cursor)] || []).length === 0 && <EmptyState icon={CalendarDays} title="Nothing planned" message="A free day — enjoy it, or add something to look forward to." action={<Button size="sm" onClick={() => openForm('event', { initial: { startDate: dateKey(cursor) } })}>Add event</Button>} />}
                {(byDate[dateKey(cursor)] || []).map((event) => (
                  <button type="button" className="agenda-row" key={event.id} onClick={() => setDetails(event)}>
                    <span className="agenda-row__time">{timeLabel(event.startTime) || 'All day'}</span>
                    <span className="dot" style={{ background: categoryMeta(event.category, EVENT_CATEGORIES).color }} />
                    <span><strong>{event.title}</strong><small>{categoryMeta(event.category, EVENT_CATEGORIES).label} · {event.assignee === 'both' ? 'Both of us' : event.assignee === me?.uid ? me?.name : partner?.name}</small></span>
                  </button>
                ))}
              </div>
            )}
            <div className="legend">
              {EVENT_CATEGORIES.map((category) => <span key={category.id}><i style={{ background: category.color }} />{category.label}</span>)}
            </div>
          </Card>

        <div className="stack">
          <Card title="Coming up">
            {upcoming.length === 0 ? <EmptyState icon={CalendarClock} title="No upcoming events" message="Your calendar is clear for now." /> : (
              <div className="agenda">
                {upcoming.map((event) => (
                  <button type="button" key={event.id} className="agenda__row" style={{ '--cat': categoryMeta(event.category, EVENT_CATEGORIES).color }} onClick={() => setDetails(event)}>
                    <span className="date-block"><strong>{formatDate(event.startDate, { day: 'numeric' })}</strong>{formatDate(event.startDate, { month: 'short' })}</span>
                    <span className="agenda__text"><strong>{event.title}</strong><small>{untilLabel(event.startDate)} · {timeLabel(event.startTime)}</small></span>
                  </button>
                ))}
              </div>
            )}
          </Card>
          <Card className="card--tint" title="Counting down to">
            {important.length === 0 ? <EmptyState icon={Star} title="No important dates yet" message="Mark an event as important to see it here." /> : important.map((event) => (
              <Countdown key={event.id} days={Math.max(0, daysUntil(event.startDate))} title={event.title} meta={formatDate(event.startDate, { day: 'numeric', month: 'long' })} />
            ))}
          </Card>
        </div>
      </div>
      {details && <EventDetails event={details} onClose={() => setDetails(null)} />}
    </>
  )
}
