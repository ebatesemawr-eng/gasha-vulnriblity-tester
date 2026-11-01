<?php

// Change the port if your React dev server uses another one (3000 for CRA, 5173 for Vite)
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'OPTIONS') {
    exit;
}

require_once __DIR__ . '/services/ZapService.php';
require_once __DIR__ . '/controllers/ScanController.php';

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
require __DIR__ . '/routes/api.php';
