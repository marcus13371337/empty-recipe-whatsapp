import { connectorAccounts, type JobContext } from "@empty/module-sdk";
import { CONNECTOR, SERVICE } from "./whatsapp";

const stdioAccounts = connectorAccounts({ transport: "stdio" });

export const accounts = async (context: JobContext) =>
  (await stdioAccounts(context))
    .filter(({ id }) => id === CONNECTOR)
    .map((account) => ({ ...account, title: SERVICE }));

export type WhatsAppAccount = Awaited<ReturnType<typeof accounts>>[number];
