import type { MessageLike } from "../bot/handlers.js";

export function buildDebugText(message: MessageLike): string {
  return [
    `chat_id: ${String(message.chat.id)}`,
    `message_thread_id: ${message.message_thread_id === undefined ? "none" : String(message.message_thread_id)}`,
    `message_id: ${String(message.message_id)}`
  ].join("\n");
}
