import { useMemo, useState } from 'react'
import {
  ArrowDownLeft, ArrowUpRight, Pencil, PiggyBank, Plus, Search, Target, Trash2,
  TriangleAlert, Wallet,
} from 'lucide-react'
import { destroy, patch, stamp } from '../firebase/app'
import { useApp } from '../lib/context'
import {
  BUDGET_CATEGORIES, categoryMeta, clamp, compactMoney, formatDate, money, monthKey,
  shiftMonth, sum,
} from '../lib/utils'
import {
  Button, Card, ConfirmDialog, EmptyState, Field, IconButton, Input, Modal,
  ProgressBar, Select, Stage, Tabs, useToast,
} from '../components/UI'

const expenseCategories = BUDGET_CATEGORIES.filter((c) => c.id !== 'income')

function TransactionList({ transactions, me, partner, onEdit }) {
  const { householdId } = useApp()
  const [confirm, setConfirm] = useState(null)
  const toast = useToast()
  const remove = async () => {
    try { await destroy(`households/${householdId}/transactions/${confirm.id}`); toast('Transaction deleted') }
    catch (err) { toast(err.message, 'error') }
    setConfirm(null)
  }
  if (!transactions.length) return <EmptyState icon={Wallet} title="No transactions yet" message="Add an income or expense to see it here." />
  return (
    <>
      <div>
        {transactions.map((tx) => {
          const meta = categoryMeta(tx.category)
          const payer = tx.paidBy === me?.uid ? me : partner
          return (
            <div className="tx-row" key={tx.id}>
              <span className="tx-row__icon" style={{ '--cat': meta.color }}>
                {tx.kind === 'income' ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
              </span>
              <span>
                <strong className="truncate">{tx.title}</strong>
                <small>{meta.label} · {formatDate(tx.date)} · {payer?.name || 'Partner'}{tx.description ? ` · ${tx.description}` : ''}</small>
              </span>
              <span className={`tx-row__amount ${tx.kind === 'income' ? 'text-good' : ''}`}>{tx.kind === 'income' ? '+' : '−'}{money(tx.amount)}</span>
              <span className="tx-row__actions">
                <IconButton icon={Pencil} size={15} label="Edit transaction" onClick={() => onEdit(tx)} />
                <IconButton icon={Trash2} size={15} label="Delete transaction" onClick={() => setConfirm(tx)} />
              </span>
            </div>
          )
        })}
      </div>
      <ConfirmDialog open={Boolean(confirm)} onClose={() => setConfirm(null)} onConfirm={remove} title="Delete transaction?" message="This removes it from both budgets and activity." />
    </>
  )
}

function SavingsTab() {
  const { data, me, partner, householdId, openForm } = useApp()
  const toast = useToast()
  const goals = data.savings || []
  const [confirm, setConfirm] = useState(null)
  const removeGoal = async () => {
    try { await destroy(`households/${householdId}/savings/${confirm.id}`); toast('Goal deleted') }
    catch (err) { toast(err.message, 'error') }
    setConfirm(null)
  }
  return (
    <div className="stack">
      <div className="card section-head">
        <div><h2>{money(sum(goals.flatMap((goal) => Object.values(goal.contributions || {}))))}</h2><p className="muted">saved together so far</p></div>
        <div className="row row--wrap"><Button variant="secondary" icon={Plus} onClick={() => openForm('contribution')}>Contribute</Button><Button icon={Target} onClick={() => openForm('savings')}>New goal</Button></div>
      </div>
      {goals.length === 0 ? (
        <Card><EmptyState icon={PiggyBank} title="No savings goals yet" message="Pick something to save for and start adding contributions." action={<Button size="sm" onClick={() => openForm('savings')}>Create a goal</Button>} /></Card>
      ) : (
        <div className="grid grid--2">
          {goals.map((goal) => {
            const contributions = Object.values(goal.contributions || {})
            const saved = sum(contributions)
            const percent = clamp((saved / (Number(goal.target) || 1)) * 100)
            const mine = sum(contributions.filter((c) => c.by === me?.uid))
            const theirs = sum(contributions.filter((c) => c.by === partner?.uid))
            return (
              <div className="card goal-card" key={goal.id}>
                <div className="goal-card__top">
                  <span className="goal-card__icon">{goal.emoji || '🎯'}</span>
                  <span><strong>{goal.title}</strong><small>{goal.description || 'A shared goal'}</small></span>
                  <IconButton icon={Pencil} size={15} label="Edit goal" onClick={() => openForm('savings', { item: goal })} />
                  <IconButton icon={Trash2} size={15} label="Delete goal" onClick={() => setConfirm(goal)} />
                </div>
                <ProgressBar value={percent} label={`${money(saved)} of ${money(goal.target)}`} />
                <div className="goal-card__split">
                  <span><small>You</small>{money(mine)}</span>
                  <span><small>{partner?.name?.split(' ')[0] || 'Partner'}</small>{money(theirs)}</span>
                  <span><small>To go</small>{money(Math.max(0, Number(goal.target) - saved))}</span>
                </div>
                {contributions.length > 0 && (
                  <div className="tiny muted">
                    Latest: {[...contributions].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 2).map((c) => `${formatDate(c.date)} · ${money(c.amount)}`).join(' and ')}
                  </div>
                )}
                <Button size="sm" variant="secondary" icon={Plus} onClick={() => openForm('contribution', { initialGoalId: goal.id })}>Add contribution</Button>
              </div>
            )
          })}
        </div>
      )}
      <ConfirmDialog open={Boolean(confirm)} onClose={() => setConfirm(null)} onConfirm={removeGoal} title="Delete savings goal?" message="Its contributions will be removed too." />
    </div>
  )
}

export default function Budget() {
  const { data, me, partner, householdId, openForm } = useApp()
  const toast = useToast()
  const [tab, setTab] = useState('overview')
  const [month, setMonth] = useState(() => monthKey())
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [categoryBudget, setCategoryBudget] = useState({ category: 'groceries', amount: '' })
  const [budgetOpen, setBudgetOpen] = useState(false)

  const transactions = useMemo(() => data.transactions || [], [data.transactions])
  const monthTransactions = useMemo(() => transactions.filter((tx) => (tx.date || '').startsWith(month)), [transactions, month])
  const income = sum(monthTransactions.filter((tx) => tx.kind === 'income'))
  const expenses = sum(monthTransactions.filter((tx) => tx.kind === 'expense'))
  const budget = (data.budgets || []).find((item) => item.month === month)
  const limit = Number(budget?.limit) || 0
  const remaining = income - expenses
  const spentPercent = limit ? clamp((expenses / limit) * 100) : 0
  const warning = limit && expenses > limit * 0.8
  const overspent = limit && expenses > limit
  const categoryTotals = expenseCategories.map((category) => ({
    ...category, total: sum(monthTransactions.filter((tx) => tx.kind === 'expense' && tx.category === category.id)),
  })).filter((category) => category.total > 0).sort((a, b) => b.total - a.total)
  const months = Array.from({ length: 6 }, (_, index) => shiftMonth(month, index - 5))
  const chart = months.map((key) => {
    const items = transactions.filter((tx) => (tx.date || '').startsWith(key) && tx.kind === 'expense')
    return { key, total: sum(items) }
  })
  const chartMax = Math.max(...chart.map((item) => item.total), 1)
  const visibleTransactions = monthTransactions.filter((tx) => {
    const matchesFilter = filter === 'all' || (filter === 'income' ? tx.kind === 'income' : tx.kind === 'expense')
    return matchesFilter && `${tx.title} ${tx.description || ''}`.toLowerCase().includes(search.toLowerCase())
  }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || (b.createdAt || 0) - (a.createdAt || 0))

  const monthName = formatDate(`${month}-01`, { month: 'long' })

  const saveCategoryBudget = async (event) => {
    event.preventDefault()
    if (!(Number(categoryBudget.amount) > 0)) { toast('Enter an amount above zero', 'error'); return }
    try {
      await patch(`households/${householdId}/budgets/${month}/categories`, { [categoryBudget.category]: Number(categoryBudget.amount) })
      toast('Category budget saved')
      setCategoryBudget((prev) => ({ ...prev, amount: '' }))
    } catch (err) { toast(err.message, 'error') }
  }

  return (
    <>
      <Stage title={money(Math.abs(limit ? limit - expenses : remaining))}
        subtitle={limit ? `${overspent ? 'over' : 'left of'} your ${money(limit)} limit for ${monthName}` : remaining < 0 ? `more out than in during ${monthName}` : `left after spending in ${monthName}`}
        actions={
          <>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Select month" className="input month-input" />
            <Button variant="glass" icon={Plus} onClick={() => openForm('income', { initial: { date: `${month}-01` } })}>Income</Button>
            <Button variant="pop" icon={Plus} onClick={() => openForm('expense', { initial: { date: `${month}-01` } })}>Expense</Button>
          </>
        }>
        <ProgressBar value={spentPercent || (income ? clamp((expenses / income) * 100) : 0)} height={14} tone={overspent ? 'danger' : 'sage'} />
        {Boolean(warning) && !overspent && <p className="stage__note"><TriangleAlert size={16} />Approaching your limit, {Math.round(spentPercent)}% is used.</p>}
        {Boolean(overspent) && <p className="stage__note stage__note--over"><TriangleAlert size={16} />You have gone over this month's limit.</p>}
        <Tabs tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'transactions', label: 'Transactions', count: monthTransactions.length },
          { id: 'budgets', label: 'Limits' },
          { id: 'savings', label: 'Savings' },
        ]} active={tab} onChange={setTab} />
      </Stage>

      <div className="sheet">
      {tab === 'overview' && (
        <div className="bento">
          <Card className="span-4" title="Money in"><div className="figure text-good">{money(income)}</div></Card>
          <Card className="span-4" title="Money out"><div className="figure">{money(expenses)}</div></Card>
          <Card className="span-4 card--tint" title="In minus out"><div className={`figure ${remaining < 0 ? 'text-danger' : ''}`}>{money(remaining)}</div></Card>

          <Card className="span-7" title="Where it went" action={<button type="button" className="card__link" onClick={() => setBudgetOpen(true)}>{limit ? 'Edit limit' : 'Set a limit'}</button>}>
            {categoryTotals.length === 0 ? <EmptyState icon={Wallet} title="Nothing to break down yet" /> : (
              <>
                <div className="split-bar" aria-hidden="true">
                  {categoryTotals.map((category) => <i key={category.id} style={{ flexGrow: category.total, background: category.color }} />)}
                </div>
                <div className="split-list">
                  {categoryTotals.map((category) => (
                    <div key={category.id}><i className="dot" style={{ background: category.color }} /><span>{category.label}</span><small>{Math.round((category.total / Math.max(expenses, 1)) * 100)}%</small><strong>{money(category.total)}</strong></div>
                  ))}
                </div>
              </>
            )}
          </Card>
          <Card className="span-5" title="Six months of spending">
            <div className="chart">
              {chart.map((item, index) => (
                <div className="chart__col" key={item.key} title={`${item.key}: ${money(item.total)}`}>
                  <span className="chart__value">{item.total ? compactMoney(item.total) : ''}</span>
                  <div className={`chart__bar ${index === chart.length - 1 ? '' : 'is-muted'}`} style={{ height: `${Math.max(2, (item.total / chartMax) * 78)}%` }} />
                  <span className="chart__label">{formatDate(`${item.key}-01`, { month: 'short' })}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="span-12" title="Latest" action={<button type="button" className="card__link" onClick={() => setTab('transactions')}>View all</button>}>
            <TransactionList transactions={[...monthTransactions].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5)} me={me} partner={partner} onEdit={(tx) => openForm('expense', { item: tx })} />
          </Card>
        </div>
      )}

      {tab === 'transactions' && (
        <Card title={`${monthTransactions.length} transactions`} subtitle={`${formatDate(`${month}-01`, { month: 'long', year: 'numeric' })}`}>
          <div className="row row--wrap" style={{ marginBottom: 14 }}>
            <div className="search-box"><Search size={16} /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search transactions…" /></div>
            <Tabs tabs={[{ id: 'all', label: 'All' }, { id: 'expense', label: 'Expenses' }, { id: 'income', label: 'Income' }]} active={filter} onChange={setFilter} />
          </div>
          <TransactionList transactions={visibleTransactions} me={me} partner={partner} onEdit={(tx) => openForm(tx.kind === 'income' ? 'income' : 'expense', { item: tx })} />
        </Card>
      )}

      {tab === 'budgets' && (
        <div className="grid grid--dashboard">
          <div className="stack">
            <Card title="Monthly limit" subtitle={formatDate(`${month}-01`, { month: 'long', year: 'numeric' })} action={<button type="button" className="card__link" onClick={() => setBudgetOpen(true)}>Edit</button>}>
              {limit ? <><div className="figure" style={{ marginBottom: 16 }}>{money(limit)}</div><ProgressBar value={spentPercent} label={`${money(expenses)} spent`} tone={overspent ? 'danger' : warning ? 'amber' : 'sage'} /></>
                : <EmptyState icon={Wallet} title="No limit set" message="Set a monthly spending limit to track progress." action={<Button size="sm" onClick={() => setBudgetOpen(true)}>Set limit</Button>} />}
            </Card>
            <Card title="Spending by category" subtitle="Track each category against its budget">
              {expenseCategories.filter((category) => budget?.categories?.[category.id]).length === 0 ? (
                <EmptyState icon={Target} title="No category budgets" message="Add a limit for a category below." />
              ) : (
                <div className="category-bars">
                  {expenseCategories.filter((category) => budget?.categories?.[category.id]).map((category) => {
                    const categoryLimit = Number(budget.categories[category.id])
                    const spent = categoryTotals.find((c) => c.id === category.id)?.total || 0
                    const percent = clamp((spent / categoryLimit) * 100)
                    return (
                      <div className="category-bars__row" key={category.id}>
                        <span>{category.label}</span><strong className={spent > categoryLimit ? 'text-danger' : ''}>{money(spent)} / {money(categoryLimit)}</strong>
                        <ProgressBar value={percent} color={category.color} />
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          </div>
          <Card title="Set category budget" subtitle="Give a category its own limit">
            <form onSubmit={saveCategoryBudget} className="stack">
              <Field label="Category"><Select value={categoryBudget.category} onChange={(e) => setCategoryBudget((p) => ({ ...p, category: e.target.value }))}>{expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
              <Field label="Monthly amount (R)"><Input type="number" min="1" step="0.01" inputMode="decimal" value={categoryBudget.amount} onChange={(e) => setCategoryBudget((p) => ({ ...p, amount: e.target.value }))} placeholder="0.00" /></Field>
              <Button type="submit" className="btn--block">Save category budget</Button>
            </form>
            <div className="divider" />
            <div className="tiny muted">Category budgets are stored per month, so each month starts fresh.</div>
          </Card>
        </div>
      )}

      {tab === 'savings' && <SavingsTab />}
      </div>

      <Modal open={budgetOpen} onClose={() => setBudgetOpen(false)} title="Monthly spending limit" size="sm">
        <form id="budget-quick" onSubmit={(e) => { e.preventDefault(); const value = e.currentTarget.elements.limit.value; if (!(Number(value) > 0)) { toast('Enter a valid limit', 'error'); return } patch(`households/${householdId}/budgets/${month}`, { limit: Number(value), month, updatedBy: me?.uid, updatedAt: stamp() }).then(() => { toast('Budget updated'); setBudgetOpen(false) }).catch((err) => toast(err.message, 'error')) }}>
          <Field label={`Limit for ${formatDate(`${month}-01`, { month: 'long', year: 'numeric' })} (R)`}><Input name="limit" type="number" min="1" step="0.01" defaultValue={limit || ''} placeholder="0.00" /></Field>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}><Button variant="ghost" onClick={() => setBudgetOpen(false)}>Cancel</Button><Button type="submit" form="budget-quick">Save</Button></div>
        </form>
      </Modal>
    </>
  )
}
