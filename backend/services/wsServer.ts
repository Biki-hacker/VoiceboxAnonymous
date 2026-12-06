import type { Server } from 'node:http';
import type { Express } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { WebSocket, WebSocketServer } from 'ws';
import User, { type UserDocument } from '../models/User';
import Organization from '../models/Organization';
import { getAccessSecret } from '../utils/authTokens';
import type { WsBroadcastEvent } from '../../shared/contracts';

interface AuthenticatedWebSocket extends WebSocket {
  isAlive: boolean;
  user?: UserDocument;
  orgIds: Set<string>;
}

let activeWss: WebSocketServer | null = null;

const authorizeWsOrg = async (user: UserDocument, orgId: string): Promise<boolean> => {
  if (!orgId) return false;
  if (user.organizationId && user.organizationId.toString() === orgId.toString()) {
    return Boolean(user.verified);
  }
  const org = await Organization.findById(orgId).select('adminId adminEmail coAdminEmails').lean();
  if (!org) return false;

  const email = user.email.toLowerCase();
  if (org.adminId.toString() === user._id.toString()) return true;
  if (org.adminEmail.toLowerCase() === email) return true;
  return org.coAdminEmails.some((c) => (c.normalizedEmail || c.email.toLowerCase()) === email);
};

const authenticateWsSocket = async (
  ws: AuthenticatedWebSocket,
  token: string,
  requestedOrgId?: string | null
): Promise<void> => {
  const verified = jwt.verify(token, getAccessSecret(), { algorithms: ['HS256'] });
  if (typeof verified === 'string') {
    throw new Error('Invalid token');
  }
  const decoded = verified as JwtPayload & { userId?: string };
  if (!decoded.userId) {
    throw new Error('Invalid token');
  }
  const user = await User.findById(decoded.userId).select('+verified +lastPasswordChange');
  if (!user) {
    throw new Error('User not found');
  }
  if (
    user.lastPasswordChange &&
    typeof decoded.iat === 'number' &&
    decoded.iat < Math.floor(user.lastPasswordChange.getTime() / 1000)
  ) {
    throw new Error('Token expired');
  }

  ws.user = user;
  if (user.organizationId && user.verified) {
    ws.orgIds.add(user.organizationId.toString());
  }
  if (requestedOrgId) {
    const allowed = await authorizeWsOrg(user, requestedOrgId);
    if (!allowed) {
      throw new Error('Organization access denied');
    }
    ws.orgIds.add(requestedOrgId);
  }
};

/** Broadcast a scoped real-time event to authenticated WebSocket clients subscribed to the target organization. */
export const broadcastToOrg = (message: WsBroadcastEvent): void => {
  try {
    if (!activeWss || !message || typeof message !== 'object' || !message.type) {
      return;
    }

    const payload = message.payload;
    const targetOrgId = String(payload?.organizationId || payload?.organization || '');
    if (!targetOrgId) {
      console.warn(`[WebSocket] Refusing unscoped broadcast for ${message.type}`);
      return;
    }

    const messageString = JSON.stringify(message);
    activeWss.clients.forEach((rawClient) => {
      const client = rawClient as AuthenticatedWebSocket;
      if (
        client.readyState === WebSocket.OPEN &&
        client.user &&
        client.orgIds.has(targetOrgId)
      ) {
        try {
          client.send(messageString);
        } catch (err) {
          console.error(
            '[WebSocket] Error sending message to client:',
            err instanceof Error ? err.message : err
          );
        }
      }
    });
  } catch (err) {
    console.error('[WebSocket] Broadcast error:', err instanceof Error ? err.message : err);
  }
};

/** Attach an origin-checked, JWT-authenticated WebSocket server with heartbeat monitoring. */
export const attachWebSocketServer = (
  server: Server,
  allowedOrigins: string[],
  app?: Express
): { wss: WebSocketServer; heartbeatInterval: NodeJS.Timeout } => {
  const wss = new WebSocketServer({
    server,
    maxPayload: 64 * 1024,
    verifyClient: (info, done) => {
      const origin = info.origin;
      if (origin && !allowedOrigins.includes(origin)) {
        console.warn(`🚨 WS origin blocked: ${origin}`);
        return done(false, 403, 'Origin not allowed');
      }
      return done(true);
    },
  });

  activeWss = wss;

  wss.on('connection', (rawSocket, req) => {
    const ws = rawSocket as AuthenticatedWebSocket;
    ws.isAlive = true;
    ws.orgIds = new Set<string>();

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    const authTimeout = setTimeout(() => {
      if (!ws.user && ws.readyState === WebSocket.OPEN) {
        ws.close(4001, 'Authentication timeout');
      }
    }, 10000);

    void (async () => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        const queryToken = reqUrl.searchParams.get('token');
        const queryOrgId = reqUrl.searchParams.get('organizationId');
        if (queryToken) {
          await authenticateWsSocket(ws, queryToken, queryOrgId);
          clearTimeout(authTimeout);
          ws.send(JSON.stringify({ type: 'AUTH_SUCCESS' }));
        }
      } catch (err) {
        ws.close(4003, err instanceof Error ? err.message : 'Unauthorized');
      }
    })();

    ws.on('message', (rawMessage) => {
      void (async () => {
        try {
          const parsed = JSON.parse(rawMessage.toString()) as {
            type?: string;
            token?: unknown;
            organizationId?: string;
          };
          if (parsed.type === 'AUTH' && typeof parsed.token === 'string') {
            await authenticateWsSocket(ws, parsed.token, parsed.organizationId);
            clearTimeout(authTimeout);
            ws.send(JSON.stringify({ type: 'AUTH_SUCCESS' }));
          }
        } catch (err) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'ERROR',
                message: err instanceof Error ? err.message : 'Authentication failed',
              })
            );
            ws.close(4003, 'Unauthorized');
          }
        }
      })();
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error.message);
    });
  });

  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((rawClient) => {
      const client = rawClient as AuthenticatedWebSocket;
      if (!client.isAlive) {
        client.terminate();
        return;
      }
      client.isAlive = false;
      client.ping();
    });
  }, 30000);

  server.on('close', () => {
    clearInterval(heartbeatInterval);
    if (activeWss === wss) {
      activeWss = null;
    }
  });

  if (app) {
    app.set('broadcastMessage', broadcastToOrg);
  }

  return { wss, heartbeatInterval };
};
