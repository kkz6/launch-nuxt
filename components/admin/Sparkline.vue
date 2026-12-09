<script setup lang="ts">
import { computed } from "vue";

// A small trend line for a stat card. It shows direction only, so it has no
// axes; the card's own figures carry the values. The latest point is marked.
const props = defineProps<{
  values: number[];
  label: string;
}>();

const WIDTH = 96;
const HEIGHT = 32;
const PAD = 3;

const points = computed(() => {
  const values = props.values;
  if (values.length < 2) return [];
  const max = Math.max(...values);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const step = (WIDTH - PAD * 2) / (values.length - 1);
  return values.map((value, index) => ({
    x: PAD + index * step,
    y: HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2),
  }));
});

const line = computed(() =>
  points.value
    .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" "),
);

const area = computed(() => {
  const all = points.value;
  if (!all.length) return "";
  const first = all[0]!;
  const last = all[all.length - 1]!;
  return `${line.value} L${last.x.toFixed(1)} ${HEIGHT} L${first.x.toFixed(1)} ${HEIGHT} Z`;
});

const latest = computed(() => points.value[points.value.length - 1]);
</script>

<template>
  <svg
    v-if="points.length"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    :width="WIDTH"
    :height="HEIGHT"
    role="img"
    :aria-label="label"
    class="shrink-0 overflow-visible text-foreground"
  >
    <path :d="area" fill="currentColor" fill-opacity="0.06" />
    <path
      :d="line"
      fill="none"
      stroke="currentColor"
      stroke-opacity="0.45"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle
      v-if="latest"
      :cx="latest.x"
      :cy="latest.y"
      r="3"
      fill="currentColor"
      class="stroke-card"
      stroke-width="1.5"
    />
  </svg>
</template>
