<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { formatDistanceToNow } from "date-fns";
import { enUS, ja } from "date-fns/locale";
import { toast } from "vue-sonner";
import { useAdminLiveUpdates } from "~/composables/useAdminLiveUpdates";
import { serverDeletionErrorKey } from "~/utils/serverDeletion";
import { useTable } from "~/composables/useTable";
import { getProviderIcon } from "~/composables/useServerTypeRules";
import TablePagination from "~/components/data-table/TablePagination.vue";
import EmptyState from "~/components/data-table/EmptyState.vue";
import SearchInput from "~/components/data-table/SearchInput.vue";
import StatusPill from "~/components/data-table/columns/StatusPill.vue";
import ServerDetailsSheet from "~/components/admin/ServerDetailsSheet.vue";
import { Button } from "~/components/ui/button";

interface ServerRow {
  id: string;
  name: string;
  provider: string;
  public_ipv4?: string | null;
  status: string | { value: string; variant?: string };
  created_at?: string | null;
}

definePageMeta({ layout: "default", middleware: ["auth", "staff"] });

const { locale, t, te } = useI18n();
const selectedServerId = ref<string | null>(null);
const {
  data: servers,
  meta,
  pagination,
  isLoading,
  hasLoaded,
  loadError,
  search,
  setSearch,
  setPage,
  setPerPage,
  refresh,
} = useTable<ServerRow>("/admin/servers/table", { syncUrl: true });
const showPagination = computed(() => !!pagination.value?.total);
const providerLabels = computed<Record<string, string>>(() => ({
  digitalocean: "DigitalOcean",
  hetzner: "Hetzner",
  linode: "Linode",
  vultr: "Vultr",
  aws: "AWS",
  custom_server: t("common.customServer"),
}));
const providerLabel = (provider: string): string =>
  providerLabels.value[provider.toLowerCase()] || provider;
const providerIcon = (provider: string): string => {
  const key = provider.toLowerCase().replace(/\s+/g, "_");
  return key === "custom" || key === "custom_server"
    ? "lucide:server"
    : getProviderIcon(key);
};
const statusText = (status: ServerRow["status"]): string => {
  if (typeof status === "object") return status.value;
  const key = `admin.statuses.server.${status}`;
  return te(key) ? t(key) : status.replace(/_/g, " ");
};
const serverVariants: Record<string, string> = {
  running: "success",
  new: "info",
  starting: "info",
  provisioning: "info",
  awaiting_connection: "warning",
  paused: "warning",
  failed: "destructive",
  deleting: "destructive",
};
const statusVariant = (status: ServerRow["status"]): string | undefined =>
  typeof status === "object" ? status.variant : serverVariants[status];
const formatDate = (date?: string | null): string => {
  if (!date) return "—";
  try {
    return formatDistanceToNow(new Date(date), {
      addSuffix: true,
      locale: locale.value === "ja" ? ja : enUS,
    });
  } catch {
    return "—";
  }
};

useHead({ title: () => t("admin.serversList.pageTitle") });
const applyBreadcrumb = (): void => {
  setBreadcrumbs([
    { label: t("admin.common.admin"), to: "/admin/overview" },
    { label: t("admin.common.servers") },
  ]);
};
applyBreadcrumb();
watch(locale, applyBreadcrumb);
useAdminLiveUpdates(refresh, {
  resources: ["server", "site", "docker", "user", "team"],
  onChange(change) {
    if (change.resource === "server" && change.action === "deletion_failed") {
      toast.error(t(serverDeletionErrorKey(change.error_code)));
    }
  },
});
</script>

<template>
  <div class="space-y-6">
    <AdminPageHeader
      :title="t('admin.common.servers')"
      :description="t('adminResources.servers.description')"
    />
    <section
      class="overflow-hidden rounded-xl border bg-card"
      :aria-label="t('adminResources.servers.directory')"
    >
      <div
        class="flex flex-wrap items-center gap-2 border-b border-border/70 px-4 py-3"
      >
        <SearchInput
          compact
          class="w-full sm:w-80"
          :model-value="search"
          :placeholder="
            meta?.search.placeholder || t('admin.userDetail.searchServers')
          "
          :aria-label="t('admin.userDetail.searchServers')"
          @update:model-value="setSearch"
        />
        <span
          v-if="pagination"
          class="ml-auto hidden text-xs tabular-nums text-muted-foreground sm:inline"
          >{{
            t("adminResources.servers.count", { count: pagination.total })
          }}</span
        >
      </div>
      <div
        v-if="loadError"
        role="alert"
        class="flex flex-wrap items-center justify-between gap-3 border-b border-destructive/20 bg-destructive/5 px-4 py-3 text-sm"
      >
        <div>
          <p>{{ t("data.loadFailed") }}</p>
          <p v-if="servers.length" class="mt-1 text-muted-foreground">
            {{ t("data.staleData") }}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          :disabled="isLoading"
          @click="refresh"
          >{{ t("data.retry") }}</Button
        >
      </div>
      <div
        v-if="!hasLoaded"
        class="flex items-center justify-center py-16"
        role="status"
        :aria-label="t('data.loadingData')"
      >
        <Icon
          name="lucide:loader-2"
          class="h-6 w-6 animate-spin text-muted-foreground"
          aria-hidden="true"
        />
      </div>
      <div v-else-if="servers.length" class="relative overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="border-b border-border/70 bg-muted/30">
            <tr
              class="text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
            >
              <th class="h-10 px-4 pl-5 font-medium">
                {{ t("adminResources.servers.server") }}
              </th>
              <th class="hidden h-10 px-4 font-medium sm:table-cell">
                {{ t("adminResources.servers.ip") }}
              </th>
              <th class="h-10 px-4 font-medium">
                {{ t("adminResources.servers.status") }}
              </th>
              <th
                class="hidden h-10 px-4 pr-5 text-right font-medium md:table-cell"
              >
                {{ t("adminResources.servers.created") }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border/60">
            <tr
              v-for="server in servers"
              :key="server.id"
              class="cursor-pointer transition-colors hover:bg-muted/40"
              @click="selectedServerId = server.id"
            >
              <td class="w-full max-w-0 px-4 py-3 pl-5 sm:w-auto sm:max-w-none">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  :aria-label="
                    t('admin.userDetail.viewServerNamed', { name: server.name })
                  "
                  class="flex w-full min-w-0 items-center gap-3 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  @click.stop="selectedServerId = server.id"
                >
                  <span
                    class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/50"
                  >
                    <Icon
                      :name="providerIcon(server.provider)"
                      class="h-4 w-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </span>
                  <span class="min-w-0">
                    <span class="block truncate font-medium">{{
                      server.name
                    }}</span>
                    <span class="block truncate text-xs text-muted-foreground"
                      >{{ providerLabel(server.provider)
                      }}<span v-if="server.public_ipv4" class="sm:hidden">
                        · {{ server.public_ipv4 }}</span
                      ></span
                    >
                  </span>
                </button>
              </td>
              <td
                class="hidden whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground sm:table-cell"
              >
                {{ server.public_ipv4 || "—" }}
              </td>
              <td class="whitespace-nowrap px-4 py-3 pr-5 sm:pr-4">
                <StatusPill
                  :variant="statusVariant(server.status)"
                  :label="statusText(server.status)"
                />
              </td>
              <td
                class="hidden whitespace-nowrap px-4 py-3 pr-5 text-right text-muted-foreground md:table-cell"
              >
                <time v-if="server.created_at" :datetime="server.created_at">{{
                  formatDate(server.created_at)
                }}</time>
                <span v-else>—</span>
              </td>
            </tr>
          </tbody>
        </table>
        <div
          v-if="isLoading"
          role="status"
          :aria-label="t('data.loadingData')"
          class="pointer-events-none absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-card text-muted-foreground"
        >
          <div
            class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        </div>
      </div>
      <EmptyState
        v-else-if="!loadError"
        compact
        :config="
          search.trim() ? { title: t('data.noResults') } : meta?.emptyState
        "
      />
      <div
        v-if="showPagination && pagination"
        class="border-t border-border/70 px-5 py-2.5"
      >
        <TablePagination
          compact
          :pagination="pagination"
          :per-page-options="meta?.perPageOptions ?? [15, 30, 50]"
          @page="setPage"
          @per-page="setPerPage"
        />
      </div>
    </section>
    <ServerDetailsSheet v-model:server-id="selectedServerId" />
  </div>
</template>
