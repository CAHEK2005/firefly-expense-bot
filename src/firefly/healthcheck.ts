import type { FireflyClient } from "./fireflyClient.js";

export async function healthcheck(client: FireflyClient): Promise<boolean> {
  return client.healthcheck();
}
