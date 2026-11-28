// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NotRegisteredSignInAlert } from "./not-registered-sign-in-alert";

describe("not-registered sign-in alert", () => {
  it("uses calm informational copy and status styling", () => {
    const { container } = render(<NotRegisteredSignInAlert />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Hmm, we don't recognize that Google account.",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "ask Brian to add this one.",
    );
    expect(container.querySelector(".auth-note")).not.toBeNull();
    expect(container.querySelector(".auth-error")).toBeNull();
  });
});
