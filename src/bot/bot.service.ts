import { Injectable } from "@nestjs/common";
import TelegramBot, { Message } from "node-telegram-bot-api";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Bot as BotDocument } from "./schema/bot.schema";


interface UserData {
  chatId: number;
  username: string;
  phone?: string;
  name?: string;
  location?: { latitude: number; longitude: number };
  state?: string;
  cart?: Array<{ id: string; name: string; price: number; quantity: number }>;
}

interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  category: "food" | "drink" | "dessert";
  image?: string;
}

@Injectable()
export class BotService {
  private bot: TelegramBot;
  private teacherId: number = Number(process.env.TEACHER_ID);
  private users: Map<number, UserData> = new Map();

  private products: Product[] = [
    {
      id: "1",
      name: "Burger",
      price: 25000,
      description: "Tovuqli burger, pomidor, salat bargi, sous",
      category: "food",
    },
    {
      id: "2",
      name: "Lavash",
      price: 28000,
      description: "Tovuqli lavash, pomidor, bodring, piyoz, sous",
      category: "food",
    },
    {
      id: "3",
      name: "Coca-Cola",
      price: 8000,
      description: "0.5L",
      category: "drink",
    },
    {
      id: "4",
      name: "Fanta",
      price: 8000,
      description: "0.5L",
      category: "drink",
    },
    {
      id: "5",
      name: "Donut",
      price: 15000,
      description: "Shokoladli donut",
      category: "dessert",
    },
    {
      id: "6",
      name: "Cheesecake",
      price: 22000,
      description: "Klassik vanilli cheesecake",
      category: "dessert",
    },
  ];

  constructor(
    @InjectModel(BotDocument.name) private botModel: Model<BotDocument>
  ) {
    this.bot = new TelegramBot(process.env.BOT_TOKEN as string, {
      polling: true,
    });


    // Start komandasi
    this.bot.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id;
      const firstName = msg.from?.first_name || "Foydalanuvchi";
      const user = this.getOrCreateUser(chatId, firstName);
console.log("Sizning chat ID:", chatId);
      if (!user.phone) {
        user.state = "waiting_for_phone";
        this.bot.sendMessage(
          chatId,
          `Assalomu alaykum ${firstName} 😊\nMini FastFood botiga xush kelibsiz!\nIltimos, telefon raqamingizni yuboring:`,
          {
            reply_markup: {
              keyboard: [
                [
                  {
                    text: "📱 Telefon raqamni yuborish",
                    request_contact: true,
                  },
                ],
              ],
              resize_keyboard: true,
            },
          }
        );
        return;
      }

      if (!user.name) {
        user.state = "waiting_for_name";
        this.bot.sendMessage(chatId, "Iltimos, ismingizni kiriting:");
        return;
      }

      if (!user.location) {
        user.state = "waiting_for_location";
        this.bot.sendMessage(chatId, "Iltimos, manzilingizni yuboring:", {
          reply_markup: {
            keyboard: [
              [{ text: "📍 Manzilni yuborish", request_location: true }],
            ],
            resize_keyboard: true,
          },
        });
        return;
      }

      user.state = undefined;
      this.showMainMenu(chatId, "Buyurtma turini tanlang:");
    });

    // Contact qabul qilish
    this.bot.on("contact", (msg) => {
      const chatId = msg.chat.id;
      const user = this.getOrCreateUser(
        chatId,
        msg.from?.first_name || "Foydalanuvchi"
      );

      if (user.state === "waiting_for_phone") {
        user.phone = msg.contact?.phone_number || "";
        user.state = "waiting_for_name";
        this.bot.sendMessage(chatId, "Rahmat! Endi ismingizni kiriting:");
      }
    });

    // Location qabul qilish
    this.bot.on("location", (msg) => {
      const chatId = msg.chat.id;
      const user = this.getOrCreateUser(
        chatId,
        msg.from?.first_name || "Foydalanuvchi"
      );

      if (user.state === "waiting_for_location") {
        user.location = {
          latitude: msg.location?.latitude || 0,
          longitude: msg.location?.longitude || 0,
        };
        user.state = undefined;
        this.showMainMenu(
          chatId,
          "Barcha ma'lumotlar qabul qilindi! Buyurtma turini tanlang:"
        );
      }
    });

    // Oddiy message qabul qilish
    this.bot.on("message", (msg: Message) => {
      const chatId = msg.chat.id;
      const text = msg.text;
      const user = this.getOrCreateUser(
        chatId,
        msg.from?.first_name || "Foydalanuvchi"
      );

      if (!text || text === "/start") return;

      // Name input
      if (user.state === "waiting_for_name") {
        user.name = text;
        user.state = "waiting_for_location";
        this.bot.sendMessage(chatId, "Iltimos, manzilingizni yuboring:", {
          reply_markup: {
            keyboard: [
              [{ text: "📍 Manzilni yuborish", request_location: true }],
            ],
            resize_keyboard: true,
          },
        });
        return;
      }

      // Main menu text handlers
      if (text === "🍔 Yeguliklar") {
        this.showProducts(chatId, "food");
        return;
      }
      if (text === "🥤 Ichimliklar") {
        this.showProducts(chatId, "drink");
        return;
      }
      if (text === "🍰 Shirinliklar") {
        this.showProducts(chatId, "dessert");
        return;
      }
      if (text === "🛒 Savat" || text === "📥 Savat") {
        this.showCart(chatId);
        return;
      }
      if (text === "🏠 Bosh menyu") {
        this.showMainMenu(chatId, "Bosh menyu:");
        return;
      }

      // Product count & add handling text orqali
      if (text.startsWith("Savatga qo'sh:")) {
        const productId = text.split(":")[1];
        const product = this.products.find((p) => p.id === productId);
        if (!product) return;

        const existing = user.cart?.find((item) => item.id === productId);
        if (existing) existing.quantity += 1;
        else
          user.cart?.push({
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1,
          });

        this.bot.sendMessage(chatId, `✅ ${product.name} savatga qo'shildi!`);
      }
    });
  }

  private getOrCreateUser(chatId: number, username: string): UserData {
    if (!this.users.has(chatId))
      this.users.set(chatId, { chatId, username, cart: [] });
    return this.users.get(chatId)!;
  }

  private showMainMenu(chatId: number, message: string) {
    this.bot.sendMessage(chatId, message, {
      reply_markup: {
        keyboard: [
          [{ text: "🍔 Yeguliklar" }, { text: "🥤 Ichimliklar" }],
          [{ text: "🍰 Shirinliklar" }, { text: "🛒 Savat" }],
          [{ text: "🏠 Bosh menyu" }],
        ],
        resize_keyboard: true,
      },
    });
  }

  private showProducts(chatId: number, category: "food" | "drink" | "dessert") {
    const categoryProducts = this.products.filter(
      (p) => p.category === category
    );
    if (categoryProducts.length === 0) {
      this.bot.sendMessage(
        chatId,
        "Hozircha bu turdagi mahsulotlar mavjud emas."
      );
      return;
    }

    categoryProducts.forEach((product) => {
      let message = `*${product.name}*\n💵 Narxi: ${product.price} so'm\n📝 Tarkibi: ${product.description}\n\n`;
      message += `Savatga qo'shish: ${product.id}`;

      this.bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
    });
  }

  private showCart(chatId: number) {
    const user = this.getOrCreateUser(chatId, "");
    if (!user.cart || user.cart.length === 0) {
      this.bot.sendMessage(chatId, "🛒 Savatingiz bo'sh", {
        reply_markup: {
          keyboard:[ [{ text: "🏠 Bosh menyu" }]],
          resize_keyboard: true,
        },
      });
      return;
    }

    let total = 0;
    let message = "*🛒 Savatingiz*\n\n";
    user.cart.forEach((item, i) => {
      const sum = item.price * item.quantity;
      total += sum;
      message += `${i + 1}. ${item.name} x${item.quantity} = ${sum} so'm\n`;
    });
    message += `\n💵 Jami: ${total} so'm`;

    this.bot.sendMessage(chatId, message, {
      parse_mode: "Markdown",
      reply_markup: {
        keyboard: [[{ text: "🏠 Bosh menyu" }]],
        resize_keyboard: true,
      },
    });
  }
}
