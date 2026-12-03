import { supabase } from '../../lib/supabase'
import { BILL_STATUSES, MONTHLY_WATER_FEE } from '../../utils/constants'
import { remainingBalance } from '../../utils/money'

export const BILL_DETAIL_SELECT = `
  id,
  member_id,
  connection_id,
  period_year,
  period_month,
  category,
  amount_due,
  late_fee,
  amount_paid,
  due_date,
  status,
  issued_at,
  members(id, full_name, member_code, phone, address, area_id, is_active, areas(name)),
  connections(id, connection_code, category, status, area_id, areas(name)),
  payments(id, amount, collected_at, method, kind, receipts(receipt_number, issued_at))
`

export function isOpenBillStatus(status) {
  return status === BILL_STATUSES.UNPAID || status === BILL_STATUSES.PARTIAL || status === BILL_STATUSES.OVERDUE
}

export function feeAreaName(bill) {
  return bill.connections?.areas?.name || bill.members?.areas?.name || '—'
}

export function collectionReceipts(bill) {
  return (bill.payments || [])
    .filter((payment) => payment.kind !== 'advance')
    .flatMap((payment) => {
      const receipts = Array.isArray(payment.receipts)
        ? payment.receipts
        : payment.receipts
          ? [payment.receipts]
          : []
      return receipts.map((receipt) => ({
        receiptNumber: receipt.receipt_number,
        collectedAt: payment.collected_at,
        amount: payment.amount,
        method: payment.method,
      }))
    })
    .sort((left, right) => new Date(right.collectedAt) - new Date(left.collectedAt))
}

export function latestCollection(bill) {
  return collectionReceipts(bill)[0] || null
}

export function unpaidMonthCount(openBills, memberId) {
  return openBills.filter((bill) => bill.member_id === memberId).length
}

export function countOpenBillsByMember(openBills) {
  const counts = new Map()
  openBills.forEach((bill) => {
    counts.set(bill.member_id, (counts.get(bill.member_id) || 0) + 1)
  })
  return counts
}

export function unpaidMonthLabels(bills) {
  return [...bills]
    .sort((left, right) => {
      if (left.period_year !== right.period_year) return left.period_year - right.period_year
      return left.period_month - right.period_month
    })
    .map((bill) => {
      const date = new Date(bill.period_year, bill.period_month - 1, 1)
      return date.toLocaleString('en', { month: 'short' })
    })
}

export function groupOpenBillsByMember(openBills) {
  const members = new Map()
  openBills.forEach((bill) => {
    const current = members.get(bill.member_id) || {
      id: bill.member_id,
      member_id: bill.member_id,
      members: bill.members,
      connections: bill.connections,
      bills: [],
      remaining: 0,
    }
    current.bills.push(bill)
    current.remaining += remainingBalance(bill)
    if (!current.members && bill.members) current.members = bill.members
    if (!current.connections && bill.connections) current.connections = bill.connections
    members.set(bill.member_id, current)
  })
  return [...members.values()].sort((left, right) => right.remaining - left.remaining)
}

export async function loadFeeDesk() {
  await supabase.rpc('refresh_overdue_bills')
  const [memberRows, openRows, areaRows] = await Promise.all([
    supabase
      .from('members')
      .select('id, full_name, member_code, phone, area_id, is_active, areas(name)')
      .eq('is_active', true)
      .order('full_name'),
    supabase
      .from('bills')
      .select(BILL_DETAIL_SELECT)
      .in('status', [BILL_STATUSES.UNPAID, BILL_STATUSES.PARTIAL, BILL_STATUSES.OVERDUE])
      .order('period_year', { ascending: true })
      .order('period_month', { ascending: true }),
    supabase.from('areas').select('id, name').eq('is_active', true).order('name'),
  ])
  const firstError = memberRows.error || openRows.error || areaRows.error
  if (firstError) {
    return { error: firstError.message, members: [], openBills: [], areas: [] }
  }
  return {
    error: '',
    members: memberRows.data || [],
    openBills: openRows.data || [],
    areas: areaRows.data || [],
  }
}

export function buildMemberDeskRows(members, openBills) {
  const grouped = groupOpenBillsByMember(openBills)
  const byId = new Map(grouped.map((row) => [row.member_id, row]))
  return (members || [])
    .map((member) => {
      const dues = byId.get(member.id)
      return {
        id: member.id,
        member_id: member.id,
        members: member,
        bills: dues?.bills || [],
        remaining: dues?.remaining || 0,
        unpaid: Boolean(dues && dues.bills.length > 0),
      }
    })
    .sort((left, right) => {
      if (left.unpaid !== right.unpaid) return left.unpaid ? -1 : 1
      return (left.members?.full_name || '').localeCompare(right.members?.full_name || '')
    })
}

export function summarizeOverallDues(openBills) {
  const grouped = groupOpenBillsByMember(openBills)
  return {
    membersWhoOwe: grouped.length,
    unpaidMonths: openBills.length,
    remaining: grouped.reduce((sum, row) => sum + row.remaining, 0),
  }
}

export function exportDuesCsv(rows, filename) {
  const header = ['Member code', 'Name', 'Phone', 'Area', 'Unpaid months', 'Months', 'Still to pay']
  const lines = [header.join(',')]
  rows.forEach((row) => {
    const cells = [
      row.members?.member_code,
      row.members?.full_name,
      row.members?.phone,
      feeAreaName(row),
      row.bills.length,
      unpaidMonthLabels(row.bills).join(' '),
      row.remaining,
    ].map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`)
    lines.push(cells.join(','))
  })
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function summarizeMonthlyFees(monthBills, openBills, activeMemberIds) {
  const members = new Map()
  monthBills.forEach((bill) => {
    const rows = members.get(bill.member_id) || []
    rows.push(bill)
    members.set(bill.member_id, rows)
  })

  let paidMembers = 0
  let unpaidMembers = 0
  let collected = 0
  let outstanding = 0

  members.forEach((rows) => {
    collected += rows.reduce((sum, bill) => sum + Number(bill.amount_paid || 0), 0)
    outstanding += rows.reduce((sum, bill) => sum + remainingBalance(bill), 0)
    if (rows.every((bill) => bill.status === BILL_STATUSES.PAID)) paidMembers += 1
    else unpaidMembers += 1
  })

  const openCounts = countOpenBillsByMember(openBills)
  let multipleUnpaid = 0
  members.forEach((_rows, memberId) => {
    if ((openCounts.get(memberId) || 0) >= 2) multipleUnpaid += 1
  })

  return {
    activeMembers: activeMemberIds.size,
    billedMembers: members.size,
    paidMembers,
    unpaidMembers,
    collected,
    outstanding,
    multipleUnpaid,
  }
}

export async function generateBillsForPeriod(year, month) {
  const { data, error } = await supabase.rpc('generate_monthly_bills', {
    target_year: Number(year),
    target_month: Number(month),
  })
  if (error) return { count: 0, activeConnections: 0, error: error.message }
  const { count, error: countError } = await supabase
    .from('connections')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'active')
  if (countError) return { count: data || 0, activeConnections: 0, error: countError.message }
  return { count: data || 0, activeConnections: count || 0, error: '' }
}

export async function loadMonthlyFeeBundle(year, month) {
  await supabase.rpc('refresh_overdue_bills')
  const [monthRows, openRows, activeRows, areaRows] = await Promise.all([
    supabase
      .from('bills')
      .select(BILL_DETAIL_SELECT)
      .eq('period_year', year)
      .eq('period_month', month)
      .order('issued_at', { ascending: false }),
    supabase
      .from('bills')
      .select(BILL_DETAIL_SELECT)
      .in('status', [BILL_STATUSES.UNPAID, BILL_STATUSES.PARTIAL, BILL_STATUSES.OVERDUE])
      .order('period_year', { ascending: true })
      .order('period_month', { ascending: true }),
    supabase.from('connections').select('member_id').eq('status', 'active'),
    supabase.from('areas').select('id, name').eq('is_active', true).order('name'),
  ])

  const firstError = monthRows.error || openRows.error || activeRows.error || areaRows.error
  if (firstError) {
    return { error: firstError.message, bills: [], openBills: [], activeMemberIds: new Set(), areas: [] }
  }

  const activeMemberIds = new Set((activeRows.data || []).map((row) => row.member_id))
  return {
    error: '',
    bills: monthRows.data || [],
    openBills: openRows.data || [],
    activeMemberIds,
    areas: areaRows.data || [],
  }
}

const BILL_PROFILE_SELECT = `
  id,
  member_id,
  connection_id,
  period_year,
  period_month,
  category,
  amount_due,
  late_fee,
  amount_paid,
  due_date,
  status,
  issued_at,
  connections(id, connection_code, category, status, area_id, areas(name)),
  payments(id, amount, collected_at, method, kind, receipts(receipt_number, issued_at))
`

const BILL_PROFILE_SELECT_SIMPLE = `
  id,
  member_id,
  connection_id,
  period_year,
  period_month,
  category,
  amount_due,
  late_fee,
  amount_paid,
  due_date,
  status,
  issued_at,
  connections(id, connection_code, category, status, area_id, areas(name))
`

export async function loadMemberFeeProfile(memberId) {
  const memberRows = await supabase
    .from('members')
    .select('id, full_name, member_code, phone, address, is_active, areas(name)')
    .eq('id', memberId)
    .maybeSingle()
  if (memberRows.error) {
    return { error: memberRows.error.message, member: null, bills: [], connections: [] }
  }

  let billRows = await supabase
    .from('bills')
    .select(BILL_PROFILE_SELECT)
    .eq('member_id', memberId)
    .order('period_year', { ascending: true })
    .order('period_month', { ascending: true })
  if (billRows.error) {
    billRows = await supabase
      .from('bills')
      .select(BILL_PROFILE_SELECT_SIMPLE)
      .eq('member_id', memberId)
      .order('period_year', { ascending: true })
      .order('period_month', { ascending: true })
  }

  const connectionRows = await supabase
    .from('connections')
    .select('id, connection_code, category, status, created_at')
    .eq('member_id', memberId)

  return {
    error: billRows.error ? billRows.error.message : '',
    member: memberRows.data,
    bills: billRows.data || [],
    connections: connectionRows.error ? [] : connectionRows.data || [],
  }
}

export function monthKey(year, month) {
  return `${Number(year)}-${Number(month)}`
}

export function billForPeriod(bills, year, month) {
  return (bills || []).find(
    (bill) => Number(bill.period_year) === Number(year) && Number(bill.period_month) === Number(month),
  )
}

export function monthCharge(bill) {
  if (!bill) return MONTHLY_WATER_FEE
  if (bill.status === BILL_STATUSES.PAID) return 0
  return remainingBalance(bill)
}

export async function collectMemberMonths({
  memberId,
  periods,
  method,
  notes,
  collectedOn,
}) {
  const { data, error } = await supabase.rpc('collect_member_months', {
    target_member: memberId,
    periods,
    method,
    notes: notes || null,
    collected_on: collectedOn ? `${collectedOn}T12:00:00.000Z` : undefined,
  })
  if (error) return { error: error.message, total: 0, receipts: [] }
  return {
    error: '',
    total: Number(data?.total || 0),
    receipts: Array.isArray(data?.receipts) ? data.receipts : [],
    skipped: Array.isArray(data?.skipped) ? data.skipped : [],
  }
}

export const MONTH_OPTIONS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
]

function yearFromTimestamp(value) {
  const year = Number(String(value || '').slice(0, 4))
  return Number.isFinite(year) && year >= 2000 ? year : null
}

export function buildPaymentHistory(bills, { throughYear, connections = [] } = {}) {
  const years = new Set()
  const selectedYear = Number(throughYear)
  if (Number.isFinite(selectedYear) && selectedYear >= 2000) years.add(selectedYear)
  ;(bills || []).forEach((bill) => {
    const year = Number(bill.period_year)
    if (Number.isFinite(year) && year >= 2000) years.add(year)
  })
  ;(connections || []).forEach((connection) => {
    const year = yearFromTimestamp(connection.created_at)
    if (year) years.add(year)
  })
  if (years.size === 0) years.add(2026)

  const billsByPeriod = new Map()
  ;(bills || []).forEach((bill) => {
    const key = `${Number(bill.period_year)}-${Number(bill.period_month)}`
    const list = billsByPeriod.get(key) || []
    list.push(bill)
    billsByPeriod.set(key, list)
  })

  return [...years]
    .sort((left, right) => right - left)
    .map((year) => ({
      year,
      months: MONTH_OPTIONS.map((option) => {
        const month = Number(option.value)
        return {
          year,
          month,
          label: option.label,
          bills: billsByPeriod.get(`${year}-${month}`) || [],
        }
      }),
    }))
}

export const YEAR_OPTIONS = [2024, 2025, 2026, 2027, 2028]

export function shiftPeriod(year, month, deltaMonths) {
  const minYear = YEAR_OPTIONS[0]
  const maxYear = YEAR_OPTIONS[YEAR_OPTIONS.length - 1]
  const date = new Date(Number(year), Number(month) - 1 + Number(deltaMonths), 1)
  let nextYear = date.getFullYear()
  let nextMonth = date.getMonth() + 1
  if (nextYear < minYear) {
    nextYear = minYear
    nextMonth = 1
  }
  if (nextYear > maxYear) {
    nextYear = maxYear
    nextMonth = 12
  }
  return { year: String(nextYear), month: String(nextMonth) }
}

export function memberInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return '?'
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export function exportMonthlyFeeCsv(rows, filename) {
  const header = [
    'Member code',
    'Name',
    'Phone',
    'Area',
    'Type',
    'Billing month',
    'Monthly fee',
    'Amount paid',
    'Remaining',
    'Status',
    'Payment date',
    'Receipt number',
  ]
  const lines = [header.join(',')]
  rows.forEach((row) => {
    const latest = latestCollection(row)
    const cells = [
      row.members?.member_code,
      row.members?.full_name,
      row.members?.phone,
      feeAreaName(row),
      row.category,
      `${row.period_year}-${String(row.period_month).padStart(2, '0')}`,
      Number(row.amount_due) + Number(row.late_fee || 0),
      row.amount_paid,
      remainingBalance(row),
      row.status,
      latest?.collectedAt || '',
      latest?.receiptNumber || '',
    ].map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`)
    lines.push(cells.join(','))
  })
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
