import type { NextFunction, Request, Response } from 'express';
import { decrypt, decryptContent, isEncryptedPayload } from '../utils/cryptoUtils';

interface CommentLike {
  text?: unknown;
  toObject?: () => Record<string, unknown>;
  [key: string]: unknown;
}

interface ResponsePayloadShape {
  post?: Record<string, unknown> & { comments?: CommentLike[] };
  comment?: CommentLike;
  comments?: CommentLike[];
  content?: unknown;
  pollQuestion?: unknown;
  [key: string]: unknown;
}

const decryptCommentItem = async (comment: CommentLike): Promise<CommentLike> => {
  if (comment && isEncryptedPayload(comment.text)) {
    const base = typeof comment.toObject === 'function' ? comment.toObject() : comment;
    return {
      ...base,
      text: await decrypt(comment.text),
    };
  }
  return comment;
};

const decryptResponseMiddleware = (
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  const originalJson = res.json.bind(res);

  res.json = ((data: unknown): Response => {
    void (async () => {
      try {
        if (data && typeof data === 'object') {
          if (Array.isArray(data)) {
            await decryptContent(data);
          } else {
            const payload = data as ResponsePayloadShape;
            if (payload.post) {
              payload.post = await decryptContent(payload.post);
            }
            if (payload.content || payload.pollQuestion || Array.isArray(payload.comments)) {
              await decryptContent(payload);
            }
            if (payload.comment) {
              payload.comment = await decryptCommentItem(payload.comment);
            }
            if (payload.post && Array.isArray(payload.post.comments)) {
              payload.post.comments = await Promise.all(
                payload.post.comments.map(decryptCommentItem)
              );
            }
          }
        }
        originalJson(data);
      } catch (error) {
        console.error('Error in decryptResponseMiddleware:', error);
        originalJson(data);
      }
    })();

    return res;
  }) as Response['json'];

  next();
};

export default decryptResponseMiddleware;
