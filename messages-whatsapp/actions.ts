import type { ActionArgs, ActionOutput, JobContext } from "@empty/module-sdk";
import { register } from "@empty/module-sdk";
import { accounts } from "./accounts";
import { listOf, numberOf, objectOf, textOf } from "./json";
import { NO_REF } from "./whatsapp";

export async function messagesOlder() {
  return { messages: [] };
}

export async function messagesSearch() {
  return { messages: [] };
}

export async function messagesAttachment(
  context: JobContext,
  { account, id }: ActionArgs<"messages-whatsapp/messagesAttachment">,
): Promise<ActionOutput<"messages-whatsapp/messagesAttachment">> {
  if (id.startsWith(NO_REF)) throw context.error("fail.notHandedOver");
  const { connector } = await context.sources.reported(accounts, account);
  const answer = objectOf(await context.connectors.call(connector, "attachment", { id }));
  const kept = objectOf(answer.attachment);
  const file = objectOf(answer.file);
  const size = numberOf(kept.size);
  return {
    attachment: {
      id: textOf(kept.id) ?? id,
      name: textOf(kept.name) ?? "",
      media_type: textOf(kept.media_type),
      ...(size !== null && { size }),
    },
    file: { base64: textOf(file.base64) ?? "", media_type: textOf(file.media_type) ?? "" },
    kept: "here",
  };
}

export async function messagesOpenChat(
  context: JobContext,
  { account, conversation }: ActionArgs<"messages-whatsapp/messagesOpenChat">,
) {
  const [kept] = await context
    .collection("messages/accounts")
    .query({ where: { source: context.module, source_id: account } });
  const [chat] = await context
    .collection("messages/conversations")
    .query({ where: { account: kept?.id ?? "", source_id: conversation } });
  const people = listOf(chat?.participants).map(objectOf);
  const phone = people.length === 1 && people[0]?.kind === "phone" ? textOf(people[0].handle) : null;
  if (!chat || chat.group || phone === null) throw context.error("fail.noChatLink");
  await context.navigate(`https://wa.me/${phone.replace(/\D/g, "")}`);
  return { opened: true };
}

export const messagesSource = register("messages", "source", {
  older: messagesOlder,
  search: messagesSearch,
  attachment: messagesAttachment,
  openChat: messagesOpenChat,
  reactions: { kinds: null, most: 1 },
});
