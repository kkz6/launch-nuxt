<script setup lang="ts">
import { onScopeDispose } from "vue";
import { useAdminLiveUpdates } from "~/composables/useAdminLiveUpdates";
import { formatDistanceToNow } from "date-fns";
import { enUS, ja } from "date-fns/locale";
import { toast } from "vue-sonner";
import type { AdminOverview } from "~/types";
import { adminService } from "~/services/adminService";
import PageHeader from "~/components/admin/PageHeader.vue";
import AdminSparkline from "~/components/admin/Sparkline.vue";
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

const detailedOverview = computed(() => {
  const data = overview.value;
  return data && "platform" in data ? data : null;
});
const hasUsdTotals = computed(
  () => detailedOverview.value?.currency?.toUpperCase() === "USD",
);

const formatMoney = (cents: number, currency: string): string =>
  /^[a-z]{3}$/i.test(currency)
    ? (cents / 100).toLocaleString(locale.value, {
        style: "currency",
        currency,
      })
    : "—";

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

const initial = (name: string): string => (name.trim()[0] || "?").toUpperCase();

// Percentage change between two periods; none when the earlier one is empty,
// so a first month never reads as infinite growth.
const change = (current: number, previous: number) => {
  if (!previous) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return { pct: Math.abs(pct), up: pct >= 0 };
};

// The three bottom cards sit side by side; five rows keep them level.
const LIST_ROWS = 5;
const recentPayments = computed(
  () => overview.value?.recent_payments.slice(0, LIST_ROWS) ?? [],
);
const recentSignups = computed(
  () => detailedOverview.value?.recent_signups.slice(0, LIST_ROWS) ?? [],
);

interface Stat {
  key: string;
  label: string;
  value: string;
  hint: string;
  delta?: { pct: number; up: boolean } | null;
  trend?: number[];
  trendLabel?: string;
}

const stats = computed<Stat[]>(() => {
  const data = overview.value;
  if (!data) return [];
  const cards: Stat[] = [];
  if (hasUsdTotals.value) {
    cards.push(
      {
        key: "mrr",
        label: t("adminShell.monthlyRevenue"),
        value: formatMoney(data.mrr_cents, "USD"),
        hint: t("adminShell.mrrBreakdown", {
          active: formatNumber(data.active_subscriptions),
          trial: formatNumber(data.trial_subscriptions),
        }),
      },
      {
        key: "month",
        label: t("admin.overview.revenueThisMonth"),
        value: formatMoney(data.revenue_this_month_cents, "USD"),
        hint:
          data.revenue_last_month_cents > 0
            ? t("admin.overview.versusLastMonth", {
                amount: formatMoney(data.revenue_last_month_cents, "USD"),
              })
            : t("adminShell.noPaymentsLastMonth"),
        delta: change(
          data.revenue_this_month_cents,
          data.revenue_last_month_cents,
        ),
        trend: data.revenue_trend.map((m) => m.total),
        trendLabel: t("adminShell.revenueTrendLabel"),
      },
    );
  }
  cards.push({
    key: "subscriptions",
    label: t("adminShell.activeSubscriptionsLabel"),
    value: formatNumber(data.active_subscriptions),
    hint: t("adminShell.subscriptionsMonth", {
      created: formatNumber(data.new_subscriptions_mtd),
      cancelled: formatNumber(data.cancelled_mtd),
    }),
  });
  const details = detailedOverview.value;
  if (details) {
    cards.push({
      key: "users",
      label: t("adminShell.usersLabel"),
      value: formatNumber(details.total_users),
      hint: t("adminShell.usersJoined", {
        count: formatNumber(details.new_users_this_month),
      }),
      delta: change(details.new_users_this_month, details.new_users_last_month),
      trend: details.signup_trend.map((m) => m.count),
      trendLabel: t("adminShell.signupTrendLabel"),
    });
  }
  return cards;
});

// Items worth a look today. The strip is hidden when there are none.
const attention = computed(() => {
  const data = detailedOverview.value;
  if (!data) return [];
  return [
    {
      key: "past-due",
      count: data.past_due_subscriptions,
      icon: "lucide:credit-card",
      label: t("adminShell.pastDue", { count: data.past_due_subscriptions }),
      to: "/admin",
    },
    {
      key: "trials",
      count: data.trials_ending_soon,
      icon: "lucide:hourglass",
      label: t("adminShell.trialsEnding", { count: data.trials_ending_soon }),
      to: "/admin",
    },
    {
      key: "servers",
      count: data.platform.servers_failed,
      icon: "lucide:server-crash",
      label: t("adminShell.serversFailed", {
        count: data.platform.servers_failed,
      }),
      to: "/admin/servers",
    },
    {
      key: "failures",
      count: data.platform.failures_7d,
      icon: "lucide:triangle-alert",
      label: t("adminShell.recentFailures", {
        count: data.platform.failures_7d,
      }),
      to: "/admin/failures",
    },
  ].filter((item) => item.count > 0);
});

// Plans are tiers ordered by price, so their shades step from light to dark.
const PLAN_SHADES = ["bg-foreground/30", "bg-foreground/60", "bg-foreground"];
const OTHER_SHADE = "bg-muted-foreground/25";

const plans = computed(() => {
  const breakdown = detailedOverview.value?.plan_breakdown ?? [];
  const total = breakdown.reduce((sum, plan) => sum + plan.subscriptions, 0);
  let tier = 0;
  return breakdown.map((plan) => {
    const other = plan.plan_id === "other";
    const shade = other
      ? OTHER_SHADE
      : PLAN_SHADES[Math.min(tier++, PLAN_SHADES.length - 1)]!;
    return {
      ...plan,
      name: other ? t("adminShell.otherPlan") : plan.name,
      shade,
      share: total ? Math.round((plan.subscriptions / total) * 100) : 0,
    };
  });
});
const planSubscriptions = computed(() =>
  plans.value.reduce((sum, plan) => sum + plan.subscriptions, 0),
);

const serverSegments = computed(() => {
  const platform = detailedOverview.value?.platform;
  if (!platform) return [];
  const other = Math.max(
    platform.servers -
      platform.servers_running -
      platform.servers_provisioning -
      platform.servers_failed,
    0,
  );
  return [
    {
      key: "running",
      label: t("adminShell.serversRunning"),
      count: platform.servers_running,
      shade: "bg-emerald-500",
    },
    {
      key: "provisioning",
      label: t("adminShell.serversProvisioning"),
      count: platform.servers_provisioning,
      shade: "bg-amber-500",
    },
    {
      key: "failed",
      label: t("adminShell.serversFailedLabel"),
      count: platform.servers_failed,
      shade: "bg-red-500",
    },
    {
      key: "other",
      label: t("adminShell.serversOther"),
      count: other,
      shade: "bg-muted-foreground/30",
    },
  ];
});

const activity = computed(() => {
  const platform = detailedOverview.value?.platform;
  if (!platform) return [];
  return [
    {
      key: "sites",
      label: t("adminShell.sitesLabel"),
      value: platform.sites,
      to: null,
    },
    {
      key: "deployments",
      label: t("adminShell.deploymentsWeek"),
      value: platform.deployments_7d,
      to: null,
    },
    {
      key: "failures",
      label: t("adminShell.failuresWeek"),
      value: platform.failures_7d,
      to: "/admin/failures",
    },
  ];
});

useAdminLiveUpdates(fetchOverview, {
  resources: [
    "subscription",
    "team",
    "user",
    "invitation",
    "server",
    "site",
    "deployment",
    "task",
  ],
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
      class="space-y-4"
    >
      <span class="sr-only">{{ t("adminShell.loading") }}</span>
      <div
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-hidden="true"
      >
        <div
          v-for="n in 4"
          :key="n"
          class="animate-pulse space-y-3 rounded-xl border bg-card p-5"
        >
          <div class="h-3 w-24 rounded bg-muted" />
          <div class="h-7 w-28 rounded bg-muted" />
          <div class="h-3 w-36 rounded bg-muted" />
        </div>
      </div>
      <div class="grid gap-4 lg:grid-cols-3" aria-hidden="true">
        <div
          class="h-80 animate-pulse rounded-xl border bg-muted/30 lg:col-span-2"
        />
        <div class="h-80 animate-pulse rounded-xl border bg-muted/30" />
      </div>
    </div>

    <div v-if="overview" class="space-y-4">
      <p
        v-if="!hasUsdTotals"
        role="status"
        class="text-sm text-muted-foreground"
      >
        {{ t("adminShell.revenueUnavailable") }}
      </p>
      <section
        v-if="attention.length"
        :aria-label="t('adminShell.needsAttention')"
        class="flex flex-wrap items-center gap-x-1 gap-y-1.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2"
      >
        <span
          class="mr-2 inline-flex items-center gap-1.5 pl-1 text-xs font-semibold text-amber-800 dark:text-amber-300"
        >
          <Icon name="lucide:bell-dot" class="h-3.5 w-3.5" aria-hidden="true" />
          {{ t("adminShell.needsAttention") }}
        </span>
        <NuxtLink
          v-for="item in attention"
          :key="item.key"
          :to="item.to"
          class="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-foreground/85 transition-colors hover:bg-amber-500/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icon
            :name="item.icon"
            class="h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          {{ item.label }}
        </NuxtLink>
      </section>

      <dl class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          v-for="stat in stats"
          :key="stat.key"
          class="flex min-w-0 flex-col rounded-xl border bg-card px-5 pb-4 pt-5"
        >
          <dt class="text-[13px] font-medium text-muted-foreground">
            {{ stat.label }}
          </dt>
          <dd class="mt-2 flex min-h-8 items-end justify-between gap-3">
            <span class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span
                class="text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-foreground"
                >{{ stat.value }}</span
              >
              <span
                v-if="stat.delta"
                class="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums"
                :class="
                  stat.delta.up
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'bg-red-500/10 text-red-700 dark:text-red-400'
                "
              >
                <Icon
                  :name="
                    stat.delta.up
                      ? 'lucide:arrow-up-right'
                      : 'lucide:arrow-down-right'
                  "
                  class="h-3 w-3"
                  aria-hidden="true"
                />
                {{ formatNumber(stat.delta.pct) }}%
              </span>
            </span>
            <AdminSparkline
              v-if="stat.trend"
              :values="stat.trend"
              :label="stat.trendLabel || ''"
            />
          </dd>
          <dd class="mt-3 truncate text-xs text-muted-foreground">
            {{ stat.hint }}
          </dd>
        </div>
      </dl>

      <div
        v-if="detailedOverview"
        class="grid items-stretch gap-4 lg:grid-cols-3"
      >
        <section
          v-if="hasUsdTotals"
          aria-labelledby="revenue-heading"
          class="flex min-w-0 flex-col rounded-xl border bg-card lg:col-span-2"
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
            <div class="shrink-0 text-right">
              <p class="text-xs text-muted-foreground">
                {{ t("adminShell.lifetimeRevenueLabel") }}
              </p>
              <p class="mt-0.5 text-sm font-semibold tabular-nums">
                {{ formatMoney(overview.total_revenue_cents, "USD") }}
              </p>
            </div>
          </header>
          <div class="flex h-[300px] flex-col px-3 pb-3 pt-4 sm:px-5">
            <AdminRevenueTrendChart
              v-if="overview.revenue_trend.length"
              class="flex-1"
              :trend="overview.revenue_trend"
              currency="USD"
            />
            <div
              v-else
              class="flex flex-1 flex-col items-center justify-center px-4 text-center"
            >
              <Icon
                name="lucide:chart-area"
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
          aria-labelledby="plans-heading"
          class="flex min-w-0 flex-col rounded-xl border bg-card"
        >
          <header class="border-b border-border/70 px-5 py-4">
            <h2 id="plans-heading" class="text-sm font-semibold">
              {{ t("adminShell.plansTitle") }}
            </h2>
            <p class="mt-0.5 text-xs text-muted-foreground">
              {{ t("adminShell.plansDescription") }}
            </p>
          </header>
          <div
            v-if="planSubscriptions"
            class="flex flex-1 flex-col px-5 pb-5 pt-4"
          >
            <p class="text-xs text-muted-foreground">
              <span
                class="mr-1 text-2xl font-semibold tracking-tight tabular-nums text-foreground"
                >{{ formatNumber(planSubscriptions) }}</span
              >
              {{ t("adminShell.planSubscriptions") }}
            </p>
            <div
              class="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full"
              role="img"
              :aria-label="
                plans.map((plan) => `${plan.name} ${plan.share}%`).join(', ')
              "
            >
              <span
                v-for="plan in plans.filter((p) => p.subscriptions > 0)"
                :key="plan.plan_id"
                class="h-full"
                :class="plan.shade"
                :style="{ flexGrow: plan.subscriptions }"
              />
            </div>
            <ul class="mt-5 space-y-3.5">
              <li
                v-for="plan in plans"
                :key="plan.plan_id"
                class="flex items-center gap-3 text-sm"
              >
                <span
                  class="h-2.5 w-2.5 shrink-0 rounded-full"
                  :class="plan.shade"
                  aria-hidden="true"
                />
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-medium">{{
                    plan.name
                  }}</span>
                  <span class="block text-xs text-muted-foreground">{{
                    t("adminShell.planCount", {
                      count: plan.subscriptions,
                      share: plan.share,
                    })
                  }}</span>
                </span>
                <span v-if="hasUsdTotals" class="shrink-0 text-right">
                  <span class="block font-medium tabular-nums">{{
                    formatMoney(plan.mrr_cents, "USD")
                  }}</span>
                  <span class="block text-xs text-muted-foreground">{{
                    t("adminShell.perMonth")
                  }}</span>
                </span>
              </li>
            </ul>
          </div>
          <div
            v-else
            class="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center"
          >
            <Icon
              name="lucide:layers"
              class="mb-3 h-6 w-6 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p class="text-sm text-muted-foreground">
              {{ t("adminShell.noPlans") }}
            </p>
          </div>
        </section>
      </div>

      <div class="grid items-stretch gap-4 lg:grid-cols-3">
        <section
          v-if="detailedOverview"
          aria-labelledby="platform-heading"
          class="flex min-w-0 flex-col rounded-xl border bg-card"
        >
          <header
            class="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4"
          >
            <div>
              <h2 id="platform-heading" class="text-sm font-semibold">
                {{ t("adminShell.platformTitle") }}
              </h2>
              <p class="mt-0.5 text-xs text-muted-foreground">
                {{ t("adminShell.platformDescription") }}
              </p>
            </div>
            <NuxtLink
              to="/admin/servers"
              class="shrink-0 rounded text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >{{ t("adminShell.viewServers") }}</NuxtLink
            >
          </header>
          <div class="flex flex-1 flex-col px-5 pb-5 pt-4">
            <p class="text-xs text-muted-foreground">
              <span
                class="mr-1 text-2xl font-semibold tracking-tight tabular-nums text-foreground"
                >{{ formatNumber(detailedOverview.platform.servers) }}</span
              >
              {{ t("adminShell.serversLabel") }}
            </p>
            <div
              v-if="detailedOverview.platform.servers"
              class="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full"
              role="img"
              :aria-label="
                serverSegments
                  .map((segment) => `${segment.label} ${segment.count}`)
                  .join(', ')
              "
            >
              <span
                v-for="segment in serverSegments.filter((s) => s.count > 0)"
                :key="segment.key"
                class="h-full"
                :class="segment.shade"
                :style="{ flexGrow: segment.count }"
              />
            </div>
            <div v-else class="mt-4 h-2 rounded-full bg-muted" />
            <ul class="mt-4 grid grid-cols-2 gap-x-6 gap-y-2">
              <li
                v-for="segment in serverSegments"
                :key="segment.key"
                class="flex items-center gap-2 text-xs"
              >
                <span
                  class="h-2 w-2 shrink-0 rounded-full"
                  :class="segment.shade"
                  aria-hidden="true"
                />
                <span class="min-w-0 flex-1 truncate text-muted-foreground">{{
                  segment.label
                }}</span>
                <span class="font-medium tabular-nums">{{
                  formatNumber(segment.count)
                }}</span>
              </li>
            </ul>
            <dl
              class="mt-auto grid grid-cols-3 divide-x divide-border/70 border-t border-border/70 pt-4"
            >
              <div
                v-for="item in activity"
                :key="item.key"
                class="min-w-0 px-3 first:pl-0 last:pr-0"
              >
                <dt class="truncate text-xs text-muted-foreground">
                  {{ item.label }}
                </dt>
                <dd class="mt-1 text-lg font-semibold tabular-nums">
                  <NuxtLink
                    v-if="item.to"
                    :to="item.to"
                    class="rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    :class="{
                      'text-red-600 dark:text-red-400': item.value > 0,
                    }"
                    >{{ formatNumber(item.value) }}</NuxtLink
                  >
                  <template v-else>{{ formatNumber(item.value) }}</template>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section
          aria-labelledby="payments-heading"
          class="flex min-w-0 flex-col rounded-xl border bg-card"
        >
          <header class="border-b border-border/70 px-5 py-4">
            <h2 id="payments-heading" class="text-sm font-semibold">
              {{ t("admin.overview.recentPayments") }}
            </h2>
            <p class="mt-0.5 text-xs text-muted-foreground">
              {{ t("adminShell.paymentsDescription") }}
            </p>
          </header>
          <ul v-if="recentPayments.length" class="divide-y divide-border/60">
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
                formatMoney(payment.total, payment.currency)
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

        <section
          v-if="detailedOverview"
          aria-labelledby="signups-heading"
          class="flex min-w-0 flex-col rounded-xl border bg-card"
        >
          <header
            class="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4"
          >
            <div>
              <h2 id="signups-heading" class="text-sm font-semibold">
                {{ t("adminShell.recentSignups") }}
              </h2>
              <p class="mt-0.5 text-xs text-muted-foreground">
                {{ t("adminShell.signupsDescription") }}
              </p>
            </div>
            <NuxtLink
              to="/admin"
              class="shrink-0 rounded text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >{{ t("adminShell.viewUsers") }}</NuxtLink
            >
          </header>
          <ul v-if="recentSignups.length" class="divide-y divide-border/60">
            <li v-for="signup in recentSignups" :key="signup.id">
              <NuxtLink
                :to="`/admin/users/${signup.id}`"
                class="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
              >
                <span
                  aria-hidden="true"
                  class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-background text-xs font-semibold text-foreground/80"
                  >{{ initial(signup.name || signup.email) }}</span
                >
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-medium">{{
                    signup.name || signup.email
                  }}</span>
                  <span class="block truncate text-xs text-muted-foreground">{{
                    signup.email
                  }}</span>
                </span>
                <time
                  v-if="signup.created_at"
                  :datetime="signup.created_at"
                  class="shrink-0 text-xs text-muted-foreground"
                  >{{ formatDate(signup.created_at) }}</time
                >
              </NuxtLink>
            </li>
          </ul>
          <div
            v-else
            class="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center"
          >
            <Icon
              name="lucide:user-plus"
              class="mb-3 h-6 w-6 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p class="text-sm text-muted-foreground">
              {{ t("adminShell.noSignups") }}
            </p>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
