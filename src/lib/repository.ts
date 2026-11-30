// 数据仓库层：封装所有 Supabase 表的读写，为业务层提供统一接口。
// 当 supabase 未配置（本地演示模式）时，这些函数不会被调用，
// 业务层（AppContext）会降级到本地 localStorage 数据层。
// 后续接云端或换后端，只需替换本文件的实现。

import { supabase } from './supabase'
import type {
  DbUser, DbTeam, DbTeamMember, DbProfile, DbAssessment, DbImport,
} from './dbTypes'

// ---------------------------------------------------------------------------
// users
// ---------------------------------------------------------------------------
export async function createUser(row: Omit<DbUser, 'created_at'>) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('users').insert(row).select().single()
  if (error) throw error
  return data as DbUser
}

export async function getUserById(id: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('users').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data as DbUser | null
}

export async function getUserByPhone(phone: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('users').select('*').eq('phone', phone).maybeSingle()
  if (error) throw error
  return data as DbUser | null
}

export async function updateUser(id: string, patch: Partial<DbUser>) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('users').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data as DbUser
}

// ---------------------------------------------------------------------------
// teams
// ---------------------------------------------------------------------------
export async function createTeam(row: Omit<DbTeam, 'id' | 'created_at'>) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('teams').insert(row).select().single()
  if (error) throw error
  return data as DbTeam
}

export async function listTeamsByMentor(mentorId: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('teams').select('*').eq('mentor_id', mentorId)
  if (error) throw error
  return data as DbTeam[]
}

export async function getTeamByJoinCode(joinCode: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('teams').select('*').eq('join_code', joinCode).maybeSingle()
  if (error) throw error
  return data as DbTeam | null
}

export async function deleteTeam(teamId: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { error } = await supabase.from('teams').delete().eq('id', teamId)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// team_members
// ---------------------------------------------------------------------------
export async function addTeamMember(teamId: string, userId: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase
    .from('team_members').insert({ team_id: teamId, user_id: userId }).select().single()
  if (error) throw error
  return data as DbTeamMember
}

export async function removeTeamMember(teamId: string, userId: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { error } = await supabase
    .from('team_members').delete().eq('team_id', teamId).eq('user_id', userId)
  if (error) throw error
}

export async function listTeamMemberIds(teamId: string): Promise<string[]> {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('team_members').select('user_id').eq('team_id', teamId)
  if (error) throw error
  return (data ?? []).map((r) => r.user_id)
}

export async function getMemberTeamId(userId: string): Promise<string | null> {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase
    .from('team_members').select('team_id').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data?.team_id ?? null
}

// ---------------------------------------------------------------------------
// profiles
// ---------------------------------------------------------------------------
export async function upsertProfile(id: string, patch: Partial<Omit<DbProfile, 'id' | 'updated_at'>>) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase
    .from('profiles').upsert({ id, ...patch, updated_at: new Date().toISOString() }).select().single()
  if (error) throw error
  return data as DbProfile
}

export async function getProfile(id: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data as DbProfile | null
}

export async function listProfilesByIds(ids: string[]) {
  if (!supabase) throw new Error('Supabase 未配置')
  if (ids.length === 0) return [] as DbProfile[]
  const { data, error } = await supabase.from('profiles').select('*').in('id', ids)
  if (error) throw error
  return data as DbProfile[]
}

// ---------------------------------------------------------------------------
// assessments
// ---------------------------------------------------------------------------
export async function upsertAssessment(userId: string, layer: DbAssessment['layer'], data: Record<string, unknown>, done: boolean) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data: row, error } = await supabase
    .from('assessments').upsert(
      { user_id: userId, layer, data, done, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,layer' },
    ).select().single()
  if (error) throw error
  return row as DbAssessment
}

export async function listAssessmentsByUser(userId: string) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('assessments').select('*').eq('user_id', userId)
  if (error) throw error
  return data as DbAssessment[]
}

/** 读取用户某一层的测评记录（含草稿与已归档结果） */
export async function getAssessment(userId: string, layer: DbAssessment['layer']) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase
    .from('assessments').select('*').eq('user_id', userId).eq('layer', layer).maybeSingle()
  if (error) throw error
  return data as DbAssessment | null
}

/** 删除用户某一层的草稿（重新开始时清空旧草稿） */
export async function deleteAssessment(userId: string, layer: DbAssessment['layer']) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { error } = await supabase
    .from('assessments').delete().eq('user_id', userId).eq('layer', layer)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// imports
// ---------------------------------------------------------------------------
export async function createImport(row: Omit<DbImport, 'id' | 'created_at'>) {
  if (!supabase) throw new Error('Supabase 未配置')
  const { data, error } = await supabase.from('imports').insert(row).select().single()
  if (error) throw error
  return data as DbImport
}
