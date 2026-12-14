import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event ID is required'],
      index: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking ID is required'],
    },
    rating: {
      type: Number,
      required: [true, 'Star rating is required'],
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5'],
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be a whole integer between 1 and 5',
      },
    },
    connectionHelpfulness: {
      type: Number,
      min: [1, 'Helpfulness rating must be at least 1'],
      max: [5, 'Helpfulness rating cannot exceed 5'],
      validate: {
        validator: (val) => val === null || val === undefined || Number.isInteger(val),
        message: 'Connection helpfulness must be a whole integer between 1 and 5',
      },
      default: null,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, 'Feedback comment cannot exceed 1000 characters'],
      default: '',
    },
    improvementSuggestion: {
      type: String,
      trim: true,
      maxlength: [1000, 'Improvement suggestion cannot exceed 1000 characters'],
      default: '',
    },
    submittedAt: {
      type: Date,
      default: Date.now,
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
    toObject: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

feedbackSchema.index(
  { user: 1, event: 1 },
  { name: 'uniq_feedback_user_event', unique: true }
);
feedbackSchema.index({ event: 1, submittedAt: -1 });

export const Feedback = mongoose.model('Feedback', feedbackSchema);
export default Feedback;
