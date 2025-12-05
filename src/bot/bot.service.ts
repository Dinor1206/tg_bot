import { Injectable } from "@nestjs/common";
import { Telegraf } from "telegraf";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Bot } from "./schema/bot.schema";


@Injectable()
export class BotService {
  bot: Telegraf;

  constructor(@InjectModel(Bot.name) private BotModel: Model<Bot>) {
    this.bot = new Telegraf("8537387105:AAE9KG5kJ0XjPd2mGyS9Bbozj36xK9tOTPA"); 

    this.bot.start((ctx) => this.startGame(ctx));
    this.bot.on("text", (ctx) => this.checkAnswer(ctx));

    this.bot.launch();
  }

  async startGame(ctx) {
    const chatId = ctx.chat.id;

    await this.BotModel.findOneAndUpdate(
      { chatId },
      { questionCount: 0, correctAnswers: 0 },
      { upsert: true, new: true }
    );

    await ctx.reply("Boshladik! 🧮 10 ta misol beraman.");
    this.sendQuestion(ctx);
  }

  async sendQuestion(ctx) {
    const chatId = ctx.chat.id;

    const num1 = Math.floor(Math.random() * 10);
    const num2 = Math.floor(Math.random() * 10);
    const answer = num1 + num2;

    await this.BotModel.findOneAndUpdate(
      { chatId },
      { currentAnswer: answer, $inc: { questionCount: 1 } }
    );

    ctx.reply(`${num1} + ${num2} = ?`);
  }

  async checkAnswer(ctx) {
    const chatId = ctx.chat.id;
    const Bot = await this.BotModel.findOne({ chatId });

    if (!Bot || Bot.questionCount === 0)
      return ctx.reply("Boshlash uchun /start bosing");

    const BotAnswer = Number(ctx.message.text);

    if (BotAnswer === Bot.currentAnswer) {
      await this.BotModel.updateOne(
        { chatId },
        { $inc: { correctAnswers: 1 } }
      );
      ctx.reply("✔ To'g'ri!");
    } else {
      ctx.reply(`❌ Noto'g'ri! To'g'ri javob: ${Bot.currentAnswer}`);
    }

    if (Bot.questionCount >= 10) {
      ctx.reply(
        `🏁 O'yin tugadi!\nTo'g'ri javoblar: ${Bot.correctAnswers + (BotAnswer === Bot.currentAnswer ? 1 : 0)} / 10\nYana o‘ynash uchun /start bosing.`
      );
      return;
    }

    this.sendQuestion(ctx);
  }
}
