<script setup lang="ts">
import { computed, ref } from "vue";
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  LineElement,
  PointElement,
  Filler,
  CategoryScale,
  LinearScale,
} from "chart.js";
import type { ChartData, ChartOptions, Plugin, TooltipItem } from "chart.js";
import { Line } from "vue-chartjs";
import type { RevenueMonth } from "~/types";

ChartJS.register(
  Title,
  Tooltip,
  LineElement,
  PointElement,
  Filler,
  CategoryScale,
  LinearScale,
);

const props = defineProps<{
  trend: RevenueMonth[];
  currency: string;
}>();

const { locale, t } = useI18n();

const colorMode = useColorMode();
const chartContainer = ref<HTMLElement | null>(null);

// Resolve a shadcn HSL design token (e.g. "240 5.9% 10%") into a usable
// colour string. Reading from CSS keeps the chart in sync with light/dark.
function token(name: string, alpha = 1): string {
  if (typeof window === "undefined") return `hsl(0 0% 50% / ${alpha})`;
  const raw = getComputedStyle(chartContainer.value ?? document.documentElement)
    .getPropertyValue(name)
    .trim();
  return raw ? `hsl(${raw} / ${alpha})` : `hsl(0 0% 50% / ${alpha})`;
}

// colorMode.value is referenced so the colours recompute on theme switch.
const palette = computed(() => {
  void colorMode.value;
  return {
    line: token("--foreground", 0.85),
    fillTop: token("--foreground", 0.12),
    fillBottom: token("--foreground", 0),
    surface: token("--card", 1),
    crosshair: token("--foreground", 0.25),
    grid: token("--border", 0.9),
    text: token("--muted-foreground", 1),
    strong: token("--foreground", 1),
  };
});

function formatMoney(cents: number, compact = false): string {
  return (cents / 100).toLocaleString(locale.value, {
    style: "currency",
    currency: props.currency || "USD",
    maximumFractionDigits: compact ? 0 : 2,
    notation: compact ? "compact" : "standard",
  });
}

function monthDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
}

function formatMonth(value: string, withYear = false): string {
  const date = monthDate(value);
  if (!date) return value;
  return new Intl.DateTimeFormat(locale.value, {
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(date);
}

const lastIndex = computed(() => props.trend.length - 1);

// Only the latest month is labelled; earlier months show on hover.
const latestLabel: Plugin<"line"> = {
  id: "revenueLatestLabel",
  afterDatasetsDraw(chart) {
    const point = chart.getDatasetMeta(0).data[lastIndex.value];
    const cents = props.trend[lastIndex.value]?.total ?? 0;
    if (!point || !cents) return;
    const { ctx } = chart;
    ctx.save();
    ctx.font = `600 12px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`;
    ctx.fillStyle = palette.value.strong;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(formatMoney(cents), point.x, point.y - 10);
    ctx.restore();
  },
};

// A vertical guide under the hovered month, so the tooltip reads as one column.
const crosshair: Plugin<"line"> = {
  id: "revenueCrosshair",
  afterDatasetsDraw(chart) {
    const active = chart.tooltip?.getActiveElements?.() ?? [];
    if (!active.length) return;
    const x = active[0]!.element.x;
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.strokeStyle = palette.value.crosshair;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.restore();
  },
};

const chartData = computed<ChartData<"line">>(() => ({
  labels: props.trend.map((m) => formatMonth(m.month)),
  datasets: [
    {
      label: t("admin.revenueTrend.revenue"),
      data: props.trend.map((m) => m.total),
      borderColor: palette.value.line,
      borderWidth: 2,
      tension: 0.35,
      fill: "origin",
      backgroundColor: (context) => {
        const { chart } = context;
        const area = chart.chartArea;
        if (!area) return palette.value.fillTop;
        const gradient = chart.ctx.createLinearGradient(
          0,
          area.top,
          0,
          area.bottom,
        );
        gradient.addColorStop(0, palette.value.fillTop);
        gradient.addColorStop(1, palette.value.fillBottom);
        return gradient;
      },
      pointRadius: props.trend.map((_, index) =>
        index === lastIndex.value ? 4 : 0,
      ),
      pointHoverRadius: 5,
      pointBackgroundColor: palette.value.line,
      pointBorderColor: palette.value.surface,
      pointBorderWidth: 2,
      pointHoverBorderWidth: 2,
      pointHitRadius: 24,
    },
  ],
}));

const chartOptions = computed<ChartOptions<"line">>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: "index", intersect: false },
  layout: { padding: { top: 24, right: 8 } },
  plugins: {
    legend: { display: false },
    tooltip: {
      displayColors: false,
      padding: 10,
      callbacks: {
        title: (items: TooltipItem<"line">[]) =>
          formatMonth(props.trend[items[0]?.dataIndex ?? 0]?.month ?? "", true),
        label: (ctx: TooltipItem<"line">) => formatMoney(ctx.parsed.y ?? 0),
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: {
        color: (ctx) =>
          ctx.index === lastIndex.value
            ? palette.value.strong
            : palette.value.text,
        font: { size: 11, weight: 500 },
        padding: 8,
      },
    },
    y: {
      beginAtZero: true,
      grace: "10%",
      grid: { color: palette.value.grid, drawTicks: false },
      border: { display: false, dash: [3, 4] },
      ticks: {
        color: palette.value.text,
        font: { size: 11 },
        padding: 10,
        maxTicksLimit: 5,
        callback: (value: number | string) => formatMoney(Number(value), true),
      },
    },
  },
}));
</script>

<template>
  <div ref="chartContainer" class="relative h-full min-h-[240px]">
    <Line
      :data="chartData"
      :options="chartOptions"
      :plugins="[latestLabel, crosshair]"
    />
  </div>
</template>
