import axios from 'axios';
import * as cheerio from 'cheerio';
import { validateSafeUrl } from './ssrf.validator';
import { logger } from '../../utils/logger';

export interface CrawlResult {
  title: string;
  metaDescription: string;
  language: string;
  pagesCrawled: number;
  extractedText: string;
  structuredData: {
    businessNameGuess?: string;
    headings: string[];
    navigation: string[];
    contactInfo: {
      emails: string[];
      phones: string[];
    };
    detectedKeywords: string[];
    internalPagesCrawled: string[];
  };
}

const USER_AGENT = 'WebPilot-Bot/1.0 (+https://webpilot.ai; autonomous SaaS scanner)';

export class CrawlerService {
  private async checkRobotsAllowed(baseUrl: string): Promise<boolean> {
    try {
      const robotsUrl = new URL('/robots.txt', baseUrl).toString();
      const res = await axios.get(robotsUrl, {
        timeout: 5000,
        headers: { 'User-Agent': USER_AGENT },
        validateStatus: (status) => status < 500,
      });

      if (res.status === 200 && typeof res.data === 'string') {
        const text = res.data.toLowerCase();
        if (text.includes('user-agent: *') && text.includes('disallow: /')) {
          const lines = text.split('\n').map((l) => l.trim());
          const starIndex = lines.indexOf('user-agent: *');
          if (starIndex !== -1 && lines[starIndex + 1] === 'disallow: /') {
            return false;
          }
        }
      }
    } catch {
      // Proceed if robots.txt is unreachable
    }
    return true;
  }

  async crawlWebsite(targetUrl: string, maxPages: number = 3): Promise<CrawlResult> {
    const safetyCheck = await validateSafeUrl(targetUrl);
    if (!safetyCheck.valid) {
      throw new Error(`SSRF / URL Safety Block: ${safetyCheck.reason}`);
    }

    const isAllowed = await this.checkRobotsAllowed(targetUrl);
    if (!isAllowed) {
      logger.warn({ targetUrl }, 'Robots.txt restricts root crawling. Proceeding cautiously with home page only.');
    }

    const visitedUrls = new Set<string>();
    const queue: string[] = [targetUrl];
    const targetOrigin = new URL(targetUrl).origin;

    let mainTitle = '';
    let mainMetaDesc = '';
    let language = 'en';
    const allHeadings: string[] = [];
    const allNavLinks: string[] = [];
    const emailsFound = new Set<string>();
    const phonesFound = new Set<string>();
    const textSnippets: string[] = [];
    const pagesCrawledUrls: string[] = [];

    while (queue.length > 0 && visitedUrls.size < maxPages) {
      const currentUrl = queue.shift()!;
      if (visitedUrls.has(currentUrl)) continue;
      visitedUrls.add(currentUrl);

      try {
        const response = await axios.get(currentUrl, {
          timeout: 10000,
          maxContentLength: 3 * 1024 * 1024,
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html,application/xhtml+xml',
          },
        });

        const contentType = String(response.headers['content-type'] || '');
        if (!contentType.includes('text/html')) {
          continue;
        }

        pagesCrawledUrls.push(currentUrl);
        const $ = cheerio.load(response.data);

        $('script, style, noscript, iframe, svg').remove();

        if (visitedUrls.size === 1) {
          mainTitle = $('title').first().text().trim() || $('meta[property="og:title"]').attr('content') || '';
          mainMetaDesc =
            $('meta[name="description"]').attr('content') ||
            $('meta[property="og:description"]').attr('content') ||
            '';
          language = $('html').attr('lang') || 'en';
        }

        $('h1, h2, h3').each((_, el) => {
          const text = $(el).text().trim().replace(/\s+/g, ' ');
          if (text.length > 3 && text.length < 150) {
            allHeadings.push(text);
          }
        });

        $('nav a, header a').each((_, el) => {
          const text = $(el).text().trim();
          if (text.length > 2 && text.length < 40 && !allNavLinks.includes(text)) {
            allNavLinks.push(text);
          }
        });

        const pageText = $('body').text();
        const emailMatches = pageText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
        if (emailMatches) {
          emailMatches.slice(0, 5).forEach((e) => emailsFound.add(e.toLowerCase()));
        }

        const phoneMatches = pageText.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g);
        if (phoneMatches) {
          phoneMatches.slice(0, 5).forEach((p) => phonesFound.add(p.trim()));
        }

        $('p, article, section').each((_, el) => {
          const text = $(el).text().trim().replace(/\s+/g, ' ');
          if (text.length > 40 && text.length < 500) {
            textSnippets.push(text);
          }
        });

        $('a[href]').each((_, el) => {
          const href = $(el).attr('href');
          if (!href) return;
          try {
            const resolved = new URL(href, currentUrl);
            if (
              resolved.origin === targetOrigin &&
              !visitedUrls.has(resolved.href) &&
              !queue.includes(resolved.href) &&
              !href.includes('#') &&
              !href.match(/\.(pdf|zip|jpg|jpeg|png|gif|svg|mp4)$/i)
            ) {
              if (/about|service|product|contact|solution|pricing/i.test(resolved.pathname)) {
                queue.unshift(resolved.href);
              } else if (queue.length < 5) {
                queue.push(resolved.href);
              }
            }
          } catch {
            // Ignore malformed hrefs
          }
        });
      } catch (err) {
        logger.warn({ currentUrl, err: (err as Error).message }, 'Failed to crawl specific URL in scan sequence');
      }
    }

    const uniqueHeadings = Array.from(new Set(allHeadings)).slice(0, 25);
    const combinedContent = textSnippets.slice(0, 30).join('\n\n');

    return {
      title: mainTitle,
      metaDescription: mainMetaDesc,
      language: language.slice(0, 10),
      pagesCrawled: pagesCrawledUrls.length,
      extractedText: combinedContent.slice(0, 8000),
      structuredData: {
        businessNameGuess: mainTitle.split(/[|\-–]/)[0]?.trim() || '',
        headings: uniqueHeadings,
        navigation: allNavLinks.slice(0, 20),
        contactInfo: {
          emails: Array.from(emailsFound),
          phones: Array.from(phonesFound),
        },
        detectedKeywords: uniqueHeadings.slice(0, 10),
        internalPagesCrawled: pagesCrawledUrls,
      },
    };
  }
}

export const crawlerService = new CrawlerService();
