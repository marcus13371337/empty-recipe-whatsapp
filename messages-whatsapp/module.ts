import { defineModule } from "@empty/module-sdk";

export default defineModule({
  name: "WhatsApp",
  description: "Brings the person's WhatsApp chats into the messages module and sends through it.",
  settings: {
    kept_days: {
      type: "integer",
      default: 30,
      min: 1,
      max: 3650,
    },
    chats: {
      type: "integer",
      default: 100,
      min: 1,
      max: 2000,
    },
  },
  connectors: [{ transport: "stdio" as const }],
  helperPrograms: {
    whatsapp: {
      title: "WhatsApp helper",
      for: "Keeps your WhatsApp linked as a device, like WhatsApp on a computer, so your chats come into Messages and your replies go out.",
      version: "0.3.0",
      args: [],
      signIn: {
        pair: {
          qr: [
            "Open WhatsApp on your phone",
            "Tap Settings, then Linked devices",
            "Tap Link a device and point the phone at this code",
          ],
          code: [
            "Open WhatsApp on your phone",
            "Tap Settings, then Linked devices",
            "Tap Link a device, then Link with phone number instead",
            "Type this code on the phone",
          ],
        },
      },
      platforms: {
        "darwin-arm64": {
          url: "https://github.com/marcus13371337/whatsapp-helper/releases/download/v0.3.0/whatsapp-helper-darwin-arm64",
          sha256: "e0d9c5439d081465c7c71b2400ba826abb97664a433d3c0a5de3d436a62874c2",
        },
        "darwin-x64": {
          url: "https://github.com/marcus13371337/whatsapp-helper/releases/download/v0.3.0/whatsapp-helper-darwin-x64",
          sha256: "1f5d996b8a6689362ba6fcaf23484fdf4a92d9c2af9b9632c170d6366f73b9f5",
        },
      },
    },
  },
});
