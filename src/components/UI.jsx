import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Check, Info, X } from 'lucide-react'

/* Two circles sharing a space: the OURSPACE mark, also drawn large as a backdrop */
export function BrandMark({ large = false }) {
  const size = large ? 28 : 22
  return (
    <span className={`brand__mark ${large ? 'brand__mark--lg' : ''}`} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.7">
        <circle cx="7.6" cy="11" r="5.6" /><circle cx="14.4" cy="11" r="5.6" />
      </svg>
    </span>
  )
}

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const show = useCallback((message, tone = 'success') => {
    const id = `${Date.now()}${Math.random()}`
    setToasts((current) => [...current, { id, message, tone }])
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 3800)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div className={`toast toast--${toast.tone}`} key={toast.id}>
            {toast.tone === 'error' ? <AlertTriangle size={17} /> : toast.tone === 'info' ? <Info size={17} /> : <Check size={17} />}
            <span>{toast.message}</span>
            <button type="button" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))} aria-label="Dismiss notification"><X size={15} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext) || (() => {})

export function Button({ children, variant = 'primary', size = 'md', icon: Icon, className = '', ...props }) {
  return (
    <button type="button" className={`btn btn--${variant} btn--${size} ${className}`} {...props}>
      {Icon && <Icon size={size === 'sm' ? 15 : 17} />}
      {children}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className = '', size = 18, ...props }) {
  return (
    <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...props}>
      <Icon size={size} />
    </button>
  )
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal__head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({ open, title = 'Are you sure?', message, confirmLabel = 'Delete', onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" footer={
      <>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={() => { onConfirm(); onClose() }}>{confirmLabel}</Button>
      </>
    }>
      <p className="muted">{message}</p>
    </Modal>
  )
}

export function Field({ label, hint, error, required, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field__label">{label}{required && <em> *</em>}</span>}
      {children}
      {error ? <span className="field__error">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  )
}

export function Input(props) {
  return <input className="input" {...props} />
}
export function Textarea(props) {
  return <textarea className="input textarea" rows={3} {...props} />
}
export function Select({ children, ...props }) {
  return <select className="input select" {...props}>{children}</select>
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <input type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} />
      <span className="toggle" aria-hidden="true" />
    </label>
  )
}

export function Card({ children, className = '', title, action, badge, subtitle, style }) {
  return (
    <section className={`card ${className}`} style={style}>
      {(title || action) && (
        <div className="card__head">
          <div className="card__heading">
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {badge}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="empty-state">
      {Icon && <span className="empty-state__icon"><Icon size={24} /></span>}
      <strong>{title}</strong>
      {message && <p>{message}</p>}
      {action}
    </div>
  )
}

export function ProgressBar({ value, color, label, tone = 'sage', height = 6 }) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div className="progress-wrap">
      {label && <div className="progress-label"><span>{label}</span><strong>{Math.round(percent)}%</strong></div>}
      <div className="progress" style={{ height }}>
        <div className={`progress__fill progress__fill--${tone}`} style={{ width: `${percent}%`, background: color }} />
      </div>
    </div>
  )
}

export function Avatar({ name = '', src, size = 36, color, online, className = '', style }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?'
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size, fontSize: size * 0.36, background: color, ...style }} title={name}>
      {src ? <img src={src} alt={name} /> : initials}
      {online !== undefined && <i className={`avatar__dot ${online ? 'online' : ''}`} />}
    </span>
  )
}

export function Badge({ children, tone = 'neutral', className = '' }) {
  return <span className={`badge badge--${tone} ${className}`}>{children}</span>
}

export function Tabs({ tabs, active, onChange, className = '', style }) {
  return (
    <div className={`tabs ${className}`} style={style} role="tablist">
      {tabs.map((tab) => (
        <button type="button" role="tab" aria-selected={active === tab.id} key={tab.id}
          className={`tabs__item ${active === tab.id ? 'is-active' : ''}`} onClick={() => onChange(tab.id)}>
          {tab.icon && <tab.icon size={16} />}
          {tab.label}
          {tab.count !== undefined && <span className="tabs__count">{tab.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Countdown({ days, title, meta }) {
  return (
    <div className="countdown">
      <span className="countdown__days">{days}<small>{days === 1 ? 'day' : 'days'}</small></span>
      <span className="countdown__text"><strong>{title}</strong><small>{meta}</small></span>
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} />
}

/* The full-width colour band that opens every section. Cards below it rise up over its edge. */
export function Stage({ title, subtitle, actions, children, className = '' }) {
  return (
    <header className={`stage ${className}`}>
      <div className="stage__inner">
        {(title || actions) && (
          <div className="stage__head">
            <div>
              <h1>{title}</h1>
              {subtitle && <p className="stage__sub">{subtitle}</p>}
            </div>
            {actions && <div className="stage__actions">{actions}</div>}
          </div>
        )}
        {children}
      </div>
    </header>
  )
}
