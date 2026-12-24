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
        $parts = parse_url($url);
        if (!is_array($parts)) return false;
        $scheme = strtolower($parts['scheme'] ?? '');
        return filter_var($url, FILTER_VALIDATE_URL)
            && in_array($scheme, ['http', 'https'], true)
            && empty($parts['user'])
            && empty($parts['pass']);
    }

    private function firebaseApiKey(): string
    {
        $key = trim((string)(getenv('FIREBASE_WEB_API_KEY') ?: ''));
        if ($key !== '') {
            return trim($key, " \t\n\r\0\x0B\"'");
        }

        $frontendEnvRoot = dirname(__DIR__, 3) . '/gasha-frontend';
        foreach ([$frontendEnvRoot . '/.env', $frontendEnvRoot . '/.env.local'] as $frontendEnv) {
            if (is_file($frontendEnv)) {
                $contents = @file_get_contents($frontendEnv) ?: '';
                if (preg_match('/^VITE_FIREBASE_API_KEY\\s*=\\s*([^\\r\\n#]*)/m', $contents, $matches)) {
                    return trim(trim($matches[1]), " \t\n\r\0\x0B\"'");
                }
            }
        }
        return '';
    }

    private function authenticatedUid(): string
    {
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if (!preg_match('/^Bearer\\s+(.+)$/i', trim($authorization), $matches)) {
            $this->json(['error' => 'Sign in before using the scanner.'], 401);
        }

        $apiKey = $this->firebaseApiKey();
        if ($apiKey === '') {
            $this->json(['error' => 'Firebase web API key is not configured for the PHP scanner.'], 503);
        }

        $ch = curl_init('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' . rawurlencode($apiKey));
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => json_encode(['idToken' => $matches[1]]),
            CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_TIMEOUT        => 8,
        ]);
        $body = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $failed = $body === false;
        curl_close($ch);

        if ($failed || $status >= 500 || $status === 0) {
            $this->json(['error' => 'Firebase authentication could not be checked right now.'], 503);
        }
        $data = json_decode((string)$body, true) ?: [];
        $account = $data['users'][0] ?? [];
        $uid = $account['localId'] ?? '';
        if ($status !== 200 || !is_string($uid) || $uid === '' || !empty($account['disabled'])) {
            $this->json(['error' => 'Your sign-in has expired. Sign in again.'], 401);
        }
        return $uid;
    }

    private function authorizeTarget(
        string $url,
        string $verificationMethod = 'dns',
        string $verificationPath = '',
        string $verificationToken = ''
    ): string
    {
        $uid = $this->authenticatedUid();
        $host = strtolower(rtrim((string)parse_url($url, PHP_URL_HOST), '.'));
        if (function_exists('idn_to_ascii')) {
            $host = strtolower((string)(idn_to_ascii($host) ?: $host));
        }
        if (
            $host === '' ||
            filter_var($host, FILTER_VALIDATE_IP) ||
            !str_contains($host, '.') ||
            !preg_match('/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/', $host)
        ) {
            $this->json(['error' => 'Verify ownership of a public domain before scanning it.'], 403);
        }

        $proofParts = explode(':', $verificationToken, 3);
        $expectedOwner = 'gasha-verification=' . $uid;
        $proofExpiry = isset($proofParts[1]) ? (int)$proofParts[1] : 0;
        $tokenIsValid = count($proofParts) === 3
            && hash_equals($expectedOwner, $proofParts[0])
            && $proofExpiry > (int)(microtime(true) * 1000)
            && preg_match('/^[a-f0-9]{48}$/', $proofParts[2]);

        if ($verificationMethod === 'dns') {
            $records = @dns_get_record('_gasha-verification.' . $host, DNS_TXT);
            $verified = false;
            foreach (is_array($records) ? $records : [] as $record) {
                $txt = (string)($record['txt'] ?? '');
                if ($txt === '' && isset($record['entries']) && is_array($record['entries'])) {
                    $txt = implode('', $record['entries']);
                }
                if ($tokenIsValid && hash_equals($verificationToken, $txt)) {
                    $verified = true;
                    break;
                }
            }
            if (!$verified) {
                $this->json(['error' => 'This hostname has no DNS verification record for your account. Verify it in GASHA before scanning.'], 403);
            }
        } elseif ($verificationMethod === 'http') {
            if (!$tokenIsValid || !preg_match('~^/\.well-known/gasha-verification/[a-f0-9]{32}\.txt$~', $verificationPath)) {
                $this->json(['error' => 'Website verification details are invalid. Verify the hostname again in GASHA.'], 403);
            }
            $ch = curl_init('https://' . $host . $verificationPath);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_CONNECTTIMEOUT => 4,
                CURLOPT_TIMEOUT        => 8,
                CURLOPT_HTTPHEADER     => ['Accept: text/plain'],
            ]);
            $body = curl_exec($ch);
            $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $failed = $body === false;
            curl_close($ch);
            if ($failed || $status !== 200 || trim((string)$body) !== $verificationToken) {
                $this->json(['error' => 'The website verification file is missing or does not match. Restore it and verify again.'], 403);
            }
        } else {
            $this->json(['error' => 'Choose a valid ownership verification method.'], 400);
        }

        $addressRecords = @dns_get_record($host, DNS_A | DNS_AAAA);
        $addresses = [];
        foreach (is_array($addressRecords) ? $addressRecords : [] as $record) {
            if (!empty($record['ip'])) $addresses[] = $record['ip'];
            if (!empty($record['ipv6'])) $addresses[] = $record['ipv6'];
        }
        if (!$addresses) {
            $this->json(['error' => 'The verified hostname must resolve to a public website before it can be scanned.'], 403);
        }
        foreach ($addresses as $address) {
            if (!filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                $this->json(['error' => 'The verified hostname must resolve only to public IP addresses before it can be scanned.'], 403);
            }
        }
        return $uid;
    }

    private function hostname(string $url): string
    {
        $host = strtolower(rtrim((string)parse_url($url, PHP_URL_HOST), '.'));
        if (function_exists('idn_to_ascii')) {
            $host = strtolower((string)(idn_to_ascii($host) ?: $host));
        }
        return $host;
    }

    private function scanMapPath(): string
    {
        return rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . '/gasha-zap-scan-map-' . substr(hash('sha256', __DIR__), 0, 12) . '.json';
    }

    private function saveScanOwner(string $scanId, string $uid, string $host): bool
    {
        if ($scanId === '') return false;
        $path = $this->scanMapPath();
        $file = @fopen($path, 'c+');
        if (!$file) return false;
        @chmod($path, 0600);
        $saved = false;
        if (flock($file, LOCK_EX)) {
            $raw = stream_get_contents($file);
            $records = json_decode($raw ?: '', true);
            $records = is_array($records) ? $records : [];
            $now = time();
            foreach ($records as $id => $item) {
                if (!is_array($item) || (int)($item['updatedAt'] ?? 0) < $now - 86400) unset($records[$id]);
            }
            $records[$scanId] = ['uid' => $uid, 'hostname' => $host, 'updatedAt' => $now];
            ftruncate($file, 0);
            rewind($file);
            $saved = fwrite($file, json_encode($records)) !== false;
            fflush($file);
            flock($file, LOCK_UN);
        }
        fclose($file);
        return $saved;
    }

    private function scanBelongsTo(string $scanId, string $uid, string $host): bool
    {
        $file = @fopen($this->scanMapPath(), 'c+');
        if (!$file) return false;
        $allowed = false;
        if (flock($file, LOCK_SH)) {
            $records = json_decode(stream_get_contents($file) ?: '', true);
            $item = is_array($records) ? ($records[$scanId] ?? null) : null;
            $allowed = is_array($item)
                && hash_equals((string)($item['uid'] ?? ''), $uid)
                && hash_equals((string)($item['hostname'] ?? ''), $host)
                && (int)($item['updatedAt'] ?? 0) >= time() - 86400;
            flock($file, LOCK_UN);
        }
        fclose($file);
        return $allowed;
    }

    private function requireOwnedScan(string $scanId, string $uid, string $host): void
    {
        if ($scanId === '' || !$this->scanBelongsTo($scanId, $uid, $host)) {
            $this->json(['error' => 'This scan does not belong to your account and verified hostname.'], 403);
        }
    }


    public function start(): void
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $url  = trim($body['url'] ?? '');
        $maxChildren = (int)($body['maxChildren'] ?? 15);
        if ($maxChildren < 1 || $maxChildren > 50) {
            $maxChildren = 15;
        }

        if (!$this->validUrl($url)) {
            $this->json(['error' => 'A valid http(s) URL is required'], 400);
        }
        $uid = $this->authorizeTarget(
            $url,
            (string)($body['verificationMethod'] ?? 'dns'),
            (string)($body['verificationPath'] ?? ''),
            (string)($body['verificationToken'] ?? '')
        );
        try {
            $spiderId = $this->zap->startSpider($url, $maxChildren);
            if (!$this->saveScanOwner($spiderId, $uid, $this->hostname($url))) {
                $this->zap->stopSpider($spiderId);
                $this->json(['error' => 'Could not record scan ownership.'], 503);
            }
            $this->json(['phase' => 'spider', 'url' => $url, 'spiderId' => $spiderId]);
        } catch (Throwable $e) {
            $this->json(['error' => $e->getMessage()], 502);
        }
    }


    public function startActive(): void
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $url  = trim($body['url'] ?? '');
        if (!$this->validUrl($url)) {
            $this->json(['error' => 'A valid http(s) URL is required'], 400);
        }
        $uid = $this->authorizeTarget(
            $url,
            (string)($body['verificationMethod'] ?? 'dns'),
            (string)($body['verificationPath'] ?? ''),
            (string)($body['verificationToken'] ?? '')
        );
        try {
            $scanId = $this->zap->startActiveScan($url);
            if (!$this->saveScanOwner($scanId, $uid, $this->hostname($url))) {
                $this->zap->stopActiveScan($scanId);
                $this->json(['error' => 'Could not record scan ownership.'], 503);
            }
            $this->json(['phase' => 'active', 'scanId' => $scanId]);
        } catch (Throwable $e) {
            $this->json(['error' => $e->getMessage()], 502);
        }
    }


    public function stop(): void
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $spiderId = trim($body['spiderId'] ?? '');
        $scanId   = trim($body['scanId'] ?? '');
        $url = trim($body['url'] ?? '');
        if (!$this->validUrl($url)) {
            $this->json(['error' => 'A valid scan URL is required.'], 400);
        }
        $uid = $this->authorizeTarget(
            $url,
            (string)($body['verificationMethod'] ?? 'dns'),
            (string)($body['verificationPath'] ?? ''),
            (string)($body['verificationToken'] ?? '')
        );
        $host = $this->hostname($url);
        if ($spiderId === '' && $scanId === '') {
            $this->json(['error' => 'A scan id is required.'], 400);
        }
        if ($spiderId !== '') $this->requireOwnedScan($spiderId, $uid, $host);
        if ($scanId !== '') $this->requireOwnedScan($scanId, $uid, $host);
        try {
            if ($spiderId !== '') {
                $this->zap->stopSpider($spiderId);
            }
            if ($scanId !== '') {
                $this->zap->stopActiveScan($scanId);
            }
            $this->json(['success' => true, 'stopped' => true]);
        } catch (Throwable $e) {
            $this->json(['error' => $e->getMessage()], 502);
        }
    }


    public function status(): void
    {
        $url = trim($_GET['url'] ?? '');
        if (!$this->validUrl($url)) {
            $this->json(['error' => 'A valid scan URL is required.'], 400);
        }
        $uid = $this->authorizeTarget(
            $url,
            (string)($_GET['verificationMethod'] ?? 'dns'),
            (string)($_GET['verificationPath'] ?? ''),
            (string)($_GET['verificationToken'] ?? '')
        );
        $host = $this->hostname($url);
        try {
            $scanId = $_GET['scanId'] ?? '';
            $spiderId = $_GET['spiderId'] ?? '';
            if ($scanId === '' && $spiderId === '') {
                $this->json(['error' => 'A scan id is required.'], 400);
            }
            if ($scanId !== '') $this->requireOwnedScan($scanId, $uid, $host);
            if ($spiderId !== '') $this->requireOwnedScan($spiderId, $uid, $host);
            $phase = 'spider';
            $progress = 0;

            if ($scanId !== '') {
                $progress = $this->zap->activeScanStatus($scanId);
                $phase = $progress >= 100 ? 'done' : 'active';
            } elseif ($spiderId !== '') {
                $progress = $this->zap->spiderStatus($spiderId);
                $phase = $progress >= 100 ? 'spider_done' : 'spider';
            }

            $liveSummary = $this->zap->alertsSummary($url);

            $this->json([
                'phase'         => $phase,
                'progress'      => $progress,
                'alertsSummary' => $liveSummary,
            ]);
        } catch (Throwable $e) {
            $this->json(['error' => $e->getMessage()], 502);
        }
    }


    public function results(): void
    {
        $url = $_GET['url'] ?? '';
        if (!$this->validUrl($url)) {
            $this->json(['error' => 'Valid url required'], 400);
        }
        $this->authorizeTarget(
            $url,
            (string)($_GET['verificationMethod'] ?? 'dns'),
            (string)($_GET['verificationPath'] ?? ''),
            (string)($_GET['verificationToken'] ?? '')
        );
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
                        'evidence'    => $a['evidence'] ?? '',
                        'cweid'       => $a['cweid'] ?? '',
                        'wascid'      => $a['wascid'] ?? '',
                        'reference'   => $a['reference'] ?? '',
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
