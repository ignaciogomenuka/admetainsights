import { Router, Request, Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import type { BetaManagedAgentsEventParams } from '@anthropic-ai/sdk/resources/beta/sessions/events';
import { v4 as uuidv4 } from 'uuid';
import { getConversation, insertMessage, renameConversation, getSessionId, setSessionId } from '../conversationsDb';
import { executeMetaAdsTool } from '../metaAdsTools';
import { executeMagentoTool } from '../magentoTools';

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const AGENT_ID = process.env.ANTHROPIC_AGENT_ID!;
const ENVIRONMENT_ID = process.env.ANTHROPIC_ENVIRONMENT_ID!;

router.post('/:conversationId/messages', async (req: Request, res: Response) => {
  const { conversationId } = req.params;
  const { content } = req.body;

  let conversation;
  try {
    conversation = await getConversation(conversationId);
  } catch {
    res.status(500).json({ error: 'Failed to load conversation' });
    return;
  }
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  if (!AGENT_ID || !ENVIRONMENT_ID) {
    res.status(500).json({ error: 'Managed Agents not configured. Run setup-managed-agent.ts first.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = (event: string, data: object) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const keepAlive = setInterval(() => {
    if (!res.writableEnded) res.write(': ping\n\n');
  }, 25_000);

  try {
    // Save user message for history display
    await insertMessage(uuidv4(), conversationId, 'user', [{ type: 'text', text: content }]);

    // Auto-title from first user message
    const userMsgCount = conversation.messages.filter(m => m.role === 'user').length;
    if (userMsgCount === 0) {
      const title = content.length > 60 ? content.slice(0, 57) + '...' : content;
      await renameConversation(conversationId, title);
      send('title_update', { title });
    }

    // Get or lazily create the Managed Agents session for this conversation
    let sessionId = await getSessionId(conversationId);
    if (!sessionId) {
      const session = await anthropic.beta.sessions.create({
        agent: AGENT_ID,
        environment_id: ENVIRONMENT_ID,
        title: conversation.title,
      });
      sessionId = session.id;
      await setSessionId(conversationId, sessionId);
    }

    // Abort signal for client disconnect / timeout
    const abortCtrl = new AbortController();
    const timeout = setTimeout(() => abortCtrl.abort(new Error('Stream timeout')), 15 * 60_000);
    res.on('close', () => abortCtrl.abort(new Error('Client disconnected')));

    let fullText = '';
    let isFirstRound = true;
    let pendingToolResults: BetaManagedAgentsEventParams[] = [];

    // Outer loop — one iteration per agent round (user msg → response, or tools → response)
    outer: while (true) {
      // Stream-first: open connection before sending events
      const stream = await anthropic.beta.sessions.events.stream(sessionId);

      if (isFirstRound) {
        await anthropic.beta.sessions.events.send(sessionId, {
          events: [{ type: 'user.message', content: [{ type: 'text', text: content }] }],
        });
        isFirstRound = false;
      } else {
        await anthropic.beta.sessions.events.send(sessionId, { events: pendingToolResults });
        pendingToolResults = [];
      }

      const toolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];

      for await (const event of stream) {
        if (abortCtrl.signal.aborted) break outer;

        if (event.type === 'agent.message') {
          for (const block of event.content) {
            if (block.type === 'text') {
              send('text_delta', { text: block.text });
              fullText += block.text;
            }
          }
        } else if (event.type === 'agent.custom_tool_use') {
          send('tool_start', { id: event.id, name: event.name, input: event.input });
          toolCalls.push({ id: event.id, name: event.name, input: event.input as Record<string, unknown> });
        } else if (event.type === 'session.status_terminated') {
          break outer;
        } else if (event.type === 'session.status_idle') {
          break; // break inner for-await, check tool calls below
        }
      }

      if (toolCalls.length === 0) break; // end_turn — done

      // Execute tools in parallel, collect results
      const results = await Promise.all(
        toolCalls.map(async (call): Promise<BetaManagedAgentsEventParams> => {
          try {
            const isMagento = call.name.startsWith('magento_');
            const result = isMagento
              ? await executeMagentoTool(call.name, call.input as Record<string, any>)
              : await executeMetaAdsTool(call.name, call.input as Record<string, any>);
            send('tool_result', { id: call.id, name: call.name, result });
            return {
              type: 'user.custom_tool_result',
              custom_tool_use_id: call.id,
              content: [{ type: 'text', text: JSON.stringify(result) }],
            };
          } catch (err: any) {
            const errorMsg = err.message || 'Tool execution failed';
            send('tool_result', { id: call.id, name: call.name, result: { error: errorMsg }, is_error: true });
            return {
              type: 'user.custom_tool_result',
              custom_tool_use_id: call.id,
              content: [{ type: 'text', text: JSON.stringify({ error: errorMsg }) }],
              is_error: true,
            };
          }
        })
      );

      pendingToolResults = results;
      // Next outer iteration: opens new stream, sends tool results
    }

    clearTimeout(timeout);
    clearInterval(keepAlive);

    // Save assistant response for history display
    const assistantMsgId = uuidv4();
    if (fullText) {
      await insertMessage(assistantMsgId, conversationId, 'assistant', [{ type: 'text', text: fullText }]);
    }

    send('done', { messageId: assistantMsgId });
    res.end();
  } catch (err: any) {
    clearInterval(keepAlive);
    const reason = err?.message || 'unknown';
    console.error(`[chat error] ${reason}`, err?.status ?? '');
    if (!res.writableEnded) {
      send('error', { message: reason });
      res.end();
    }
  }
});

export default router;
