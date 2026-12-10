import { render, screen } from "@testing-library/react";

import { ProgressBar } from "./progress-bar";

describe("ProgressBar", () => {
  it("announces its value when determinate", () => {
    render(<ProgressBar value={0.42} label="Utilisation" showValue />);
    expect(screen.getByRole("progressbar", { name: "Utilisation" })).toHaveAttribute("aria-valuenow", "42");
    expect(screen.getByText("42%")).toBeInTheDocument();
  });

  it("indeterminate: no value, busy, sliding segment", () => {
    const { container } = render(<ProgressBar indeterminate label="Scanning for viruses" showValue />);
    const bar = screen.getByRole("progressbar", { name: "Scanning for viruses" });
    expect(bar).not.toHaveAttribute("aria-valuenow");
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
    expect(bar.querySelector("[data-indeterminate]")?.className).toContain("animate-progress-indeterminate");
  });
});
