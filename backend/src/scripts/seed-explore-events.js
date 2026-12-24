import { fileURLToPath } from 'url';
import path from 'path';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User } from '../models/user.model.js';
import { Event } from '../models/event.model.js';
import { USER_ROLES } from '../constants/user.constants.js';
import { EVENT_STATUSES } from '../constants/event.constants.js';
import { MODERATION_ACTIONS } from '../constants/admin.constants.js';
import { createEventSchema } from '../validators/event.validator.js';
import { EventService } from '../services/event.service.js';
import { AdminService } from '../services/admin.service.js';

/**
 * Returns an ISO string for a future date offset by `daysFromNow` at `hour`:00 IST (+05:30).
 * @param {number} daysFromNow
 * @param {number} hour
 * @returns {string}
 */
function futureIstIso(daysFromNow, hour) {
  const now = new Date();
  const target = new Date(now.getTime() + daysFromNow * 24 * 60 * 60 * 1000);
  const year = target.getUTCFullYear();
  const month = String(target.getUTCMonth() + 1).padStart(2, '0');
  const day = String(target.getUTCDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  return `${year}-${month}-${day}T${hh}:00:00+05:30`;
}

async function ensureSeedOrganizer() {
  const email = 'aarav.host@vibemeet.in';
  let organizer = await User.findOne({ email });
  if (organizer) {
    return { organizer, created: false };
  }

  organizer = await User.create({
    fullName: 'Aarav Mehta',
    email,
    password: 'HostUser@2026',
    dateOfBirth: new Date('1993-06-18'),
    city: 'Bengaluru',
    gender: 'Male',
    connectionPreference: 'Both',
    bio: 'Community builder hosting tech mixers, board game nights, and weekend social meetups across Bengaluru and Pune.',
    interests: ['badminton', 'running', 'hiking'],
    role: USER_ROLES.ORGANIZER,
    isActive: true,
    isEmailVerified: true,
  });

  return { organizer, created: true };
}

async function findActiveAdmin() {
  const admin = await User.findOne({ role: USER_ROLES.ADMIN, isActive: true });
  if (!admin) {
    throw new Error(
      'No active admin user found in database. Run "npm run seed:admin" or create an admin user first.'
    );
  }
  return admin;
}

function buildExploreSeedCatalog() {
  return [
    {
      title: 'Bengaluru Tech & Networking Meetup',
      description:
        'Connect with engineers, product builders, and designers over casual lightning talks and structured 1-on-1 networking rounds in Indiranagar.',
      category: 'Other',
      activityType: 'Tech & Networking',
      coverImage:
        'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1000&q=80',
      location: {
        city: 'Bengaluru',
        address: '91springboard, 12th Main Rd, Indiranagar, Bengaluru',
      },
      startDateTime: futureIstIso(2, 18),
      endDateTime: futureIstIso(2, 20),
      capacity: 40,
      price: 0,
    },
    {
      title: 'Weekend Board Games Social',
      description:
        'Bring your competitive spirit or learn a new tabletop favorite! We will have Catan, Codenames, Ticket to Ride, and party games with rotating tables.',
      category: 'Other',
      activityType: 'Board Games',
      coverImage:
        'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=1000&q=80',
      location: {
        city: 'Bengaluru',
        address: 'The Boardroom Cafe, Koramangala 4th Block, Bengaluru',
      },
      startDateTime: futureIstIso(3, 16),
      endDateTime: futureIstIso(3, 19),
      capacity: 24,
      price: 0,
    },
    {
      title: 'Photography Walk & Meetup',
      description:
        'Golden-hour street and botanical photography walk through Cubbon Park. Open to mirrorless, DSLR, and smartphone photographers of all skill levels.',
      category: 'Other',
      activityType: 'Photography',
      coverImage:
        'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=1000&q=80',
      location: {
        city: 'Bengaluru',
        address: 'Cubbon Park Bandstand Entrance, Kasturba Rd, Bengaluru',
      },
      startDateTime: futureIstIso(4, 7),
      endDateTime: futureIstIso(4, 9),
      capacity: 20,
      price: 199,
    },
    {
      title: 'Startup Founders Coffee Meetup',
      description:
        'Morning roundtable over specialty pour-overs for early-stage founders, indie hackers, and operators sharing lessons on growth and product.',
      category: 'Other',
      activityType: 'Startup & Business',
      coverImage:
        'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=1000&q=80',
      location: {
        city: 'Bengaluru',
        address: 'Third Wave Coffee, Church Street, Bengaluru',
      },
      startDateTime: futureIstIso(5, 9),
      endDateTime: futureIstIso(5, 11),
      capacity: 18,
      price: 0,
    },
    {
      title: 'Badminton & Fitness Social',
      description:
        'Friendly mixed-doubles badminton rally across 4 indoor wooden courts followed by a cool-down stretch and post-match refreshments.',
      category: 'Badminton',
      activityType: 'Badminton & Fitness',
      coverImage:
        'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1000&q=80',
      location: {
        city: 'Pune',
        address: 'Solaris Sports Club, Koregaon Park, Pune',
      },
      startDateTime: futureIstIso(6, 18),
      endDateTime: futureIstIso(6, 20),
      capacity: 16,
      price: 299,
    },
    {
      title: 'Creative Art & Sketching Session',
      description:
        'Relaxed outdoor urban sketching and watercolor session. Basic sketchpads and graphite pencils provided—just bring your curiosity.',
      category: 'Other',
      activityType: 'Art & Sketching',
      coverImage:
        'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1000&q=80',
      location: {
        city: 'Bengaluru',
        address: 'Lalbagh Glass House Lawn, Mavalli, Bengaluru',
      },
      startDateTime: futureIstIso(7, 10),
      endDateTime: futureIstIso(7, 12),
      capacity: 22,
      price: 0,
    },
  ];
}

export async function seedExploreEvents() {
  await connectDatabase();

  try {
    const { organizer, created: organizerCreated } = await ensureSeedOrganizer();
    const admin = await findActiveAdmin();
    const catalog = buildExploreSeedCatalog();

    const results = [];

    for (const rawEvent of catalog) {
      const existing = await Event.findOne({
        title: rawEvent.title,
        'location.city': rawEvent.location.city,
      });

      if (existing) {
        let action = 'skipped_existing';
        if (rawEvent.coverImage && existing.coverImage !== rawEvent.coverImage) {
          existing.coverImage = rawEvent.coverImage;
          await existing.save();
          action = 'updated_cover_image';
        }
        results.push({
          action,
          id: existing._id.toString(),
          title: existing.title,
          city: existing.location?.city,
          category: existing.category,
          activityType: existing.activityType,
          coverImage: existing.coverImage,
          price: existing.price,
          status: existing.status,
          startDateTime: existing.startDateTime,
        });
        continue;
      }

      // 1. Validate using the exact application createEventSchema (as pending)
      const validated = createEventSchema.parse({
        ...rawEvent,
        status: EVENT_STATUSES.PENDING,
      });

      // 2. Create through EventService.createEvent (enforces future dates, valid city, pending status)
      const pendingEvent = await EventService.createEvent(organizer._id, validated, organizer);

      // 3. Approve & publish through AdminService.moderateEvent (enforces admin workflow + moderation log)
      const publishedEvent = await AdminService.moderateEvent(pendingEvent._id, admin._id, {
        targetStatus: EVENT_STATUSES.PUBLISHED,
        actionType: MODERATION_ACTIONS.APPROVE_EVENT,
        reason: 'Approved for Explore Events verification',
      });

      results.push({
        action: 'created_and_published',
        id: publishedEvent._id.toString(),
        title: publishedEvent.title,
        city: publishedEvent.location?.city,
        category: publishedEvent.category,
        activityType: publishedEvent.activityType,
        price: publishedEvent.price,
        status: publishedEvent.status,
        startDateTime: publishedEvent.startDateTime,
      });
    }

    return {
      organizer: {
        id: organizer._id.toString(),
        email: organizer.email,
        fullName: organizer.fullName,
        created: organizerCreated,
      },
      adminId: admin._id.toString(),
      results,
    };
  } finally {
    await disconnectDatabase();
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  seedExploreEvents()
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('[SeedExploreEvents] Failed:', err);
      process.exit(1);
    });
}
