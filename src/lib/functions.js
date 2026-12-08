import { supabase } from './supabase'

async function invokeFunction(name, body) {
  if (!supabase) {
    throw new Error('Supabase is not configured')
  }

  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    let message = error.message || 'Request failed'
    if (error.context && typeof error.context.json === 'function') {
      try {
        const payload = await error.context.json()
        if (payload?.error) message = payload.error
      } catch {
        // Keep the original error message.
      }
    }
    throw new Error(message)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export function createAccount(payload) {
  return invokeFunction('create-account', payload)
}

export function setAccountStatus(payload) {
  return invokeFunction('set-account-status', payload)
}

export function setTemporaryPassword(payload) {
  return invokeFunction('set-temporary-password', payload)
}

export function requestPasswordReset(payload) {
  return invokeFunction('request-password-reset', payload)
}

export function registerMember(payload) {
  return invokeFunction('register-member', payload)
}

export function setMemberStatus(payload) {
  return invokeFunction('set-member-status', payload)
}

export function enableMemberLogin(payload) {
  return invokeFunction('enable-member-login', payload)
}
