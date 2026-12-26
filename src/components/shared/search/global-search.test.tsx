// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";

import { GlobalSearch } from "./global-search";

const t = messages.Search;

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

describe("GlobalSearch: подсказка «/»", () => {
  // muted-foreground на muted в светлой теме даёт 4.34:1, см. docs/accessibility.md.
  it("на серой подложке пишется цветом foreground, а не muted-foreground", () => {
    render(<GlobalSearch />);
    const hint = screen.getByTitle(t.shortcutHint);

    expect(hint.textContent).toBe("/");
    expect(hint.classList.contains("bg-muted")).toBe(true);
    expect(hint.classList.contains("text-foreground")).toBe(true);
    expect(hint.classList.contains("text-muted-foreground")).toBe(false);
  });
});
