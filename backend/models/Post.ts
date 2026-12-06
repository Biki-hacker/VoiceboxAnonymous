import mongoose, { type HydratedDocument, type Model, type Types } from 'mongoose';
import {
  decrypt,
  encrypt,
  encryptContent,
  isEncryptedPayload,
  type EncryptableField,
} from '../utils/cryptoUtils';
import type { PostType, ReactionType } from '../../shared/contracts';

export interface IReactionDetail {
  count: number;
  users: Types.ObjectId[];
}

export type IReactionsRecord = Record<ReactionType, IReactionDetail>;

export interface IComment {
  _id: Types.ObjectId;
  text: EncryptableField;
  createdAt: Date;
  updatedAt: Date;
  reactions: Map<string, IReactionDetail> | Partial<IReactionsRecord>;
  author: Types.ObjectId;
  createdByRole: string;
  isPinned: boolean;
}

export interface IPollOption {
  _id: Types.ObjectId;
  text: EncryptableField;
  voteCount: number;
}

export interface IPollVote {
  user: Types.ObjectId;
  optionId: Types.ObjectId;
}

export interface IPost {
  orgId: Types.ObjectId;
  postType: PostType;
  content?: EncryptableField;
  mediaUrls: string[];
  region?: string;
  department?: string;
  author: Types.ObjectId;
  createdByRole: string;
  isAnonymous: boolean;
  comments: Types.DocumentArray<HydratedDocument<IComment>>;
  reactions: IReactionsRecord;
  isPinned: boolean;
  isEdited: boolean;
  isPoll: boolean;
  pollQuestion?: EncryptableField;
  pollOptions?: IPollOption[];
  pollStatus: 'active' | 'stopped';
  pollVotes?: IPollVote[];
  pollStoppedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPostMethods {
  decryptContent(): Promise<PostDocument>;
  decryptPoll(): Promise<PostDocument>;
}

export type PostDocument = HydratedDocument<IPost, IPostMethods>;
export type PostModel = Model<IPost, object, IPostMethods>;

const reactionDetailSchema = new mongoose.Schema<IReactionDetail>(
  {
    count: {
      type: Number,
      default: 0,
      min: 0,
    },
    users: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema<IComment>(
  {
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId(),
    },
    text: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    reactions: {
      type: Map,
      of: reactionDetailSchema,
      default: () => ({
        like: { count: 0, users: [] },
        love: { count: 0, users: [] },
        laugh: { count: 0, users: [] },
        angry: { count: 0, users: [] },
      }),
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdByRole: {
      type: String,
      required: true,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

commentSchema.pre('save', function (next) {
  if (this.isNew || !this.reactions) {
    this.reactions = new Map([
      ['like', { count: 0, users: [] }],
      ['love', { count: 0, users: [] }],
      ['laugh', { count: 0, users: [] }],
      ['angry', { count: 0, users: [] }],
    ]);
  }
  next();
});
commentSchema.pre('save', encryptContent);

const pollOptionSchema = new mongoose.Schema<IPollOption>(
  {
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId(),
    },
    text: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    voteCount: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const pollVoteSchema = new mongoose.Schema<IPollVote>(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    optionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
  },
  { _id: false }
);

const postSchema = new mongoose.Schema<IPost, PostModel, IPostMethods>(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    postType: {
      type: String,
      enum: ['feedback', 'complaint', 'suggestion', 'public', 'poll'],
      required: true,
    },
    content: {
      type: mongoose.Schema.Types.Mixed,
      required: function (this: IPost) {
        return !this.isPoll;
      },
    },
    mediaUrls: {
      type: [String],
      default: [],
    },
    region: String,
    department: String,
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdByRole: {
      type: String,
      required: true,
    },
    isAnonymous: {
      type: Boolean,
      default: true,
    },
    comments: [commentSchema],
    reactions: {
      like: reactionDetailSchema,
      love: reactionDetailSchema,
      laugh: reactionDetailSchema,
      angry: reactionDetailSchema,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    isPoll: {
      type: Boolean,
      default: false,
    },
    pollQuestion: {
      type: mongoose.Schema.Types.Mixed,
    },
    pollOptions: {
      type: [pollOptionSchema],
      default: undefined,
    },
    pollStatus: {
      type: String,
      enum: ['active', 'stopped'],
      default: 'active',
    },
    pollVotes: {
      type: [pollVoteSchema],
      default: undefined,
    },
    pollStoppedAt: Date,
  },
  { timestamps: true }
);

postSchema.pre('save', encryptContent);

postSchema.pre('save', async function (next) {
  if (this.isPoll && this.isModified('pollQuestion') && typeof this.pollQuestion === 'string') {
    try {
      this.pollQuestion = await encrypt(this.pollQuestion);
    } catch (error) {
      return next(error instanceof Error ? error : new Error('Failed to encrypt poll question'));
    }
  }
  if (this.isPoll && Array.isArray(this.pollOptions)) {
    for (const option of this.pollOptions) {
      if (option && typeof option.text === 'string') {
        option.text = await encrypt(option.text);
      }
    }
  }
  return next();
});

postSchema.post('find', async function (docs: unknown) {
  if (Array.isArray(docs)) {
    for (const doc of docs) {
      if (doc && typeof (doc as PostDocument).decryptContent === 'function') {
        await (doc as PostDocument).decryptContent();
      }
    }
  } else if (docs && typeof (docs as PostDocument).decryptContent === 'function') {
    await (docs as PostDocument).decryptContent();
  }
});

postSchema.post('findOne', async function (doc: unknown) {
  if (doc && typeof (doc as PostDocument).decryptContent === 'function') {
    await (doc as PostDocument).decryptContent();
  }
});

postSchema.methods.decryptContent = async function (): Promise<PostDocument> {
  if (isEncryptedPayload(this.content)) {
    this.content = await decrypt(this.content);
  }

  if (Array.isArray(this.comments)) {
    for (const comment of this.comments) {
      if (comment && isEncryptedPayload(comment.text)) {
        comment.text = await decrypt(comment.text);
      }
    }
  }

  if (this.isPoll) {
    await this.decryptPoll();
  }

  return this;
};

postSchema.methods.decryptPoll = async function (): Promise<PostDocument> {
  if (this.isPoll) {
    if (isEncryptedPayload(this.pollQuestion)) {
      this.pollQuestion = await decrypt(this.pollQuestion);
    }
    if (Array.isArray(this.pollOptions)) {
      for (const option of this.pollOptions) {
        if (option && isEncryptedPayload(option.text)) {
          option.text = await decrypt(option.text);
        }
      }
    }
  }
  return this;
};

const Post = mongoose.model<IPost, PostModel>('Post', postSchema);

export default Post;
