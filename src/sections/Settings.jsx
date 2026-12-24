import { useEffect, useState } from 'react'
import { Copy, KeyRound, LogOut } from 'lucide-react'
import { updatePassword, signOut } from 'firebase/auth'
import { auth, patch } from '../firebase/app'
import { useApp } from '../lib/context'
import { capitalise, relativeTime } from '../lib/utils'
import {
  Avatar, Badge, Button, Card, Field, Input, Select, Stage, Toggle, useToast,
} from '../components/UI'

const ACCENTS = [
  { id: 'sage', label: 'Evergreen', color: '#143a2c', pop: '#cdea7a' },
  { id: 'blue', label: 'Midnight', color: '#1b2f6b', pop: '#a8c4ff' },
  { id: 'beige', label: 'Terracotta', color: '#6a2f1a', pop: '#ffb27a' },
  { id: 'rose', label: 'Plum', color: '#5a1838', pop: '#ffb3cb' },
]

export default function Settings() {
  const { me, partner, household, householdId, data, setTheme } = useApp()
  const toast = useToast()
  const [profile, setProfile] = useState({ name: '', photoURL: '', accent: 'sage' })
  const [householdName, setHouseholdName] = useState('')
  const [password, setPassword] = useState({ next: '', confirm: '' })
  const [saving, setSaving] = useState(false)
  const prefs = me?.preferences || {}

  useEffect(() => {
    setProfile({ name: me?.name || '', photoURL: me?.photoURL || '', accent: prefs.accent || 'sage' })
    setHouseholdName(household?.name || '')
  }, [me?.name, me?.photoURL, prefs.accent, household?.name])

  const saveProfile = async (event) => {
    event.preventDefault()
    if (profile.name.trim().length < 2) { toast('Enter your name', 'error'); return }
    setSaving(true)
    try {
      await patch(`users/${me.uid}`, { name: profile.name.trim(), photoURL: profile.photoURL.trim(), 'preferences/accent': profile.accent })
      await patch(`households/${householdId}/members/${me.uid}`, { name: profile.name.trim(), photoURL: profile.photoURL.trim() })
      toast('Profile updated')
    } catch (err) { toast(err.message, 'error') }
    finally { setSaving(false) }
  }

  const saveHousehold = async (event) => {
    event.preventDefault()
    if (householdName.trim().length < 2) { toast('Enter a household name', 'error'); return }
    try { await patch(`households/${householdId}`, { name: householdName.trim() }); toast('Household updated') }
    catch (err) { toast(err.message, 'error') }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    if (password.next.length < 6) { toast('Use at least 6 characters', 'error'); return }
    if (password.next !== password.confirm) { toast('Passwords do not match', 'error'); return }
    try { await updatePassword(auth.currentUser, password.next); setPassword({ next: '', confirm: '' }); toast('Password changed') }
    catch (err) { toast(err.message, 'error') }
  }

  const copyCode = async () => {
    try { await navigator.clipboard.writeText(household?.inviteCode || ''); toast('Invite code copied') }
    catch { toast('Select the code to copy it', 'info') }
  }

  const setPref = (key, value) => patch(`users/${me.uid}/preferences`, { [key]: value }).catch((err) => toast(err.message, 'error'))
  const partnerOnline = Boolean((data.presence || []).find((p) => p.id === partner?.uid)?.online)
  const memberList = data.members || []

  return (
    <>
      <Stage title="Settings" subtitle="Make this space feel like yours." />
      <div className="sheet grid grid--dashboard">
        <div className="stack">
          <Card title="Your profile" subtitle="How you appear to your partner">
            <div className="person" style={{ marginBottom: 22 }}>
              <Avatar name={profile.name || me?.name} src={profile.photoURL} size={76} />
              <div><strong>{me?.name}</strong><p>{me?.email}</p><Badge tone="sage">Household member</Badge></div>
            </div>
            <form onSubmit={saveProfile} className="form-grid">
              <Field label="Display name" required><Input value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} /></Field>
              <Field label="Profile picture URL" hint="Paste a link to a square image"><Input value={profile.photoURL} onChange={(e) => setProfile((p) => ({ ...p, photoURL: e.target.value }))} placeholder="https://…" /></Field>
              <div className="field field--full"><span className="field__label">Colour of your space</span><div className="field-row">{ACCENTS.map((accent) => <button type="button" key={accent.id} className={`swatch swatch--duo ${profile.accent === accent.id ? 'is-selected' : ''}`} style={{ background: `linear-gradient(135deg, ${accent.color} 50%, ${accent.pop} 50%)` }} onClick={() => setProfile((p) => ({ ...p, accent: accent.id }))} aria-label={accent.label} aria-pressed={profile.accent === accent.id} title={accent.label} />)}</div></div>
              <div className="field--full"><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</Button></div>
            </form>
          </Card>

          <Card title="Household" subtitle="The two of you, in one place">
            <form onSubmit={saveHousehold} className="form-grid">
              <Field label="Household name" required><Input value={householdName} onChange={(e) => setHouseholdName(e.target.value)} /></Field>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}><Button type="submit" variant="secondary">Save name</Button></div>
            </form>
            <div className="divider" />
            <p className="muted" style={{ marginBottom: 10 }}>Invite code — share it with your partner so they can join this household.</p>
            <div className="row"><span className="invite-code">{household?.inviteCode || '——————'}</span><Button variant="secondary" icon={Copy} onClick={copyCode}>Copy</Button></div>
            <div className="divider" />
            <div>
              {memberList.map((member) => (
                <div className="settings-row" key={member.id}>
                  <Avatar name={member.name} src={member.photoURL} size={38} online={member.id === me?.uid ? true : partnerOnline} />
                  <div className="settings-row__info"><strong>{member.name}{member.id === me?.uid ? ' (you)' : ''}</strong><small>{member.email} · joined {relativeTime(member.joinedAt)}</small></div>
                  <Badge tone="sage">{capitalise(member.role || 'member')}</Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Account" subtitle="Sign in details and security">
            <div className="settings-row__info"><strong>Email address</strong><small>{me?.email}</small></div>
            <form onSubmit={changePassword} className="form-grid" style={{ marginTop: 18 }}>
              <Field label="New password"><Input type="password" value={password.next} onChange={(e) => setPassword((p) => ({ ...p, next: e.target.value }))} autoComplete="new-password" /></Field>
              <Field label="Confirm new password"><Input type="password" value={password.confirm} onChange={(e) => setPassword((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" /></Field>
              <div className="field--full"><Button type="submit" variant="secondary" icon={KeyRound}>Change password</Button></div>
            </form>
            <div className="divider" />
            <Button variant="danger" icon={LogOut} onClick={() => signOut(auth)}>Sign out</Button>
          </Card>
        </div>

        <div className="stack">
          <Card title="Preferences" subtitle="The little details that make it yours">
            <Toggle checked={prefs.theme === 'dark'} onChange={(checked) => { setPref('theme', checked ? 'dark' : 'light'); setTheme(checked ? 'dark' : 'light') }} label="Dark mode" description="A softer look for the evenings" />
            <Toggle checked={prefs.notifications !== false} onChange={(checked) => setPref('notifications', checked)} label="Notifications" description="In-app updates when your partner adds something" />
            <div className="settings-row settings-row--wrap"><div className="settings-row__info"><strong>Currency</strong><small>All amounts are shown in South African Rand</small></div><Select value="ZAR" onChange={() => {}} aria-label="Currency"><option value="ZAR">ZAR — South African Rand (R)</option></Select></div>
          </Card>

          <Card title="Your partner" subtitle="A quick look at the other half of your space">
            {partner ? (
              <div className="person"><Avatar name={partner.name} src={partner.photoURL} size={56} online={partnerOnline} /><div><strong>{partner.name}</strong><p>{partner.email}</p><Badge tone={partnerOnline ? 'sage' : 'neutral'}>{partnerOnline ? 'Online now' : 'Away'}</Badge></div></div>
            ) : <EmptyPartner />}
          </Card>

          <Card title="About OURSPACE" subtitle="A private digital home for two">
            <p className="muted">Your data lives in a private household in Firebase Realtime Database. Only the two members of this household can see it. Changes sync live between your devices.</p>
            <div className="divider" />
            <div className="row row--between small muted"><span>Household</span><strong>{household?.name}</strong></div>
            <div className="row row--between small muted" style={{ marginTop: 6 }}><span>Members</span><strong>{memberList.length} of 2</strong></div>
          </Card>
        </div>
      </div>
    </>
  )
}

function EmptyPartner() {
  return <p className="small muted">Share the invite code with your partner to add them to this household.</p>
}
