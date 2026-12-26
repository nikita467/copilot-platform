// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSlashShortcut } from "./use-slash-shortcut";

const onPress = vi.fn();

function Page() {
  const ref = useRef<HTMLButtonElement>(null);
  useSlashShortcut(ref, onPress);
  return (
    <>
      <button ref={ref}>Поиск</button>
      <input aria-label="Название" />
    </>
  );
}

/** В jsdom нет размеров, поэтому «виден» и «скрыт» задаём сами. */
function setVisible(visible: boolean) {
  const rects = visible ? [new DOMRect()] : [];
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue(
    rects as unknown as DOMRectList,
  );
}

beforeEach(() => {
  onPress.mockClear();
  setVisible(true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useSlashShortcut", () => {
  it("срабатывает в английской и русской раскладках, сам символ не печатается", () => {
    render(<Page />);
    // fireEvent возвращает false, если нажатие перехвачено (preventDefault).
    expect(fireEvent.keyDown(document.body, { key: "/", code: "Slash" })).toBe(false);
    expect(fireEvent.keyDown(document.body, { key: ".", code: "Slash" })).toBe(false);
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("не перехватывает нажатие, если элемент скрыт", () => {
    setVisible(false);
    render(<Page />);
    expect(fireEvent.keyDown(document.body, { key: "/", code: "Slash" })).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("не мешает печатать «/» в поле", () => {
    render(<Page />);
    const field = screen.getByRole("textbox", { name: "Название" });
    expect(fireEvent.keyDown(field, { key: "/", code: "Slash" })).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
  });
});
