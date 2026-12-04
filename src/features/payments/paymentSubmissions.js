import { supabase } from '../../lib/supabase'
import { PAYMENT_METHODS } from '../../utils/constants'
import { remainingBalance } from '../../utils/money'

export const PAYMENT_CHANNELS = {
  BANK_TRANSFER: 'bank_transfer',
  EASYPAISA: 'easypaisa',
  JAZZCASH: 'jazzcash',
}

export const PAYMENT_CHANNEL_LABELS = {
  [PAYMENT_CHANNELS.BANK_TRANSFER]: 'Bank Transfer',
  [PAYMENT_CHANNELS.EASYPAISA]: 'Easypaisa',
  [PAYMENT_CHANNELS.JAZZCASH]: 'JazzCash',
}

export const SUBMISSION_STATUSES = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
}

export const SUBMISSION_STATUS_LABELS = {
  [SUBMISSION_STATUSES.PENDING]: 'Pending Verification',
  [SUBMISSION_STATUSES.APPROVED]: 'Approved',
  [SUBMISSION_STATUSES.REJECTED]: 'Rejected',
}

const SUBMISSION_SELECT = `
  id,
  member_id,
  bill_id,
  period_year,
  period_month,
  amount,
  channel,
  transaction_id,
  proof_path,
  status,
  rejection_reason,
  submitted_at,
  reviewed_at,
  receipt_numbers,
  members(full_name, member_code, phone, areas(name)),
  bills(category, amount_due, late_fee, amount_paid, status, connections(connection_code, category))
`

export function refreshPendingSubmissions() {
  window.dispatchEvent(new Event('nasirabad-payment-submissions'))
}

export async function countPendingSubmissions() {
  const { count, error } = await supabase
    .from('payment_submissions')
    .select('id', { count: 'exact', head: true })
    .eq('status', SUBMISSION_STATUSES.PENDING)
  if (error) return { count: 0, error: error.message }
  return { count: count || 0, error: '' }
}

export async function loadPendingSubmissions() {
  const { data, error } = await supabase
    .from('payment_submissions')
    .select(SUBMISSION_SELECT)
    .eq('status', SUBMISSION_STATUSES.PENDING)
    .order('submitted_at', { ascending: false })
  if (error) return { rows: [], error: error.message }
  return { rows: data || [], error: '' }
}

export async function loadMemberSubmissions() {
  const { data, error } = await supabase
    .from('payment_submissions')
    .select('id, period_year, period_month, status, rejection_reason, submitted_at, transaction_id, amount')
    .order('submitted_at', { ascending: false })
  if (error) return { rows: [], error: error.message }
  return { rows: data || [], error: '' }
}

export async function signedProofUrl(path) {
  if (!path) return ''
  const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 60 * 10)
  if (error) return ''
  return data?.signedUrl || ''
}

function proofExtension(file) {
  const type = String(file?.type || '')
  if (type === 'image/png') return 'png'
  if (type === 'image/webp') return 'webp'
  return 'jpg'
}

export async function submitPaymentProof({ year, month, channel, transactionId, file, memberId }) {
  if (!file) return { error: 'Add the payment screenshot.' }
  if (file.size > 5 * 1024 * 1024) return { error: 'The screenshot must be 5 MB or smaller.' }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return { error: 'Upload a JPG, PNG or WebP screenshot.' }
  }
  const path = `${memberId}/${year}-${month}-${Date.now()}.${proofExtension(file)}`
  const { error: uploadError } = await supabase.storage.from('payment-proofs').upload(path, file, {
    contentType: file.type,
    upsert: false,
  })
  if (uploadError) return { error: uploadError.message }

  const { data, error } = await supabase.rpc('submit_payment_proof', {
    target_year: Number(year),
    target_month: Number(month),
    channel,
    transaction_id: String(transactionId || '').trim(),
    proof_path: path,
  })
  if (error) {
    await supabase.storage.from('payment-proofs').remove([path])
    return { error: error.message }
  }
  refreshPendingSubmissions()
  return { error: '', id: data }
}

export async function reviewPaymentSubmission({ id, approve, rejectionReason }) {
  const { data, error } = await supabase.rpc('review_payment_submission', {
    submission_id: id,
    approve,
    rejection_reason: rejectionReason || null,
  })
  if (error) return { error: error.message, receipts: [], total: 0 }
  refreshPendingSubmissions()
  return {
    error: '',
    receipts: Array.isArray(data?.receipts) ? data.receipts : [],
    total: Number(data?.total || 0),
    status: data?.status,
  }
}

export function methodForChannel(channel) {
  return channel === PAYMENT_CHANNELS.BANK_TRANSFER ? PAYMENT_METHODS.BANK_TRANSFER : PAYMENT_METHODS.OTHER
}

export function remainingForBill(bill) {
  return remainingBalance(bill || {})
}
