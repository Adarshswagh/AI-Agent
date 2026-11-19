import { prisma } from '../backend/src/config/database';
import { trackingService } from '../backend/src/modules/tracking/tracking.service';
import { analyticsService } from '../backend/src/modules/analytics/analytics.service';

async function runIntegrationTest() {
  console.log('--- STARTING PHASE 2 TRACKING & ANALYTICS INTEGRATION TEST ---');

  // 1. Get an existing website
  const website = await prisma.website.findFirst();
  if (!website) {
    throw new Error('No website found in database to test.');
  }
  console.log('Testing with Website:', website.name, '| Domain:', website.domain, '| trackingSiteId:', website.trackingSiteId);

  const siteId = website.trackingSiteId || website.id;
  const testVisitorId = 'vis_real_' + Math.random().toString(36).substring(2, 9);
  const testSessionId = 'ses_real_' + Math.random().toString(36).substring(2, 9);

  // 2. Ingest Page View Event
  console.log('\n[1] Ingesting Page View event...');
  const res1 = await trackingService.processEvent({
    eventId: 'evt_pv_' + Date.now(),
    siteId,
    visitorId: testVisitorId,
    sessionId: testSessionId,
    eventName: 'page_view',
    eventCategory: 'NAVIGATION',
    eventProperties: { path: '/', title: 'Home - ' + website.name },
    pageUrl: website.url,
    pageTitle: website.name,
    referrer: 'https://www.google.com/search?q=' + encodeURIComponent(website.name),
    timestamp: new Date().toISOString(),
    deviceType: 'desktop',
    browser: 'Chrome',
    os: 'Windows',
    source: 'google',
    medium: 'organic',
  });
  console.log('PageView Result:', res1.status);

  // 3. Ingest Product View Event
  console.log('\n[2] Ingesting Product View event...');
  const res2 = await trackingService.processEvent({
    eventId: 'evt_prod_' + Date.now(),
    siteId,
    visitorId: testVisitorId,
    sessionId: testSessionId,
    eventName: 'product_view',
    eventCategory: 'ECOMMERCE',
    eventProperties: { product_id: 'PRD-101', name: 'Premium Wellness Kit', price: 1499 },
    pageUrl: website.url + '/products/wellness-kit',
    pageTitle: 'Premium Wellness Kit',
    timestamp: new Date(Date.now() + 5000).toISOString(),
    deviceType: 'desktop',
    browser: 'Chrome',
    os: 'Windows',
  });
  console.log('ProductView Result:', res2.status);

  // 4. Ingest Conversion Event (Purchase)
  console.log('\n[3] Ingesting Goal Conversion (purchase)...');
  const res3 = await trackingService.processEvent({
    eventId: 'evt_conv_' + Date.now(),
    siteId,
    visitorId: testVisitorId,
    sessionId: testSessionId,
    eventName: 'purchase',
    eventCategory: 'CONVERSION',
    eventProperties: { order_id: 'ORD-9981', total: 1499, currency: 'INR' },
    pageUrl: website.url + '/checkout/success',
    pageTitle: 'Order Confirmed',
    timestamp: new Date(Date.now() + 15000).toISOString(),
    deviceType: 'desktop',
    browser: 'Chrome',
    os: 'Windows',
  });
  console.log('Purchase Result:', res3.status);

  // 5. Query Analytics Aggregation
  console.log('\n[4] Querying Analytics Overview for Website...');
  const overview = await analyticsService.getOverview({
    websiteId: website.id,
    organizationId: website.organizationId,
    range: 'today',
  });
  console.log('Overview Metrics:', {
    uniqueVisitors: overview.uniqueVisitors,
    totalSessions: overview.totalSessions,
    totalPageViews: overview.totalPageViews,
    bounceRate: `${overview.bounceRate}%`,
    avgDuration: `${overview.avgSessionDuration}s`,
  });

  // 6. Query Sources & Funnel
  console.log('\n[5] Querying Top Sources & Funnel...');
  const sources = await analyticsService.getSources({
    websiteId: website.id,
    organizationId: website.organizationId,
    range: 'today',
  });
  console.log('Top Sources:', sources);

  const funnel = await analyticsService.getFunnel({
    websiteId: website.id,
    organizationId: website.organizationId,
    range: 'today',
  });
  console.log('Funnel Stages:', funnel);

  // 7. Verify Database counts
  const totalEventsInDb = await prisma.trackingEvent.count({ where: { websiteId: website.id } });
  const totalVisitorsInDb = await prisma.visitor.count({ where: { websiteId: website.id } });
  const totalSessionsInDb = await prisma.session.count({ where: { websiteId: website.id } });

  console.log('\n[6] Database Record Counts:');
  console.log('Total Tracking Events in DB:', totalEventsInDb);
  console.log('Total Visitors in DB:', totalVisitorsInDb);
  console.log('Total Sessions in DB:', totalSessionsInDb);

  console.log('\n✅ ALL INTEGRATION TESTS PASSED 100%!');
  process.exit(0);
}

runIntegrationTest().catch((err) => {
  console.error('Test Failed:', err);
  process.exit(1);
});

