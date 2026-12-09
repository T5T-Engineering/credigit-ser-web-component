import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Table, TableBody, TableCell, TableRow } from "./table";

/** jsdom has no layout: fake the wrapper's scroll and client sizes. */
function fakeOverflow(overflowing: boolean) {
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(overflowing ? 800 : 200);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(200);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
}

function Example(props: { label?: string; scrollLabel?: string; labelledBy?: string }) {
  return (
    <Table stickyHeader aria-label={props.label} aria-labelledby={props.labelledBy} scrollLabel={props.scrollLabel}>
      <TableBody>
        <TableRow>
          <TableCell>Row</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

afterEach(() => vi.restoreAllMocks());

describe("Table scroll region", () => {
  it("makes an overflowing wrapper a focusable region named after the table (axe scrollable-region-focusable)", () => {
    fakeOverflow(true);
    render(<Example label="Lots" />);
    const region = screen.getByRole("region", { name: "Lots" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toContainElement(screen.getByRole("table", { name: "Lots" }));
  });

  it("prefers scrollLabel, then aria-labelledby, then a generic name", () => {
    fakeOverflow(true);
    const { unmount } = render(<Example label="Lots" scrollLabel="Lots, scrollable" />);
    expect(screen.getByRole("region", { name: "Lots, scrollable" })).toBeInTheDocument();
    unmount();

    const { unmount: unmount2 } = render(
      <>
        <h2 id="t">Pool</h2>
        <Example labelledBy="t" />
      </>,
    );
    expect(screen.getByRole("region", { name: "Pool" })).toHaveAttribute("aria-labelledby", "t");
    unmount2();

    render(<Example />);
    expect(screen.getByRole("region", { name: "Scrollable table" })).toBeInTheDocument();
  });

  it("leaves a wrapper that does not scroll out of the tab order", () => {
    fakeOverflow(false);
    const { container } = render(<Example label="Few" />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveAttribute("tabindex");
  });
});
