import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useScrollAwayHeader } from "./use-scroll-away-header";

let pathname = "/family";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
function Bars() {
  const ref = useScrollAwayHeader();
  return (
    <>
      <div ref={ref} className="topbar-host" data-testid="header" />
      <nav className="bottom-nav" tabIndex={0} />
    </>
  );
}
afterEach(() => {
  pathname = "/family";
  vi.restoreAllMocks();
});
function scroll(y: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: y });
  act(() => window.dispatchEvent(new Event("scroll")));
}
function setup() {
  Object.defineProperty(document.documentElement, "scrollHeight", {
    configurable: true,
    value: 4000,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 800,
  });
  scroll(0);
  const view = render(<Bars />);
  const header = screen.getByTestId("header");
  Object.defineProperty(header, "offsetHeight", {
    configurable: true,
    value: 56,
  });
  const nav =
    screen.getByRole("navigation", { hidden: true }) ??
    document.querySelector(".bottom-nav");
  if (nav instanceof HTMLElement) {
    Object.defineProperty(nav, "offsetHeight", {
      configurable: true,
      value: 56,
    });
    vi.spyOn(window, "getComputedStyle").mockImplementation((target) => {
      const base = {
        top: "0px",
        bottom: "0px",
        getPropertyValue: () => "",
      } as unknown as CSSStyleDeclaration;
      if (target === header || target === nav) return base;
      return base;
    });
  }
  act(() => window.dispatchEvent(new Event("resize")));
  scroll(0);
  return view;
}
function navOffset() {
  return document.documentElement.style.getPropertyValue(
    "--journal-nav-scroll-offset",
  );
}
function headerOffset() {
  return screen
    .getByTestId("header")
    .style.getPropertyValue("--header-scroll-offset");
}
it("stays visible until the hide threshold, then hides fully", () => {
  const { unmount } = setup();
  scroll(12);
  expect(headerOffset()).toBe("0px");
  expect(navOffset()).toBe("0px");
  scroll(50);
  expect(headerOffset()).toBe("-80px");
  expect(navOffset()).toBe("80px");
  expect(screen.getByTestId("header").dataset.scrollHidden).toBe("true");
  const bottomNav = document.querySelector(".bottom-nav");
  expect(
    bottomNav instanceof HTMLElement
      ? bottomNav.dataset.scrollHidden
      : undefined,
  ).toBe("true");
  unmount();
  expect(navOffset()).toBe("");
});
it("shows after upward threshold or at the top", () => {
  setup();
  scroll(60);
  expect(navOffset()).toBe("80px");
  scroll(45);
  expect(navOffset()).toBe("80px");
  scroll(30);
  expect(navOffset()).toBe("0px");
  scroll(75);
  expect(navOffset()).toBe("80px");
  scroll(0);
  expect(navOffset()).toBe("0px");
});
it.each(["/circles", "/settings", "/settings/family"])(
  "keeps bottom navigation stable on %s",
  (path) => {
    pathname = path;
    setup();
    scroll(100);
    expect(navOffset()).toBe("0px");
  },
);
it("resets bottom navigation when leaving the journal", () => {
  const { rerender } = setup();
  scroll(100);
  expect(navOffset()).toBe("80px");
  pathname = "/circles";
  rerender(<Bars />);
  expect(navOffset()).toBe("0px");
});
