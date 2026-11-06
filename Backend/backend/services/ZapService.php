<?php

class ZapService
{
    private string $baseUrl;
    private string $apiKey;

    public function __construct()
    {
        $this->baseUrl = getenv('ZAP_BASE_URL') ?: 'http://127.0.0.1:8080';
        $key = getenv('ZAP_API_KEY');
        if (!$key) {
            $configFile = (getenv('HOME') ?: '/home/kali') . '/.ZAP/config.xml';
            if (file_exists($configFile)) {
                $xml = @file_get_contents($configFile) ?: '';
                if (preg_match('/<key>([^<]+)<\/key>/', $xml, $m)) {
                    $key = trim($m[1]);
                }
            }
        }
        $this->apiKey = $key ?: '57s7vhtg5m02aig2qfmea3ukr1';
    }

    public function request(string $path, array $params = []): array
    {
        $params['apikey'] = $this->apiKey;
        $url = $this->baseUrl . $path . '?' . http_build_query($params);

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 60,
        ]);
        $body = curl_exec($ch);
        if ($body === false) {
            $err = curl_error($ch);
            curl_close($ch);
            throw new RuntimeException('ZAP request failed: ' . $err);
        }
        curl_close($ch);

        $data = json_decode($body, true) ?? [];
        if (isset($data['code'])) {
            throw new RuntimeException('ZAP error: ' . ($data['message'] ?? $data['code']));
        }
        return $data;
    }

    public function version(): array
    {
        return $this->request('/JSON/core/view/version/');
    }

    public function startSpider(string $url, int $maxChildren = 15): string
    {
        $this->request('/JSON/core/action/deleteAllAlerts/');
        // Configure spider options so crawling real sites finishes quickly and doesn't run forever
        try {
            $this->request('/JSON/spider/action/setOptionMaxDepth/', ['Integer' => 3]);
            $this->request('/JSON/spider/action/setOptionMaxDuration/', ['Integer' => 2]);
        } catch (Throwable $e) {}

        try {
            $this->request('/JSON/core/action/accessUrl/', ['url' => $url]);
        } catch (Throwable $e) {
            // Non-fatal: if accessUrl fails (e.g. self-signed cert or redirect), the spider will still attempt to crawl
        }
        $r = $this->request('/JSON/spider/action/scan/', [
            'url'         => $url,
            'maxChildren' => $maxChildren,
            'recurse'     => 'true',
        ]);
        return (string)($r['scan'] ?? '');
    }

    public function stopSpider(string $scanId = ''): void
    {
        if ($scanId !== '') {
            $this->request('/JSON/spider/action/stop/', ['scanId' => $scanId]);
        } else {
            $this->request('/JSON/spider/action/stopAllScans/');
        }
    }

    public function spiderStatus(string $scanId): int
    {
        $r = $this->request('/JSON/spider/view/status/', ['scanId' => $scanId]);
        return (int)($r['status'] ?? 0);
    }

    public function startActiveScan(string $url): string
    {
        // Limit active scan duration per rule and overall so testing real targets is fast and responsive
        try {
            $this->request('/JSON/ascan/action/setOptionMaxRuleDurationInMins/', ['Integer' => 1]);
            $this->request('/JSON/ascan/action/setOptionMaxScanDurationInMins/', ['Integer' => 3]);
        } catch (Throwable $e) {}

        $r = $this->request('/JSON/ascan/action/scan/', [
            'url'         => $url,
            'recurse'     => 'true',
            'inScopeOnly' => 'false',
        ]);
        return (string)($r['scan'] ?? '');
    }

    public function stopActiveScan(string $scanId = ''): void
    {
        if ($scanId !== '') {
            $this->request('/JSON/ascan/action/stop/', ['scanId' => $scanId]);
        } else {
            $this->request('/JSON/ascan/action/stopAllScans/');
        }
    }

    public function activeScanStatus(string $scanId): int
    {
        $r = $this->request('/JSON/ascan/view/status/', ['scanId' => $scanId]);
        return (int)($r['status'] ?? 0);
    }

    public function alertsSummary(string $baseUrl = ''): array
    {
        try {
            $params = [];
            if ($baseUrl !== '') {
                $params['baseurl'] = $baseUrl;
            }
            $r = $this->request('/JSON/core/view/alertsSummary/', $params);
            return $r['alertsSummary'] ?? ['High' => 0, 'Medium' => 0, 'Low' => 0, 'Informational' => 0];
        } catch (Throwable $e) {
            return ['High' => 0, 'Medium' => 0, 'Low' => 0, 'Informational' => 0];
        }
    }

    public function alerts(string $baseUrl): array
    {
        // 1. Try exact baseUrl
        $r = $this->request('/JSON/core/view/alerts/', ['baseurl' => $baseUrl]);
        $alerts = $r['alerts'] ?? [];
        if (!empty($alerts)) {
            return $alerts;
        }

        // 2. Try trailing slash toggle
        $altSlash = str_ends_with($baseUrl, '/') ? rtrim($baseUrl, '/') : $baseUrl . '/';
        $r = $this->request('/JSON/core/view/alerts/', ['baseurl' => $altSlash]);
        $alerts = $r['alerts'] ?? [];
        if (!empty($alerts)) {
            return $alerts;
        }

        // 3. Try opposite scheme (http <-> https)
        $parsed = parse_url($baseUrl);
        $host = $parsed['host'] ?? '';
        $scheme = $parsed['scheme'] ?? 'http';
        $altScheme = ($scheme === 'https') ? 'http' : 'https';
        $path = $parsed['path'] ?? '/';
        $altSchemeUrl = $altScheme . '://' . $host . $path;
        $r = $this->request('/JSON/core/view/alerts/', ['baseurl' => $altSchemeUrl]);
        $alerts = $r['alerts'] ?? [];
        if (!empty($alerts)) {
            return $alerts;
        }

        // 4. Try www vs non-www
        $altHost = str_starts_with($host, 'www.') ? substr($host, 4) : 'www.' . $host;
        $altWwwUrl = $scheme . '://' . $altHost . $path;
        $r = $this->request('/JSON/core/view/alerts/', ['baseurl' => $altWwwUrl]);
        $alerts = $r['alerts'] ?? [];
        if (!empty($alerts)) {
            return $alerts;
        }

        // 5. Fallback: retrieve all session alerts and match by root domain
        $all = $this->request('/JSON/core/view/alerts/');
        $allAlerts = $all['alerts'] ?? [];
        if (empty($allAlerts)) {
            return [];
        }

        $cleanHost = preg_replace('/^www\./i', '', strtolower($host));
        $filtered = [];
        foreach ($allAlerts as $a) {
            $alertHost = parse_url($a['url'] ?? '', PHP_URL_HOST);
            if ($alertHost) {
                $cleanAlertHost = preg_replace('/^www\./i', '', strtolower($alertHost));
                if ($cleanAlertHost === $cleanHost || str_ends_with($cleanAlertHost, '.' . $cleanHost) || str_ends_with($cleanHost, '.' . $cleanAlertHost)) {
                    $filtered[] = $a;
                }
            } else {
                $filtered[] = $a;
            }
        }
        return !empty($filtered) ? $filtered : $allAlerts;
    }
}
