import { BadRequestException, ConflictException, HttpException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from '../prisma.service';
import { StorageService } from '../storage/storage.service';
import { UniversityService } from '../common/university.service';
import { MailService } from '../mail/mail.service';
import { PapersService } from '../papers/papers.service';
import { UploadPaperDto } from '../papers/dto';
import { UNIT_CODE_RE, normalizeUnitCode } from '../common/unit-code';
import { SettingsService } from '../settings/settings.service';
import { UPLOAD_CAP, UPLOAD_PER_PAPER, UPLOAD_REWARDS_PER_30_DAYS } from '../referrals/constants';
import { uploadDecisionEmail } from '../mail/templates';
import { ShareDto } from './dto';

const isPdf = (b: Buffer) => b.length > 5 && b.subarray(0, 5).toString('latin1') === '%PDF-';
const MAX_BYTES = 15 * 1024 * 1024;
const PER_DAY = 5; // papers one student may send in 24 hours
const MAX_WAITING = 10; // papers one student may have waiting at once

type Dup = { kind: 'PAPER'; paperId: string } | { kind: 'PENDING' } | null;

@Injectable()
export class UploadsService {
  private log = new Logger('Uploads');
  constructor(
    private db: PrismaService,
    private storage: StorageService,
    private uni: UniversityService,
    private mail: MailService,
    private papers: PapersService,
    private settings: SettingsService,
  ) {}

  // Is this paper (unit, year, sitting) already in the library, or already waiting to be checked?
  private async findDuplicate(code: string, year: number, sitting?: string | null): Promise<Dup> {
    const universityId = await this.uni.defaultId();
    const norm = (s?: string | null) => (s ?? '').trim().toLowerCase();
    const sameSitting = (other?: string | null) => !norm(other) || !norm(sitting) || norm(other) === norm(sitting);
    const papers = await this.db.paper.findMany({ where: { universityId, published: true, year, OR: [{ unitCode: code }, { aliases: { has: code } }] }, select: { id: true, sitting: true }, take: 10 });
    const p = papers.find(x => sameSitting(x.sitting));
    if (p) return { kind: 'PAPER', paperId: p.id };
    const waiting = await this.db.paperUpload.findMany({ where: { unitCode: code, year, status: 'PENDING' }, select: { sitting: true }, take: 10 });
    if (waiting.some(w => sameSitting(w.sitting))) return { kind: 'PENDING' };
    return null;
  }

  private dupMessage(d: NonNullable<Dup>) {
    return d.kind === 'PAPER' ? 'We already have this paper. Thank you for trying!' : 'Someone has already shared this paper and it is being checked. Thank you!';
  }

  // Asked by the form as the student fills it in, so they find out before they wait for a file to upload.
  async check(code: string, year: number, sitting?: string) {
    const unitCode = normalizeUnitCode(code);
    if (!UNIT_CODE_RE.test(unitCode)) throw new BadRequestException('Enter a unit code like ICS2201');
    const d = await this.findDuplicate(unitCode, year, sitting);
    if (!d) return { status: 'OK' as const };
    return { status: d.kind === 'PAPER' ? ('EXISTS' as const) : ('PENDING' as const), paperId: d.kind === 'PAPER' ? d.paperId : undefined, message: this.dupMessage(d) };
  }

  async create(userId: string, dto: ShareDto, file?: { buffer: Buffer }) {
    const unitCode = normalizeUnitCode(dto.unitCode);
    if (!UNIT_CODE_RE.test(unitCode)) throw new BadRequestException('Enter a unit code like ICS2201');
    if (!file || !isPdf(file.buffer)) throw new BadRequestException('Choose the paper as a PDF file.');
    if (file.buffer.length > MAX_BYTES) throw new BadRequestException('That file is too big. Please keep it under 15 MB.');

    const [today, waiting] = await Promise.all([
      this.db.paperUpload.count({ where: { userId, createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } } }),
      this.db.paperUpload.count({ where: { userId, status: 'PENDING' } }),
    ]);
    if (today >= PER_DAY) throw new HttpException(`You have already shared ${PER_DAY} papers today. Please come back tomorrow.`, 429);
    if (waiting >= MAX_WAITING) throw new HttpException(`You already have ${MAX_WAITING} papers waiting to be checked. Please wait for those first.`, 429);

    const dup = await this.findDuplicate(unitCode, dto.year, dto.sitting);
    if (dup) throw new ConflictException(this.dupMessage(dup));
    const fileHash = createHash('sha256').update(file.buffer).digest('hex');
    if (await this.db.paperUpload.findFirst({ where: { fileHash, status: { in: ['PENDING', 'APPROVED'] } }, select: { id: true } })) {
      throw new ConflictException('This file has already been shared. Thank you!');
    }

    const id = randomUUID();
    const fileKey = `uploads/${id}.pdf`; // private: only an admin can open it, through the API
    await this.storage.put(fileKey, file.buffer, 'application/pdf');
    const detected = dto.detected ? normalizeUnitCode(dto.detected) : '';
    const school = dto.school?.trim().replace(/\s+/g, ' ').slice(0, 80) || null;
    await this.db.paperUpload.create({
      data: { id, userId, unitCode, title: dto.title?.trim() || null, year: dto.year, sitting: dto.sitting, school, fileKey, fileHash, fileSize: file.buffer.length, detected: UNIT_CODE_RE.test(detected) ? detected : null },
    });
    return { id, status: 'PENDING' as const };
  }

  async mine(userId: string) {
    const [items, b] = await Promise.all([
      this.db.paperUpload.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, unitCode: true, year: true, sitting: true, status: true, reason: true, paperId: true, rewarded: true, createdAt: true } }),
      this.settings.uploadBonus(userId),
    ]);
    return { items, approved: b.approved, bonus: b.bonus, perPaper: UPLOAD_PER_PAPER, cap: UPLOAD_CAP };
  }

  // ---- admin ----
  async adminList(status?: string) {
    const st = status === 'APPROVED' || status === 'REJECTED' ? status : 'PENDING';
    const rows = await this.db.paperUpload.findMany({
      where: { status: st },
      orderBy: { createdAt: st === 'PENDING' ? 'asc' : 'desc' },
      take: 50,
      include: { user: { select: { name: true, username: true, usernameDisplay: true, email: true, school: true } } },
    });
    return Promise.all(rows.map(async r => ({
      id: r.id, status: r.status, unitCode: r.unitCode, title: r.title, year: r.year, sitting: r.sitting, school: r.school || r.user.school || null,
      detected: r.detected, mismatch: !!r.detected && r.detected !== r.unitCode, size: r.fileSize, reason: r.reason, paperId: r.paperId, createdAt: r.createdAt, decidedAt: r.decidedAt,
      who: r.user.name || r.user.usernameDisplay || r.user.username || 'Student', contact: r.user.email || r.user.usernameDisplay || r.user.username || '',
      duplicate: st === 'PENDING' ? !!(await this.findDuplicate(r.unitCode, r.year, r.sitting)) : false,
    })));
  }

  async adminFile(id: string) {
    const u = await this.db.paperUpload.findUnique({ where: { id }, select: { fileKey: true, status: true, unitCode: true, year: true } });
    if (!u || u.status !== 'PENDING') throw new NotFoundException('That file is no longer waiting.');
    return { file: await this.storage.get(u.fileKey), name: `${u.unitCode}-${u.year}.pdf` };
  }

  // Makes the real Paper from the student's file (the admin's browser made the page images), then rewards the student.
  async approve(id: string, dto: UploadPaperDto, preview?: { buffer: Buffer }, pages: { buffer: Buffer }[] = []) {
    const claimed = await this.db.paperUpload.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'APPROVED', decidedAt: new Date() } });
    if (!claimed.count) throw new ConflictException('This one was already dealt with.');
    const u = await this.db.paperUpload.findUniqueOrThrow({ where: { id }, include: { user: { select: { email: true, name: true, deletedAt: true } } } });
    try {
      const chunks: Buffer[] = [];
      for await (const c of (await this.storage.get(u.fileKey)).stream) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      const paper = await this.papers.upload(dto, { buffer: Buffer.concat(chunks) }, preview, pages);
      const recent = await this.db.paperUpload.count({ where: { userId: u.userId, status: 'APPROVED', rewarded: true, decidedAt: { gte: new Date(Date.now() - 30 * 24 * 3600 * 1000) } } });
      const rewarded = recent < UPLOAD_REWARDS_PER_30_DAYS;
      await this.db.paperUpload.update({ where: { id }, data: { paperId: paper.id, rewarded, unitCode: paper.unitCode } });
      await this.storage.remove(u.fileKey).catch(() => {}); // the paper has its own copy now
      void this.tell(u.user, { approved: true, unitCode: paper.unitCode, year: paper.year, rewarded, link: `/papers/${paper.id}` });
      return { ok: true, paperId: paper.id, rewarded };
    } catch (e) {
      await this.db.paperUpload.update({ where: { id }, data: { status: 'PENDING', decidedAt: null } }).catch(() => {}); // let the admin try again
      throw e;
    }
  }

  async reject(id: string, reason?: string) {
    const r = (reason ?? '').trim().slice(0, 200) || 'It could not be accepted.';
    const claimed = await this.db.paperUpload.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'REJECTED', reason: r, decidedAt: new Date() } });
    if (!claimed.count) throw new ConflictException('This one was already dealt with.');
    const u = await this.db.paperUpload.findUniqueOrThrow({ where: { id }, include: { user: { select: { email: true, name: true, deletedAt: true } } } });
    await this.storage.remove(u.fileKey).catch(() => {});
    void this.tell(u.user, { approved: false, unitCode: u.unitCode, year: u.year, reason: r });
    return { ok: true };
  }

  // A short email to the student. Never blocks or fails the decision.
  private async tell(user: { email: string | null; name: string | null; deletedAt: Date | null }, d: { approved: boolean; unitCode: string; year: number; rewarded?: boolean; reason?: string; link?: string }) {
    try {
      const to = user.email?.trim().toLowerCase();
      if (!this.mail.enabled() || !to || user.deletedAt) return;
      const site = (process.env.SITE_URL || 'https://unidesk.co.ke').replace(/\/$/, '');
      const hi = user.name?.trim().split(/\s+/)[0] || 'there';
      const { subject, text, html } = uploadDecisionEmail({ hi, site, ...d, link: d.link ? site + d.link : undefined, perPaper: UPLOAD_PER_PAPER });
      await this.mail.sendMany([{ to, subject, text, html }]);
    } catch (e: any) {
      this.log.warn(`Could not email the student: ${String(e?.message ?? e).slice(0, 120)}`);
    }
  }
}
