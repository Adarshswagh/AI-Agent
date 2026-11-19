import { PrismaClient, FieldType } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_INDUSTRIES = [
  {
    name: 'E-commerce',
    slug: 'ecommerce',
    description: 'Online retail, direct-to-consumer, digital storefronts, and marketplaces',
    icon: 'ShoppingCart',
    categories: ['Fashion & Apparel', 'Electronics', 'Home & Living', 'Beauty & Personal Care', 'Groceries & Gourmet'],
    fields: [
      { key: 'product_name', label: 'Product Name', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'sku', label: 'SKU / Product Code', type: FieldType.TEXT, required: false, order: 2 },
      { key: 'price', label: 'Price', type: FieldType.CURRENCY, required: true, order: 3 },
      { key: 'stock_status', label: 'Stock Status', type: FieldType.SELECT, required: true, order: 4, options: [{ label: 'In Stock', value: 'in_stock' }, { label: 'Out of Stock', value: 'out_of_stock' }, { label: 'Pre-order', value: 'pre_order' }] },
      { key: 'brand', label: 'Brand', type: FieldType.TEXT, required: false, order: 5 },
      { key: 'product_category', label: 'Category', type: FieldType.TEXT, required: false, order: 6 },
    ],
  },
  {
    name: 'Real Estate',
    slug: 'real-estate',
    description: 'Residential, commercial, property management, and brokerage',
    icon: 'Building2',
    categories: ['Residential Sales', 'Commercial Leasing', 'Property Management', 'Vacation Rentals'],
    fields: [
      { key: 'property_type', label: 'Property Type', type: FieldType.SELECT, required: true, order: 1, options: [{ label: 'Apartment', value: 'apartment' }, { label: 'Villa', value: 'villa' }, { label: 'Office', value: 'office' }, { label: 'Land', value: 'land' }] },
      { key: 'location', label: 'Location / City', type: FieldType.TEXT, required: true, order: 2 },
      { key: 'price', label: 'Listing Price', type: FieldType.CURRENCY, required: true, order: 3 },
      { key: 'bedrooms', label: 'Bedrooms', type: FieldType.NUMBER, required: false, order: 4 },
      { key: 'bathrooms', label: 'Bathrooms', type: FieldType.NUMBER, required: false, order: 5 },
      { key: 'carpet_area', label: 'Area (sq.ft)', type: FieldType.NUMBER, required: false, order: 6 },
    ],
  },
  {
    name: 'Healthcare',
    slug: 'healthcare',
    description: 'Clinics, hospitals, medical practices, diagnostic centers, and wellness',
    icon: 'Stethoscope',
    categories: ['General Medicine', 'Dental Care', 'Mental Health', 'Specialty Surgery', 'Diagnostics'],
    fields: [
      { key: 'service_name', label: 'Service / Treatment', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'specialization', label: 'Medical Specialization', type: FieldType.TEXT, required: true, order: 2 },
      { key: 'doctor_name', label: 'Primary Practitioner', type: FieldType.TEXT, required: false, order: 3 },
      { key: 'consultation_type', label: 'Consultation Type', type: FieldType.SELECT, required: true, order: 4, options: [{ label: 'In-Clinic', value: 'in_clinic' }, { label: 'Telehealth / Online', value: 'telehealth' }, { label: 'Both', value: 'both' }] },
      { key: 'appointment_booking_url', label: 'Booking URL', type: FieldType.URL, required: false, order: 5 },
    ],
  },
  {
    name: 'SaaS & Software',
    slug: 'saas-software',
    description: 'Cloud software, developer tools, B2B enterprise software, and mobile apps',
    icon: 'Code2',
    categories: ['Developer Tools', 'CRM & Sales', 'Productivity', 'Security', 'Fintech SaaS'],
    fields: [
      { key: 'product_name', label: 'Software Product Name', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'pricing_tier', label: 'Subscription Tier', type: FieldType.TEXT, required: false, order: 2 },
      { key: 'pricing_model', label: 'Pricing Model', type: FieldType.SELECT, required: true, order: 3, options: [{ label: 'Freemium', value: 'freemium' }, { label: 'Monthly/Annual SaaS', value: 'subscription' }, { label: 'Usage-Based', value: 'usage_based' }, { label: 'Enterprise Quote', value: 'enterprise' }] },
      { key: 'free_trial_available', label: 'Free Trial Available', type: FieldType.BOOLEAN, required: false, order: 4 },
      { key: 'api_documentation_url', label: 'API Docs URL', type: FieldType.URL, required: false, order: 5 },
    ],
  },
  {
    name: 'Solar & Renewable Energy',
    slug: 'solar-renewable-energy',
    description: 'Solar panel installation, renewable energy solutions, storage, and clean tech',
    icon: 'SunMedium',
    categories: ['Residential Solar', 'Commercial Solar', 'Battery Storage', 'Maintenance & Audits'],
    fields: [
      { key: 'system_capacity', label: 'System Capacity (kW)', type: FieldType.NUMBER, required: false, order: 1 },
      { key: 'installation_type', label: 'Installation Type', type: FieldType.SELECT, required: true, order: 2, options: [{ label: 'Rooftop Residential', value: 'rooftop_res' }, { label: 'Commercial Rooftop', value: 'rooftop_com' }, { label: 'Ground Mount', value: 'ground_mount' }] },
      { key: 'service_coverage_area', label: 'Service Region / States', type: FieldType.TEXT, required: true, order: 3 },
      { key: 'warranty_years', label: 'Warranty (Years)', type: FieldType.NUMBER, required: false, order: 4 },
    ],
  },
  {
    name: 'Education',
    slug: 'education',
    description: 'Schools, universities, e-learning platforms, tutoring, and bootcamps',
    icon: 'GraduationCap',
    categories: ['K-12 Education', 'Higher Education', 'EdTech & Online Courses', 'Vocational Training'],
    fields: [
      { key: 'course_name', label: 'Course / Program Name', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'delivery_mode', label: 'Delivery Mode', type: FieldType.SELECT, required: true, order: 2, options: [{ label: 'Self-Paced Online', value: 'online' }, { label: 'Live Virtual', value: 'live' }, { label: 'In-Person', value: 'in_person' }] },
      { key: 'duration', label: 'Duration / Weeks', type: FieldType.TEXT, required: false, order: 3 },
      { key: 'certification_offered', label: 'Certificate Offered', type: FieldType.BOOLEAN, required: false, order: 4 },
    ],
  },
  {
    name: 'Finance & Accounting',
    slug: 'finance-accounting',
    description: 'Financial advisory, CPA & accounting, wealth management, and insurance',
    icon: 'BadgePercent',
    categories: ['Tax & Accounting', 'Wealth Management', 'Corporate Lending', 'Insurance Services'],
    fields: [
      { key: 'service_name', label: 'Financial Service', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'client_type', label: 'Target Client', type: FieldType.SELECT, required: true, order: 2, options: [{ label: 'Individual', value: 'individual' }, { label: 'Small Business', value: 'smb' }, { label: 'Enterprise', value: 'enterprise' }] },
      { key: 'compliance_license', label: 'Registration / License ID', type: FieldType.TEXT, required: false, order: 3 },
    ],
  },
  {
    name: 'Hospitality & Restaurant',
    slug: 'hospitality-restaurant',
    description: 'Dining, food service, catering, hotels, and event venues',
    icon: 'UtensilsCrossed',
    categories: ['Fine Dining', 'Quick Service Restaurant', 'Cafes & Bakeries', 'Catering & Events'],
    fields: [
      { key: 'cuisine_type', label: 'Cuisine / Speciality', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'online_ordering_url', label: 'Ordering / Menu URL', type: FieldType.URL, required: false, order: 2 },
      { key: 'dine_in_available', label: 'Dine-In Available', type: FieldType.BOOLEAN, required: false, order: 3 },
      { key: 'reservation_required', label: 'Reservation Required', type: FieldType.BOOLEAN, required: false, order: 4 },
    ],
  },
  {
    name: 'Travel & Tourism',
    slug: 'travel-tourism',
    description: 'Tour operators, travel agencies, hospitality resorts, and adventure travel',
    icon: 'Plane',
    categories: ['Adventure Travel', 'Guided City Tours', 'Luxury Resorts', 'Flight & Hotel Packages'],
    fields: [
      { key: 'destination', label: 'Primary Destination', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'package_duration_days', label: 'Duration (Days)', type: FieldType.NUMBER, required: false, order: 2 },
      { key: 'starting_price', label: 'Starting Price', type: FieldType.CURRENCY, required: false, order: 3 },
    ],
  },
  {
    name: 'Professional Services',
    slug: 'professional-services',
    description: 'Legal, consulting, marketing agencies, architecture, and design firms',
    icon: 'Briefcase',
    categories: ['Legal Counsel', 'Management Consulting', 'Digital Marketing & SEO', 'Architecture & Engineering'],
    fields: [
      { key: 'service_offering', label: 'Core Service Offering', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'engagement_model', label: 'Engagement Model', type: FieldType.SELECT, required: true, order: 2, options: [{ label: 'Retainer', value: 'retainer' }, { label: 'Fixed Project', value: 'fixed_project' }, { label: 'Hourly Rate', value: 'hourly' }] },
      { key: 'case_studies_url', label: 'Portfolio / Case Studies URL', type: FieldType.URL, required: false, order: 3 },
    ],
  },
  {
    name: 'Manufacturing',
    slug: 'manufacturing',
    description: 'Industrial manufacturing, OEM, packaging, automation, and supply chain',
    icon: 'Factory',
    categories: ['Precision Machining', 'Electronics Assembly', 'Chemical & Materials', 'Packaging & Printing'],
    fields: [
      { key: 'product_line', label: 'Primary Product Line', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'moq', label: 'Minimum Order Quantity (MOQ)', type: FieldType.TEXT, required: false, order: 2 },
      { key: 'certifications', label: 'ISO / Quality Certifications', type: FieldType.TEXT, required: false, order: 3 },
    ],
  },
  {
    name: 'Other',
    slug: 'other',
    description: 'Custom or hybrid business models',
    icon: 'Sparkles',
    categories: ['General Business', 'Community & Non-profit', 'Media & Publishing'],
    fields: [
      { key: 'business_specialty', label: 'Primary Business Specialty', type: FieldType.TEXT, required: true, order: 1 },
      { key: 'target_market', label: 'Target Market', type: FieldType.TEXT, required: false, order: 2 },
    ],
  },
];

async function seed() {
  console.log('Seeding industries and default dynamic fields...');

  for (const item of DEFAULT_INDUSTRIES) {
    const industry = await prisma.industry.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        description: item.description,
        icon: item.icon,
      },
      create: {
        name: item.name,
        slug: item.slug,
        description: item.description,
        icon: item.icon,
      },
    });

    // Seed categories
    for (const catName of item.categories) {
      const catSlug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await prisma.businessCategory.upsert({
        where: {
          industryId_slug: {
            industryId: industry.id,
            slug: catSlug,
          },
        },
        update: { name: catName },
        create: {
          industryId: industry.id,
          name: catName,
          slug: catSlug,
        },
      });
    }

    // Seed default dynamic fields
    for (const field of item.fields) {
      const existing = await prisma.dynamicFieldDefinition.findFirst({
        where: {
          industryId: industry.id,
          fieldKey: field.key,
        },
      });

      if (!existing) {
        await prisma.dynamicFieldDefinition.create({
          data: {
            industryId: industry.id,
            fieldKey: field.key,
            fieldLabel: field.label,
            fieldType: field.type,
            isRequired: field.required,
            displayOrder: field.order,
            options: field.options || null,
          },
        });
      }
    }
  }

  console.log('Database seeded successfully!');
}

seed()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

