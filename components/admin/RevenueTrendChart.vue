<script setup lang="ts">
import { computed, ref } from "vue";
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  BarElement,
  CategoryScale,
  LinearScale,
} from "chart.js";
import type { ChartData, ChartOptions, Plugin, TooltipItem } from "chart.js";
import { Bar } from "vue-chartjs";
import type { RevenueMonth } from "~/types";

ChartJS.register(Title, Tooltip, BarElement, CategoryScale, LinearScale);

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
    bar: token("--foreground", 0.12),
    barHover: token("--foreground", 0.22),
    latest: token("--foreground", 0.88),
    latestHover: token("--foreground", 1),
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

// Value labels drawn above each non-zero bar, so the amounts are readable
// without hovering. The current month is emphasised.
const valueLabels: Plugin<"bar"> = {
  id: "revenueValueLabels",
  afterDatasetsDraw(chart) {
    const meta = chart.getDatasetMeta(0);
    const { ctx } = chart;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    meta.data.forEach((bar, index) => {
      const cents = props.trend[index]?.total ?? 0;
      if (!cents) return;
      const latest = index === lastIndex.value;
      ctx.font = `${latest ? 600 : 500} 11px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif`;
      ctx.fillStyle = latest ? palette.value.strong : palette.value.text;
      ctx.fillText(formatMoney(cents), bar.x, bar.y - 6);
    });
    ctx.restore();
  },
};

const chartData = computed<ChartData<"bar">>(() => ({
  labels: props.trend.map((m) => formatMonth(m.month)),
  datasets: [
    {
      label: t("admin.revenueTrend.revenue"),
      data: props.trend.map((m) => m.total),
      backgroundColor: props.trend.map((_, index) =>
        index === lastIndex.value ? palette.value.latest : palette.value.bar,
      ),
      hoverBackgroundColor: props.trend.map((_, index) =>
        index === lastIndex.value
          ? palette.value.latestHover
          : palette.value.barHover,
      ),
      borderRadius: 6,
      borderSkipped: false,
      maxBarThickness: 56,
      categoryPercentage: 0.7,
      barPercentage: 0.9,
    },
  ],
}));

const chartOptions = computed<ChartOptions<"bar">>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  layout: { padding: { top: 22 } },
  plugins: {
    legend: { display: false },
    tooltip: {
      displayColors: false,
      padding: 10,
      callbacks: {
        title: (items: TooltipItem<"bar">[]) =>
          formatMonth(props.trend[items[0]?.dataIndex ?? 0]?.month ?? "", true),
        label: (ctx: TooltipItem<"bar">) => formatMoney(ctx.parsed.y ?? 0),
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
      grace: "8%",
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
    <Bar :data="chartData" :options="chartOptions" :plugins="[valueLabels]" />
  </div>
</template>
