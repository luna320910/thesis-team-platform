import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'

interface ChartProps {
  option: any
  height?: number | string
  className?: string
}

// ECharts 通用封装，真实渲染（非静态图）
export default function Chart({ option, height = 300, className = '' }: ChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    chartRef.current = chart
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    chartRef.current?.setOption(option, true)
  }, [option])

  return <div ref={ref} className={className} style={{ width: '100%', height }} />
}

// 统一的图表配色与网格样式
export const CHART_COLORS = {
  ability: '#4C8DFF',
  interest: '#FF9F43',
  collab: '#7C5CFC',
  brand: '#7C5CFC',
  brandDark: '#5B3FD6',
  brandLight: '#9D8BFF',
  ok: '#2ECC8B',
  warn: '#F59E0B',
  grid: '#EEF0F4',
  line: '#E5E7EB',
  text: '#6B7280',
  ink: '#1F2430',
}

export function baseGrid() {
  return {
    left: 8,
    right: 8,
    top: 24,
    bottom: 8,
    containLabel: true,
  }
}

export function baseTextStyle() {
  return {
    color: CHART_COLORS.text,
    fontSize: 12,
  }
}
