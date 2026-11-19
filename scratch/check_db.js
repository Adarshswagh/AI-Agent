const { PrismaClient } = require('./backend/node_modules/@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const visitors = await prisma.visitor.findMany({
    include: { website: true, events: true, sessions: true }
  });
  console.log('=== VISITORS (' + visitors.length + ') ===');
  visitors.forEach(v => {
    console.log(`- ID: ${v.id} | Anon: ${v.anonymousId} | Site: ${v.website?.domain} | SiteId: ${v.websiteId} | Sessions: ${v.sessions.length} | Events: ${v.events.length} | Last: ${v.lastSeenAt.toISOString()}`);
  });

  const events = await prisma.trackingEvent.findMany({
    take: 15,
    orderBy: { createdAt: 'desc' },
    include: { website: true }
  });
  console.log('\n=== LATEST TRACKING EVENTS (' + events.length + ') ===');
  events.forEach(e => {
    console.log(`- ${e.eventName} | Site: ${e.website?.domain} (${e.websiteId}) | VisitorId: ${e.visitorId} | URL: ${e.pageUrl} | Time: ${e.timestamp.toISOString()}`);
  });

  const websites = await prisma.website.findMany();
  console.log('\n=== WEBSITES ===');
  websites.forEach(w => {
    console.log(`- ${w.name} | ${w.domain} | ID: ${w.id} | trackingSiteId: ${w.trackingSiteId} | org: ${w.organizationId}`);
  });

  await prisma.$disconnect();
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

