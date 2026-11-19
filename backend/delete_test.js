const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('--- Scanning & Deleting All Test Data ---');

  // 1. Delete all TrackingEvents matching 'test%' or 'real%' or 'VERIFICATION'
  const events = await prisma.trackingEvent.deleteMany({
    where: {
      OR: [
        { visitorId: { contains: 'test', mode: 'insensitive' } },
        { visitorId: { contains: 'real', mode: 'insensitive' } },
        { sessionId: { contains: 'test', mode: 'insensitive' } },
        { sessionId: { contains: 'real', mode: 'insensitive' } },
        { eventId: { contains: 'test', mode: 'insensitive' } },
        { eventId: { contains: 'demo', mode: 'insensitive' } },
        { eventId: { contains: 'user', mode: 'insensitive' } },
        { eventCategory: 'VERIFICATION' }
      ]
    }
  });
  console.log('Deleted TrackingEvents:', events.count);

  // 2. Delete all PageViews matching 'test%' or 'real%'
  const pvs = await prisma.pageView.deleteMany({
    where: {
      OR: [
        { visitorId: { contains: 'test', mode: 'insensitive' } },
        { visitorId: { contains: 'real', mode: 'insensitive' } },
        { sessionId: { contains: 'test', mode: 'insensitive' } },
        { sessionId: { contains: 'real', mode: 'insensitive' } }
      ]
    }
  });
  console.log('Deleted PageViews:', pvs.count);

  // 3. Delete Sessions matching 'test%' or 'real%' or 'user%'
  const sessions = await prisma.session.deleteMany({
    where: {
      OR: [
        { sessionId: { contains: 'test', mode: 'insensitive' } },
        { sessionId: { contains: 'real', mode: 'insensitive' } },
        { sessionId: { contains: 'user', mode: 'insensitive' } }
      ]
    }
  });
  console.log('Deleted Sessions:', sessions.count);

  // 4. Delete Visitors matching 'test%' or 'real%' or 'user%'
  const visitors = await prisma.visitor.deleteMany({
    where: {
      OR: [
        { anonymousId: { contains: 'test', mode: 'insensitive' } },
        { anonymousId: { contains: 'real', mode: 'insensitive' } },
        { anonymousId: { contains: 'user', mode: 'insensitive' } }
      ]
    }
  });
  console.log('Deleted Visitors:', visitors.count);

  // Also check if any orphan visitors or events exist
  const allVisitors = await prisma.visitor.findMany({ select: { id: true, anonymousId: true } });
  console.log('\nAll Remaining Visitors in Database:', allVisitors.length);
  allVisitors.forEach(v => console.log(`- ${v.anonymousId} (${v.id})`));

  const allEvents = await prisma.trackingEvent.count();
  const allSessions = await prisma.session.count();
  const allPageViews = await prisma.pageView.count();

  console.log('All Remaining Events:', allEvents);
  console.log('All Remaining Sessions:', allSessions);
  console.log('All Remaining PageViews:', allPageViews);

  await prisma.$disconnect();
  console.log('\n✅ All test users & test telemetry completely wiped out!');
  process.exit(0);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});

