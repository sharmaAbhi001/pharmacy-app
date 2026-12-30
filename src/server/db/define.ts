import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

// The dev server runs files again after each edit, and Mongoose
// does not allow the same model twice.
export function defineModel<S extends Schema>(name: string, schema: S): Model<InferSchemaType<S>> {
  return (models[name] as Model<InferSchemaType<S>>) ?? (model(name, schema) as unknown as Model<InferSchemaType<S>>);
}

export const ref = (name: string) => ({ type: Schema.Types.ObjectId, ref: name, required: true as const });
export const createdAt = { type: Date, required: true as const, default: () => new Date() };
export const whole = {
  type: Number,
  required: true as const,
  validate: { validator: Number.isSafeInteger, message: "{PATH} must be a whole number" },
};
