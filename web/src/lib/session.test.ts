import { beforeEach, describe, expect, it } from "vitest";
import { KEYS, clearBuyerSession, readSession, removeSession, writeSession } from "./session";

describe("session", () => {
  beforeEach(() => window.sessionStorage.clear());

  it("writes and reads", () => {
    writeSession(KEYS.sid, "abc");
    expect(readSession(KEYS.sid)).toBe("abc");
    removeSession(KEYS.sid);
    expect(readSession(KEYS.sid)).toBeNull();
  });

  it("clears buyer session", () => {
    writeSession(KEYS.admissionToken, "a");
    writeSession(KEYS.buyerToken, "b");
    clearBuyerSession();
    expect(readSession(KEYS.admissionToken)).toBeNull();
    expect(readSession(KEYS.buyerToken)).toBeNull();
  });
});
