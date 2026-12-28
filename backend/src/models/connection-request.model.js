import mongoose from 'mongoose';

export const CONNECTION_REQUEST_STATUSES = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
};

const connectionRequestSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event ID is required'],
      index: true,
    },
    fromUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Sender user ID is required'],
      index: true,
    },
    toUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient user ID is required'],
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(CONNECTION_REQUEST_STATUSES),
      default: CONNECTION_REQUEST_STATUSES.PENDING,
      index: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: [240, 'Connection note cannot exceed 240 characters'],
      default: '',
    },
    respondedAt: {
      type: Date,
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

connectionRequestSchema.index({ event: 1, fromUser: 1, toUser: 1 }, { unique: true });
connectionRequestSchema.index({ toUser: 1, status: 1, createdAt: -1 });

export const ConnectionRequest = mongoose.model('ConnectionRequest', connectionRequestSchema);
export default ConnectionRequest;
