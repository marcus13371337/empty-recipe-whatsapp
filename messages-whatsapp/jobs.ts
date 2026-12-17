import {
  addDays,
  type JobContext,
  type JsonValue,
  type ListedConnector,
  job,
  sourceJobs,
} from "@empty/module-sdk";
import { accounts, type WhatsAppAccount } from "./accounts";
import { listOf, numberOf, objectOf, textOf } from "./json";
import whatsappModule from "./module";
import {
  keptAttachments,
  keptConversation,
  keptMessage,
  keptReactionChange,
  keptReactions,
  keptReadChange,
  type Message,
  type Person,
  type Reaction,
  type ReactionChange,
  type ReadChange,
} from "./whatsapp";

export const BATCH = 500;
const MOST_BATCHES = 100;

function unique<T extends { id: string }>(values: T[]): T[] {
  return [...new Map(values.map((value) => [value.id, value])).values()];
}

const messagesIn = (value: JsonValue | undefined): Message[] =>
  listOf(value).flatMap((entry) => keptMessage(entry) ?? []);

const conversationsIn = (value: JsonValue | undefined) =>
  listOf(value).flatMap((entry) => keptConversation(entry) ?? []);

const isLater = (message: Message, than: Message | undefined) =>
  than === undefined || Date.parse(message.sent_at) >= Date.parse(than.sent_at);

function keepNewest(newest: Map<string, Message>, message: Message) {
  if (isLater(message, newest.get(message.conversation))) newest.set(message.conversation, message);
}

type StoredLine = {
  id: string;
  sent_at: string;
  text: string | null;
  from_me: boolean | null;
  attachments?: JsonValue;
};

const storedLine = (conversation: string, line: StoredLine): Message => ({
  id: line.id,
  conversation,
  from: null,
  from_me: line.from_me ?? false,
  text: line.text,
  sent_at: line.sent_at,
  attachments: keptAttachments(line.attachments),
  reactions: [],
});

async function newestStored(context: JobContext, account: string | undefined) {
  const newest = new Map<string, Message>();
  if (account === undefined) return newest;
  const chats = await context.collection("messages/conversations").query({ where: { account } });
  for (const { id, source_id, last_text, last_at, last_from_me } of chats) {
    if (!source_id) continue;
    if (last_at) {
      keepNewest(
        newest,
        storedLine(source_id, {
          id: `${source_id}/last`,
          sent_at: last_at,
          text: last_text ?? null,
          from_me: last_from_me ?? null,
        }),
      );
    }
    const [row] = await context.collection("messages/messages").query({
      where: { conversation: id, source_id: { ne: null } },
      orderBy: [{ field: "sent_at", direction: "desc" }],
      limit: 1,
    });
    if (row?.source_id && row.sent_at) {
      keepNewest(
        newest,
        storedLine(source_id, {
          id: row.source_id,
          sent_at: row.sent_at,
          text: row.text ?? null,
          from_me: row.from_me ?? null,
          attachments: row.attachments,
        }),
      );
    }
  }
  return newest;
}

type Changed = {
  id: string;
  conversation: string;
  from_me: boolean;
  sent_at: string;
  reactions: Reaction[];
  read_at: string | null;
};

const sourcedReactions = (value: JsonValue | undefined) =>
  keptReactions(
    listOf(value).map((entry) => {
      const { from, from_me, kind } = objectOf(entry);
      const person = objectOf(from);
      return {
        from: textOf(person.handle) === null ? null : { ...person, name: person.source_name ?? null },
        from_me: from_me ?? false,
        kind: kind ?? null,
      };
    }),
  );

const sameSender = (a: Reaction, b: { from: Person | null; from_me: boolean }) =>
  a.from_me === b.from_me && (a.from_me || a.from?.handle === b.from?.handle);

async function changesFrom(
  context: JobContext,
  account: string,
  reactions: ReactionChange[],
  reads: ReadChange[],
) {
  const changed = new Map<string, Changed>();
  const kept = async (source_id: string, conversation: string) => {
    const already = changed.get(source_id);
    if (already) return already;
    const [row] = await context
      .collection("messages/messages")
      .query({ where: { account, source_id } });
    if (!row?.source_id) return null;
    return {
      id: row.source_id,
      conversation,
      from_me: row.from_me ?? false,
      sent_at: row.sent_at ?? "",
      reactions: sourcedReactions(row.reactions),
      read_at: row.read_at ?? null,
    };
  };
  for (const reaction of reactions) {
    const message = await kept(reaction.message, reaction.conversation);
    if (!message) continue;
    const others = message.reactions.filter((given) => !sameSender(given, reaction));
    const { from, from_me, kind } = reaction;
    changed.set(message.id, {
      ...message,
      reactions: kind ? [...others, { from, from_me, kind }] : others,
    });
  }
  for (const { conversation, reader, at } of reads) {
    const [chat] = await context
      .collection("messages/conversations")
      .query({ where: { account, source_id: conversation } });
    const handles = listOf(chat?.participants).map((entry) => textOf(objectOf(entry).handle));
    if (!chat || chat.group || !handles.includes(reader.handle)) continue;
    const unread = await context.collection("messages/messages").query({
      where: { conversation: chat.id, from_me: true, read_at: null, sent_at: { lte: at } },
    });
    for (const row of unread) {
      const message = await kept(row.source_id ?? "", conversation);
      if (message) changed.set(message.id, { ...message, read_at: at });
    }
  }
  return [...changed.values()];
}

async function pullAccount(
  context: JobContext,
  { id, title, connector }: WhatsAppAccount,
  now = new Date(),
) {
  const source = context.module;
  const account = { id, title };
  const keptDays = await context.setting("messages-whatsapp/kept_days");
  const chats = await context.setting("messages-whatsapp/chats");
  const since = addDays(now, -keptDays);
  const [kept] = await context
    .collection("messages/accounts")
    .query({ where: { source, source_id: account.id } });
  return inTheHelpersWords(context, connector, async () => {
      const listed = conversationsIn(
        objectOf(await context.connectors.call(connector, "conversations", { limit: chats }))
          .conversations,
      );
      const newest = await newestStored(context, kept?.id);
      for (let batch = 0; batch < MOST_BATCHES; batch += 1) {
        const waiting = objectOf(
          await context.connectors.call(connector, "take_events", { limit: BATCH }),
        );
        const messages = unique(messagesIn(waiting.messages)).filter(
          ({ sent_at }) => Date.parse(sent_at) >= since.getTime(),
        );
        for (const message of messages) keepNewest(newest, message);
        const taken = conversationsIn(waiting.conversations);
        const conversations = unique([...listed, ...taken]).map((conversation) => {
          const last = newest.get(conversation.id);
          return last ? { ...conversation, last_message: last } : conversation;
        });
        const keep = (more: { messages: Message[]; changed: Changed[] }) =>
          context.action("messages/sync", {
            source,
            account,
            since: since.toISOString(),
            conversations,
            ...more,
          });
        await keep({ messages, changed: [] });
        const reactions = listOf(waiting.reactions).flatMap((entry) => keptReactionChange(entry) ?? []);
        const reads = listOf(waiting.reads).flatMap((entry) => keptReadChange(entry) ?? []);
        if (reactions.length > 0 || reads.length > 0) {
          const [stored] = await context
            .collection("messages/accounts")
            .query({ where: { source, source_id: account.id } });
          const changed = await changesFrom(context, stored?.id ?? "", reactions, reads);
          if (changed.length > 0) await keep({ messages: [], changed });
        }
        await context.connectors.call(connector, "drop_events", {
          upTo: numberOf(waiting.upTo) ?? 0,
        });
        if (waiting.more !== true) break;
      }
  });
}

export const syncAccount = (context: JobContext, account: WhatsAppAccount, now = new Date()) =>
  context.sources.syncing(
    "messages",
    { id: account.id, title: account.title, connectors: [...account.connectors] },
    () => pullAccount(context, account, now),
  );

const EMOJI: Record<string, string> = {
  love: "❤️",
  like: "👍",
  dislike: "👎",
  laugh: "😂",
  emphasize: "‼️",
  question: "❓",
};

type WaitingReaction = {
  conversation: string | null;
  source_id: string | null;
  reactions: JsonValue | null;
};

async function carryReaction(
  context: JobContext,
  { connector }: WhatsAppAccount,
  row: WaitingReaction,
) {
    const chat = await context.collection("messages/conversations").get(row.conversation ?? "");
    const own = listOf(row.reactions)
      .map(objectOf)
      .filter(({ from_me, waiting }) => from_me === true && waiting !== "remove")
      .at(-1);
    const kind = textOf(own?.kind);
    const emoji = kind === null ? "" : (EMOJI[kind] ?? kind);
    await context.connectors.call(connector, "react", {
      conversation: chat?.source_id ?? "",
      message: row.source_id ?? "",
      emoji,
    });
    const others = sourcedReactions(row.reactions).filter(({ from_me }) => !from_me);
    return { reactions: emoji ? [...others, { from: null, from_me: true, kind: emoji }] : others };
}

async function inTheHelpersWords<Result>(
  context: JobContext,
  connector: ListedConnector,
  work: () => Promise<Result>,
) {
  try {
    return await work();
  } catch (error) {
    const state = objectOf(
      await context.connectors.call(connector, "state", {}).catch(() => null),
    );
    const words = textOf(state.message);
    if (words === null) throw error;
    throw Object.assign(new Error(words, { cause: error }), {
      reason: context.connectors.failedBecause(error),
    });
  }
}

export const { sync, resync } = sourceJobs(whatsappModule, {
  accounts,
  every: "5m",
  timeout: "5m",
  syncsOn: ["messages-whatsapp/kept_days", "messages-whatsapp/chats"],
  hubs: {
    messages: {
      pull: (context, account) => pullAccount(context, account),
      push: {
        collection: "messages/messages",
        options: (context, account) => ({
          exists: async () => true,
          send: (row) => carryReaction(context, account, row),
        }),
      },
    },
  },
});

export const send = job(
  { timeout: "5m", every: "1m", catchUp: true, when: [{ collection: "messages/messages" }] },
  async (context: JobContext) => {
    const reported = await accounts(context);
    const sent = await context.sources.drain("messages/messages", async (due) => {
      const account = reported.find(({ id }) => id === due.account);
      if (!account) throw context.sources.rejection("account_gone");
      if (!due.conversation) throw context.sources.rejection("cannot_do_here");
      await context.connectors
        .call(account.connector, "send", {
          conversation: due.conversation,
          ...(due.text !== null && { text: due.text }),
          ...(due.files.length > 0 && { files: due.files }),
        })
        .catch((error: Error) => {
          if (context.connectors.failedBecause(error) !== "timeout") throw error;
          throw context.sources.rejection("maybe_sent");
        });
      await syncAccount(context, account).catch((unsynced: Error) =>
        console.warn(`Sent, but the chat did not sync after it: ${unsynced.message}`),
      );
      return null;
    });
    return { sent };
  },
);
