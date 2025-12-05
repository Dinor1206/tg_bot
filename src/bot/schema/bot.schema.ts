import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

export type BotDocument = HydratedDocument<Bot>;
@Schema()
export class Bot {
  @Prop()
  chatId: number;
  @Prop()
  username: string;
  @Prop({ default: 0 })
  questionCount: number;

  @Prop({ default: 0 })
  correctAnswers: number;

  @Prop({ default: null })
  currentAnswer: number;
}
export const BotSchema = SchemaFactory.createForClass(Bot);
