<script setup lang="ts">
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "~/components/ui/dropdown-menu";
import { Button } from "~/components/ui/button";
import type { FilterDef } from "~/types/data-table";

const { t } = useI18n();

defineProps<{
  compact?: boolean;
  filters: FilterDef[];
  activeFilterKeys: string[];
}>();

const emit = defineEmits<{
  add: [key: string];
}>();
</script>
<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        variant="outline"
        :class="
          compact
            ? 'h-8 bg-transparent px-2.5 text-xs font-medium text-muted-foreground shadow-none hover:text-foreground'
            : 'bg-card shadow-none'
        "
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          :class="compact ? 'mr-0.5 h-3.5 w-3.5' : 'mr-1'"
        >
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>
        {{ t("data.filter") }}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      <DropdownMenuItem
        v-for="filter in filters.filter((f) => !f.hidden)"
        :key="filter.key"
        :disabled="activeFilterKeys.includes(filter.key)"
        @click="emit('add', filter.key)"
      >
        {{ filter.label }}
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
