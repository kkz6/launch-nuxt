<script setup lang="ts">
import { onScopeDispose } from "vue";
import { useAdminLiveUpdates } from "~/composables/useAdminLiveUpdates";
import { formatDistanceToNow } from "date-fns";
import { enUS, ja } from "date-fns/locale";
import { toast } from "vue-sonner";
import type { AdminOverview } from "~/types";
import { adminService } from "~/services/adminService";
import PageHeader from "~/components/admin/PageHeader.vue";
import { Button } from "~/components/ui/button";

definePageMeta({
  layout: "default",
  middleware: ["auth", "staff"],
});

const { locale, t } = useI18n();

const applyBreadcrumb = (): void => {
  setBreadcrumbs([
    { label: t("admin.common.admin"), to: "/admin/overview" },
    { label: t("admin.common.overview") },
  ]);
};
applyBreadcrumb();
watch(locale, applyBreadcrumb);

useHead({
  title: () => t("admin.overview.pageTitle"),
});

const overview = ref<AdminOverview | null>(null);
const isLoading = ref(true);
const loadError = ref<string | null>(null);

let requestVersion = 0;
onScopeDispose(() => {
  requestVersion++;
});
const fetchOverview = async () => {
  const version = ++requestVersion;
  isLoading.value = true;
  loadError.value = null;
  try {
    const response = await adminService.overview();
    if (version !== requestVersion) return;
    overview.value = response.data;
  } catch (error: unknown) {
    if (version !== requestVersion) return;
    const err = error as { data?: { message?: string } };
    loadError.value = err.data?.message || t("admin.overview.loadFailed");
    if (!overview.value) toast.error(loadError.value);
  } finally {
    if (version === requestVersion) isLoading.value = false;
  }
};

// The platform bills in USD only; the API reports every figure in USD.
const CURRENCY = "USD";

const formatMoney = (cents: number): string =>
  (cents / 100).toLocaleString(locale.value, {
    style: "currency",
    currency: CURRENCY,
  });

const formatDate = (date?: string | null): string => {
  if (!date) return "";
  try {
    return formatDistanceToNow(new Date(date), {
      addSuffix: true,
      locale: locale.value === "ja" ? ja : enUS,
    });
  } catch {
    return "";
  }
};

const formatNumber = (value: number): string =>
  value.toLocaleString(locale.value);

const initial = (name: string): string =>
  (name.trim()[0] || "?").toUpperCase();

// The list sits beside the revenue chart; six rows keep both cards level.
const RECENT_PAYMENTS_SHOWN = 6;
const recentPayments = computed(
  () => overview.value?.recent_payments.slice(0, RECENT_PAYMENTS_SHOWN) ?? [],
);

const revenueDelta = computed(() => {
  if (!overview.value) return null;
  const current = overview.value.revenue_this_month_cents;
  const previous = overview.value.revenue_last_month_cents;
  if (previous === 0) return null;
  const pct = ((current - previous) / previous) * 100;
  return { pct: Math.abs(Math.round(pct)), up: pct >= 0 };
});

const stats = computed(() => {
  const data = overview.value;
  if (!data) return [];
  return [
    {
      key: "month",
      label: t("admin.overview.revenueThisMonth"),
      value: formatMoney(data.revenue_this_month_cents),
      hint:
        data.revenue_last_month_cents > 0
          ? t("admin.overview.versusLastMonth", {
              amount: formatMoney(data.revenue_last_month_cents),
            })
          : t("adminShell.noPaymentsLastMonth"),
    },
    {
      key: "mrr",
      label: t("adminShell.monthlyRevenue"),
      value: formatMoney(data.mrr_cents),
      hint: t("adminShell.mrrHint"),
    },
    {
      key: "lifetime",
      label: t("adminShell.lifetimeRevenueLabel"),
      value: formatMoney(data.total_revenue_cents),
      hint: t("adminShell.lifetimeRevenue"),
    },
    {
      key: "subscriptions",
      label: t("adminShell.activeSubscriptionsLabel"),
      value: formatNumber(data.active_subscriptions),
      hint: t("adminShell.subscriptionsHint", {
        created: formatNumber(data.new_subscriptions_mtd),
        cancelled: formatNumber(data.cancelled_mtd),
        trial: formatNumber(data.trial_subscriptions),
      }),
    },
  ];
});

useAdminLiveUpdates(fetchOverview, {
  resources: ["subscription", "team", "user", "invitation"],
});

onMounted(() => fetchOverview());
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('admin.common.overview')"
      :description="t('adminShell.overviewDescription')"
    >
      <template #actions>
        <Button
          variant="outline"
          size="sm"
          :disabled="isLoading"
          @click="fetchOverview"
        >
          <Icon
            name="lucide:refresh-cw"
            class="h-3.5 w-3.5"
            :class="{ 'animate-spin': isLoading }"
            aria-hidden="true"
          />
          {{ t("adminShell.refresh") }}
        </Button>
      </template>
    </PageHeader>

    <div
      v-if="loadError"
      role="alert"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm"
    >
      <div class="flex items-start gap-2">
        <Icon
          name="lucide:circle-alert"
          class="mt-0.5 h-4 w-4 shrink-0 text-destructive"
          aria-hidden="true"
        />
        <div>
          <p>{{ loadError }}</p>
          <p v-if="overview" class="mt-1 text-muted-foreground">
            {{ t("adminShell.staleOverview") }}
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        :disabled="isLoading"
        @click="fetchOverview"
        >{{ t("adminShell.retry") }}</Button
      >
    </div>

    <div
      v-if="isLoading && !overview"
      role="status"
      :aria-label="t('adminShell.loading')"
      class="space-y-6"
    >
      <span class="sr-only">{{ t("adminShell.loading") }}</span>
      <div
        class="grid grid-cols-1 gap-px overflow-hidden rounded-xl border bg-border/70 sm:grid-cols-2 xl:grid-cols-4"
        aria-hidden="true"
      >
        <div
          v-for="n in 4"
          :key="n"
          class="animate-pulse space-y-3 bg-card p-5"
        >
          <div class="h-3 w-24 rounded bg-muted" />
          <div class="h-7 w-28 rounded bg-muted" />
          <div class="h-3 w-36 rounded bg-muted" />
        </div>
      </div>
      <div class="grid gap-6 lg:grid-cols-5" aria-hidden="true">
        <div class="h-80 animate-pulse rounded-xl border bg-muted/30 lg:col-span-3" />
        <div class="h-80 animate-pulse rounded-xl border bg-muted/30 lg:col-span-2" />
      </div>
    </div>

    <template v-if="overview">
      <dl
        class="grid grid-cols-1 gap-px overflow-hidden rounded-xl border bg-border/70 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div
          v-for="stat in stats"
          :key="stat.key"
          class="min-w-0 bg-card px-5 py-5"
        >
          <dt class="text-[13px] font-medium text-muted-foreground">
            {{ stat.label }}
          </dt>
          <dd class="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span
              class="text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-foreground"
              >{{ stat.value }}</span
            >
            <span
              v-if="stat.key === 'month' && revenueDelta"
              class="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums"
              :class="
                revenueDelta.up
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'bg-red-500/10 text-red-700 dark:text-red-400'
              "
            >
              <Icon
                :name="
                  revenueDelta.up ? 'lucide:arrow-up-right' : 'lucide:arrow-down-right'
                "
                class="h-3 w-3"
                aria-hidden="true"
              />
              {{ formatNumber(revenueDelta.pct) }}%
            </span>
          </dd>
          <dd class="mt-2.5 truncate text-xs text-muted-foreground">
            {{ stat.hint }}
          </dd>
        </div>
      </dl>

      <div class="grid items-start gap-6 lg:grid-cols-5">
        <section
          aria-labelledby="revenue-heading"
          class="flex min-w-0 flex-col rounded-xl border bg-card lg:col-span-3"
        >
          <header
            class="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4"
          >
            <div>
              <h2 id="revenue-heading" class="text-sm font-semibold">
                {{ t("admin.overview.revenueTrend") }}
              </h2>
              <p class="mt-0.5 text-xs text-muted-foreground">
                {{ t("adminShell.revenueDescription") }}
              </p>
            </div>
            <span
              class="shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground"
              >USD</span
            >
          </header>
          <div class="flex h-[340px] flex-col px-3 pb-3 pt-5 sm:px-5">
            <AdminRevenueTrendChart
              v-if="overview.revenue_trend.length"
              class="flex-1"
              :trend="overview.revenue_trend"
              :currency="CURRENCY"
            />
            <div
              v-else
              class="flex flex-1 flex-col items-center justify-center px-4 text-center"
            >
              <Icon
                name="lucide:chart-no-axes-column"
                class="mb-3 h-6 w-6 text-muted-foreground/60"
                aria-hidden="true"
              />
              <p class="text-sm text-muted-foreground">
                {{ t("admin.overview.noRevenue") }}
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="payments-heading"
          class="flex min-w-0 flex-col rounded-xl border bg-card lg:col-span-2"
        >
          <header class="border-b border-border/70 px-5 py-4">
            <h2 id="payments-heading" class="text-sm font-semibold">
              {{ t("admin.overview.recentPayments") }}
            </h2>
            <p class="mt-0.5 text-xs text-muted-foreground">
              {{ t("adminShell.paymentsDescription") }}
            </p>
          </header>
          <ul
            v-if="overview.recent_payments.length"
            class="divide-y divide-border/60"
          >
            <li
              v-for="(payment, index) in recentPayments"
              :key="`${payment.team_id}-${index}`"
              class="flex items-center gap-3 px-5 py-2.5"
            >
              <span
                aria-hidden="true"
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground/80"
                >{{ initial(payment.team_name || "?") }}</span
              >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">{{
                  payment.team_name || "—"
                }}</span>
                <time
                  v-if="payment.ordered_at"
                  :datetime="payment.ordered_at"
                  class="block text-xs text-muted-foreground"
                  >{{ formatDate(payment.ordered_at) }}</time
                >
              </span>
              <span class="shrink-0 text-sm font-medium tabular-nums">{{
                formatMoney(payment.total)
              }}</span>
            </li>
          </ul>
          <div
            v-else
            class="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center"
          >
            <Icon
              name="lucide:receipt"
              class="mb-3 h-6 w-6 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p class="text-sm text-muted-foreground">
              {{ t("admin.overview.noPayments") }}
            </p>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>
