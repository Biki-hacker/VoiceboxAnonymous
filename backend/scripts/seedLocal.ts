import path from 'node:path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config({
  path: process.env.DOTENV_CONFIG_PATH || path.resolve(__dirname, '../.env.parity'),
});

import User from '../models/User';
import Organization from '../models/Organization';
import Post from '../models/Post';

function assertLocalMongoUri(uri: string | undefined): asserts uri is string {
  if (!uri) {
    throw new Error('MONGO_URI is required to run local seed.');
  }
  const isLocal = /^mongodb:\/\/(localhost|127\.0\.0\.1)(:|\/)/i.test(uri);
  if (!isLocal) {
    throw new Error(`Refusing to seed non-local MONGO_URI: ${uri}`);
  }
}

async function seed(): Promise<void> {
  const mongoUri = process.env.MONGO_URI;
  assertLocalMongoUri(mongoUri);

  await mongoose.connect(mongoUri);
  console.log('Connected to local MongoDB:', mongoUri);

  await Promise.all([User.syncIndexes(), Organization.syncIndexes(), Post.syncIndexes()]);

  const adminEmail = 'admin@voicebox.local';
  const coadminEmail = 'coadmin@voicebox.local';
  const employeeEmail = 'employee@voicebox.local';
  const defaultPassword = 'LocalParity!Password123';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      email: adminEmail,
      password: defaultPassword,
      role: 'admin',
      verified: true,
      isOAuth: false,
    });
  }

  let org = await Organization.findOne({ name: 'VoiceBox Local Parity Corp' });
  if (!org) {
    org = await Organization.create({
      name: 'VoiceBox Local Parity Corp',
      adminId: admin._id,
      adminEmail,
      verificationSchema: ['department'],
      verificationFields: ['department'],
      employeeEmails: [
        { email: employeeEmail, normalizedEmail: employeeEmail, isVerified: true, addedAt: new Date() },
      ],
      coAdminEmails: [
        { email: coadminEmail, normalizedEmail: coadminEmail, isVerified: true, addedAt: new Date() },
      ],
    });
  }

  if (!admin.organizationId) {
    admin.organizationId = org._id;
    await admin.save();
  }

  for (const empEmail of [employeeEmail, coadminEmail]) {
    const existing = await User.findOne({ email: empEmail });
    if (!existing) {
      await User.create({
        email: empEmail,
        password: defaultPassword,
        role: 'employee',
        organizationId: org._id,
        verified: true,
        isOAuth: false,
      });
    }
  }

  const employeeUser = await User.findOne({ email: employeeEmail });
  const existingPosts = await Post.countDocuments({ orgId: org._id });

  if (existingPosts === 0 && employeeUser) {
    await Post.create({
      orgId: org._id,
      postType: 'feedback',
      content: 'Seeded anonymous feedback: local parity environment verification post.',
      region: 'North America',
      department: 'Engineering',
      author: employeeUser._id,
      createdByRole: 'employee',
      isAnonymous: true,
      comments: [
        {
          text: 'Seeded moderator comment: thank you for the feedback.',
          author: admin._id,
          createdByRole: 'admin',
          isPinned: true,
        },
      ],
    });

    await Post.create({
      orgId: org._id,
      postType: 'poll',
      isPoll: true,
      pollQuestion: 'Seeded live poll: Which local parity check should run first?',
      pollOptions: [
        { text: 'Crypto round-trip tests', voteCount: 1 },
        { text: 'Auth & RBAC integration tests', voteCount: 0 },
      ],
      pollStatus: 'active',
      author: admin._id,
      createdByRole: 'admin',
      isAnonymous: false,
    });
  }

  console.log('Local parity seed complete:', {
    organizationId: org._id.toString(),
    users: [adminEmail, coadminEmail, employeeEmail],
  });

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
