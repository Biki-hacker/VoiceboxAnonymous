import mongoose, { type HydratedDocument, type Model, type Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import type { UserRole } from '../../shared/contracts';

export interface IUser {
  email: string;
  password?: string;
  isOAuth: boolean;
  role: UserRole;
  organizationId: Types.ObjectId | null;
  verificationParams?: Record<string, unknown>;
  verified: boolean;
  lastLogin: Date | null;
  lastPasswordChange?: Date;
  refreshTokenHash?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserMethods {
  comparePassword(candidatePassword: string): Promise<boolean>;
  markAsVerified(): Promise<UserDocument>;
  updateLastLogin(): Promise<mongoose.UpdateWriteOpResult>;
}

export type UserDocument = HydratedDocument<IUser, IUserMethods>;

export interface UserModel extends Model<IUser, object, IUserMethods> {
  findOrCreate(params: {
    email: string;
    role?: UserRole;
    organizationId?: Types.ObjectId | null;
  }): Promise<UserDocument>;
}

const userSchema = new mongoose.Schema<IUser, UserModel, IUserMethods>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address.'],
    },
    password: {
      type: String,
      required: [
        function () {
          const doc = this as IUser & { isNew?: boolean };
          return (doc.role === 'admin' || !doc.isOAuth) && !doc.isNew;
        },
        'Password is required for non-OAuth users and admin users',
      ],
      select: false,
    },
    isOAuth: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: {
        values: ['admin', 'co-admin', 'employee'],
        message: 'Role must be admin, co-admin, or employee',
      },
      required: [true, 'Role is required'],
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    verificationParams: {
      type: Object,
      default: {},
      select: false,
    },
    verified: {
      type: Boolean,
      default: false,
      index: true,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    lastPasswordChange: {
      type: Date,
      select: false,
    },
    refreshTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        const clean = ret as unknown as Record<string, unknown>;
        delete clean.password;
        delete clean.verificationParams;
        delete clean.refreshTokenHash;
        delete clean.__v;
        return clean;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret) => {
        const clean = ret as unknown as Record<string, unknown>;
        delete clean.password;
        delete clean.verificationParams;
        delete clean.refreshTokenHash;
        delete clean.__v;
        return clean;
      },
    },
  }
);

userSchema.pre('save', async function (next) {
  this.updatedAt = new Date();

  if (this.isModified('password') && this.password) {
    try {
      const salt = await bcrypt.genSalt(10);
      this.password = await bcrypt.hash(this.password, salt);
      if (!this.isNew) {
        this.lastPasswordChange = new Date();
      }
      next();
    } catch (err) {
      next(err instanceof Error ? err : new Error('Password hashing failed'));
    }
  } else {
    next();
  }
});

userSchema.method('comparePassword', async function (candidatePassword: string): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
});

userSchema.method('markAsVerified', function () {
  this.verified = true;
  return this.save();
});

userSchema.method('updateLastLogin', function () {
  const now = new Date();
  this.lastLogin = now;
  return User.updateOne({ _id: this._id }, { $set: { lastLogin: now } }).exec();
});

userSchema.static(
  'findOrCreate',
  async function ({
    email,
    role = 'employee',
    organizationId = null,
  }: {
    email: string;
    role?: UserRole;
    organizationId?: Types.ObjectId | null;
  }): Promise<UserDocument> {
    let user = await this.findOne({ email });
    if (!user) {
      user = new this({
        email,
        role,
        organizationId,
        verified: !organizationId,
      });
      await user.save();
    }
    return user;
  }
);

userSchema.index({ organizationId: 1, verified: 1 });

const User = mongoose.model<IUser, UserModel>('User', userSchema);

export default User;
