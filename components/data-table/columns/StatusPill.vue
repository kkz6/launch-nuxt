<script setup lang="ts">
import { computed } from "vue";
import { statusTone, toneDotClass, tonePillClass } from "./statusTone";

const props = defineProps<{ variant?: string | null; label: string }>();
const tone = computed(() => statusTone(props.variant));
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium leading-4"
    :class="tonePillClass[tone]"
  >
    <span
      class="h-1.5 w-1.5 shrink-0 rounded-full"
      :class="toneDotClass[tone]"
      aria-hidden="true"
    />
    {{ label }}
  </span>
</template>
