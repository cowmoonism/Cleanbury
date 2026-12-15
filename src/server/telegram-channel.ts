import "server-only";
import type { Settings } from "../../prisma/settings.ts";

export class ChannelError extends Error {}
type Endpoint =
  | "getMe"
  | "getChat"
  | "getChatMember"
  | "getUpdates"
  | "getWebhookInfo"
  | "sendMessage";
export function endpoint(token: string, method: Endpoint) {
  if (!/^\d{6,16}:[a-zA-Z0-9_-]{30,80}$/.test(token))
    throw new ChannelError("Invalid token format");
  return "https://api.telegram.org/bot" + token + "/" + method;
}

export async function verifyChannel(env: Settings, send: typeof fetch = fetch) {
  const { TELEGRAM_BOT_TOKEN: token, CLEANBURY_TEST_MARKER: marker } = env;
  const group = marker?.match(
    /^\/cleanbury_[a-f0-9]{12}@([a-zA-Z0-9_]{5,32})$/,
  );
  if (
    env.APP_ENV !== "development" ||
    env.INTAKE_DESTINATION !== "TEST" ||
    env.TELEGRAM_NOTIFICATIONS_ENABLED !== "true" ||
    !token ||
    !marker ||
    (!group && !/^CLEANBURY-[0-9a-f]{12}$/.test(marker))
  )
    throw new ChannelError("Missing dedicated test profile");
  async function call(method: Endpoint, params: object = {}) {
    const url = endpoint(token!, method);
    try {
      const response = await send(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      });
      if (!response.ok)
        throw new ChannelError(method + " HTTP " + response.status);
      const data = await response.json();
      if (data?.ok !== true || !data.result)
        throw new ChannelError(method + " refused");
      return data.result;
    } catch (e) {
      throw e instanceof ChannelError
        ? e
        : new ChannelError(method + " connection or response error");
    }
  }
  const me = await call("getMe");
  if (
    !me.is_bot ||
    !Number.isSafeInteger(me.id) ||
    String(me.id) !== token.split(":")[0]
  )
    throw new ChannelError("Bot identity mismatch");
  if (group && group[1].toLowerCase() !== me.username?.toLowerCase())
    throw new ChannelError("Group command belongs to another bot");
  if (group && me.can_read_all_group_messages)
    throw new ChannelError("Enable group privacy for this bot");
  const hooks = await call("getWebhookInfo");
  if (hooks.url !== "")
    throw new ChannelError("Webhook configured. Leave it intact.");
  const updates: unknown = await call("getUpdates", { limit: 100, timeout: 0 });
  if (!Array.isArray(updates)) throw new ChannelError("Invalid updates");
  const matches = new Set<string>();
  const validType = (type: string) =>
    group ? type === "group" || type === "supergroup" : type === "channel";
  for (const update of updates) {
    const post = group ? update?.message : update?.channel_post;
    const chat = post?.chat;
    if (
      !chat ||
      !validType(chat.type) ||
      chat.username ||
      !Number.isSafeInteger(chat.id) ||
      post.forward_origin ||
      post.text !== marker ||
      (group && (post.from?.is_bot !== false || post.reply_to_message))
    )
      continue;
    matches.add(String(chat.id));
  }
  if (!updates.length) throw new ChannelError("No pending bot updates");
  if (matches.size > 1) throw new ChannelError("Ambiguous destination");
  if (!matches.size) {
    const exact = updates
      .map((u) => (group ? u?.message : u?.channel_post))
      .filter((p) => p?.text === marker);
    if (exact.some((p) => p.chat?.username))
      throw new ChannelError("Public chat rejected");
    if (exact.length)
      throw new ChannelError(
        "Post the command directly without forwarding or replying",
      );
    if (group && updates.some((u) => validType(u?.message?.chat?.type)))
      throw new ChannelError("Group updates received without matching command");
    if (
      group &&
      updates.some(
        (u) =>
          u?.my_chat_member?.new_chat_member?.status === "member" &&
          validType(u.my_chat_member.chat?.type),
      )
    )
      throw new ChannelError(
        "Group membership received. Resend the verification command.",
      );
    throw new ChannelError("No matching private chat message");
  }
  const chat = [...matches][0];
  if (!/^-[1-9]\d{5,15}$/.test(chat))
    throw new ChannelError("Unexpected destination");
  const info = await call("getChat", { chat_id: chat });
  if (
    String(info.id) !== chat ||
    !validType(info.type) ||
    info.username ||
    info.active_usernames?.length ||
    info.linked_chat_id
  )
    throw new ChannelError("Require a private chat without linked discussion");
  const role = await call("getChatMember", { chat_id: chat, user_id: me.id });
  if (role.user?.id !== me.id)
    throw new ChannelError("Bot membership mismatch");
  if (group) {
    if (
      role.status !== "member" ||
      info.permissions?.can_send_messages !== true
    )
      throw new ChannelError(
        "Group requires regular membership and text permission",
      );
    return chat;
  }
  if (role.status !== "administrator" || role.can_post_messages !== true)
    throw new ChannelError("Missing channel posting permission");
  if (
    Object.keys(role).some(
      (key) =>
        key.startsWith("can_") &&
        !["can_manage_chat", "can_post_messages", "can_be_edited"].includes(
          key,
        ) &&
        role[key] === true,
    )
  )
    throw new ChannelError(
      "Remove extra administrator rights. Keep Post Messages only.",
    );
  return chat;
}
