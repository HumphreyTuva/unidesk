import { Body, Controller, Get, Param, Post, Query, Req, Res, UploadedFile, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { JwtGuard, Roles } from '../auth/guards';
import { UploadPaperDto } from '../papers/dto';
import { UploadsService } from './uploads.service';
import { CheckQuery, RejectDto, ShareDto } from './dto';

type Up = { buffer: Buffer };

// Students share papers. Nothing here publishes anything: an admin has to approve each one.
@Controller('uploads')
export class UploadsController {
  constructor(private u: UploadsService) {}

  @Get('check') @UseGuards(JwtGuard)
  check(@Query() q: CheckQuery) { return this.u.check(q.unitCode, q.year, q.sitting); }

  // multipart/form-data: file (a PDF, at most 15 MB) plus the fields in ShareDto.
  @Post() @UseGuards(JwtGuard) @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024, files: 1 } }))
  create(@Req() req: any, @Body() dto: ShareDto, @UploadedFile() file?: Up) { return this.u.create(req.user.id, dto, file); }

  @Get('mine') @UseGuards(JwtGuard)
  mine(@Req() req: any) { return this.u.mine(req.user.id); }
}

@Controller('admin/uploads')
@UseGuards(JwtGuard)
export class AdminUploadsController {
  constructor(private u: UploadsService) {}

  @Get() @Roles('ADMIN')
  list(@Query('status') status?: string) { return this.u.adminList(status); }

  // The student's PDF, for the admin to read. Never cached, never public.
  @Get(':id/file') @Roles('ADMIN')
  async file(@Param('id') id: string, @Res() res: Response) {
    const { file, name } = await this.u.adminFile(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${name.replace(/[^A-Za-z0-9._-]/g, '_')}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    file.stream.pipe(res);
  }

  // The admin's browser sends the checked details plus the preview and page images it made from the PDF.
  @Post(':id/approve') @Roles('ADMIN')
  @UseInterceptors(FileFieldsInterceptor([{ name: 'preview', maxCount: 1 }, { name: 'pages', maxCount: 30 }], { limits: { fileSize: 20 * 1024 * 1024 } }))
  approve(@Param('id') id: string, @Body() dto: UploadPaperDto, @UploadedFiles() files: { preview?: Up[]; pages?: Up[] }) {
    return this.u.approve(id, dto, files?.preview?.[0], files?.pages ?? []);
  }

  @Post(':id/reject') @Roles('ADMIN')
  reject(@Param('id') id: string, @Body() dto: RejectDto) { return this.u.reject(id, dto.reason); }
}
