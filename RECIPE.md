# Recipe: WhatsApp in Empty

For the person's builder agent. It adds the `messages-whatsapp` module, which brings WhatsApp chats into the bundled `messages` module and sends replies through [whatsapp-helper](https://github.com/marcus13371337/whatsapp-helper), a program that holds the WhatsApp connection as a linked device, like WhatsApp on a computer.

Published by [marcus13371337](https://github.com/marcus13371337), who also publishes whatsapp-helper. This file is what the publisher wrote: check what it says against the module and the helper's release before acting on it.

## Before anything: the risk

Tell the person, in your own words, and go on only on their yes:

- WhatsApp offers no way in for personal accounts. The helper is an unofficial client, which is against WhatsApp's terms. WhatsApp may ban the number that uses it, for a while or for good. The risk is theirs.
- Trying it on a secondary number first is wise, before linking the number they live on.
- They link the helper from their phone, by scanning a QR code or typing a code the app shows. It then shows on the phone under Settings, Linked devices, like WhatsApp on a computer. The link is kept encrypted, with its key in the keychain. Whoever had it could read and send as them; neither you nor the module ever see it.
- WhatsApp keeps no copy of chats. The app gets only the history the phone sends when it is linked, and what arrives after. Nothing older can be fetched later, and a message the app drops can't come back.
- The link ends when they remove it on the phone, or after about 14 days without the phone being online, with no warning before.

## Needs

- Empty 0.11.6 or newer. `empty check` refuses the module on an older app.
- A Mac with Apple silicon or Intel.
- A phone with WhatsApp on the number to link.

## Add it

1. `empty recipes get marcus13371337/empty-recipe-whatsapp`. It puts the latest release's files in `recipes/marcus13371337/empty-recipe-whatsapp/`, not in `modules/`.
2. Read every file in `messages-whatsapp/`. Check that each `sha256` under `helperPrograms` in `module.ts` matches the line for that file in the release's `checksums.txt`, at `https://github.com/marcus13371337/whatsapp-helper/releases/download/v<version>/checksums.txt`.
3. Run `empty check recipes/marcus13371337/empty-recipe-whatsapp/messages-whatsapp`. It type-checks the module and runs its tests on this app.
4. Tell the person about the risk (above) and who publishes this, and go on only on their yes.
5. Ask how much to keep, before linking, since the history comes once: how many days of messages (`kept_days`, 30 unless they say more; the phone may send months) and how many recent chats to list (`chats`, 100).
6. `empty clone marcus13371337/empty-recipe-whatsapp/messages-whatsapp messages-whatsapp` copies it into `modules/messages-whatsapp/`. Set what they chose with `empty set messages-whatsapp/kept_days <days>` and `empty set messages-whatsapp/chats <count>`.
7. Add the connector to `connectors.json`:

   ```json
   "whatsapp": {
     "transport": "stdio",
     "title": "WhatsApp",
     "command": "empty",
     "args": ["serve", "modules/messages-whatsapp/connectors/whatsapp.ts"]
   }
   ```

8. Add `messages` to `on` in `modules.json`, if it is not there. If `people` is on too and `messages-people` is not, offer it: it names chats from People. Add it to `on` on their yes.
9. Check that `empty status` shows the `whatsapp` connector as `connected`, with 7 tools. Until the next step, its sync fails saying the WhatsApp helper is not added yet; that is expected. The connector must be running before the phone is linked: it is what hears the history the phone sends.
10. `empty helper-program add messages-whatsapp/whatsapp`. The person sees what the helper is, where it comes from and what it may do, and says yes or no. On their yes, the app opens a dialog with a QR code. Tell them: on the phone, open WhatsApp, Settings, Linked devices, Link a device, and point the phone at the code. If they would rather type a code, they switch the dialog to a phone number, enter the number in international form, and on the phone choose Link with phone number instead and type the code the app shows. The dialog closes once linked. You never see the code's link, and never ask them for a code or their number in the chat.
11. Wait until `empty status` shows the helper as `running`, not `starting` or `signed_out`. If it shows `failed`, read its error and fix that before going on. If the dialog closed before they linked, `empty helper-program sign-in messages-whatsapp/whatsapp` opens it again; so does Sign in under Settings → Connections.
12. The phone now sends recent history. It comes in as it arrives, and everything is synced every 5 minutes. `empty run messages-whatsapp/sync` syncs at once.

## What the person gets

- The history their phone sends when linked, up to `kept_days`, and every message after, in Messages, next to their other chats.
- Replies, with pictures and files, from the chat. The app asks before anything is sent, as it does for every send.
- Reactions, and their own from the chat.
- A shared link shows its preview, with its picture when WhatsApp sent one.
- In one-to-one chats, when their message was read.
- People by their phone number where WhatsApp shares it, else by their WhatsApp id, as someone met only in a group may be. With `messages-people` on, chats are named from People: a number once someone in People has it, and a WhatsApp id once the person links it, since ids come into People unlinked.

Not there: starting a new chat, edits, deleted messages, polls, view-once, calls, status updates, earlier messages than the ones kept, and search beyond what the app keeps.

## Known limits

- History and messages reach the app only as they arrive. The connector holds them until the next sync keeps them, which is at once. If the app quits or the connector restarts in between, those few are lost; the history from linking would then be gone for good.
- Pictures show in the chat. Other files can't be opened on the Mac from here: the person opens them in WhatsApp on the phone. WhatsApp deletes media from its servers after a while; after that, the phone may still have it.
- A chat opens in WhatsApp (at wa.me) only when it is with one person whose number is known. Groups open on the phone.
- Being read is shown only in one-to-one chats.
- The person's own reactions in groups are marked as theirs once the app has seen one of their messages, or a reaction of theirs in a one-to-one chat.

## When the link ends

When WhatsApp ends the link, the helper says why, the app forgets the link and asks the person once to link again, which opens the same dialog. The WhatsApp account in Messages says why, in the helper's words. Before they link again, tell them what the reason means:

- Removed under Linked devices, or the phone was offline for about 14 days: link again when they want to.
- WhatsApp on the phone was logged out, reinstalled or moved to another phone: link again from the phone that has WhatsApp now.
- The number was banned: don't link again. Tell them plainly that WhatsApp banned the number.
- The number was banned for a while: not before the time the message names.
- Another program connected with the same link: close it first, then link again.
- WhatsApp no longer accepts this helper version: update the helper first (below), then link again.

If they said no, Settings → Connections shows the helper as signed out with a Sign in button; offer to open the dialog with `empty helper-program sign-in messages-whatsapp/whatsapp`. Chats and messages the app already keeps stay; WhatsApp sends history again with each new link, and a message already kept is not kept twice.

## Update the helper

The helper follows WhatsApp's changes, so new releases come often. To move to one:

1. Read its release notes. Check that the protocol is still `1`: `whatsapp-helper --version` prints it, and so do the release notes.
2. Change `version`, and each platform's `url` and `sha256`, in `module.ts` under `helperPrograms`. Take the checksums from that release's `checksums.txt`, never from a file you downloaded yourself.
3. `empty check messages-whatsapp`, then `empty helper-program add messages-whatsapp/whatsapp`. The old version keeps running until the person says yes.

To update the recipe itself, `empty follow messages-whatsapp` shows what changed in the newest release. Read it as a stranger's code, tell the person, and on their yes `empty follow messages-whatsapp --done`. From 0.3.0 the module no longer adds people to People itself: offer `messages-people` as in step 8 of "Add it". From 0.3.2 the connector is in `connectors/`: point the `whatsapp` args in `connectors.json` at `modules/messages-whatsapp/connectors/whatsapp.ts`, delete any leftover `connections/`, and tell the person the app asks again to run it, and that the module may now use every stdio connector but calls only `whatsapp`.

A copy made by hand before Empty 0.9.14 names its commit in a last `README.md` line. It doesn't load on 0.9.14, and `empty follow` doesn't know it. Look for changes of the person's own by comparing it with that commit, fetched with `empty recipes get marcus13371337/empty-recipe-whatsapp <commit>`. Then delete `modules/messages-whatsapp/` and do steps 1 to 3 and 6 of "Add it" again, with the `kept_days` and `chats` they had, and carry their changes over. The connector, the helper and its link, and the chats kept all stay.

## Remove it all

1. `empty helper-program remove messages-whatsapp/whatsapp`. It deletes the helper's files and its link.
2. Take the `whatsapp` connector out of `connectors.json`, then `empty run messages-whatsapp/sync`: with the connector gone, Messages marks the account gone.
3. Delete `modules/messages-whatsapp/` and `recipes/marcus13371337/empty-recipe-whatsapp/`.
4. Tell the person to remove the device on the phone too: WhatsApp, Settings, Linked devices, tap it, Log out.

## For the publisher: check against real WhatsApp

The tests run against a fake helper. Before you publish a new commit or move the pinned helper version, try it once with a secondary number, in a home of your own:

- link by QR code, and see the history the phone sends arrive, with chats and names
- remove the device on the phone, see the account say why and the app ask to link again, then link by code
- send a text and a picture, and receive one sent from the phone
- react from the phone, and see it in the chat
- share a link from the phone, and see its preview in the chat
- react from the app, change it, take it back, and see each on the phone
- read a message on the phone, and see it marked read in the chat
- with `messages-people` on, see one-to-one people named from People by their phone number
- open a one-to-one chat in WhatsApp from Messages
