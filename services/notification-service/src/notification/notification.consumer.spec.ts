import test from "node:test";
import assert from "node:assert/strict";
import { getNotificationEventKey } from "./notification.consumer";

test("builds a stable dedupe key for payment success events", () => {
  const key = getNotificationEventKey("payment", {
    type: "success",
    orderId: "order-123",
  });

  assert.equal(key, "payment:success:order-123");
});

test("builds a different dedupe key for a failure event on the same order", () => {
  const successKey = getNotificationEventKey("payment", {
    type: "success",
    orderId: "order-123",
  });
  const failedKey = getNotificationEventKey("payment", {
    type: "failed",
    orderId: "order-123",
  });

  assert.notEqual(successKey, failedKey);
});
