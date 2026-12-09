<script setup lang="ts">
import { computed, inject } from "vue";
import { Badge, type BadgeVariants } from "~/components/ui/badge";
import type { ColumnDef } from "~/types/data-table";
import StatusPill from "./StatusPill.vue";
import { tableAppearanceKey } from "./statusTone";

const props = defineProps<{ value: any; column: ColumnDef }>();
const appearance = inject(tableAppearanceKey, "default");

// API table variants use semantic names; the customer app uses these compact
// Badge variants for resource status. Preserve the server-localized label.
const variants: Record<string, BadgeVariants["variant"]> = {
  default: "default",
  success: "green",
  info: "blue",
  warning: "orange",
  destructive: "red",
  secondary: "blank",
  outline: "outline",
  red: "red",
  yellow: "yellow",
  orange: "orange",
  green: "green",
  blue: "blue",
  blank: "blank",
};
const variant = computed(() => variants[props.value?.variant] || "secondary");
</script>
<template>
  <template v-if="value && typeof value === 'object'">
    <StatusPill
      v-if="appearance === 'card'"
      :variant="value.variant"
      :label="value.value"
    />
    <Badge v-else :variant="variant">
      {{ value.value }}
    </Badge>
  </template>
  <span v-else>{{ value ?? "" }}</span>
</template>
