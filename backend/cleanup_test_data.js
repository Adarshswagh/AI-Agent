const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function cleanTestData() {
  console.log('--- Cleaning up Test Visitors & Telemetry ---');

  // Find all test visitors
  const testVisitors = await prisma.visitor.findMany({
    where: {
      OR: [
        { anonymousId: { startsWith: 'vis_test' } },
        { anonymousId: { startsWith: 'vis_real' } },
        { anonymousId: 'vis_test_1' },
        { anonymousId: 'vis_test_3fqtlx' }
      ]
    }
  });

  console.log(`Found ${testVisitors.length} test visitors:`, testVisitors.map(v => v.anonymousId));

  const visitorIds = testVisitors.map(v => v.id);
  const anonIds = testVisitors.map(v => v.anonymousId);

  // 1. Delete PageViews associated with these visitors
  const delPageViews = await prisma.pageView.deleteMany({
    where: {
      OR: [
        { visitorId: { in: visitorIds } },
        { visitorId: { in: anonIds } }
      ]
    }
  });
  console.log(`Deleted ${delPageViews.count} PageViews`);

  // 2. Delete TrackingEvents associated with these visitors
  const delEvents = await prisma.trackingEvent.deleteMany({
    where: {
      OR: [
        { visitorId: { in: visitorIds } },
        { visitorId: { in: anonIds } }
      ]
    }
  });
  console.log(`Deleted ${delEvents.count} TrackingEvents`);

  // 3. Delete Sessions associated with these visitors
  const delSessions = await prisma.session.deleteMany({
    where: {
      visitorId: { in: visitorIds }
    }
  });
  console.log(`Deleted ${delSessions.count} Sessions`);

  // 4. Delete the Visitors themselves
  const delVisitors = await prisma.visitor.deleteMany({
    where: {
      id: { in: visitorIds }
    }
  });
  console.log(`Deleted ${delVisitors.count} Visitors`);

  // Verify remaining visitors
  const remaining = await prisma.visitor.findMany();
  console.log('\nRemaining Visitors in Database:', remaining.length);
  remaining.forEach(r => console.log(`- ${r.anonymousId} (Site: ${r.websiteId})`));

  await prisma.$disconnect();
  console.log('\n✅ Test users successfully deleted from database!');
  process.exit(0);
}

cleanTestData().catch(err => {
  console.error('Error during cleanup:', err);
  process.exit(1);
});

