import mongoose from 'mongoose';

const eventPhotoSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event ID is required'],
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Uploader ID is required'],
      index: true,
    },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
    },
    publicId: {
      type: String,
      default: null,
      trim: true,
    },
    caption: {
      type: String,
      trim: true,
      maxlength: [240, 'Caption cannot exceed 240 characters'],
      default: '',
    },
    isRemoved: {
      type: Boolean,
      default: false,
      index: true,
    },
    removedAt: {
      type: Date,
      default: null,
    },
    removedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventPhotoSchema.index({ event: 1, isRemoved: 1, createdAt: -1 });

export const EventPhoto = mongoose.model('EventPhoto', eventPhotoSchema);
export default EventPhoto;
