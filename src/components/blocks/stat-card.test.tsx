import type { ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { StatCard } from "./stat-card";

describe("StatCard", () => {
  it("is plain content without href or onClick", () => {
    render(<StatCard label="Pending approval" value="12" hint="Across members" />);
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("becomes a link named after its label and value", () => {
    render(<StatCard label="Pending approval" value="12" href="/approvals" />);
    expect(screen.getByRole("link", { name: "Pending approval: 12" })).toHaveAttribute("href", "/approvals");
  });

  it("uses the given router link component", () => {
    const RouterLink = (props: ComponentProps<"a">) => <a data-router="yes" {...props} />;
    render(<StatCard label="Stale listings" value="3" href="/inventory?stale=1" linkComponent={RouterLink} />);
    expect(screen.getByRole("link", { name: "Stale listings: 3" })).toHaveAttribute("data-router", "yes");
  });

  it("becomes a button that works with pointer and keyboard", async () => {
    const onClick = vi.fn();
    render(<StatCard label="Transfers completed" value="7" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Transfers completed: 7" });
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);
  });
});
