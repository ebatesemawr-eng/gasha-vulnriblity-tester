<?php

class NewsService
{
    private string $feedUrl = 'https://feeds.feedburner.com/TheHackersNews';
    private string $cacheFile;
    private int $cacheTtl = 600; // 10 minutes

    public function __construct()
    {
        $this->cacheFile = sys_get_temp_dir() . '/gasha_hacking_news_cache.json';
    }

    public function getHackingNews(bool $forceRefresh = false): array
    {
        if (!$forceRefresh && file_exists($this->cacheFile)) {
            $mtime = filemtime($this->cacheFile);
            if ((time() - $mtime) < $this->cacheTtl) {
                $cached = file_get_contents($this->cacheFile);
                if ($cached !== false) {
                    $data = json_decode($cached, true);
                    if (is_array($data) && !empty($data)) {
                        return $data;
                    }
                }
            }
        }

        $articles = $this->fetchFromRss();

        if (!empty($articles)) {
            @file_put_contents($this->cacheFile, json_encode($articles));
            return $articles;
        }

        // Fallback to cache even if expired if fetch fails
        if (file_exists($this->cacheFile)) {
            $cached = file_get_contents($this->cacheFile);
            if ($cached !== false) {
                $data = json_decode($cached, true);
                if (is_array($data)) {
                    return $data;
                }
            }
        }

        return [];
    }

    private function fetchFromRss(): array
    {
        $ch = curl_init($this->feedUrl);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_USERAGENT      => 'Mozilla/5.0 (GASHA Threat Intel Scanner/1.0)',
            CURLOPT_TIMEOUT        => 12,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $xml = curl_exec($ch);
        $err = curl_error($ch);
        curl_close($ch);

        if ($xml === false || empty($xml)) {
            return [];
        }

        return $this->parseRss($xml);
    }

    private function parseRss(string $xml): array
    {
        preg_match_all('/<item>(.*?)<\/item>/s', $xml, $matches);
        if (empty($matches[1])) {
            return [];
        }

        $articles = [];
        $index = 0;

        foreach ($matches[1] as $item) {
            preg_match('/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/s', $item, $t);
            preg_match('/<link>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/link>/s', $item, $l);
            preg_match('/<description>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/description>/s', $item, $d);
            preg_match('/<pubDate>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/pubDate>/s', $item, $p);
            preg_match('/<enclosure[^>]+url=[\"\']([^\s\"\']+)[\"\']/i', $item, $img);

            $title = trim(html_entity_decode(strip_tags($t[1] ?? '')));
            $link  = trim($l[1] ?? '');
            $rawDesc = html_entity_decode(strip_tags($d[1] ?? ''));
            // Normalize whitespace
            $desc = trim(preg_replace('/\s+/', ' ', $rawDesc));
            $pubDateStr = trim($p[1] ?? '');
            $timestamp = !empty($pubDateStr) ? strtotime($pubDateStr) : time();
            $timeAgo = $this->timeAgo($timestamp);
            $formattedDate = $timestamp ? date('M j, Y • H:i', $timestamp) : 'Recently';

            $image = $img[1] ?? null;
            if (!$image) {
                // Try looking for <media:thumbnail> or img src inside description
                if (preg_match('/<media:thumbnail[^>]+url=[\"\']([^\s\"\']+)[\"\']/i', $item, $mImg)) {
                    $image = $mImg[1];
                } elseif (preg_match('/<img[^>]+src=[\"\']([^\s\"\']+)[\"\']/i', $item, $dImg)) {
                    $image = $dImg[1];
                }
            }

            $category = $this->classifyCategory($title, $desc);

            $articles[] = [
                'id'            => 'thn-' . md5($link ?: (string)$index),
                'title'         => $title,
                'link'          => $link,
                'description'   => $desc,
                'published_at'  => $formattedDate,
                'timestamp'     => $timestamp,
                'time_ago'      => $timeAgo,
                'image'         => $image,
                'category'      => $category,
                'source'        => 'The Hacker News',
                'source_badge'  => 'Verified Intel',
            ];
            $index++;
        }

        return $articles;
    }

    private function classifyCategory(string $title, string $desc): string
    {
        $text = strtolower($title . ' ' . $desc);

        if (preg_match('/(ransomware|lockbit|blackcat|encryptor|ransom)/i', $text)) {
            return 'Ransomware';
        }
        if (preg_match('/(malware|trojan|backdoor|loader|stealer|spyware|botnet|infostealer|rootkit)/i', $text)) {
            return 'Malware';
        }
        if (preg_match('/(zero-day|0-day|cve-|vulnerability|exploit|rce|arbitrary code|flaw|bypass|injection)/i', $text)) {
            return 'Vulnerabilities & Exploits';
        }
        if (preg_match('/(breach|leak|heist|stolen|hacked|fbi|intrusion|unauthorized|crypto heist|drained)/i', $text)) {
            return 'Breaches & Cyber Attacks';
        }
        if (preg_match('/(state-sponsored|apt|china|russia|north korea|iran|espionage|cyberwar)/i', $text)) {
            return 'Nation-State Threats';
        }

        return 'Hacking Intel';
    }

    private function timeAgo(int $timestamp): string
    {
        $diff = time() - $timestamp;
        if ($diff < 60) {
            return 'Just now';
        }
        if ($diff < 3600) {
            $mins = max(1, (int)($diff / 60));
            return $mins . 'm ago';
        }
        if ($diff < 86400) {
            $hrs = (int)($diff / 3600);
            return $hrs . 'h ago';
        }
        $days = (int)($diff / 86400);
        if ($days === 1) {
            return 'Yesterday';
        }
        return $days . 'd ago';
    }
}
