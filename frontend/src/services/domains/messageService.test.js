import test from "node:test";
import assert from "node:assert/strict";
import { listThreadsForUser } from "./messageService.js";

test("listThreadsForUser keeps an old conversation that is past the first page of messages", async () => {
  const me = 1;
  // Newest first, as the server sends them: 120 messages from user 2, then one older message from user 3.
  const messages = Array.from({ length: 121 }, (_, i) => ({
    id: 121 - i, subject: "S", body: "B", sentTime: new Date(Date.UTC(2026, 0, 2) - i * 60_000).toISOString(),
    senderId: i === 120 ? 3 : 2, recipientId: me,
  }));
  const asked = [];
  const client = {
    request: async (path, { query }) => {
      asked.push([path, query.page, query.pageSize]);
      return { items: messages.slice((query.page - 1) * query.pageSize, query.page * query.pageSize), total: messages.length, page: query.page, pageSize: query.pageSize };
    },
  };
  const threads = await listThreadsForUser(me, { mode: "api", client });
  assert.deepEqual(asked, [["/api/v1/messages", 1, 100], ["/api/v1/messages", 2, 100]]);
  assert.equal(threads.length, 2);
});
