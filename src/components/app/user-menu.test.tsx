import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UserMenu } from "./user-menu";

const user = { name: "Ada Obi", role: "Credit Analyst" };

describe("UserMenu", () => {
  it("names the trigger from its content: visible text first, then the menu (WCAG 2.5.3)", () => {
    render(<UserMenu user={user} onSignOut={() => {}} />);
    const trigger = screen.getByRole("button", { name: "Ada Obi Credit Analyst, Account menu" });
    // No aria-label, so axe's label-content-name-mismatch does not apply and the name cannot drift from the text.
    expect(trigger).not.toHaveAttribute("aria-label");
  });

  it("keeps the name and role in the accessible name in compact mode", () => {
    render(<UserMenu user={user} compact onSignOut={() => {}} />);
    expect(screen.getByText("Ada Obi").parentElement).toHaveClass("sr-only", "md:not-sr-only");
    expect(screen.getByRole("button", { name: "Ada Obi Credit Analyst, Account menu" })).toBeInTheDocument();
  });

  it("names a trigger without a role and uses the menu label", () => {
    render(<UserMenu user={{ name: "Ada Obi" }} labels={{ menu: "Compte" }} onSignOut={() => {}} />);
    expect(screen.getByRole("button", { name: "Ada Obi, Compte" })).toBeInTheDocument();
  });

  it("opens the menu and signs out", async () => {
    const onSignOut = vi.fn();
    const u = userEvent.setup();
    render(<UserMenu user={user} onSignOut={onSignOut} settingsHref="/settings" />);
    await u.click(screen.getByRole("button", { name: /^Ada Obi Credit Analyst/ }));
    await u.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });
});
