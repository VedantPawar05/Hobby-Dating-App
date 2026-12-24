import mongoose from 'mongoose';

const eventBookmarkSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

eventBookmarkSchema.index({ user: 1, event: 1 }, { unique: true });

export const EventBookmark =
  mongoose.models.EventBookmark || mongoose.model('EventBookmark', eventBookmarkSchema);

export default EventBookmark;
