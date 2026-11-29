import { useState } from 'react'
import logoUrl from '../assets/logo.jpg'

// Logo 组件：优先显示图片，加载失败回退到文字「论文团队分工与测评平台」
export default function Logo({
  size = 36,
  showText = true,
  text = '论文团队分工与测评平台',
}: {
  size?: number
  showText?: boolean
  text?: string
}) {
  const [failed, setFailed] = useState(false)

  return (
    <div className="flex items-center gap-2.5">
      {failed ? (
        <div
          className="rounded-lg bg-brand text-white flex items-center justify-center font-bold shrink-0"
          style={{ width: size, height: size, fontSize: size * 0.5 }}
        >
          论
        </div>
      ) : (
        <img
          src={logoUrl}
          alt="论文团队分工与测评平台"
          className="rounded-lg object-cover shrink-0"
          style={{ width: size, height: size }}
          onError={() => setFailed(true)}
        />
      )}
      {showText && <span className="font-semibold text-ink truncate">{text}</span>}
    </div>
  )
}
