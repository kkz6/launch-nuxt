<script setup lang="ts">
import { useAdminLiveUpdates } from "~/composables/useAdminLiveUpdates";
import { ref } from "vue";
import DataTable from "~/components/data-table/DataTable.vue";
import AdminPageHeader from "~/components/admin/PageHeader.vue";
import FailureLogSheet from "~/components/admin/FailureLogSheet.vue";
import { Button } from "~/components/ui/button";

definePageMeta({
  layout: "default",
  middleware: ["auth", "staff"],
});

const { locale, t } = useI18n();
const table = ref<{ refresh: () => Promise<void> } | null>(null);

useHead({
  title: () => t("admin.failures.pageTitle"),
});

const applyBreadcrumb = (): void => {
  setBreadcrumbs([
    { label: t("admin.common.admin"), to: "/admin/overview" },
    { label: t("admin.common.failures") },
  ]);
};
applyBreadcrumb();
watch(locale, applyBreadcrumb);

// The caveat isn't part of the table meta, so keep it as static copy below
// the table.
const caveat = computed(() => t("admin.failures.caveat"));

interface FailureRow {
  id?: string;
  kind?: unknown;
  kind_raw?: string;
  title?: string;
  when?: string;
  error?: string;
  detail?: string;
}

// Failure kinds are categories, not severities: a neutral chip with an icon.
const kindIcons: Record<string, string> = {
  provision: "lucide:server",
  site_installation: "lucide:globe",
  service_installation: "lucide:package",
};
const kindIcon = (kind?: string): string =>
  kindIcons[kind ?? ""] ?? "lucide:triangle-alert";

const activeFailure = ref<FailureRow | null>(null);
const logOpen = ref(false);

function openLog(row: FailureRow): void {
  activeFailure.value = row;
  logOpen.value = true;
}
useAdminLiveUpdates(() => table.value?.refresh(), {
  resources: ["task", "deployment", "server", "site", "docker"],
});
</script>

<template>
  <div class="space-y-6">
    <AdminPageHeader
      :title="t('admin.common.failures')"
      :description="t('admin.failures.description')"
    />

    <section aria-labelledby="failure-history-title" class="space-y-3">
      <DataTable
        ref="table"
        endpoint="/admin/failures/table"
        appearance="card"
        @row-click="openLog"
      >
        <template #toolbar-start>
          <div class="min-w-0 py-1">
            <h2 id="failure-history-title" class="text-sm font-semibold">
              {{ t("adminResources.failures.history") }}
            </h2>
            <p class="text-xs text-muted-foreground">
              {{ t("adminResources.failures.inspectHint") }}
            </p>
          </div>
        </template>
        <template #cell-kind="{ value, row }">
          <span
            class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-border/80 bg-muted/40 px-2 py-0.5 text-xs font-medium text-foreground/80"
          >
            <Icon
              :name="kindIcon((row as FailureRow).kind_raw)"
              class="h-3.5 w-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            {{ (value as { value?: string } | null)?.value ?? value }}
          </span>
        </template>
        <template #cell-title="{ value }">
          <span class="font-medium">{{ value }}</span>
        </template>
        <template #cell-error="{ value }">
          <span
            class="line-clamp-2 max-w-md font-mono text-xs leading-5 text-muted-foreground"
            :title="value"
            >{{ value || "—" }}</span
          >
        </template>
        <!-- Replace the raw inline log dump with a compact affordance that opens
         the full output in the log viewer sheet. -->
        <template #cell-detail="{ value, row }">
          <Button
            v-if="value"
            variant="ghost"
            size="sm"
            class="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
            @click.stop="openLog(row as FailureRow)"
          >
            <Icon name="lucide:scroll-text" class="h-3.5 w-3.5" />
            {{ t("admin.failures.viewLog") }}
          </Button>
          <span v-else class="text-xs text-muted-foreground">—</span>
        </template>
      </DataTable>
      <div
        class="flex items-start gap-2 text-xs leading-5 text-muted-foreground"
      >
        <Icon name="lucide:info" class="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>{{ caveat }}</p>
      </div>
    </section>

    <FailureLogSheet v-model:open="logOpen" :failure="activeFailure" />
  </div>
</template>
