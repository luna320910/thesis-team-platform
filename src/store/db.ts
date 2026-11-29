// 数据层接口：封装 localStorage，为后续接云端数据库预留统一接口。
// 所有读写都经过这里，组件/状态管理不直接操作 localStorage。

import { storage } from './storage'

export interface DbSchema {
  accounts: Record<string, unknown>[]
  teams: Record<string, unknown>[]
  members: Record<string, unknown>[]
  assessment: Record<string, unknown>
  session: Record<string, unknown> | null
}

// 预留：后续接云端时，替换为网络请求实现同样的 read/write 接口即可
export const db = {
  read<T>(key: keyof DbSchema, fallback: T): T {
    return storage.read<T>(key as string, fallback)
  },
  write<T>(key: keyof DbSchema, value: T): void {
    storage.write(key as string, value)
  },
  remove(key: keyof DbSchema): void {
    storage.remove(key as string)
  },
}
