<?php

require_once __DIR__ . '/../services/NewsService.php';

class NewsController
{
    private NewsService $newsService;

    public function __construct()
    {
        $this->newsService = new NewsService();
    }

    private function json(array $data, int $code = 200): void
    {
        http_response_code($code);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }

    // GET /api/news
    public function index(): void
    {
        try {
            $forceRefresh = isset($_GET['refresh']) && $_GET['refresh'] === '1';
            $articles = $this->newsService->getHackingNews($forceRefresh);

            $category = trim($_GET['category'] ?? '');
            $search = trim($_GET['search'] ?? '');

            if ($category !== '' && $category !== 'All') {
                $articles = array_values(array_filter($articles, function ($a) use ($category) {
                    return strcasecmp($a['category'], $category) === 0;
                }));
            }

            if ($search !== '') {
                $q = strtolower($search);
                $articles = array_values(array_filter($articles, function ($a) use ($q) {
                    return str_contains(strtolower($a['title']), $q) ||
                           str_contains(strtolower($a['description']), $q);
                }));
            }

            $categories = ['All', 'Malware', 'Ransomware', 'Vulnerabilities & Exploits', 'Breaches & Cyber Attacks', 'Nation-State Threats', 'Hacking Intel'];

            $this->json([
                'success'     => true,
                'source'      => 'The Hacker News',
                'description' => 'Real-time Hacking Incidents, Exploits & Threat Intelligence',
                'categories'  => $categories,
                'total'       => count($articles),
                'articles'    => $articles,
                'cached'      => !$forceRefresh,
            ]);
        } catch (Throwable $e) {
            $this->json([
                'success' => false,
                'error'   => 'Failed to fetch hacking news: ' . $e->getMessage(),
                'articles'=> [],
            ], 500);
        }
    }
}
