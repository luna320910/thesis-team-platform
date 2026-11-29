// Supabase 客户端与配置
// 环境变量通过 Vite 的 import.meta.env 注入（.env 文件，前缀 VITE_）。
// 未配置环境变量时降级为「本地演示模式」，仍可用现有 mock 数据运行（npm run dev 不报错）。

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { noopSmsProvider, type SmsProvider } from './smsProvider'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** 是否已配置 Supabase（配置后走云端，否则走本地演示） */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

/**
 * Supabase 客户端单例。
 * 未配置时为 null，业务层需做空值判断并降级到本地数据层。
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: {
        persistSession: true, // 会话持久化，刷新不掉线
        autoRefreshToken: true,
        detectSessionInUrl: true, // 用于邮箱验证码/重置密码链接回调
      },
    })
  : null

/** 短信 provider（当前为 no-op，后续可替换为阿里云/腾讯云实现） */
export const smsProvider: SmsProvider = noopSmsProvider

/** 邮箱验证码登录/注册后的重定向地址（用于 OTP 回调） */
export const REDIRECT_URL =
  import.meta.env.VITE_REDIRECT_URL ?? (typeof window !== 'undefined' ? window.location.origin : '')

/**
 * 判断当前是否处于本地演示模式（未配置 Supabase）。
 * 演示模式保留原 mock 数据 + 高老师演示账号，方便无后端环境时预览。
 */
export function isLocalDemo(): boolean {
  return !isSupabaseConfigured
}
