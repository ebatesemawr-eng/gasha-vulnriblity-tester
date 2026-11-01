<?php

class ZapService
{
    private string $baseUrl;
    private string $apiKey;

    public function __construct()
    {
        $this->baseUrl = getenv('ZAP_BASE_URL') ?: 'http://127.0.0.1:8080';
        $this->apiKey  = getenv('ZAP_API_KEY') ?: '';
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

    public function startSpider(string $url): string
    {
        $this->request('/JSON/core/action/deleteAllAlerts/');
        $this->request('/JSON/core/action/accessUrl/', ['url' => $url]);
        $r = $this->request('/JSON/spider/action/scan/', ['url' => $url]);
        return (string)($r['scan'] ?? '');
    }

    public function spiderStatus(string $scanId): int
    {
        $r = $this->request('/JSON/spider/view/status/', ['scanId' => $scanId]);
        return (int)($r['status'] ?? 0);
    }

    public function startActiveScan(string $url): string
    {
        $r = $this->request('/JSON/ascan/action/scan/', ['url' => $url]);
        return (string)($r['scan'] ?? '');
    }

    public function activeScanStatus(string $scanId): int
    {
        $r = $this->request('/JSON/ascan/view/status/', ['scanId' => $scanId]);
        return (int)($r['status'] ?? 0);
    }

    public function alerts(string $baseUrl): array
    {
        $r = $this->request('/JSON/core/view/alerts/', ['baseurl' => $baseUrl]);
        return $r['alerts'] ?? [];
    }
}
