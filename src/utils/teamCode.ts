// 团队加入码：6 位大写字母 + 数字（去除易混淆字符 0/O/1/I）

const CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateTeamCode(): string {
  let code = ''
  const arr = new Uint32Array(6)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr)
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 0xffffffff)
  }
  for (let i = 0; i < 6; i++) {
    code += CHARSET[arr[i] % CHARSET.length]
  }
  return code
}

export function normalizeJoinCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}
