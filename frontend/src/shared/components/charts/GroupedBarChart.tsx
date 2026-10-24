import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts'

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { formatMinorUnits } from '@/shared/utils/money'

export interface IGroupedBarSeries {
  /** Unique key matching the data property */
  dataKey: string
  /** Spanish label shown in legend and tooltip */
  label: string
  /** CSS color value; defaults to --chart-N by position */
  color?: string
}

export interface IGroupedBarDataPoint {
  /** Category label shown on X axis */
  label: string
  /** Values keyed by series dataKey; values are in minor units */
  [key: string]: number | string
}

export interface IGroupedBarChartProps {
  data: IGroupedBarDataPoint[]
  series: IGroupedBarSeries[]
  /** Accessible description for screen-readers */
  ariaLabel?: string
  height?: number
  /** Axis/tooltip value formatter. Defaults to money (minor units) for backward compatibility — pass a plain formatter (e.g. `String`) for count-based data. */
  valueFormatter?: (_value: number) => string
  /**
   * `columns` (default): categories on the X axis. `bars`: categories on the Y
   * axis with horizontal bars — use it for rankings or long category names, since
   * every label stays visible instead of being dropped when ticks overlap.
   */
  orientation?: 'columns' | 'bars'
}

/** Row height (px) per category in `bars` orientation, plus room for the legend. */
const BAR_ROW_HEIGHT = 36
const BAR_CHROME_HEIGHT = 56

const DEFAULT_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

/** Reusable grouped bar chart. Each series is a bar group. Values are in minor units. */
export function GroupedBarChart({
  data,
  series,
  ariaLabel,
  height,
  valueFormatter = formatMinorUnits,
  orientation = 'columns',
}: IGroupedBarChartProps) {
  const isBars = orientation === 'bars'
  const resolvedHeight = height ?? (isBars ? data.length * BAR_ROW_HEIGHT + BAR_CHROME_HEIGHT : 300)
  const resolvedConfig: ChartConfig = Object.fromEntries(
    series.map((s, i) => [
      s.dataKey,
      { label: s.label, color: s.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length] },
    ])
  )

  return (
    <ChartContainer
      config={resolvedConfig}
      className="w-full"
      style={{ height: resolvedHeight }}
      aria-label={ariaLabel}
    >
      <BarChart
        data={data}
        layout={isBars ? 'vertical' : 'horizontal'}
        margin={{ top: 8, right: 8, bottom: 0, left: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" vertical={isBars} horizontal={!isBars} />
        {isBars ? (
          <>
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => valueFormatter(value)}
              tick={{ fontSize: 11 }}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12 }}
              interval={0}
              width={170}
            />
          </>
        ) : (
          <>
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => valueFormatter(value)}
              tick={{ fontSize: 11 }}
              width={80}
            />
          </>
        )}
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value) => valueFormatter(value as number)}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {series.map((s, i) => (
          <Bar
            key={s.dataKey}
            dataKey={s.dataKey}
            fill={s.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length]}
            radius={isBars ? [0, 4, 4, 0] : [4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ChartContainer>
  )
}
