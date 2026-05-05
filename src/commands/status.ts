export type StatusCheck = {
  botOk: boolean;
  dbOk: boolean;
  fireflyOk: boolean;
};

export function buildStatusText(status: StatusCheck): string {
  return [
    `${status.botOk ? "✅" : "❌"} Bot: ${status.botOk ? "OK" : "FAIL"}`,
    `${status.dbOk ? "✅" : "❌"} DB: ${status.dbOk ? "OK" : "FAIL"}`,
    `${status.fireflyOk ? "✅" : "❌"} Firefly III: ${status.fireflyOk ? "OK" : "FAIL"}`
  ].join("\n");
}
