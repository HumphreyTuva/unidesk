import { Body, Controller, Delete, Get, HttpException, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtGuard, Roles } from '../auth/guards';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private ai: AiService) {}

  // Lets the app hide the assistant tab when no key is set.
  @Get('status') status() { return { enabled: this.ai.enabled() }; }

  // Sign-in is required (it costs money per question), plus a per-minute limit here and a daily one in the service.
  @Post('ask') @UseGuards(JwtGuard) @Throttle({ default: { limit: 8, ttl: 60_000 } })
  ask(@Req() req: any, @Body() b: { messages: unknown; conversationId?: string; units?: unknown; timetable?: unknown }) { return this.ai.ask(req.user.id, b?.messages, b?.conversationId, b?.units, b?.timetable); }

  // Same question, but the answer is sent as it is written: one JSON object per line ({d:"text"}, then {done:true,conversationId}, or {error:"..."}).
  // Anything that can be refused (not signed in, daily limit, bad input) still comes back as a normal error before the stream starts.
  @Post('stream') @UseGuards(JwtGuard) @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async stream(@Req() req: any, @Res() res: any, @Body() b: { messages: unknown; conversationId?: string; units?: unknown; timetable?: unknown }) {
    const prepared = await this.ai.prepare(req.user.id, b?.messages, b?.units, b?.timetable);
    res.status(200);
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    const ctrl = new AbortController();
    res.on('close', () => ctrl.abort());
    const send = (o: unknown) => { if (!res.writableEnded && !res.destroyed) res.write(JSON.stringify(o) + '\n'); };
    try {
      const r = await this.ai.askStream(req.user.id, prepared, b?.conversationId, d => send({ d }), ctrl.signal);
      send({ done: true, conversationId: r.conversationId });
    } catch (e: any) {
      send({ error: e instanceof HttpException ? e.message : 'The assistant is unavailable right now. Please try again, or use Support chat.' });
    } finally {
      res.end();
    }
  }

  // A student's own saved chats.
  @Get('conversations') @UseGuards(JwtGuard) mine(@Req() req: any) { return this.ai.myConversations(req.user.id); }
  @Get('conversations/:id') @UseGuards(JwtGuard) one(@Req() req: any, @Param('id') id: string) { return this.ai.myConversation(req.user.id, id); }
  @Delete('conversations/:id') @UseGuards(JwtGuard) remove(@Req() req: any, @Param('id') id: string) { return this.ai.deleteMine(req.user.id, id); }
}

// Admins read every student's chats to see what students ask and where the assistant falls short.
@Controller('admin/ai')
@UseGuards(JwtGuard)
export class AdminAiController {
  constructor(private ai: AiService) {}
  @Get('conversations') @Roles('ADMIN') list(@Query() q: { q?: string; take?: string; skip?: string }) { return this.ai.adminConversations(q); }
  @Get('conversations/:id') @Roles('ADMIN') one(@Param('id') id: string) { return this.ai.adminConversation(id); }
}
