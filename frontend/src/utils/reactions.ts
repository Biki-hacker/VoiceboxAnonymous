import type { ReactionType } from '../types/models';

// Key format: "commentId_reactionType"
// Example: "abc123_like"

type ReactionStorageMap = Record<string, boolean>;

const getStoredReactions = (): ReactionStorageMap => {
  return JSON.parse(localStorage.getItem('reactions') || '{}') as ReactionStorageMap;
};

export const hasReacted = (commentId: string, type: ReactionType | string): boolean => {
  const reacted = getStoredReactions();
  return reacted[`${commentId}_${type}`] === true;
};

export const toggleReaction = (commentId: string, type: ReactionType | string): void => {
  const key = `${commentId}_${type}`;
  const reacted = getStoredReactions();

  if (reacted[key]) {
    delete reacted[key]; // undo
  } else {
    reacted[key] = true; // add
  }

  localStorage.setItem('reactions', JSON.stringify(reacted));
};
