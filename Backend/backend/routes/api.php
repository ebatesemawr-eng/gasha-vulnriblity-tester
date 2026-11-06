<?php

$controller = new ScanController();

if ($method === 'POST' && $path === '/api/scan') {
    $controller->start();
} elseif ($method === 'POST' && $path === '/api/scan/active') {
    $controller->startActive();
} elseif ($method === 'POST' && $path === '/api/scan/stop') {
    $controller->stop();
} elseif ($method === 'GET' && $path === '/api/scan/status') {
    $controller->status();
} elseif ($method === 'GET' && $path === '/api/scan/results') {
    $controller->results();
} elseif ($method === 'GET' && $path === '/api/breach') {
    require_once __DIR__ . '/../controllers/BreachController.php';
    $breachController = new BreachController();
    $breachController->check();
} elseif ($method === 'GET' && $path === '/api/news') {
    require_once __DIR__ . '/../controllers/NewsController.php';
    $newsController = new NewsController();
    $newsController->index();
} else {
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Not found']);
}
