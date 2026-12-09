<script setup lang="ts">
import { useAdminLiveUpdates } from "~/composables/useAdminLiveUpdates";
import type { AdminUserRow } from "~/types";
import DataTable from "~/components/data-table/DataTable.vue";
import { TeamsCell } from "~/components/data-table/columns";

definePageMeta({
  layout: "default",
  middleware: ["auth", "staff"],
});

const { locale, t } = useI18n();
const table = ref<{ refresh: () => Promise<void> } | null>(null);

const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

useHead({
  title: () => t("admin.usersList.pageTitle"),
});

const applyBreadcrumb = (): void => {
  setBreadcrumbs([
    { label: t("admin.common.admin"), to: "/admin/overview" },
    { label: t("admin.common.users") },
  ]);
};
applyBreadcrumb();
watch(locale, applyBreadcrumb);

// The table is now pure data: actions (suspend/delete/spectate) live on the
// per-user detail page. Clicking a row opens it.
const openUser = (row: AdminUserRow): void => {
  navigateTo(`/admin/users/${row.id}`);
};
useAdminLiveUpdates(() => table.value?.refresh(), {
  resources: ["user", "team", "subscription", "site", "server", "docker"],
});
</script>

<template>
  <div class="space-y-6">
    <AdminPageHeader
      :title="t('admin.common.users')"
      :description="t('adminDirectory.users.description')"
    />

    <section aria-labelledby="user-directory-title">
      <div class="sr-only">
        <h2 id="user-directory-title" class="font-semibold">
          {{ t("adminDirectory.users.directoryTitle") }}
        </h2>
        <p class="text-sm text-muted-foreground">
          {{ t("adminDirectory.users.directoryDescription") }}
        </p>
      </div>
      <DataTable
        ref="table"
        endpoint="/admin/users/table"
        appearance="card"
        :row-actions-filter="() => []"
        @row-click="openUser"
      >
        <template #cell-name="{ row }">
          <NuxtLink
            :to="`/admin/users/${row.id}`"
            class="group inline-flex items-center gap-3 rounded-sm font-medium outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            @click.stop
          >
            <span
              aria-hidden="true"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted/60 text-[11px] font-semibold text-foreground/80"
              >{{ initials(row.name || "") }}</span
            >
            <span class="underline-offset-4 group-hover:underline">{{
              row.name
            }}</span>
          </NuxtLink>
        </template>
        <template #cell-email="{ value }">
          <span class="text-muted-foreground">{{ value }}</span>
        </template>
        <template #cell-teams="{ value }">
          <TeamsCell :value="value" />
        </template>
      </DataTable>
    </section>
  </div>
</template>
