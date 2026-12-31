import { describe, expect, it } from "vitest";
import { isPrivateIp } from "../src/lib/rq/links";
import { clientKey } from "../src/lib/rq/rate-limit";

describe("link address checks", () => {
  it("blocks private, local, metadata and reserved addresses", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "192.168.0.9",
      "172.16.0.1",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "::1",
      "::ffff:127.0.0.1",
      "fd00::1",
    ]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
  });

  it("allows a public address", () => {
    expect(isPrivateIp("8.8.8.8")).toBe(false);
  });
});

describe("score request identity", () => {
  it("does not take the visitor key from a forwarding header", () => {
    expect(clientKey()).toBe("site");
  });
});
