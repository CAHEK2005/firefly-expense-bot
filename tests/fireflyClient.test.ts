import { describe, expect, test } from "vitest";
import { FireflyApiError, FireflyClient } from "../src/firefly/fireflyClient.js";

describe("FireflyClient", () => {
  test("creates a withdrawal with authorization headers and Firefly payload", async () => {
    const requests: Request[] = [];
    const client = new FireflyClient("https://firefly.example", "secret-token", async (input, init) => {
      const request = new Request(input, init);
      requests.push(request);

      return new Response(
        JSON.stringify({
          data: {
            id: "tx-123"
          }
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        }
      );
    });

    const result = await client.createWithdrawal({
      date: "2026-05-05",
      amount: "1250.00",
      description: "обед",
      sourceAccountId: "1",
      destinationName: "Еда",
      categoryId: "12",
      currencyCode: "RUB",
      notes: "telegram:chat_id=-1001,message_id=10",
      externalId: "telegram--1001-10",
      tags: ["spender:ivan"]
    });

    expect(result).toEqual({ id: "tx-123" });
    expect(requests).toHaveLength(1);

    const request = requests[0]!;
    expect(request.url).toBe("https://firefly.example/api/v1/transactions");
    expect(request.method).toBe("POST");
    expect(request.headers.get("authorization")).toBe("Bearer secret-token");
    expect(request.headers.get("accept")).toBe("application/json");
    expect(request.headers.get("content-type")).toBe("application/json");
    await expect(request.json()).resolves.toEqual({
      error_if_duplicate_hash: true,
      apply_rules: false,
      fire_webhooks: true,
      transactions: [
        {
          type: "withdrawal",
          date: "2026-05-05",
          amount: "1250.00",
          description: "обед",
          source_id: "1",
          destination_name: "Еда",
          category_id: "12",
          currency_code: "RUB",
          notes: "telegram:chat_id=-1001,message_id=10",
          external_id: "telegram--1001-10",
          tags: ["spender:ivan"]
        }
      ]
    });
  });

  test.each([401, 422, 500])("throws typed errors for HTTP %s", async (status) => {
    const client = new FireflyClient("https://firefly.example", "secret-token", async () => {
      return new Response(JSON.stringify({ message: "Firefly error" }), {
        status,
        headers: {
          "content-type": "application/json"
        }
      });
    });

    await expect(
      client.createWithdrawal({
        date: "2026-05-05",
        amount: "1250.00",
        description: "обед",
        sourceAccountId: "1",
        destinationName: "Еда",
        categoryId: "12",
        currencyCode: "RUB",
        notes: "note",
        externalId: "ext",
        tags: ["spender:ivan"]
      })
    ).rejects.toMatchObject({
      name: "FireflyApiError",
      status,
      body: {
        message: "Firefly error"
      }
    } satisfies Partial<FireflyApiError>);
  });

  test("deletes transactions", async () => {
    const requests: Request[] = [];
    const client = new FireflyClient("https://firefly.example/api", "secret-token", async (input, init) => {
      const request = new Request(input, init);
      requests.push(request);
      return new Response(null, { status: 204 });
    });

    await client.deleteTransaction("tx-123");

    expect(requests[0]?.url).toBe("https://firefly.example/api/v1/transactions/tx-123");
    expect(requests[0]?.method).toBe("DELETE");
  });

  test("healthcheck returns true for a valid token and false for a failed request", async () => {
    const okClient = new FireflyClient("https://firefly.example", "secret-token", async () => {
      return new Response(JSON.stringify({ data: { id: "1" } }), { status: 200 });
    });
    const failedClient = new FireflyClient("https://firefly.example", "secret-token", async () => {
      return new Response(JSON.stringify({ message: "Nope" }), { status: 401 });
    });

    await expect(okClient.healthcheck()).resolves.toBe(true);
    await expect(failedClient.healthcheck()).resolves.toBe(false);
  });
});
