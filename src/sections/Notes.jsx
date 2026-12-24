import { useMemo, useState } from 'react'
import {
  CheckCheck, Lightbulb, ListChecks, NotebookPen,
  Pencil, Plus, Search, ShoppingBasket, Sparkles, Trash2,
} from 'lucide-react'
import { destroy, patch } from '../firebase/app'
import { useApp } from '../lib/context'
import { capitalise, relativeTime } from '../lib/utils'
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, IconButton, Input,
  Stage, Tabs, useToast,
} from '../components/UI'

const REACTIONS = ['❤️', '👍', '😊', '🎉', '🙏']
const CATEGORY_ICONS = { shopping: ShoppingBasket, ideas: Lightbulb, plans: ListChecks, reminder: Sparkles, important: Sparkles, general: NotebookPen }

function NoteCard({ note, onEdit, onDelete, mine }) {
  const { householdId, me } = useApp()
  const toast = useToast()
  const [confirm, setConfirm] = useState(false)
  const author = mine ? me : null
  const category = note.category || 'general'
  const Icon = CATEGORY_ICONS[category] || NotebookPen
  const reactions = note.reactions || {}
  const toggleReaction = (emoji) => {
    const current = reactions[emoji] || []
    const next = current.includes(me?.uid) ? current.filter((id) => id !== me?.uid) : [...current, me?.uid]
    patch(`households/${householdId}/notes/${note.id}`, { [`reactions/${emoji}`]: next }).catch((err) => toast(err.message, 'error'))
  }
  const markRead = () => patch(`households/${householdId}/notes/${note.id}`, { read: true })

  return (
    <>
      <div className={`note-card note-tone ${!mine && !note.read ? 'is-unread' : ''}`} style={{ '--note': note.color || '#F7F4EE' }}>
        <div className="note-card__top">
          <span><Icon size={14} />{capitalise(category)}</span>
          {!mine && !note.read && <Badge tone="solid">New</Badge>}
        </div>
        <div className="note-card__title">{note.title}</div>
        <div className="note-card__body">{note.body}</div>
        <div className="reaction-row">
          {REACTIONS.map((emoji) => (
            <button type="button" key={emoji} className={`reaction ${(reactions[emoji] || []).length > 0 ? 'has-count' : ''} ${(reactions[emoji] || []).includes(me?.uid) ? 'is-active' : ''}`} onClick={() => toggleReaction(emoji)} title={`React with ${emoji}`}>
              {emoji} {(reactions[emoji] || []).length > 0 ? reactions[emoji].length : ''}
            </button>
          ))}
        </div>
        <div className="note-card__foot">
          <span className="tiny muted">{note.authorName || author?.name || 'Your partner'} · {relativeTime(note.createdAt)}</span>
          <span className="note-card__actions">
            {!mine && !note.read && <IconButton icon={CheckCheck} size={15} label="Mark as read" onClick={markRead} />}
            <IconButton icon={Pencil} size={15} label="Edit note" onClick={() => onEdit(note)} />
            <IconButton icon={Trash2} size={15} label="Delete note" onClick={() => setConfirm(true)} />
          </span>
        </div>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => onDelete(note)} title="Delete this note?" message="It will be removed for both of you." />
    </>
  )
}

export default function Notes() {
  const { data, me, partner, householdId, openForm } = useApp()
  const toast = useToast()
  const [tab, setTab] = useState('shared')
  const [search, setSearch] = useState('')
  const notes = data.notes || []
  const shared = notes.filter((note) => note.kind === 'shared' || !note.kind)
  const toPartner = notes.filter((note) => note.kind === 'partner' && note.author === me?.uid)
  const fromPartner = notes.filter((note) => note.kind === 'partner' && note.author === partner?.uid)
  const unread = fromPartner.filter((note) => !note.read).length
  const source = tab === 'shared' ? shared : tab === 'to' ? toPartner : fromPartner
  const filtered = useMemo(() => [...source].filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), [source, search])
  const titles = { shared: 'Shared notes', to: `Notes for ${partner?.name || 'my partner'}`, from: `Notes from ${partner?.name || 'my partner'}` }
  const subtitles = {
    shared: 'Household lists, ideas and everything worth remembering.',
    to: 'Leave something thoughtful for your partner.',
    from: 'Little messages left just for you.',
  }

  return (
    <>
      <Stage title="Notes" subtitle={subtitles[tab]} actions={
        <>
          <div className="search-box"><Search size={17} /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notes…" aria-label="Search notes" /></div>
          <Button variant="pop" icon={Plus} onClick={() => openForm('note', { initial: { kind: tab === 'to' ? 'partner' : 'shared' } })}>Write a note</Button>
        </>
      }>
        <Tabs tabs={[
          { id: 'shared', label: 'Shared', count: shared.length },
          { id: 'to', label: `For ${partner?.name?.split(' ')[0] || 'my partner'}`, count: toPartner.length },
          { id: 'from', label: `From ${partner?.name?.split(' ')[0] || 'my partner'}`, count: unread ? `${unread} new` : fromPartner.length },
        ]} active={tab} onChange={setTab} />
      </Stage>
      <div className="sheet note-wall">
        {filtered.map((note) => <NoteCard key={note.id} note={note} mine={tab !== 'from'} onEdit={(item) => openForm('note', { item })} onDelete={async (item) => {
          try { await destroy(`households/${householdId}/notes/${item.id}`); toast('Note deleted') }
          catch (err) { toast(err.message, 'error') }
        }} />)}
        {filtered.length === 0 && (
          <Card className="note-wall__empty">
            <EmptyState icon={NotebookPen} title={search ? 'No notes match your search' : 'No notes here yet'} message={search ? 'Try a different word.' : `Your ${titles[tab].charAt(0).toLowerCase()}${titles[tab].slice(1)} will appear here.`} />
          </Card>
        )}
      </div>
    </>
  )
}
