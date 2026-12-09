<script setup lang="ts">
import { computed, ref } from "vue";
import type { AdminServerSummary } from "~/types";
import ServerDetailsSheet from "~/components/admin/ServerDetailsSheet.vue";
import StatusPill from "~/components/data-table/columns/StatusPill.vue";
import { getProviderIcon } from "~/composables/useServerTypeRules";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

const props = defineProps<{
  servers: AdminServerSummary[];
  loading: boolean;
  loaded: boolean;
}>();
const { t, te } = useI18n();
const search = ref("");
const selectedServerId = ref<string | null>(null);
const providerLabels = computed<Record<string, string>>(() => ({
  digitalocean: "DigitalOcean",
  hetzner: "Hetzner",
  linode: "Linode",
  vultr: "Vultr",
  aws: "AWS",
  custom_server: t("common.customServer"),
}));
const providerLabel = (provider: string): string =>
  providerLabels.value[provider] || provider.replace(/_/g, " ");
const filteredServers = computed(() => {
  const query = search.value.trim().toLocaleLowerCase();
  return props.servers.filter((server) =>
    `${server.name} ${server.public_ipv4 || ""} ${server.provider} ${providerLabel(server.provider)}`
      .toLocaleLowerCase()
      .includes(query),
  );
});
const statusLabel = (status: string): string => {
  const key = `admin.statuses.server.${status}`;
  return te(key) ? t(key) : status.replace(/_/g, " ");
};
const providerIcon = (provider: string): string =>
  provider === "custom_server" ? "lucide:server" : getProviderIcon(provider);
const statusVariant = (server: AdminServerSummary): string => {
  if (server.status === "running") return server.connected ? "green" : "blank";
  if (["failed", "deleting"].includes(server.status)) return "red";
  if (["awaiting_connection", "paused"].includes(server.status))
    return "orange";
  if (["new", "starting", "provisioning"].includes(server.status))
    return "blue";
  return "blank";
};
</script>

<template>
  <div class="space-y-3">
    <section class="overflow-hidden rounded-xl border bg-card">
      <div
        class="flex flex-wrap items-center gap-2 border-b border-border/70 px-4 py-3"
      >
        <div class="relative w-full sm:w-72">
          <Label for="admin-server-search" class="sr-only">{{
            t("admin.userDetail.searchServers")
          }}</Label>
          <Icon
            name="lucide:search"
            class="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="admin-server-search"
            v-model="search"
            type="search"
            class="h-8 border-border/70 bg-muted/30 pl-8 text-sm shadow-none"
            :placeholder="t('admin.userDetail.searchServersPlaceholder')"
          />
        </div>
        <span
          v-if="loaded"
          class="ml-auto hidden text-xs tabular-nums text-muted-foreground sm:inline"
          >{{
            t("adminResources.servers.count", { count: servers.length })
          }}</span
        >
      </div>
      <div
        v-if="loading && !loaded"
        role="status"
        class="flex items-center justify-center py-12"
        :aria-label="t('server.common.loading')"
      >
        <Icon
          name="lucide:loader-2"
          class="h-5 w-5 animate-spin text-muted-foreground"
          aria-hidden="true"
        />
      </div>
      <div v-else-if="filteredServers.length" class="[&>div]:overflow-x-auto [&>div]:rounded-none [&>div]:border-0">
        <Table>
          <TableHeader class="bg-muted/30 [&_tr]:border-border/70">
            <TableRow
              class="hover:bg-transparent [&>th]:h-10 [&>th]:px-4 [&>th]:text-[11px] [&>th]:font-medium [&>th]:uppercase [&>th]:tracking-wider [&>th]:text-muted-foreground [&>th:first-child]:pl-5 [&>th:last-child]:pr-5"
            >
              <TableHead>{{ t("server.common.name") }}</TableHead>
              <TableHead class="hidden md:table-cell">{{
                t("admin.userDetail.providerColumn")
              }}</TableHead>
              <TableHead class="hidden sm:table-cell">{{
                t("admin.serverDetail.publicIpv4")
              }}</TableHead>
              <TableHead>{{ t("server.common.status") }}</TableHead>
              <TableHead class="w-14 text-right">
                <span class="sr-only">{{ t("server.common.action") }}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow
              v-for="server in filteredServers"
              :key="server.id"
              class="border-border/60 transition-colors last:border-b-0 hover:bg-muted/40 [&>td]:px-4 [&>td]:py-3 [&>td:first-child]:pl-5 [&>td:last-child]:pr-5"
            >
              <TableCell>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  class="flex items-center gap-3 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  @click="selectedServerId = server.id"
                >
                  <span
                    class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/50"
                    aria-hidden="true"
                  >
                    <Icon
                      :name="providerIcon(server.provider)"
                      class="h-4 w-4 text-muted-foreground"
                    />
                  </span>
                  <span class="font-medium underline-offset-4 hover:underline">{{
                    server.name
                  }}</span>
                </button>
              </TableCell>
              <TableCell class="hidden text-muted-foreground md:table-cell">{{
                providerLabel(server.provider)
              }}</TableCell>
              <TableCell
                class="hidden whitespace-nowrap font-mono text-xs text-muted-foreground sm:table-cell"
                >{{ server.public_ipv4 || "—" }}</TableCell
              >
              <TableCell>
                <StatusPill
                  :variant="statusVariant(server)"
                  :label="statusLabel(server.status)"
                />
              </TableCell>
              <TableCell class="w-14 text-right">
                <TooltipProvider :delay-duration="200">
                  <Tooltip>
                    <TooltipTrigger as-child>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        class="text-muted-foreground"
                        aria-haspopup="dialog"
                        :aria-label="
                          t('admin.userDetail.viewServerNamed', {
                            name: server.name,
                          })
                        "
                        :title="
                          t('admin.userDetail.viewServerNamed', {
                            name: server.name,
                          })
                        "
                        @click="selectedServerId = server.id"
                      >
                        <Icon
                          name="lucide:panel-right-open"
                          class="h-4 w-4"
                          aria-hidden="true"
                        />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {{
                        t("admin.userDetail.viewServerNamed", {
                          name: server.name,
                        })
                      }}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <p v-else class="py-12 text-center text-sm text-muted-foreground">
        {{
          search.trim()
            ? t("admin.userDetail.noMatchingServers")
            : t("admin.userDetail.noServers")
        }}
      </p>
    </section>
    <ServerDetailsSheet v-model:server-id="selectedServerId" />
  </div>
</template>
