import mongoose from 'mongoose';

const callbackRequestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      trim: true,
      lowercase: true,
      maxlength: [150, 'Email cannot exceed 150 characters'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      maxlength: [25, 'Phone number cannot exceed 25 characters'],
    },
    preferredTime: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'anytime'],
      default: 'anytime',
    },
    topic: {
      type: String,
      enum: ['', 'Booking', 'Payment', 'Account / Login', 'QR / Mixer'],
      default: '',
      trim: true,
    },
    message: {
      type: String,
      required: [true, 'Brief inquiry message is required'],
      trim: true,
      maxlength: [500, 'Message cannot exceed 500 characters'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    ipAddress: {
      type: String,
      default: null,
      select: false,
    },
    status: {
      type: String,
      enum: ['pending', 'contacted', 'resolved'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.ipAddress;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        delete ret.ipAddress;
        delete ret.__v;
        return ret;
      },
    },
  }
);

callbackRequestSchema.index({ email: 1, createdAt: -1 });
callbackRequestSchema.index({ phone: 1, createdAt: -1 });

export const CallbackRequest = mongoose.model('CallbackRequest', callbackRequestSchema);
export default CallbackRequest;
