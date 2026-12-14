import crypto from 'node:crypto';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User } from '../models/user.model.js';
import { Event } from '../models/event.model.js';
import { Booking } from '../models/booking.model.js';
import { PaymentTransaction } from '../models/payment-transaction.model.js';
import { Conversation } from '../models/conversation.model.js';
import { Message } from '../models/message.model.js';
import { Block } from '../models/block.model.js';
import { Match } from '../models/match.model.js';
import { MixerTag } from '../models/mixer-tag.model.js';
import { OrganizerApplication } from '../models/organizer-application.model.js';
import { Report } from '../models/report.model.js';
import { Notification } from '../models/notification.model.js';
import { ModerationLog } from '../models/moderation-log.model.js';
import { Feedback } from '../models/feedback.model.js';
import { CallbackRequest } from '../models/callback-request.model.js';

const MODELS = [
  { name: 'User', model: User },
  { name: 'Event', model: Event },
  { name: 'Booking', model: Booking },
  { name: 'PaymentTransaction', model: PaymentTransaction },
  { name: 'Conversation', model: Conversation },
  { name: 'Message', model: Message },
  { name: 'Block', model: Block },
  { name: 'Match', model: Match },
  { name: 'MixerTag', model: MixerTag },
  { name: 'OrganizerApplication', model: OrganizerApplication },
  { name: 'Report', model: Report },
  { name: 'Notification', model: Notification },
  { name: 'ModerationLog', model: ModerationLog },
  { name: 'Feedback', model: Feedback },
  { name: 'CallbackRequest', model: CallbackRequest },
];

/**
 * Safely migrates Booking.checkInCode to a unique index (`uniq_booking_checkInCode`):
 * 1. Inspects existing Booking indexes before altering anything.
 * 2. Backfills missing/empty checkInCode values.
 * 3. Deduplicates any legacy colliding checkInCode values (keeping the oldest booking intact).
 * 4. Creates `uniq_booking_checkInCode` ({ checkInCode: 1 }, { unique: true }).
 * 5. Drops legacy non-unique `checkInCode_1` index if present.
 */
export async function hardenBookingCheckInCodeIndex() {
  const existingIndexes = await Booking.collection.indexes();
  const hasUniqueNamedIndex = existingIndexes.some(
    (idx) => idx.name === 'uniq_booking_checkInCode' && idx.unique === true
  );
  const legacyNonUniqueIndex = existingIndexes.find(
    (idx) => idx.name === 'checkInCode_1' && !idx.unique
  );

  // 1. Backfill missing/null/empty checkInCodes
  const missingCodes = await Booking.find({
    $or: [
      { checkInCode: { $exists: false } },
      { checkInCode: null },
      { checkInCode: '' },
    ],
  })
    .select('_id')
    .lean();

  for (const doc of missingCodes) {
    const newCode = crypto.randomBytes(8).toString('hex').toUpperCase();
    await Booking.updateOne({ _id: doc._id }, { $set: { checkInCode: newCode } });
  }

  // 2. Deduplicate colliding checkInCodes before unique index build
  const duplicates = await Booking.aggregate([
    { $group: { _id: '$checkInCode', ids: { $push: '$_id' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  let deduplicatedCount = 0;
  for (const group of duplicates) {
    const [, ...duplicateIds] = group.ids;
    for (const dupId of duplicateIds) {
      const rotatedCode = crypto.randomBytes(8).toString('hex').toUpperCase();
      await Booking.updateOne({ _id: dupId }, { $set: { checkInCode: rotatedCode } });
      deduplicatedCount += 1;
    }
  }

  // 3. Ensure unique index exists using distinct name to avoid IndexOptionsConflict with legacy checkInCode_1
  if (!hasUniqueNamedIndex) {
    await Booking.collection.createIndex(
      { checkInCode: 1 },
      { name: 'uniq_booking_checkInCode', unique: true }
    );
  }

  // 4. Remove redundant non-unique checkInCode_1 only after unique index is active
  if (legacyNonUniqueIndex) {
    await Booking.collection.dropIndex('checkInCode_1');
  }

  return {
    inspectedIndexes: existingIndexes.map((idx) => idx.name),
    backfilledCount: missingCodes.length,
    deduplicatedCount,
    createdUniqueIndex: !hasUniqueNamedIndex,
    droppedLegacyIndex: Boolean(legacyNonUniqueIndex),
  };
}

/**
 * Controlled index migration script.
 * Uses createIndexes() to add missing schema indexes without destructively dropping existing production indexes.
 */
export async function createProductionIndexes() {
  console.log('[IndexMigration] Starting controlled production index creation...');

  const results = [];
  try {
    console.log('[IndexMigration] Inspecting & hardening Booking.checkInCode unique index...');
    const qrMigration = await hardenBookingCheckInCodeIndex();
    console.log('[IndexMigration] ✓ Booking QR index migration:', JSON.stringify(qrMigration));
  } catch (err) {
    console.error('[IndexMigration] ✗ Failed to harden Booking.checkInCode index:', err.message);
    results.push({ name: 'Booking:checkInCode', success: false, error: err.message });
  }

  for (const { name, model } of MODELS) {
    try {
      console.log(`[IndexMigration] Ensuring indexes for ${name}...`);
      await model.createIndexes();
      const existingIndexes = await model.collection.indexes();
      const indexNames = existingIndexes.map((idx) => idx.name).join(', ');
      console.log(`[IndexMigration] ✓ ${name} indexes verified: [${indexNames}]`);
      results.push({ name, success: true, count: existingIndexes.length });
    } catch (err) {
      console.error(`[IndexMigration] ✗ Failed to ensure indexes for ${name}:`, err.message);
      results.push({ name, success: false, error: err.message });
    }
  }

  return results;
}

// Allow standalone execution via CLI (node src/scripts/create-indexes.js)
if (process.argv[1]?.endsWith('create-indexes.js')) {
  try {
    await connectDatabase();
    const results = await createProductionIndexes();
    const hasFailures = results.some((r) => !r.success);

    await disconnectDatabase();
    if (hasFailures) {
      console.error('[IndexMigration] Migration completed with errors.');
      process.exit(1);
    } else {
      console.log('[IndexMigration] All schema indexes successfully ensured.');
      process.exit(0);
    }
  } catch (err) {
    console.error('[IndexMigration] Fatal index migration error:', err);
    process.exit(1);
  }
}
