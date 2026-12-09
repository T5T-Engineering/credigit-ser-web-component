import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { filterSideNavGroups, SideNav, type SideNavGroup } from "./side-nav";

const groups: SideNavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/", label: "Home" },
      { href: "/portfolio", label: "Portfolio", permission: "portfolio.dashboard.view" },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/admin/roles", label: "Roles", permission: "identity.roles.view" },
      { href: "/admin/users", label: "Users", permission: ["identity.users.view", "identity.users.invite"] },
    ],
  },
];

describe("SideNav", () => {
  it("sets its text in theme-aware tokens that keep AA contrast on the xdark surface", () => {
    const { rerender } = render(<SideNav groups={groups} activeHref="/" environment="UAT" />);
    expect(screen.getByText("Workspace")).toHaveClass("text-fg-subtle");
    expect(screen.getByText("Environment")).toHaveClass("text-fg-subtle");
    expect(screen.getByText("UAT")).toHaveClass("text-accent-text");
    expect(screen.getByText("UAT")).not.toHaveClass("text-accent-300");
    rerender(<SideNav groups={groups} activeHref="/" environment="UAT" collapsed />);
    expect(screen.getByTitle("Environment: UAT")).toHaveClass("text-accent-text");
  });

  it("renders every item without a permission check", () => {
    render(<SideNav groups={groups} activeHref="/portfolio" />);
    expect(screen.getByRole("link", { name: "Portfolio" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Roles" })).toBeInTheDocument();
  });

  it("hides items the user may not use and empty groups", () => {
    const held = new Set(["portfolio.dashboard.view"]);
    render(<SideNav groups={groups} activeHref="/" can={(p) => held.has(p)} />);
    expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Portfolio" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Roles" })).not.toBeInTheDocument();
    expect(screen.queryByText("Administration")).not.toBeInTheDocument();
  });

  it("treats an array permission as any-of", () => {
    const out = filterSideNavGroups(groups, (p) => p === "identity.users.invite");
    expect(out.map((g) => g.items.map((i) => i.label))).toEqual([["Home"], ["Users"]]);
  });
});
