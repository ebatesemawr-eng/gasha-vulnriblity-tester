<?php

class ScanController
{
    private ZapService $zap;

    public function __construct()
    {
        $this->zap = new ZapService();
    }

    private function json(array $data, int $code = 200): void
    {
        http_response_code($code);
        header('Content-Type: application/json');
        echo json_encode($data);
        exit;
    }

    private function validUrl(string $url): bool
    {
        $scheme = parse_url($url, PHP_URL_SCHEME);
        return filter_var($url, FILTER_VALIDATE_URL) && in_array($scheme, ['http', 'https'], true);
    }

    // POST /api/scan   body: {"url": "http://..."}
    public function start(): void
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $url  = trim($body['url'] ?? '');
        if (!$this->validUrl($url)) {
            $this->json(['error' => 'A valid http(s) URL is required'], 400);
        }
        try {
            $spiderId = $this->zap->startSpider($url);
            $this->json(['phase' => 'spider', 'url' => $url, 'spiderId' => $spiderId]);
        } catch (Throwable $e) {
            $this->json(['error' => $e->getMessage()], 502);
        }
    }

    // POST /api/scan/active   body: {"url": "..."}  (call once the spider is at 100)
    public function startActive(): void
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $url  = trim($body['url'] ?? '');
        if (!$this->validUrl($url)) {
            $this->json(['error' => 'A valid http(s) URL is required'], 400);
        }
        try {
            $scanId = $this->zap->startActiveScan($url);
            $this->json(['phase' => 'active', 'scanId' => $scanId]);
        } catch (Throwable $e) {
            $this->json(['error' => $e->getMessage()], 502);
        }
    }

    // GET /api/scan/status?spiderId=...   or   ?scanId=...
    public function status(): void
    {
        try {
            if (isset($_GET['scanId']) && $_GET['scanId'] !== '') {
                $p = $this->zap->activeScanStatus($_GET['scanId']);
                $this->json(['phase' => $p >= 100 ? 'done' : 'active', 'progress' => $p]);
            }
            $p = $this->zap->spiderStatus($_GET['spiderId'] ?? '');
            $this->json(['phase' => 'spider', 'progress' => $p]);
        } catch (Throwable $e) {
            $this->json(['error' => $e->getMessage()], 502);
        }
    }

    // GET /api/scan/results?url=...
    public function results(): void
    {
        $url = $_GET['url'] ?? '';
        if (!$this->validUrl($url)) {
            $this->json(['error' => 'Valid url required'], 400);
        }
        try {
            $counts = ['High' => 0, 'Medium' => 0, 'Low' => 0, 'Informational' => 0];
            $groups = [];
            foreach ($this->zap->alerts($url) as $a) {
                $risk = $a['risk'] ?? 'Informational';
                $name = $a['alert'] ?? '';
                $key  = $risk . '|' . $name;
                if (!isset($groups[$key])) {
                    $groups[$key] = [
                        'name'        => $name,
                        'risk'        => $risk,
                        'description' => $a['description'] ?? '',
                        'solution'    => $a['solution'] ?? '',
                        'urls'        => [],
                    ];
                }
                $u = $a['url'] ?? '';
                if ($u !== '' && !in_array($u, $groups[$key]['urls'], true)) {
                    $groups[$key]['urls'][] = $u;
                }
            }
            $order = ['High' => 0, 'Medium' => 1, 'Low' => 2, 'Informational' => 3];
            $items = array_values($groups);
            foreach ($items as &$i) {
                $i['count'] = count($i['urls']);
                if (isset($counts[$i['risk']])) {
                    $counts[$i['risk']]++;
                }
            }
            unset($i);
            usort($items, fn($x, $y) => ($order[$x['risk']] ?? 9) <=> ($order[$y['risk']] ?? 9));
            $this->json(['summary' => $counts, 'alerts' => $items]);
        } catch (Throwable $e) {
            $this->json(['error' => $e->getMessage()], 502);
        }
    }
}
