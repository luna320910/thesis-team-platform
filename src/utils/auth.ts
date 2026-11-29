// 账号相关工具：密码哈希（SHA-256，Web Crypto），不存明文

/**
 * 对密码做 SHA-256 哈希，返回十六进制字符串。
 * 前端本地演示用：真实生产应使用服务端加盐哈希（如 bcrypt）。
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    if (crypto?.subtle) {
      const data = new TextEncoder().encode(password)
      const digest = await crypto.subtle.digest('SHA-256', data)
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    }
  } catch {
    // 降级到下面的同步方案
  }
  return fallbackHash(password)
}

// 极简降级哈希（无 crypto.subtle 环境），仅作占位，非安全方案
function fallbackHash(input: string): string {
  let h = 0
  for (let i = 0; i < input.length; i++) {
    h = (h << 5) - h + input.charCodeAt(i)
    h |= 0
  }
  const s = Math.abs(h).toString(16)
  return 'fb_' + input.length + '_' + s
}

/**
 * 校验手机号：11 位数字，以 1 开头（中国大陆手机号格式）。
 */
export function isValidPhone(account: string): boolean {
  return /^1\d{10}$/.test(account.trim())
}

/**
 * 校验姓名：2-20 个中文或英文字符，不允许空格、特殊符号、昵称。
 */
export function isValidName(name: string): boolean {
  const n = name.trim()
  if (n.length < 2 || n.length > 20) return false
  // 仅允许中文、英文字母（含大小写）
  return /^[\u4e00-\u9fa5a-zA-Z]+$/.test(n)
}

/**
 * 校验密码：6-20 位，至少包含字母和数字各一种（可含符号），不允许纯数字或纯字母。
 */
export function isValidPassword(password: string): boolean {
  if (password.length < 6 || password.length > 20) return false
  const hasLetter = /[a-zA-Z]/.test(password)
  const hasDigit = /\d/.test(password)
  return hasLetter && hasDigit
}

/**
 * 校验账号格式：统一为手机号（11 位数字、1 开头）。
 */
export function isValidAccount(account: string): boolean {
  return isValidPhone(account)
}

/**
 * 校验邮箱格式：标准邮箱格式。
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}
