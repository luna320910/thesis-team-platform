import type { ReactNode } from 'react'

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  noPadding = false,
}: {
  title?: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  noPadding?: boolean
}) {
  return (
    <div className={`card ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-line">
          <div>
            {title && <h3 className="text-base font-semibold text-ink">{title}</h3>}
            {subtitle && <p className="text-xs text-sub mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </div>
  )
}

export function Tag({ children, color = '#7C5CFC' }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ backgroundColor: color + '1a', color }}
    >
      {children}
    </span>
  )
}

export function ProgressBar({ percent, color = '#7C5CFC' }: { percent: number; color?: string }) {
  return (
    <div className="w-full h-2 bg-grid rounded-full overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${percent}%`, backgroundColor: color }}
      />
    </div>
  )
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-sub">
      <div className="text-4xl mb-3">🗂️</div>
      <p className="text-sm">{text}</p>
    </div>
  )
}

export function Avatar({ name, size = 40, color }: { name: string; size?: number; color?: string }) {
  const colors = ['#7C5CFC', '#4C8DFF', '#FF9F43', '#2ECC8B', '#5B3FD6']
  const idx = (name.charCodeAt(0) || 0) % colors.length
  const bg = color || colors[idx]
  return (
    <div
      className="flex items-center justify-center rounded-full text-white font-semibold shrink-0"
      style={{ width: size, height: size, backgroundColor: bg, fontSize: size * 0.42 }}
    >
      {name.slice(0, 1)}
    </div>
  )
}
