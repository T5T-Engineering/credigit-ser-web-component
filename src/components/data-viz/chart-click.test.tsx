import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AreaChart } from "./area-chart";
import { BarChart } from "./bar-chart";
import { DonutChart } from "./donut-chart";

const bars = [
  { label: "< 1 yr", value: 120 },
  { label: "1–3 yrs", value: 80 },
  { label: "> 3 yrs", value: 0 },
];

const segments = [
  { label: "New", value: 60 },
  { label: "Used", value: 40 },
];

const series = [
  { name: "Savings", points: [{ x: "Jan", y: 10 }, { x: "Feb", y: 20 }, { x: "Mar", y: 15 }] },
  { name: "Listings", points: [{ x: "Jan", y: 5 }, { x: "Feb", y: 7 }, { x: "Mar", y: 9 }] },
];

describe("BarChart onBarClick", () => {
  it("stays a static image without a handler", () => {
    render(<BarChart data={bars} label="Stock by age" />);
    expect(screen.getByRole("img", { name: /Stock by age/ })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each(["vertical", "horizontal"] as const)("makes every %s bar a button, zero values included", async (orientation) => {
    const onBarClick = vi.fn();
    render(<BarChart data={bars} orientation={orientation} onBarClick={onBarClick} label="Stock by age" />);
    expect(screen.getByRole("group", { name: /Stock by age/ })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(3);
    // Vertical columns show no text, so they carry "label: value"; horizontal rows are named by their visible label and value.
    await userEvent.click(screen.getByRole("button", { name: /^1–3 yrs:? 80$/ }));
    expect(onBarClick).toHaveBeenCalledWith(bars[1], 1);
  });

  it("is keyboard operable", async () => {
    const onBarClick = vi.fn();
    render(<BarChart data={bars} onBarClick={onBarClick} />);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "< 1 yr: 120" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.tab();
    await userEvent.keyboard(" ");
    expect(onBarClick.mock.calls).toEqual([[bars[0], 0], [bars[1], 1]]);
  });
});

describe("DonutChart onSegmentClick", () => {
  it("has no buttons without a handler", () => {
    render(<DonutChart segments={segments} label="Condition" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("makes legend entries buttons and lets arcs respond to the pointer", async () => {
    const onSegmentClick = vi.fn();
    const { container } = render(<DonutChart segments={segments} onSegmentClick={onSegmentClick} label="Condition" />);
    // Legend buttons are named by their visible label, value and share (label in name).
    await userEvent.click(screen.getByRole("button", { name: "Used 40 40%" }));
    expect(onSegmentClick).toHaveBeenLastCalledWith(segments[1], 1);
    const arcs = container.querySelectorAll("g circle");
    await userEvent.click(arcs[0]!);
    expect(onSegmentClick).toHaveBeenLastCalledWith(segments[0], 0);
    // Arcs are not extra tab stops while the legend carries the buttons.
    expect(arcs[0]).not.toHaveAttribute("tabindex");
  });

  it("makes the arcs focusable buttons when the legend is hidden", async () => {
    const onSegmentClick = vi.fn();
    render(<DonutChart segments={segments} showLegend={false} onSegmentClick={onSegmentClick} />);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "New: 60 (60%)" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onSegmentClick).toHaveBeenCalledWith(segments[0], 0);
  });
});

describe("AreaChart onPointClick", () => {
  it("has no point buttons without a handler", () => {
    render(<AreaChart series={series} label="Savings" />);
    expect(screen.getByRole("img", { name: /Savings/ })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("draws a marker button per point of every series", async () => {
    const onPointClick = vi.fn();
    render(<AreaChart series={series} onPointClick={onPointClick} label="Savings" />);
    expect(screen.getAllByRole("button")).toHaveLength(6);
    await userEvent.click(screen.getByRole("button", { name: "Listings, Feb: 7" }));
    expect(onPointClick).toHaveBeenCalledWith(series[1]!.points[1], 1, 1);
  });

  it("is keyboard operable", async () => {
    const onPointClick = vi.fn();
    render(<AreaChart series={series.slice(0, 1)} onPointClick={onPointClick} />);
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Savings, Feb: 20" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onPointClick).toHaveBeenCalledWith(series[0]!.points[1], 0, 1);
  });
});
