import { test } from "node:test";
import assert from "node:assert/strict";
import { rangeProblem, hourFree, canCustomerCancel, normalizePhone, hourLabel, hourDate, type Slot } from "./rules.ts";

const now = Date.UTC(2026, 11, 4);
const later = now + 10 * 3600_000;
const s = (id: string, service: Slot["service"], start: number, end: number, status: Slot["status"] = "approved", expiresAt = later): Slot =>
  ({ id, date: "2026-12-10", start, end, service, status, expiresAt });

test("one screen: a screen booking blocks screen in its hours", () => {
  const slots = [s("a", "screen", 14, 16)];
  assert.notEqual(rangeProblem(slots, "screen", 15, 17, now), null);
  assert.equal(rangeProblem(slots, "screen", 16, 18, now), null);
});

test("outside takes the screen, ads still run", () => {
  const slots = [s("a", "outside", 14, 24)];
  assert.notEqual(rangeProblem(slots, "screen", 20, 21, now), null);
  assert.equal(rangeProblem(slots, "ad", 20, 21, now), null);
});

test("ads overlap up to the 3 cameras", () => {
  const slots = [s("a", "ad", 14, 16), s("b", "ad", 14, 15)];
  assert.equal(rangeProblem(slots, "ad", 14, 15, now), null);
  const three = [...slots, s("c", "ad", 14, 15)];
  assert.notEqual(rangeProblem(three, "ad", 14, 15, now), null);
  assert.equal(rangeProblem(three, "ad", 15, 16, now), null);
});

test("screen + 2 ads fill the cameras", () => {
  const slots = [s("a", "screen", 10, 12), s("b", "ad", 10, 12), s("c", "ad", 10, 12)];
  assert.notEqual(rangeProblem(slots, "ad", 11, 12, now), null);
  assert.notEqual(rangeProblem(slots, "clinic", 11, 12, now), null);
});

test("outside takes a camera: only 2 ads during it", () => {
  const slots = [s("a", "outside", 14, 20), s("b", "ad", 14, 20)];
  assert.equal(rangeProblem(slots, "ad", 15, 16, now), null);
  assert.notEqual(rangeProblem([...slots, s("c", "ad", 15, 16)], "ad", 15, 16, now), null);
});

test("clinic does not take the screen", () => {
  const slots = [s("a", "clinic", 10, 14)];
  assert.equal(rangeProblem(slots, "screen", 10, 14, now), null);
});

test("pending holds until it expires; rejected and cancelled free the slot", () => {
  assert.equal(hourFree([s("a", "screen", 10, 12, "pending")], 10, "screen", now), false);
  assert.equal(hourFree([s("a", "screen", 10, 12, "pending", now - 1)], 10, "screen", now), true);
  assert.equal(hourFree([s("a", "screen", 10, 12, "rejected")], 10, "screen", now), true);
  assert.equal(hourFree([s("a", "screen", 10, 12, "cancelled")], 10, "screen", now), true);
});

test("opening hours 8 AM to 2 AM, whole hours, at least one hour", () => {
  assert.notEqual(rangeProblem([], "ad", 7, 9, now), null);
  assert.notEqual(rangeProblem([], "ad", 25, 27, now), null);
  assert.equal(rangeProblem([], "ad", 24, 26, now), null);
  assert.notEqual(rangeProblem([], "ad", 10, 10, now), null);
});

test("skipId ignores the booking being approved", () => {
  const slots = [s("a", "screen", 10, 12, "pending")];
  assert.equal(rangeProblem(slots, "screen", 10, 12, now, "a"), null);
});

test("cancel window", () => {
  const n = hourDate("2026-12-10", 9).getTime(); // 9 AM Cairo
  assert.equal(canCustomerCancel("approved", "2026-12-11", 10, n), true);
  assert.equal(canCustomerCancel("approved", "2026-12-11", 8, n), false);
  assert.equal(canCustomerCancel("pending", "2026-12-10", 10, n), true);
});

test("phones and labels", () => {
  assert.equal(normalizePhone("٠١٠١٢٣٤٥٦٧٨"), "01012345678");
  assert.equal(normalizePhone("+20 101 234 5678"), "01012345678");
  assert.equal(normalizePhone("12345"), null);
  assert.equal(hourLabel(25), "١ بالليل");
  assert.equal(hourLabel(13), "١ الضهر");
});

test("studio hours are Cairo time whatever the visitor's clock (matches firestore.rules startAt)", () => {
  assert.equal(hourDate("2026-12-04", 8).toISOString(), "2026-12-04T06:00:00.000Z"); // winter: UTC+2
  assert.equal(hourDate("2026-12-04", 25).toISOString(), "2026-12-04T23:00:00.000Z"); // 1 AM next day
  assert.equal(hourDate("2026-07-01", 8).toISOString(), "2026-07-01T05:00:00.000Z"); // summer time: UTC+3
});
