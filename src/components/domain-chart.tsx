import { useRef, useEffect, useMemo } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, TitleComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([BarChart, LineChart, GridComponent, TooltipComponent, TitleComponent, CanvasRenderer])

interface RankedCategory {
  id: string | number
  no?: string
  name: string
  score: number
  color: string
  kekuatan?: string
}

interface DomainChartProps {
  rankedCategories: RankedCategory[]
}

const INTROVERT_NOS = ['1', '2', '3']
const EXTROVERT_NOS = ['4', '5', '6']

function scoreToColor(score: number): string {
  if (score > 80) return 'rgb(255, 100, 100)'
  if (score > 60) return 'rgb(255, 225, 98)'
  if (score > 40) return 'rgb(145, 196, 131)'
  if (score > 20) return 'rgb(187, 187, 187)'
  return 'rgb(136, 136, 136)'
}

export function DomainChart({ rankedCategories }: DomainChartProps) {
  const chartRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<echarts.ECharts | null>(null)

  const introvert = useMemo(
    () => INTROVERT_NOS.map((no) => rankedCategories.find((c) => String(c.no) === no)).filter(Boolean) as RankedCategory[],
    [rankedCategories]
  )
  const extrovert = useMemo(
    () => EXTROVERT_NOS.map((no) => rankedCategories.find((c) => String(c.no) === no)).filter(Boolean) as RankedCategory[],
    [rankedCategories]
  )

  const option = useMemo(() => {
    const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
    const titleColor = isDark ? '#cbd5e1' : '#334155'
    const labelColor = isDark ? '#94a3b8' : '#64748b'

    return {
      title: {
        text: 'Introvert | Extrovert',
        left: 'center',
        textStyle: { color: titleColor, fontSize: 14, fontWeight: 'bold' },
      },
      tooltip: {
        trigger: 'axis' as const,
        axisPointer: { type: 'shadow' as const },
        backgroundColor: isDark ? 'rgba(15,23,42,0.95)' : 'rgba(255,255,255,0.95)',
        borderColor: isDark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)',
        textStyle: { color: isDark ? '#e2e8f0' : '#1e293b' },
      },
      grid: [
        { left: '52%', right: '4%', top: 40, bottom: 24 },
        { right: '52%', left: '4%', top: 40, bottom: 24 },
      ],
      xAxis: [
        { inverse: false, position: 'bottom', gridIndex: 0, max: 100, min: 0, axisLabel: { show: false }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false } },
        { inverse: true, position: 'bottom', gridIndex: 1, max: 100, min: 0, axisLabel: { show: false }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false } },
      ],
      yAxis: [
        {
          type: 'category' as const,
          axisLabel: { show: false },
          axisTick: { show: false },
          axisLine: { show: false },
          gridIndex: 0,
          inverse: true,
          data: extrovert.map((c) => c.name),
        },
        {
          type: 'category' as const,
          axisLabel: { show: false },
          axisTick: { show: false },
          axisLine: { show: false },
          gridIndex: 1,
          inverse: true,
          data: introvert.map((c) => c.name),
        },
      ],
      series: [
        {
          name: 'Extrovert',
          type: 'bar' as const,
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: extrovert.map((c) => ({
            value: c.score,
            itemStyle: { color: c.color || scoreToColor(c.score) },
          })),
          barWidth: '50%',
          label: {
            show: true,
            position: 'right' as const,
            formatter: (p: { name: string; value: number }) => `${p.name}\n ${p.value}`,
            color: labelColor,
            fontSize: 11,
            fontWeight: 'bold',
          },
          showBackground: true,
          backgroundStyle: { color: isDark ? 'rgba(30,41,59,0.4)' : 'rgba(241,245,249,0.6)' },
        },
        {
          name: 'Introvert',
          type: 'bar' as const,
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: introvert.map((c) => ({
            value: c.score,
            itemStyle: { color: c.color || scoreToColor(c.score) },
          })),
          barWidth: '50%',
          label: {
            show: true,
            position: 'left' as const,
            formatter: (p: { name: string; value: number }) => `${p.name}\n ${p.value}`,
            color: labelColor,
            fontSize: 11,
            fontWeight: 'bold',
          },
          showBackground: true,
          backgroundStyle: { color: isDark ? 'rgba(30,41,59,0.4)' : 'rgba(241,245,249,0.6)' },
        },
      ],
      animation: true,
      animationDuration: 600,
      animationEasing: 'cubicOut' as const,
    }
  }, [introvert, extrovert])

  useEffect(() => {
    if (!chartRef.current) return
    const chart = echarts.init(chartRef.current)
    instanceRef.current = chart
    chart.setOption(option)

    const ro = new ResizeObserver(() => chart.resize())
    ro.observe(chartRef.current)

    return () => {
      ro.disconnect()
      chart.dispose()
      instanceRef.current = null
    }
  }, [option])

  return (
    <>
      <div className="print:hidden" ref={chartRef} style={{ width: '100%', height: '300px' }} />
      {/* Keep labels outside the screen canvas so long names wrap at A4 width. */}
      <div className="hidden print:grid grid-cols-2 gap-6">
        {[introvert, extrovert].map((group, index) => (
          <section key={index} className="space-y-2 text-sm">
            <h4 className="font-bold">{index === 0 ? 'Introvert' : 'Extrovert'}</h4>
            {group.map(({ id, name, score, color }) => (
              <div key={id}>
                <div className="flex justify-between gap-2">
                  <span>{name}</span>
                  <strong>{score}%</strong>
                </div>
                <div className="border rounded">
                  <div
                    className="score-color h-2 rounded"
                    style={{ width: `${Math.min(100, Math.max(0, score))}%`, backgroundColor: color || scoreToColor(score) }}
                  />
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  )
}
