import { supabase } from './supabase'
import type { AnimalWeight, AnimalWeightFormData } from './types'
import { todayDateValue, dateInputValue, formatInoculationDate } from './inoculations'

export const bodyConditionOptions = ['1', '2', '3', '4', '5'] as const

export function emptyWeightForm(): AnimalWeightFormData {
  return {
    weighed_at: todayDateValue(),
    weight_kg: '',
    body_condition: '',
    notes: '',
  }
}

export function normalizeAnimalWeight(row: AnimalWeight): AnimalWeight {
  const raw = row.body_condition as number | string | null | undefined
  const score = raw == null || raw === '' ? null : Number(raw)
  return {
    ...row,
    weight_kg: Number(row.weight_kg),
    body_condition:
      score != null && Number.isInteger(score) && score >= 1 && score <= 5 ? score : null,
  }
}

export function formatBodyCondition(value: number | null | undefined) {
  if (value == null) return '—'
  return String(value)
}

export function formatWeightDate(value: string | null | undefined) {
  return formatInoculationDate(value)
}

export function formatWeightKg(weightKg: number) {
  const rounded = Math.round(weightKg * 100) / 100
  return `${rounded.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1,
    maximumFractionDigits: 2,
  })} kg`
}

export function weightChangeKg(current: number, previous: number | null | undefined) {
  if (previous == null) return null
  return Math.round((current - previous) * 100) / 100
}

export function formatWeightChange(change: number | null) {
  if (change == null) return '—'
  if (change === 0) return '0 kg'
  const sign = change > 0 ? '+' : ''
  return `${sign}${change.toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(change) ? 0 : 1,
    maximumFractionDigits: 2,
  })} kg`
}

export function parseWeightKg(value: string) {
  const normalized = value.trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(normalized)) return Number.NaN
  return Number(normalized)
}

export function weightFormToPayload(form: AnimalWeightFormData) {
  const weight = parseWeightKg(form.weight_kg)
  if (!Number.isFinite(weight) || weight <= 0) {
    throw new Error('Enter a weight greater than zero.')
  }

  const score = Number(form.body_condition)
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new Error('Choose a body condition from 1 to 5.')
  }

  const weighedAt = dateInputValue(form.weighed_at)
  if (!weighedAt) {
    throw new Error('Enter the date weighed.')
  }

  return {
    weighed_at: weighedAt,
    weight_kg: Math.round(weight * 100) / 100,
    body_condition: score,
    notes: form.notes.trim() === '' ? null : form.notes.trim(),
  }
}

export async function fetchAnimalWeights(animalId: string) {
  const { data, error } = await supabase
    .from('animal_weights')
    .select('*')
    .eq('animal_id', animalId)
    .order('weighed_at', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map((row) => normalizeAnimalWeight(row as AnimalWeight))
}

export async function createAnimalWeight(params: {
  companyId: string
  animalId: string
  userId: string
  form: AnimalWeightFormData
}) {
  const payload = weightFormToPayload(params.form)
  const { data, error } = await supabase
    .from('animal_weights')
    .insert({
      ...payload,
      company_id: params.companyId,
      animal_id: params.animalId,
      created_by: params.userId,
    })
    .select('*')
    .single()

  if (error) throw error
  return normalizeAnimalWeight(data as AnimalWeight)
}

export async function updateAnimalWeight(id: string, form: AnimalWeightFormData) {
  const payload = weightFormToPayload(form)
  const { data, error } = await supabase
    .from('animal_weights')
    .update(payload)
    .eq('id', id)
    .select('*')

  if (error) throw error
  const row = data?.[0]
  if (!row || data.length !== 1) {
    throw new Error('That weight could not be saved. Refresh the page and try again.')
  }
  return normalizeAnimalWeight(row as AnimalWeight)
}

export async function deleteAnimalWeight(id: string) {
  const { error } = await supabase.from('animal_weights').delete().eq('id', id)
  if (error) throw error
}
