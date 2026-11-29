// 短信验证码 provider 抽象接口（可插拔设计）
//
// 当前版本：未接入真实短信服务，默认使用 no-op 实现。
// 后续接入阿里云短信 / 腾讯云短信时，只需新增一个实现类并在
// src/lib/supabase.ts 中替换 provider 实例即可，业务代码无需改动。

/**
 * 短信验证码发送结果
 */
export interface SmsSendResult {
  ok: boolean
  msg?: string
  // 部分厂商返回请求 ID，便于排查
  requestId?: string
}

/**
 * 短信验证码 provider 接口。
 * 业务层（注册/登录/找回密码）只依赖此接口，不关心具体厂商。
 */
export interface SmsProvider {
  /** 发送登录/注册验证码 */
  sendVerificationCode(phone: string, code: string): Promise<SmsSendResult>
  /** 校验验证码（部分厂商由服务端校验，本地可留空实现） */
  verifyCode(phone: string, code: string): Promise<boolean>
}

/**
 * 默认空实现：未接入真实短信前，返回明确错误提示。
 * 前端仍走「邮箱验证码」通道，短信通道预留。
 */
export const noopSmsProvider: SmsProvider = {
  async sendVerificationCode(): Promise<SmsSendResult> {
    return { ok: false, msg: '短信通道尚未接入，请使用邮箱验证码' }
  },
  async verifyCode(): Promise<boolean> {
    return false
  },
}

/**
 * ─────────────────────────────────────────────────────────────
 * 后续接入真实短信服务时，按以下模板实现新的 provider：
 * ─────────────────────────────────────────────────────────────
 *
 * 【阿里云短信（Dysmsapi）】
 * 需要的配置（放入 .env，勿提交到仓库）：
 *   VITE_SMS_PROVIDER=aliyun
 *   SMS_ALIYUN_ACCESS_KEY_ID=你的AccessKeyId
 *   SMS_ALIYUN_ACCESS_KEY_SECRET=你的AccessKeySecret
 *   SMS_ALIYUN_SIGN_NAME=你的短信签名（需在阿里云短信控制台申请并通过审核）
 *   SMS_ALIYUN_TEMPLATE_CODE=你的模板CODE（模板内容需包含 ${code} 变量，用途：登录验证）
 * 说明：阿里云短信必须通过服务端（如 Vercel Serverless Function / Edge Function）调用，
 *       因为 AccessKeySecret 不能暴露在前端。前端只调用你自己的后端接口。
 *
 * 【腾讯云短信（SMS）】
 * 需要的配置：
 *   VITE_SMS_PROVIDER=tencent
 *   SMS_TENCENT_SECRET_ID=你的SecretId
 *   SMS_TENCENT_SECRET_KEY=你的SecretKey
 *   SMS_TENCENT_SDK_APP_ID=你的SmsSdkAppId（短信应用ID）
 *   SMS_TENCENT_SIGN_NAME=你的短信签名（需在腾讯云短信控制台申请并审核）
 *   SMS_TENCENT_TEMPLATE_ID=你的模板ID（模板需含验证码变量，用途：登录验证）
 * 说明：腾讯云短信同样要求签名、模板审核通过后才能正式发送，
 *       建议通过服务端中转调用，避免密钥泄露。
 *
 * 接入步骤小结：
 *   1) 在厂商控制台申请「短信签名」和「短信模板」，模板变量设为验证码；
 *   2) 将密钥等配置写入后端环境变量（Vercel 环境变量）；
 *   3) 新建一个 SmsProvider 实现类，调用你的后端发送接口；
 *   4) 在 supabase.ts 里把导出的 smsProvider 替换为新实现。
 */
