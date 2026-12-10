import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORD_ADMIN = 'Admin@123';
const DEMO_PASSWORD_SUPERVISOR = 'Supervisor@123';
const DEMO_PASSWORD_OFFICER = 'Officer@123';

async function hash(plain: string) {
  return bcrypt.hash(plain, 10);
}

/**
 * This script deletes every row in every table before inserting demo data.
 * That is correct for a disposable demo/staging database but catastrophic
 * if ever pointed at a real deployment, so it refuses to run against
 * NODE_ENV=production unless the operator explicitly opts in.
 */
function assertSafeToReset() {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const confirmed = process.env.SEED_CONFIRM === 'DELETE_ALL_DATA';
  if (nodeEnv === 'production' && !confirmed) {
    console.error(
      'Refusing to run: NODE_ENV=production and this script deletes ALL existing data before seeding demo records.\n' +
        'If this is intentionally a disposable demo/staging database, re-run with SEED_CONFIRM=DELETE_ALL_DATA set.',
    );
    process.exit(1);
  }
}

async function main() {
  assertSafeToReset();

  console.log('Seeding demo data (fictional names only, no real citizen data)...');

  await prisma.auditLog.deleteMany();
  await prisma.applicationHistory.deleteMany();
  await prisma.decision.deleteMany();
  await prisma.aISuggestion.deleteMany();
  await prisma.document.deleteMany();
  await prisma.application.deleteMany();
  await prisma.workflowStage.deleteMany();
  await prisma.user.deleteMany();

  const [adminHash, supervisorHash, officerHash] = await Promise.all([
    hash(DEMO_PASSWORD_ADMIN),
    hash(DEMO_PASSWORD_SUPERVISOR),
    hash(DEMO_PASSWORD_OFFICER),
  ]);

  const admin = await prisma.user.create({
    data: {
      name: 'Anita Verma',
      email: 'admin@smartseva.gov.in',
      passwordHash: adminHash,
      role: 'ADMIN',
      jurisdiction: 'Uttar Pradesh (State)',
    },
  });

  const supervisor = await prisma.user.create({
    data: {
      name: 'Rajeev Mishra',
      email: 'supervisor@smartseva.gov.in',
      passwordHash: supervisorHash,
      role: 'SUPERVISOR',
      jurisdiction: 'Lucknow Sadar Tehsil',
    },
  });

  const officerLucknow1 = await prisma.user.create({
    data: {
      name: 'Priya Singh',
      email: 'priya.singh@smartseva.gov.in',
      passwordHash: officerHash,
      role: 'OFFICER',
      jurisdiction: 'Lucknow Sadar Tehsil',
    },
  });

  const officerLucknow2 = await prisma.user.create({
    data: {
      name: 'Amit Kumar',
      email: 'amit.kumar@smartseva.gov.in',
      passwordHash: officerHash,
      role: 'OFFICER',
      jurisdiction: 'Lucknow Sadar Tehsil',
    },
  });

  const officerVaranasi = await prisma.user.create({
    data: {
      name: 'Suman Yadav',
      email: 'suman.yadav@smartseva.gov.in',
      passwordHash: officerHash,
      role: 'OFFICER',
      jurisdiction: 'Varanasi Sadar Tehsil',
    },
  });

  await prisma.workflowStage.createMany({
    data: [
      { key: 'RECEIVED', nameEn: 'Received', nameHi: 'प्राप्त', order: 1, requiredDocuments: [] },
      {
        key: 'DOCUMENT_VERIFICATION',
        nameEn: 'Document Verification',
        nameHi: 'दस्तावेज़ सत्यापन',
        order: 2,
        requiredDocuments: ['AADHAAR', 'RESIDENCE_PROOF', 'INCOME_PROOF', 'AFFIDAVIT', 'PHOTO'],
      },
      { key: 'REVIEW', nameEn: 'Review', nameHi: 'समीक्षा', order: 3, requiredDocuments: [] },
      { key: 'FINAL_DECISION', nameEn: 'Final Decision', nameHi: 'अंतिम निर्णय', order: 4, requiredDocuments: [] },
    ],
  });

  const officers = [officerLucknow1, officerLucknow2, officerVaranasi];
  const jurisdictions = ['Lucknow Sadar Tehsil', 'Lucknow Sadar Tehsil', 'Varanasi Sadar Tehsil'];

  const applicants = [
    { name: 'Ramesh Chandra Gupta', father: 'Late Shyam Lal Gupta', occupation: 'Daily wage labourer', income: 72000 },
    { name: 'Sunita Devi', father: 'Mohan Lal', occupation: 'Tailor', income: 95000 },
    { name: 'Vikas Pandey', father: 'Rajendra Pandey', occupation: 'Farmer', income: 110000 },
    { name: 'Meena Kumari', father: 'Suresh Prasad', occupation: 'Domestic help', income: 60000 },
    { name: 'Arvind Yadav', father: 'Ram Bahadur Yadav', occupation: 'Auto rickshaw driver', income: 130000 },
    { name: 'Kavita Sharma', father: 'Dinesh Sharma', occupation: 'Primary school teacher (contract)', income: 180000 },
    { name: 'Deepak Maurya', father: 'Harishankar Maurya', occupation: 'Farmer', income: 85000 },
    { name: 'Rekha Singh', father: 'Vijay Singh', occupation: 'Unemployed', income: 0 },
    { name: 'Santosh Kumar Verma', father: 'Om Prakash Verma', occupation: 'Shop assistant', income: 102000 },
    { name: 'Pooja Rawat', father: 'Mahesh Rawat', occupation: 'Self-employed (tea stall)', income: 140000 },
    { name: 'Irfan Ali', father: 'Sabir Ali', occupation: 'Mason', income: 115000 },
    { name: 'Geeta Devi', father: 'Late Ram Swaroop', occupation: 'Widow pension holder', income: 48000 },
    { name: 'Manoj Tiwari', father: 'Krishna Tiwari', occupation: 'Private clerk', income: 165000 },
    { name: 'Shalini Mishra', father: 'Anil Mishra', occupation: 'Student / part-time tutor', income: 36000 },
    { name: 'Brijesh Kumar', father: 'Chhotu Lal', occupation: 'Farmer', income: 920000 },
    { name: 'Nisha Kashyap', father: 'Ramesh Kashyap', occupation: 'Beautician', income: 88000 },
    { name: 'Tarun Chaudhary', father: 'Satyendra Chaudhary', occupation: 'Unemployed', income: 54000 },
  ];

  const purposes = ['SCHOLARSHIP', 'GOVERNMENT_SCHEME', 'EMPLOYMENT', 'COLLEGE_ADMISSION', 'COURT_PROCEEDING', 'OTHER'] as const;
  const priorities = ['LOW', 'NORMAL', 'HIGH'] as const;

  // A realistic spread across every stage/status/priority combination the
  // dashboard and workflow engine need to demonstrate.
  const plan: Array<{ stage: 'RECEIVED' | 'DOCUMENT_VERIFICATION' | 'REVIEW' | 'FINAL_DECISION'; status: 'PENDING' | 'RETURNED' | 'APPROVED' | 'REJECTED'; docsVerified: boolean }> = [
    { stage: 'RECEIVED', status: 'PENDING', docsVerified: false },
    { stage: 'RECEIVED', status: 'PENDING', docsVerified: false },
    { stage: 'DOCUMENT_VERIFICATION', status: 'PENDING', docsVerified: false },
    { stage: 'DOCUMENT_VERIFICATION', status: 'PENDING', docsVerified: false },
    { stage: 'DOCUMENT_VERIFICATION', status: 'RETURNED', docsVerified: false },
    { stage: 'DOCUMENT_VERIFICATION', status: 'RETURNED', docsVerified: false },
    { stage: 'REVIEW', status: 'PENDING', docsVerified: true },
    { stage: 'REVIEW', status: 'PENDING', docsVerified: true },
    { stage: 'REVIEW', status: 'PENDING', docsVerified: true },
    { stage: 'FINAL_DECISION', status: 'PENDING', docsVerified: true },
    { stage: 'FINAL_DECISION', status: 'PENDING', docsVerified: true },
    { stage: 'FINAL_DECISION', status: 'APPROVED', docsVerified: true },
    { stage: 'FINAL_DECISION', status: 'APPROVED', docsVerified: true },
    { stage: 'FINAL_DECISION', status: 'APPROVED', docsVerified: true },
    { stage: 'FINAL_DECISION', status: 'REJECTED', docsVerified: true },
    { stage: 'FINAL_DECISION', status: 'REJECTED', docsVerified: true },
    { stage: 'DOCUMENT_VERIFICATION', status: 'PENDING', docsVerified: false },
  ];

  const docTypes = ['AADHAAR', 'RESIDENCE_PROOF', 'INCOME_PROOF', 'AFFIDAVIT', 'PHOTO'] as const;

  for (let i = 0; i < applicants.length; i++) {
    const applicant = applicants[i];
    const plan_i = plan[i];
    const officer = officers[i % officers.length];
    const jurisdiction = jurisdictions[i % jurisdictions.length];
    const priority = priorities[i % priorities.length];
    const purpose = purposes[i % purposes.length];
    const submittedDaysAgo = 2 + i * 2;

    const application = await prisma.application.create({
      data: {
        applicationNumber: `INC-UP-2026-${String(100000 + i).padStart(6, '0')}`,
        applicantName: applicant.name,
        fatherOrHusbandName: applicant.father,
        phone: `98${String(10000000 + i * 137).padStart(8, '0')}`,
        address: `${10 + i} Civil Lines, ${jurisdiction.split(' ')[0]}, Uttar Pradesh`,
        jurisdiction,
        purpose,
        occupation: applicant.occupation,
        declaredAnnualIncome: applicant.income,
        familyMemberCount: 2 + (i % 5),
        priority,
        stage: plan_i.stage,
        status: plan_i.status,
        returnReason: plan_i.status === 'RETURNED' ? 'Income proof document is illegible. Please re-upload a clear scanned copy.' : null,
        rejectReason: plan_i.status === 'REJECTED' ? 'Declared income could not be reconciled with submitted income proof.' : null,
        submittedAt: new Date(Date.now() - submittedDaysAgo * 24 * 60 * 60 * 1000),
        decidedAt: plan_i.status === 'APPROVED' || plan_i.status === 'REJECTED' ? new Date() : null,
        createdById: supervisor.id,
        assignedOfficerId: officer.id,
      },
    });

    await prisma.applicationHistory.create({
      data: {
        applicationId: application.id,
        userId: supervisor.id,
        action: 'APPLICATION_CREATED',
        newValue: application.applicationNumber,
        createdAt: application.submittedAt,
      },
    });
    await prisma.applicationHistory.create({
      data: {
        applicationId: application.id,
        userId: supervisor.id,
        action: 'OFFICER_ASSIGNED',
        newValue: officer.id,
        createdAt: application.submittedAt,
      },
    });
    await prisma.auditLog.create({
      data: {
        userId: supervisor.id,
        action: 'APPLICATION_CREATED',
        entityType: 'Application',
        entityId: application.id,
        applicationId: application.id,
        newValue: application.applicationNumber,
        createdAt: application.submittedAt,
      },
    });

    if (plan_i.stage !== 'RECEIVED') {
      const docsToCreate = plan_i.status === 'RETURNED' ? docTypes.slice(0, 3) : docTypes;
      for (const type of docsToCreate) {
        const isReturned = plan_i.status === 'RETURNED';
        const status = plan_i.docsVerified ? 'VERIFIED' : isReturned && type === 'INCOME_PROOF' ? 'REJECTED' : 'PENDING';
        const doc = await prisma.document.create({
          data: {
            applicationId: application.id,
            type,
            fileName: `${type.toLowerCase()}_${application.applicationNumber}.pdf`,
            status,
            remarks: status === 'REJECTED' ? 'Document is illegible, please re-upload.' : null,
            verifiedById: status === 'VERIFIED' || status === 'REJECTED' ? officer.id : null,
            verifiedAt: status === 'VERIFIED' || status === 'REJECTED' ? new Date() : null,
          },
        });
        await prisma.applicationHistory.create({
          data: {
            applicationId: application.id,
            userId: officer.id,
            action: doc.status === 'REJECTED' ? 'DOCUMENT_REJECTED' : doc.status === 'VERIFIED' ? 'DOCUMENT_VERIFIED' : 'DOCUMENT_ADDED',
            newValue: `${type}: ${doc.fileName}`,
          },
        });
      }
    }

    if (plan_i.stage !== 'RECEIVED') {
      await prisma.applicationHistory.create({
        data: {
          applicationId: application.id,
          userId: officer.id,
          action: 'STAGE_CHANGED',
          previousValue: 'RECEIVED',
          newValue: 'DOCUMENT_VERIFICATION',
        },
      });
    }
    if (plan_i.stage === 'REVIEW' || plan_i.stage === 'FINAL_DECISION') {
      await prisma.applicationHistory.create({
        data: {
          applicationId: application.id,
          userId: officer.id,
          action: 'STAGE_CHANGED',
          previousValue: 'DOCUMENT_VERIFICATION',
          newValue: 'REVIEW',
        },
      });
    }
    if (plan_i.stage === 'FINAL_DECISION') {
      await prisma.applicationHistory.create({
        data: {
          applicationId: application.id,
          userId: officer.id,
          action: 'STAGE_CHANGED',
          previousValue: 'REVIEW',
          newValue: 'FINAL_DECISION',
        },
      });
    }
    if (plan_i.status === 'RETURNED') {
      await prisma.applicationHistory.create({
        data: {
          applicationId: application.id,
          userId: officer.id,
          action: 'APPLICATION_RETURNED',
          reason: application.returnReason,
        },
      });
    }
    if (plan_i.status === 'APPROVED' || plan_i.status === 'REJECTED') {
      await prisma.decision.create({
        data: {
          applicationId: application.id,
          decidedById: officer.id,
          outcome: plan_i.status,
          reason: plan_i.status === 'REJECTED' ? application.rejectReason : 'All documents verified and consistent.',
        },
      });
      await prisma.applicationHistory.create({
        data: {
          applicationId: application.id,
          userId: officer.id,
          action: plan_i.status === 'APPROVED' ? 'APPLICATION_APPROVED' : 'APPLICATION_REJECTED',
          reason: plan_i.status === 'REJECTED' ? application.rejectReason : undefined,
        },
      });
    }

    // Sample AI suggestions (mock provider, clearly labelled) on a subset of applications.
    if (i % 3 === 0) {
      await prisma.aISuggestion.create({
        data: {
          applicationId: application.id,
          requestedById: officer.id,
          type: 'SUMMARY',
          isMock: true,
          content: {
            summary: `${applicant.name} has applied for an income certificate for ${purpose}. Declared annual income Rs. ${applicant.income}.`,
            keyFacts: [`Applicant: ${applicant.name}`, `Declared income: Rs. ${applicant.income}`],
            disclaimer: '[DEMO MODE - simulated suggestion] Generated by the mock AI provider for demonstration.',
          },
        },
      });
    }
  }

  console.log('Seed complete.');
  console.log('');
  console.log('Demo credentials:');
  console.log(`  Admin:      admin@smartseva.gov.in / ${DEMO_PASSWORD_ADMIN}`);
  console.log(`  Supervisor: supervisor@smartseva.gov.in / ${DEMO_PASSWORD_SUPERVISOR}`);
  console.log(`  Officer:    priya.singh@smartseva.gov.in / ${DEMO_PASSWORD_OFFICER}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
