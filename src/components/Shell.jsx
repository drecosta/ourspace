import { useEffect, useRef, useState } from 'react'
import {
  Bell, CalendarDays, CheckCheck, Home, ListTodo, NotebookPen, PiggyBank, Plus,
  Settings, Sparkles, Wallet,
} from 'lucide-react'
import { patch } from '../firebase/app'
import { useApp } from '../lib/context'
import { relativeTime } from '../lib/utils'
import { Avatar, BrandMark, Button, IconButton } from './UI'

const NAV = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'tasks', label: 'To-do', icon: ListTodo },
]

const QUICK = [
  { type: 'event', label: 'Calendar event', icon: CalendarDays },
  { type: 'task', label: 'Task', icon: ListTodo },
  { type: 'note', label: 'Shared note', icon: NotebookPen },
  { type: 'partnerNote', label: 'Message for partner', icon: Sparkles },
  { type: 'expense', label: 'Expense', icon: Wallet },
  { type: 'income', label: 'Income', icon: Wallet },
  { type: 'contribution', label: 'Savings contribution', icon: PiggyBank },
]

function NotificationPanel() {
  const { data, me } = useApp()
  const notifications = data.notifications || []
  const mine = [...notifications].filter((n) => n.recipient === me?.uid).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  const unread = mine.filter((n) => !n.read).length
  return (
    <div className="dropdown">
      <div className="dropdown__head">
        <strong>Notifications</strong>
        {unread > 0 && <button type="button" className="card__link" onClick={() => mine.filter((n) => !n.read).forEach((n) => patch(`households/${me.householdId}/notifications/${n.id}`, { read: true }))}><CheckCheck size={14} /> Mark all read</button>}
      </div>
      <div className="dropdown__list">
        {mine.length === 0 && <p className="muted small center" style={{ padding: 22 }}>You're all caught up.</p>}
        {mine.map((notification) => (
          <button type="button" key={notification.id} className={`dropdown__item ${notification.read ? '' : 'unread'}`}
            onClick={() => patch(`households/${me.householdId}/notifications/${notification.id}`, { read: true })}>
            <span className={`status-dot ${notification.read ? 'status-dot--off' : ''}`} />
            <span><strong>{notification.title}</strong><small>{notification.body}</small><small>{relativeTime(notification.createdAt)}</small></span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Shell({ children }) {
  const { me, partner, household, data, section, navigate, openForm, online } = useApp()
  const [notifyOpen, setNotifyOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const panelRef = useRef(null)
  const unread = (data.notifications || []).filter((n) => n.recipient === me?.uid && !n.read).length
  const unreadNotes = (data.notes || []).filter((n) => n.kind === 'partner' && n.author === partner?.uid && !n.read).length
  const partnerOnline = Boolean((data.presence || []).find((p) => p.id === partner?.uid)?.online)

  useEffect(() => {
    if (!notifyOpen) return undefined
    const close = (event) => { if (panelRef.current && !panelRef.current.contains(event.target)) setNotifyOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [notifyOpen])

  useEffect(() => {
    if (!quickOpen) return undefined
    const onPointer = (event) => { if (!event.target.closest('[data-quick]')) setQuickOpen(false) }
    const onKey = (event) => { if (event.key === 'Escape') setQuickOpen(false) }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [quickOpen])

  useEffect(() => { setQuickOpen(false); setNotifyOpen(false) }, [section])
  const toggleQuick = () => setQuickOpen((open) => !open)

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <button type="button" className="brand" onClick={() => navigate('home')} aria-label="OURSPACE home">
            <BrandMark />
            <span><span className="brand__name">OURSPACE</span><span className="brand__tag truncate">{online ? household?.name || 'Our household' : 'Reconnecting…'}</span></span>
          </button>
          <nav className="topnav" aria-label="Main navigation">
            {NAV.map(({ id, label }) => (
              <button type="button" key={id} className={`topnav__item ${section === id ? 'is-active' : ''}`} aria-current={section === id ? 'page' : undefined} onClick={() => navigate(id)}>
                {label}{id === 'notes' && unreadNotes > 0 && <i className="pip" aria-label={`${unreadNotes} unread`} />}
              </button>
            ))}
          </nav>
          <div className="topbar__end">
            <Button size="sm" variant="pop" icon={Plus} className="topbar__quick" data-quick aria-haspopup="menu" aria-expanded={quickOpen} onClick={toggleQuick}>Add</Button>
            <div className="topbar__bell" ref={panelRef}>
              <IconButton icon={Bell} label="Notifications" className={notifyOpen ? 'is-active' : ''} onClick={() => setNotifyOpen((open) => !open)} />
              {unread > 0 && <i className="pip" />}
              {notifyOpen && <NotificationPanel />}
            </div>
            <IconButton icon={Settings} label="Settings" className={section === 'settings' ? 'is-active' : ''} onClick={() => navigate('settings')} />
            <span className="topbar__people">
              <Avatar name={me?.name || 'Me'} src={me?.photoURL} size={34} />
              {partner && <Avatar name={partner.name} src={partner.photoURL} size={34} online={partnerOnline} />}
            </span>
          </div>
        </div>
      </header>

      <main className="main" key={section}>{children}</main>

      <div className="dock">
        <nav className="dock__nav" aria-label="Mobile navigation">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button type="button" key={id} className={`dock__item ${section === id ? 'is-active' : ''}`} aria-current={section === id ? 'page' : undefined} onClick={() => navigate(id)}>
              <Icon size={20} /><span>{label}</span>
              {id === 'notes' && unreadNotes > 0 && <i className="pip" />}
            </button>
          ))}
        </nav>
        <button type="button" className={`dock__add ${quickOpen ? 'is-open' : ''}`} data-quick aria-label="Quick add" aria-haspopup="menu" aria-expanded={quickOpen} onClick={toggleQuick}>
          <Plus size={24} />
        </button>
      </div>

      {quickOpen && (
        <div className="quick-menu" role="menu" data-quick>
          {QUICK.map(({ type, label, icon: Icon }) => (
            <button type="button" role="menuitem" className="quick-menu__item" key={type} onClick={() => { openForm(type); setQuickOpen(false) }}>
              <Icon size={18} />{label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
