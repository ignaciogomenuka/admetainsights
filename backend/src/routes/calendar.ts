import { Router, Request, Response } from 'express';
import { listEvents, createEvent, updateEvent, deleteEvent } from '../calendarDb';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const { from, to } = req.query as Record<string, string>;
    const events = await listEvents(from, to);
    res.json(events);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const event = await createEvent(req.body);
    res.status(201).json(event);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const event = await updateEvent(req.params.id, req.body);
    if (!event) { res.status(404).json({ error: 'Not found' }); return; }
    res.json(event);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const ok = await deleteEvent(req.params.id);
    if (!ok) { res.status(404).json({ error: 'Not found' }); return; }
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
