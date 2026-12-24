import mongoose from 'mongoose';
import { EVENT_CATEGORIES } from '../constants/event.constants.js';

const waitlistSubscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      index: true,
    },
    categories: {
      type: [String],
      default: [],
      validate: {
        validator(arr) {
          if (!Array.isArray(arr) || arr.length > 10) return false;
          return arr.every((cat) => EVENT_CATEGORIES.includes(cat));
        },
        message: 'Waitlist categories must be supported event categories.',
      },
    },
    consentGiven: {
      type: Boolean,
      required: true,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastNotifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

waitlistSubscriptionSchema.index({ user: 1, city: 1 }, { unique: true });

export const WaitlistSubscription =
  mongoose.models.WaitlistSubscription ||
  mongoose.model('WaitlistSubscription', waitlistSubscriptionSchema);

export default WaitlistSubscription;
