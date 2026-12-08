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
      version: "0.2.1",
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
          url: "https://github.com/marcus13371337/whatsapp-helper/releases/download/v0.2.1/whatsapp-helper-darwin-arm64",
          sha256: "22e6d393f9107b1ea6f94ebc6746c4202652b0168b98b80e3e4c6c5406129618",
        },
        "darwin-x64": {
          url: "https://github.com/marcus13371337/whatsapp-helper/releases/download/v0.2.1/whatsapp-helper-darwin-x64",
          sha256: "2a03718f3426cf6af7357a428b2c1d287a7633d65078c51953e3170cdec069e9",
        },
      },
    },
  },
});
