import { expect, it } from "vitest";

import { readClientIp, UNKNOWN_IP } from "@/modules/auth/client-ip";

it.each([
  ["203.0.113.1", "203.0.113.1"],
  [" 203.0.113.1 ", "203.0.113.1"],
  ["::ffff:203.0.113.1", "203.0.113.1"],
  // Первый адрес мог прислать сам посетитель.
  ["1.2.3.4, 203.0.113.1", "203.0.113.1"],
])("IPv4 %s → %s", (header, ip) => {
  expect(readClientIp(header)).toBe(ip);
});

it("адреса из одной сети IPv6 — один счётчик, из разных — разные", () => {
  const network = "2001:db8:1:2::/64";
  expect(readClientIp("2001:db8:1:2::1")).toBe(network);
  expect(readClientIp("2001:0DB8:0001:0002:aaaa:bbbb:cccc:dddd")).toBe(network);
  expect(readClientIp("2001:db8:1:3::1")).toBe("2001:db8:1:3::/64");
  expect(readClientIp("2001:db8::1")).toBe("2001:db8:0:0::/64");
  expect(readClientIp("::1")).toBe("0:0:0:0::/64");
});

it.each([undefined, "", "не адрес", "203.0.113.1, ", "999.1.1.1", ["203.0.113.1"]])(
  "непонятный заголовок %s — общий счётчик, без ошибки",
  (header) => {
    expect(readClientIp(header)).toBe(UNKNOWN_IP);
  },
);
