import { flushPromises, shallowMount, type VueWrapper } from "@vue/test-utils";
import { computed, onMounted, ref, watch } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAdminLiveUpdates } from "~/composables/useAdminLiveUpdates";
import OverviewPage from "../../pages/admin/overview.vue";
import { createI18nStub } from "../helpers/i18n";

vi.mock("~/composables/useAdminLiveUpdates", () => ({
  useAdminLiveUpdates: vi.fn(),
}));

const mocks = vi.hoisted(() => ({ overview: vi.fn(), error: vi.fn() }));
vi.mock("~/services/adminService", () => ({
  adminService: { overview: mocks.overview },
}));
vi.mock("vue-sonner", () => ({ toast: { error: mocks.error } }));

const overview = {
  currency: "USD",
  mrr_cents: 125000,
  total_revenue_cents: 456700,
  active_subscriptions: 12,
  trial_subscriptions: 3,
  new_subscriptions_mtd: 4,
  cancelled_mtd: 1,
  revenue_this_month_cents: 26000,
  revenue_last_month_cents: 20000,
  recent_payments: [
    {
      team_id: "team",
      team_name: "Example team",
      total: 9900,
      currency: "USD",
      ordered_at: "2026-11-01T12:00:00Z",
    },
  ],
  revenue_trend: [{ month: "2026-11", total: 26000 }],
  past_due_subscriptions: 2,
  trials_ending_soon: 1,
  plan_breakdown: [
    { plan_id: "hobby", name: "Hobby Plan", subscriptions: 3, mrr_cents: 597 },
    { plan_id: "turbo", name: "Turbo Plan", subscriptions: 1, mrr_cents: 1999 },
    { plan_id: "other", name: "Other", subscriptions: 1, mrr_cents: 0 },
  ],
  total_users: 1284,
  new_users_this_month: 30,
  new_users_last_month: 20,
  signup_trend: [
    { month: "2026-10", count: 20 },
    { month: "2026-11", count: 30 },
  ],
  recent_signups: [
    {
      id: "user-1",
      name: "Maya Chen",
      email: "maya@example.test",
      created_at: "2026-11-02T12:00:00Z",
    },
  ],
  platform: {
    servers: 10,
    servers_running: 7,
    servers_provisioning: 1,
    servers_failed: 1,
    sites: 24,
    deployments_7d: 38,
    failures_7d: 3,
  },
};
const quiet = {
  ...overview,
  past_due_subscriptions: 0,
  trials_ending_soon: 0,
  platform: { ...overview.platform, servers_failed: 0, failures_7d: 0 },
};
let wrappers: VueWrapper[] = [];
const mountPage = () => {
  const wrapper = shallowMount(OverviewPage, {
    global: {
      renderStubDefaultSlot: true,
      stubs: {
        PageHeader: false,
        Icon: true,
        Button: { template: "<button><slot /></button>" },
        AdminRevenueTrendChart: true,
        NuxtLink: {
          props: ["to"],
          template: '<a :href="to"><slot /></a>',
        },
      },
    },
  });
  wrappers.push(wrapper);
  return wrapper;
};

beforeEach(() => {
  mocks.overview.mockReset().mockResolvedValue({ data: overview });
  mocks.error.mockReset();
  vi.stubGlobal("ref", ref);
  vi.stubGlobal("computed", computed);
  vi.stubGlobal("watch", watch);
  vi.stubGlobal("onMounted", onMounted);
  vi.stubGlobal("definePageMeta", vi.fn());
  vi.stubGlobal("setBreadcrumbs", vi.fn());
  vi.stubGlobal("useHead", vi.fn());
  vi.stubGlobal("useI18n", () => createI18nStub());
});
afterEach(() => {
  wrappers.forEach((wrapper) => wrapper.unmount());
  wrappers = [];
  vi.unstubAllGlobals();
});

describe("admin overview", () => {
  it("shows a clear heading and formats real financial data", async () => {
    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.get("h1").text()).toBe("Overview");
    expect(wrapper.text()).toContain("$1,250.00");
    expect(wrapper.text()).toContain("$4,567.00");
    expect(wrapper.text()).toContain("Example team");
    expect(wrapper.text()).toContain("$99.00");
    expect(wrapper.get("button").text()).toBe("Refresh");
  });

  it("summarises plans, users and platform health", async () => {
    const wrapper = mountPage();
    await flushPromises();
    const text = wrapper.text();
    expect(text).toContain("1,284");
    expect(text).toContain("30 joined this month");
    expect(text).toContain("Hobby Plan");
    expect(text).toContain("$5.97");
    expect(text).toContain("60%");
    expect(text).toContain("Other products");
    expect(wrapper.get('a[href="/admin/users/user-1"]').text()).toContain(
      "Maya Chen",
    );
    expect(text).toContain("Running");
    expect(wrapper.find('a[href="/admin/failures"]').exists()).toBe(true);
  });

  it("lists what needs attention and hides the strip when nothing does", async () => {
    const wrapper = mountPage();
    await flushPromises();
    const strip = wrapper.get('section[aria-label="Needs attention"]');
    expect(strip.text()).toContain("2 payments past due");
    expect(strip.text()).toContain("1 trial ends this week");
    expect(strip.text()).toContain("1 server failed");
    expect(strip.text()).toContain("3 failures in the last 7 days");
    expect(
      strip.findAll('a[href="/admin"]').map((link) => link.text()),
    ).toEqual([
      expect.stringContaining("2 payments past due"),
      expect.stringContaining("1 trial ends this week"),
    ]);
    expect(
      wrapper
        .get('section[aria-labelledby="signups-heading"] header a')
        .attributes("href"),
    ).toBe("/admin");

    mocks.overview.mockResolvedValue({ data: quiet });
    const calm = mountPage();
    await flushPromises();
    expect(calm.find('section[aria-label="Needs attention"]').exists()).toBe(
      false,
    );
  });

  it("shows historical receipts in their own currency alongside USD totals", async () => {
    const payment = overview.recent_payments[0]!;
    mocks.overview.mockResolvedValue({
      data: {
        ...overview,
        recent_payments: [
          payment,
          { ...payment, total: 80983, currency: "inr" },
        ],
      },
    });
    const wrapper = mountPage();
    await flushPromises();
    const payments = wrapper.get('section[aria-labelledby="payments-heading"]');
    expect(payments.text()).toContain("$99.00");
    expect(payments.text()).toContain("₹809.83");
    expect(
      wrapper.get('section[aria-labelledby="revenue-heading"]').text(),
    ).toContain("$4,567.00");
  });

  it("shows subscription counts and receipts from the previous API without trusting mixed revenue totals", async () => {
    mocks.overview.mockResolvedValue({
      data: {
        currency: "USD",
        mrr_cents: 125000,
        total_revenue_cents: 456700,
        active_subscriptions: 12,
        trial_subscriptions: 3,
        new_subscriptions_mtd: 4,
        cancelled_mtd: 1,
        revenue_this_month_cents: 26000,
        revenue_last_month_cents: 20000,
        revenue_trend: overview.revenue_trend,
        recent_payments: overview.recent_payments,
      },
    });
    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.get('[role="status"]').text()).toContain(
      "USD revenue totals are currently unavailable",
    );
    expect(wrapper.get("dl").text()).toContain("Active subscriptions12");
    expect(wrapper.text()).toContain("$99.00");
    expect(wrapper.text()).not.toContain("$1,250.00");
    expect(wrapper.find("#revenue-heading").exists()).toBe(false);
    expect(wrapper.find("#plans-heading").exists()).toBe(false);
    expect(wrapper.find("#signups-heading").exists()).toBe(false);
    expect(wrapper.find("#platform-heading").exists()).toBe(false);

    mocks.overview.mockResolvedValue({ data: overview });
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("$4,567.00");
    expect(wrapper.find("#platform-heading").exists()).toBe(true);
  });

  it.each([undefined, "INR"])(
    "withholds aggregate figures when the reporting currency is %s",
    async (currency) => {
      mocks.overview.mockResolvedValue({ data: { ...overview, currency } });
      const wrapper = mountPage();
      await flushPromises();
      expect(wrapper.get('[role="status"]').text()).toContain(
        "USD revenue totals are currently unavailable",
      );
      expect(wrapper.text()).toContain("Hobby Plan");
      expect(wrapper.text()).not.toContain("$5.97");
      expect(wrapper.find("#revenue-heading").exists()).toBe(false);
      expect(wrapper.text()).toContain("$99.00");
    },
  );

  it("refreshes the weekly failure count on task updates", async () => {
    const wrapper = mountPage();
    await flushPromises();
    const [refresh, options] = vi.mocked(useAdminLiveUpdates).mock.lastCall!;
    expect(options.resources).toContain("task");
    mocks.overview.mockResolvedValue({
      data: {
        ...overview,
        platform: { ...overview.platform, failures_7d: 101 },
      },
    });
    await refresh();
    await flushPromises();
    expect(
      wrapper.get('section[aria-label="Needs attention"]').text(),
    ).toContain("101 failures in the last 7 days");
  });

  it("shows empty states when there are no plans or sign-ups", async () => {
    mocks.overview.mockResolvedValue({
      data: {
        ...quiet,
        plan_breakdown: [],
        recent_signups: [],
        recent_payments: [],
        revenue_trend: [],
        platform: { ...quiet.platform, servers: 0 },
      },
    });
    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.text()).toContain("No active or trial subscriptions yet.");
    expect(wrapper.text()).toContain("No sign-ups yet.");
    expect(wrapper.text()).toContain("No payments yet.");
    expect(wrapper.text()).toContain("No revenue data yet.");
  });

  it("does not invent a growth percentage when last month had no revenue", async () => {
    mocks.overview.mockResolvedValue({
      data: {
        ...overview,
        revenue_last_month_cents: 0,
        new_users_last_month: 0,
      },
    });
    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.text()).toContain("$260.00");
    expect(wrapper.text()).not.toContain("100%");
  });

  it("keeps a failed initial load distinct from empty data and supports retry", async () => {
    mocks.overview.mockRejectedValueOnce(new Error("Unavailable"));
    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain(
      "Failed to load overview",
    );
    expect(wrapper.text()).not.toContain("No payments");
    await wrapper.get('[role="alert"] button').trigger("click");
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Example team");
  });

  it("retains the last successful overview when refresh fails", async () => {
    const wrapper = mountPage();
    await flushPromises();
    mocks.overview.mockRejectedValueOnce(new Error("Unavailable"));
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Example team");
    expect(wrapper.get('[role="alert"]').text()).toContain(
      "Showing the last successful overview",
    );
  });
});
