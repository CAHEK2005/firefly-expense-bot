export class FireflyApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown
  ) {
    super("Firefly API request failed");
    this.name = "FireflyApiError";
  }
}

export type CreateWithdrawalInput = {
  date: string;
  amount: string;
  description: string;
  sourceAccountId: string;
  destinationName: string;
  categoryId: string;
  currencyCode: string;
  notes: string;
  externalId: string;
  tags: string[];
};

export type CreateWithdrawalResult = {
  id: string;
};

export class FireflyClient {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async createWithdrawal(input: CreateWithdrawalInput): Promise<CreateWithdrawalResult> {
    const response = await this.request("/transactions", {
      method: "POST",
      body: JSON.stringify({
        error_if_duplicate_hash: true,
        apply_rules: false,
        fire_webhooks: true,
        transactions: [
          {
            type: "withdrawal",
            date: input.date,
            amount: input.amount,
            description: input.description,
            source_id: input.sourceAccountId,
            destination_name: input.destinationName,
            category_id: input.categoryId,
            currency_code: input.currencyCode,
            notes: input.notes,
            external_id: input.externalId,
            tags: input.tags
          }
        ]
      })
    });

    const body = (await response.json()) as { data?: { id?: string }; id?: string };
    const id = body.data?.id ?? body.id;

    if (!id) {
      throw new Error("Firefly API response did not include transaction id");
    }

    return { id };
  }

  async deleteTransaction(transactionId: string): Promise<void> {
    await this.request(`/transactions/${encodeURIComponent(transactionId)}`, {
      method: "DELETE"
    });
  }

  async healthcheck(): Promise<boolean> {
    try {
      await this.request("/about/user", {
        method: "GET"
      });
      return true;
    } catch {
      return false;
    }
  }

  private async request(path: string, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${this.token}`);

    if (init.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    const response = await this.fetchImpl(this.url(path), {
      ...init,
      headers
    });

    if (!response.ok) {
      throw new FireflyApiError(response.status, await readBody(response));
    }

    return response;
  }

  private url(path: string): string {
    const trimmed = this.baseUrl.replace(/\/+$/, "");
    const apiBase = trimmed.endsWith("/api") ? `${trimmed}/v1` : `${trimmed}/api/v1`;
    return `${apiBase}${path}`;
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
