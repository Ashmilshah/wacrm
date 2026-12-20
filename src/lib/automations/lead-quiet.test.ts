import { describe, it, expect } from "vitest";
import { isLeadQuiet, parseQuietHours, type LeadQuietFacts } from "./lead-quiet";

const now = new Date("2026-12-20T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
const base: LeadQuietFacts = {
  conversationStatus: "open",
  lastCustomerMessageAt: hoursAgo(5),
  lastMessageSender: "bot",
  hasClosedDeal: false,
};

describe("parseQuietHours", () => {
  it("accepts whole and fractional hour counts from 1 to 720", () => {
    expect(parseQuietHours("3")).toBe(3);
    expect(parseQuietHours(" 20 ")).toBe(20);
    expect(parseQuietHours("1.5")).toBe(1.5);
    expect(parseQuietHours(720)).toBe(720);
  });
  it("rejects blanks, words, out-of-range values and other types", () => {
    for (const v of ["", " ", "abc", "0", "-2", "721", null, undefined, {}]) {
      expect(parseQuietHours(v)).toBeNull();
    }
  });
});

describe("isLeadQuiet", () => {
  it("is quiet when we spoke last and the customer has been silent long enough", () => {
    expect(isLeadQuiet(base, 3, now)).toBe(true);
    expect(isLeadQuiet({ ...base, lastMessageSender: "agent" }, 5, now)).toBe(true);
  });
  it("is not quiet before the threshold", () => {
    expect(isLeadQuiet(base, 6, now)).toBe(false);
  });
  it("never nudges when the customer spoke last (we owe them a reply)", () => {
    expect(isLeadQuiet({ ...base, lastMessageSender: "customer" }, 3, now)).toBe(false);
  });
  it("skips closed chats, won/lost deals and chats with no customer message", () => {
    expect(isLeadQuiet({ ...base, conversationStatus: "closed" }, 3, now)).toBe(false);
    expect(isLeadQuiet({ ...base, conversationStatus: null }, 3, now)).toBe(false);
    expect(isLeadQuiet({ ...base, hasClosedDeal: true }, 3, now)).toBe(false);
    expect(isLeadQuiet({ ...base, lastCustomerMessageAt: null }, 3, now)).toBe(false);
  });
});
