import mongoose, { type HydratedDocument, type Types } from 'mongoose';

export interface IOrgEmailEntry {
  _id?: Types.ObjectId;
  email: string;
  normalizedEmail: string;
  addedAt: Date;
  isVerified: boolean;
  verificationToken?: string;
}

export interface IOrganization {
  name: string;
  adminId: Types.ObjectId;
  adminEmail: string;
  verificationSchema: string[];
  verificationFields: string[];
  employeeEmails: IOrgEmailEntry[];
  coAdminEmails: IOrgEmailEntry[];
  createdAt: Date;
  updatedAt?: Date;
}

export type OrganizationDocument = HydratedDocument<IOrganization>;

const emailEntrySchema = new mongoose.Schema<IOrgEmailEntry>({
  email: {
    type: String,
    required: [true, 'Email is required'],
    match: [/^\S+@\S+\.\S+$/i, 'Please use a valid email address'],
    get: (email: string) => email,
    set: (email: string) => (email && typeof email === 'string' ? email.trim() : email),
  },
  normalizedEmail: {
    type: String,
    required: true,
    select: false,
    set: (email: string) => (email ? email.toLowerCase() : ''),
  },
  addedAt: {
    type: Date,
    default: Date.now,
  },
  isVerified: {
    type: Boolean,
    default: false,
  },
  verificationToken: {
    type: String,
    select: false,
  },
});

const organizationSchema = new mongoose.Schema<IOrganization>({
  name: {
    type: String,
    required: [true, 'Organization name is required'],
    unique: true,
    trim: true,
  },
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Admin user ID is required'],
    index: true,
  },
  adminEmail: {
    type: String,
    required: [true, 'Admin email is required'],
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address.'],
  },
  verificationSchema: {
    type: [String],
    default: [],
    select: false,
  },
  verificationFields: {
    type: [String],
    default: [],
    select: false,
  },
  employeeEmails: {
    type: [emailEntrySchema],
    default: [],
    validate: [
      {
        validator: (emails: IOrgEmailEntry[]) => emails.length <= 25,
        message: 'Maximum 25 employee emails allowed per organization',
      },
      {
        validator: (emails: IOrgEmailEntry[]) => {
          const normalized = emails.map((e) => e.normalizedEmail);
          return new Set(normalized).size === normalized.length;
        },
        message: 'Duplicate email addresses are not allowed',
      },
    ],
  },
  coAdminEmails: {
    type: [emailEntrySchema],
    default: [],
    validate: [
      {
        validator: (emails: IOrgEmailEntry[]) => emails.length <= 5,
        message: 'Maximum 5 co-admin emails allowed per organization',
      },
      {
        validator: (emails: IOrgEmailEntry[]) => {
          const normalized = emails.map((e) => e.normalizedEmail);
          return new Set(normalized).size === normalized.length;
        },
        message: 'Duplicate email addresses are not allowed',
      },
    ],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

organizationSchema.index({ 'employeeEmails.email': 1 });
organizationSchema.index({ 'employeeEmails.normalizedEmail': 1 });
organizationSchema.index({ 'coAdminEmails.email': 1 });
organizationSchema.index({ 'coAdminEmails.normalizedEmail': 1 });

const processEmailArray = (
  emailArray: Array<IOrgEmailEntry & { toObject?: () => IOrgEmailEntry }> | undefined
): IOrgEmailEntry[] => {
  if (!emailArray) return [];
  return emailArray.map((email) => {
    try {
      const updated = typeof email.toObject === 'function' ? { ...email.toObject() } : { ...email };
      const originalEmail = updated.email;
      updated.normalizedEmail = originalEmail ? originalEmail.toLowerCase() : '';
      return updated;
    } catch (error) {
      console.error('Error processing email:', error);
      return email;
    }
  });
};

organizationSchema.pre('save', function (next) {
  if (this.isModified('employeeEmails')) {
    this.employeeEmails = processEmailArray(this.employeeEmails);
  }
  if (this.isModified('coAdminEmails')) {
    this.coAdminEmails = processEmailArray(this.coAdminEmails);
  }
  next();
});

const Organization = mongoose.model<IOrganization>('Organization', organizationSchema);

export default Organization;
