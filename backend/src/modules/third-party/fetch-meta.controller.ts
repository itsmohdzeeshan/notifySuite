import { Controller, Get, Query, Res } from '@nestjs/common';
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { Response } from 'express';

@Controller('fetch-meta')
export class FetchMetaController {
  @Get()
  async fetchMeta(@Query('url') url: string, @Res() res: Response) {
    if (!url) {
      return res.status(400).json({ error: 'Missing url parameter' });
    }
    try {
      const response = await fetch(url);
      const html = await response.text();
      const $ = cheerio.load(html);
      // Improved extraction logic
      const title =
        $('title').text() ||
        $('meta[property="og:title"]').attr('content') ||
        $('meta[name="twitter:title"]').attr('content') ||
        '';
      const description =
        $('meta[name="description"]').attr('content') ||
        $('meta[property="og:description"]').attr('content') ||
        $('meta[name="twitter:description"]').attr('content') ||
        '';
      // Prefer favicon/apple-touch-icon for logo
      let logoUrl =
        $('link[rel="apple-touch-icon"]').attr('href') ||
        $('link[rel="shortcut icon"]').attr('href') ||
        $('link[rel="icon"]').attr('href') ||
        $('meta[property="og:logo"]').attr('content') ||
        $('meta[property="og:image"]').attr('content') ||
        '';
      // If logoUrl is a relative path, resolve it
      if (logoUrl && !/^https?:\/\//i.test(logoUrl)) {
        try {
          const base = new URL(url);
          logoUrl = new URL(logoUrl, base).toString();
        } catch {}
      }
      // Image for preview (not logo)
      const image =
        $('meta[property="og:image"]').attr('content') ||
        $('meta[name="twitter:image"]').attr('content') ||
        '';
      res.json({
        title,
        description,
        image,
        logoUrl,
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch metadata' });
    }
  }
}
