<?php
require_once __DIR__ . '/services/ZapService.php';

$zap = new ZapService();
print_r($zap->version());
