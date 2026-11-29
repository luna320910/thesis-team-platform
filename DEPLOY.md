# 全栈升级与部署指南（Supabase + Vercel）

本应用已从「纯前端 + localStorage」升级为「前端 + Supabase 后端 + Vercel 托管」的全栈架构，
同时保留本地演示模式：**未配置 Supabase 环境变量时，`npm run dev` 仍可正常运行，使用 mock 数据 + 高老师演示账号。**

---

## 一、架构总览

```
┌─────────────┐   HTTPS    ┌──────────────────┐
│   Vercel     │ ─────────▶ │  Supabase Auth    │  ← 邮箱验证码注册/登录、密码找回（自带邮件服务）
│  (前端静态)  │            │  (认证 + 会话)    │
│  React+Vite │            └──────────────────┘
│             │   PostgREST ┌──────────────────┐
│             │ ─────────▶ │  Supabase DB      │  ← users / teams / team_members /
│             │  (RLS 保护) │  (PostgreSQL)     │     profiles / assessments / imports
└─────────────┘            └──────────────────┘
```

- **认证**：Supabase Auth（邮箱 OTP 验证码、手机号密码、密码找回重置邮件，均走 Supabase 自带邮件，免费额度内）
- **数据**：PostgreSQL + RLS（行级权限），学生只能看自己和本团队聚合数据，老师只能看自己创建团队的成员
- **短信**：可插拔 provider 接口已预留（`src/lib/smsProvider.ts`），暂未接入真实短信

---

## 二、Supabase 配置（一次性）

1. 打开 https://supabase.com ，注册/登录，创建 **New Project**（记下数据库密码）。
2. 进入 **SQL Editor**，把 `supabase/schema.sql` 的完整内容粘贴执行（建表 + RLS + 触发器，可重复执行）。
3. 进入 **Authentication → Providers → Email**：
   - 启用 Email provider；
   - 关闭「Confirm email」（或保留开启——开启则注册后需去邮箱确认链接；为演示流畅建议临时关闭）；
   - **Site URL** 填你的 Vercel 域名（如 `https://your-app.vercel.app`）；
   - 在 **Redirect URLs** 中加入 `https://your-app.vercel.app/reset-password` 和你的 Vercel 域名根路径。
   - 邮件模板可在 **Authentication → Email Templates** 中自定义（验证码 OTP、重置密码等）。
4. 进入 **Project Settings → API**，复制：
   - `Project URL`（形如 `https://xxxx.supabase.co`）
   - `anon` `public` key

> 说明：手机号登录实现为「手机号 → `<手机号>@thesis.local` 映射邮箱」的方式接入 Supabase Auth，
> 真实邮箱单独存于 `profiles` 表用于找回密码/接收验证码。这样既满足「手机号唯一登录」，
> 又复用 Supabase 免费邮件服务发送验证码与重置邮件。

---

## 三、本地开发

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量（可选，不配则进入本地演示模式）
cp .env.example .env.local
# 编辑 .env.local 填入 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY / VITE_REDIRECT_URL

# 3. 启动
npm run dev
```

---

## 四、部署到 Vercel

### 方式 A：Vercel Dashboard（推荐）

1. 推送代码到 GitHub 仓库。
2. 打开 https://vercel.com ，**Add New → Project**，导入该仓库。
3. Framework 自动识别为 **Vite**（Build Command `npm run build`，Output `dist`）。
4. 在 **Environment Variables** 中填入：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_REDIRECT_URL`（填 `https://<你的项目>.vercel.app`）
5. 点击 **Deploy**。部署完成后 Vercel 会给出公网地址，如 `https://your-app.vercel.app`。

### 方式 B：Vercel CLI

```bash
npm i -g vercel
vercel login
vercel --prod \
  -e VITE_SUPABASE_URL=xxx \
  -e VITE_SUPABASE_ANON_KEY=xxx \
  -e VITE_REDIRECT_URL=https://your-app.vercel.app
```

### 部署后必做

- 把 Vercel 域名回填到 Supabase 的 **Site URL** 和 **Redirect URLs**（见上）。
- 访问公网地址，任何人都能注册/登录；刷新不掉线（会话由 Supabase Auth 持久化 + Vercel SPA 重写）。

---

## 五、短信预留（阿里云 / 腾讯云）

代码已抽象出 `SmsProvider` 接口（`src/lib/smsProvider.ts`），当前为 no-op。
接入步骤：

1. 在厂商控制台申请**短信签名** + **短信模板**（模板含验证码变量，用途：登录验证）。
2. 配置密钥（放入后端环境变量，勿用 `VITE_` 前缀暴露到前端）：
   - 阿里云：`AccessKeyId` / `AccessKeySecret` / `SignName` / `TemplateCode`
   - 腾讯云：`SecretId` / `SecretKey` / `SmsSdkAppId` / `SignName` / `TemplateId`
3. 实现新的 `SmsProvider` 类（建议通过 Vercel Serverless Function 中转调用，避免密钥泄露）。
4. 在 `src/lib/supabase.ts` 中替换导出的 `smsProvider` 实例。

详见 `src/lib/smsProvider.ts` 顶部注释。

---

## 六、数据表与权限一览

| 表 | 用途 | RLS 权限 |
|----|------|----------|
| `users` | 老师/学生账号信息 | 本人读写；老师可读本团队学生 |
| `teams` | 老师多团队 | 老师读写自己团队；成员可读所在团队 |
| `team_members` | 成员归属 | 老师管理；成员读本团队 |
| `profiles` | 个人敏感信息 | 本人读写；所属团队老师可读（其他成员不可见） |
| `assessments` | 三层测评数据 | 本人读写；所属团队老师可读 |
| `imports` | Excel 导入记录 | 老师读写自己团队 |
