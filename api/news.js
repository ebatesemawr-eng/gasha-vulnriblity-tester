// Vercel Serverless Function: GET /api/news
// Real-time Cyber Threat Intelligence Aggregator from The Hacker News

const RSS_FEEDS = [
  'https://feeds.feedburner.com/TheHackersNews',
  'https://thehackernews.com/feeds/posts/default?alt=rss',
];

function decodeHtmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code));
}

function stripTags(html) {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, '');
}

function classifyCategory(title = '', desc = '') {
  const text = `${title} ${desc}`.toLowerCase();
  if (/(ransomware|lockbit|blackcat|encryptor|ransom|darkside|clop)/i.test(text)) {
    return 'Ransomware';
  }
  if (/(malware|trojan|backdoor|loader|stealer|spyware|botnet|infostealer|rootkit|payload|dropper)/i.test(text)) {
    return 'Malware';
  }
  if (/(zero-day|0-day|cve-\d+|vulnerability|exploit|rce|arbitrary code|flaw|bypass|injection|poc|patch tuesday)/i.test(text)) {
    return 'Vulnerabilities & Exploits';
  }
  if (/(breach|leak|heist|stolen|hacked|fbi|intrusion|unauthorized|crypto heist|drained|compromise|data breach)/i.test(text)) {
    return 'Breaches & Cyber Attacks';
  }
  if (/(state-sponsored|apt\d+|china|russia|north korea|iran|espionage|cyberwar|gru|svr|sandworm|lazarus)/i.test(text)) {
    return 'Nation-State Threats';
  }
  return 'Hacking Intel';
}

function timeAgo(timestamp) {
  const diff = Math.floor(Date.now() / 1000) - timestamp;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  const days = Math.floor(diff / 86400);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

function formatDate(timestamp) {
  if (!timestamp) return 'Recently';
  const d = new Date(timestamp * 1000);
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const month = months[d.getUTCMonth()];
  const day = d.getUTCDate();
  const year = d.getUTCFullYear();
  const hours = String(d.getUTCHours()).padStart(2, '0');
  const mins = String(d.getUTCMinutes()).padStart(2, '0');
  return `${month} ${day}, ${year} • ${hours}:${mins}`;
}

function parseRss(xml) {
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  const articles = [];

  for (let i = 0; i < itemMatches.length; i++) {
    const item = itemMatches[i];

    const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const linkMatch = item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i);
    const descMatch = item.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i);
    const pubDateMatch = item.match(/<pubDate>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/pubDate>/i);

    const rawTitle = titleMatch ? titleMatch[1] : '';
    const rawLink = linkMatch ? linkMatch[1] : '';
    const rawDesc = descMatch ? descMatch[1] : '';
    const rawPubDate = pubDateMatch ? pubDateMatch[1] : '';

    const title = decodeHtmlEntities(stripTags(rawTitle)).trim();
    const link = rawLink.trim();
    const description = decodeHtmlEntities(stripTags(rawDesc)).replace(/\s+/g, ' ').trim();

    // Image extraction from enclosure, media:thumbnail, or img tag inside description
    let image = null;
    const mediaThumb = item.match(/<media:thumbnail[^>]+url=["']([^"'\s]+)["']/i);
    const mediaContent = item.match(/<media:content[^>]+url=["']([^"'\s]+)["']/i);
    const enclosure = item.match(/<enclosure[^>]+url=["']([^"'\s]+)["']/i);
    const descImg = rawDesc.match(/<img[^>]+src=["']([^"'\s]+)["']/i);

    if (mediaThumb && mediaThumb[1]) {
      image = mediaThumb[1];
    } else if (mediaContent && mediaContent[1]) {
      image = mediaContent[1];
    } else if (enclosure && enclosure[1]) {
      image = enclosure[1];
    } else if (descImg && descImg[1]) {
      image = descImg[1];
    }

    const parsedTime = rawPubDate ? Date.parse(rawPubDate) : Date.now();
    const timestamp = Math.floor(isNaN(parsedTime) ? Date.now() / 1000 : parsedTime / 1000);
    const category = classifyCategory(title, description);

    let hash = 0;
    const hashSource = link || title || String(i);
    for (let c = 0; c < hashSource.length; c++) {
      hash = ((hash << 5) - hash) + hashSource.charCodeAt(c);
      hash |= 0;
    }
    const id = `thn-${Math.abs(hash).toString(16)}`;

    articles.push({
      id,
      title,
      link,
      description,
      published_at: formatDate(timestamp),
      timestamp,
      time_ago: timeAgo(timestamp),
      image,
      category,
      source: 'The Hacker News',
      source_badge: 'Verified Intel',
    });
  }

  return articles;
}

export default async function handler(req, res) {
  // CORS & caching headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    let xml = null;
    for (const feedUrl of RSS_FEEDS) {
      try {
        const resp = await fetch(feedUrl, {
          signal: AbortSignal.timeout(7000),
          headers: {
            'User-Agent': 'Mozilla/5.0 (GASHA Cyber Threat Intel Feed/2.0; +https://gasha.security)',
            'Accept': 'application/rss+xml, application/xml, text/xml, */*',
          },
        });
        if (resp.ok) {
          xml = await resp.text();
          if (xml && xml.includes('<item>')) break;
        }
      } catch (e) {
        // try next feed
      }
    }

    if (!xml) {
      throw new Error('Unable to fetch live threat feed from upstream sources.');
    }

    let articles = parseRss(xml);

    // Apply filtering
    const { category, search, refresh } = req.query || {};

    if (category && category !== 'All') {
      articles = articles.filter(
        (a) => a.category && a.category.toLowerCase() === String(category).toLowerCase()
      );
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      articles = articles.filter(
        (a) =>
          (a.title && a.title.toLowerCase().includes(q)) ||
          (a.description && a.description.toLowerCase().includes(q))
      );
    }

    const categories = [
      'All',
      'Malware',
      'Ransomware',
      'Vulnerabilities & Exploits',
      'Breaches & Cyber Attacks',
      'Nation-State Threats',
      'Hacking Intel',
    ];

    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.status(200).json({
      success: true,
      source: 'The Hacker News',
      description: 'Real-time Hacking Incidents, Exploits & Threat Intelligence',
      categories,
      total: articles.length,
      articles,
      cached: !refresh,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: `Failed to fetch hacking news: ${err.message}`,
      articles: [],
    });
  }
}
