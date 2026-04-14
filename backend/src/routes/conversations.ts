import { Router, Request, Response } from 'express';
import {
  listConversations,
  createConversation,
  getConversation,
  renameConversation,
  deleteConversation,
} from '../conversationsDb';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  res.json(await listConversations());
});

router.post('/', async (_req: Request, res: Response) => {
  const conv = await createConversation();
  res.status(201).json(conv);
});

router.get('/:id', async (req: Request, res: Response) => {
  const conv = await getConversation(req.params.id);
  if (!conv) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(conv);
});

router.patch('/:id', async (req: Request, res: Response) => {
  const { title } = req.body;
  if (!title) { res.status(400).json({ error: 'title required' }); return; }
  const ok = await renameConversation(req.params.id, title);
  if (!ok) { res.status(404).json({ error: 'Not found' }); return; }
  res.json({ ok: true });
});

router.delete('/:id', async (req: Request, res: Response) => {
  const ok = await deleteConversation(req.params.id);
  if (!ok) { res.status(404).json({ error: 'Not found' }); return; }
  res.json({ ok: true });
});

export default router;
