import mongoose, { Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';

export interface IPetImage extends Document {
  main: Buffer;
  thumb: Buffer;
  mainSize: number;
  thumbSize: number;
  createdAt: Date;
  updatedAt: Date;
}

const petImageSchema = new Schema<IPetImage>(
  {
    main: {
      type: Buffer,
      required: true,
    },
    thumb: {
      type: Buffer,
      required: true,
    },
    mainSize: {
      type: Number,
      required: true,
    },
    thumbSize: {
      type: Number,
      required: true,
    },
  },
  {
    collection: 'pet_images',
    timestamps: true,
  },
);

const PetImage =
  (mongoose.models.PetImage as Model<IPetImage> | undefined) ||
  mongoose.model<IPetImage>('PetImage', petImageSchema);

export default PetImage;
