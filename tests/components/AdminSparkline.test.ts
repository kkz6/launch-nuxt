import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import AdminSparkline from "../../components/admin/Sparkline.vue";

describe("admin sparkline", () => {
  it("draws a labelled trend that ends on the latest value", () => {
    const wrapper = mount(AdminSparkline, {
      props: { values: [0, 5, 10], label: "Revenue over the last 6 months" },
    });
    const svg = wrapper.get("svg");
    expect(svg.attributes("aria-label")).toBe("Revenue over the last 6 months");
    const latest = wrapper.get("circle");
    expect(Number(latest.attributes("cx"))).toBe(93);
    expect(Number(latest.attributes("cy"))).toBe(3);
  });

  it("keeps a flat series on the baseline", () => {
    const wrapper = mount(AdminSparkline, {
      props: { values: [0, 0], label: "Sign-ups" },
    });
    expect(Number(wrapper.get("circle").attributes("cy"))).toBe(29);
  });

  it("draws nothing without at least two points", () => {
    const wrapper = mount(AdminSparkline, {
      props: { values: [4], label: "Sign-ups" },
    });
    expect(wrapper.find("svg").exists()).toBe(false);
  });
});
