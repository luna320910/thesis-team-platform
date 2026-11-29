// Supabase 数据库表行类型（与 supabase/schema.sql 对应）

export interface DbUser {
  id: string
  phone: string | null
  name: string
  role: 'teacher' | 'member'
  joined: boolean
  created_at: string
}

export interface DbTeam {
  id: string
  name: string
  join_code: string
  mentor_id: string
  created_at: string
}

export interface DbTeamMember {
  id: string
  team_id: string
  user_id: string
  joined_at: string
}

export interface DbProfile {
  id: string
  real_name: string | null
  phone: string | null
  email: string | null
  wechat: string | null
  school: string | null
  student_no: string | null
  grade: string | null
  major: string | null
  updated_at: string
}

export interface DbAssessment {
  id: string
  user_id: string
  layer: 'ability' | 'interest' | 'collab'
  data: Record<string, unknown>
  done: boolean
  updated_at: string
}

export interface DbImport {
  id: string
  team_id: string
  imported_by: string
  file_name: string | null
  member_count: number
  raw_data: Record<string, unknown> | null
  created_at: string
}
