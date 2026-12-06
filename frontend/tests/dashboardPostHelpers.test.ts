import { describe, it, expect } from 'vitest';
import {
  DEFAULT_POST_FILTERS,
  applyReactionUpdateToPost,
  applyWsFeedEvent,
  filterAndSortPosts,
} from '../src/utils/dashboardPostHelpers';
import type { DashboardPost } from '../src/types/dashboard';
import type { ReactionsMap } from '../src/types/models';

const createEmptyReactions = (): ReactionsMap => ({
  like: { count: 0, hasReacted: false, users: [] },
  love: { count: 0, hasReacted: false, users: [] },
  laugh: { count: 0, hasReacted: false, users: [] },
  angry: { count: 0, hasReacted: false, users: [] },
});

const makePost = (overrides: Partial<DashboardPost> = {}): DashboardPost => ({
  _id: 'post-1',
  orgId: 'org-1',
  postType: 'feedback',
  content: 'Anonymous feedback message',
  mediaUrls: [],
  region: 'North America',
  department: 'Engineering',
  createdByRole: 'employee',
  isAnonymous: true,
  isAuthor: false,
  author: null,
  isPinned: false,
  isEdited: false,
  reactions: createEmptyReactions(),
  comments: [],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...overrides,
});

describe('dashboardPostHelpers', () => {
  it('filters out polls and sorts pinned posts before newest timestamps', () => {
    const olderPinned = makePost({
      _id: 'pinned',
      isPinned: true,
      createdAt: '2026-12-01T08:00:00.000Z',
    });
    const newerUnpinned = makePost({
      _id: 'newer',
      content: 'Latency report in Engineering',
      isPinned: false,
      createdAt: '2026-12-02T12:00:00.000Z',
    });
    const pollPost = makePost({
      _id: 'poll-1',
      postType: 'poll',
      isPoll: true,
    });

    const allFiltered = filterAndSortPosts(
      [newerUnpinned, pollPost, olderPinned],
      DEFAULT_POST_FILTERS
    );
    expect(allFiltered.map((p) => p._id)).toEqual(['pinned', 'newer']);

    const queryFiltered = filterAndSortPosts([newerUnpinned, olderPinned], {
      ...DEFAULT_POST_FILTERS,
      searchQuery: 'latency',
      department: 'Engineering',
    });
    expect(queryFiltered.map((p) => p._id)).toEqual(['newer']);
  });

  it('handles WS POST_CREATED, COMMENT_CREATED, and REACTION_UPDATED without duplicates', () => {
    const initialPost = makePost({ _id: 'post-1', comments: [] });

    const duplicateCreate = applyWsFeedEvent(
      [initialPost],
      { type: 'POST_CREATED', payload: { post: makePost({ _id: 'post-1' }) } },
      'user-1'
    );
    expect(duplicateCreate.handled).toBe(true);
    expect(duplicateCreate.nextPosts).toHaveLength(1);

    const commentEvent = applyWsFeedEvent(
      duplicateCreate.nextPosts,
      {
        type: 'COMMENT_CREATED',
        payload: {
          postId: 'post-1',
          comment: {
            _id: 'comment-1',
            text: 'First comment',
            createdAt: '2026-12-02T09:00:00.000Z',
            updatedAt: '2026-12-02T09:00:00.000Z',
            createdByRole: 'admin',
            isPinned: false,
            isAuthor: true,
            author: null,
            reactions: createEmptyReactions(),
          },
        },
      },
      'user-1'
    );
    expect(commentEvent.nextPosts[0]?.comments).toHaveLength(1);
    expect(commentEvent.nextPosts[0]?.commentCount).toBe(1);

    const reactionsSummary: ReactionsMap = {
      ...createEmptyReactions(),
      like: { count: 2, hasReacted: false, users: ['user-1', 'user-2'] },
    };
    const reactionEvent = applyWsFeedEvent(
      commentEvent.nextPosts,
      {
        type: 'REACTION_UPDATED',
        payload: {
          entityType: 'post',
          postId: 'post-1',
          reactionsSummary,
        },
      },
      'user-1'
    );
    expect(reactionEvent.nextPosts[0]?.reactions.like.count).toBe(2);
    expect(reactionEvent.nextPosts[0]?.reactions.like.hasReacted).toBe(true);
  });

  it('applies optimistic single-reaction toggles cleanly across reaction types', () => {
    const post = makePost({
      reactions: {
        ...createEmptyReactions(),
        like: { count: 1, hasReacted: true, users: ['user-1'] },
      },
    });

    const updated = applyReactionUpdateToPost(
      post,
      { type: 'love', postId: 'post-1', commentId: null, isReacted: true, count: 1 },
      'user-1'
    );

    expect(updated.reactions.love.hasReacted).toBe(true);
    expect(updated.reactions.love.count).toBe(1);
    expect(updated.reactions.like.hasReacted).toBe(false);
    expect(updated.reactions.like.count).toBe(0);
  });
});
