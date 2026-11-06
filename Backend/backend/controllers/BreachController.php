<?php

require_once __DIR__ . '/../services/BreachService.php';

class BreachController
{
    private BreachService $service;

    public function __construct()
    {
        $this->service = new BreachService();
    }

    private function json(array $data, int $code = 200): void
    {
        http_response_code($code);
        header('Content-Type: application/json');
        echo json_encode($data);
        exit;
    }

    public function check(): void
    {
        $email = trim($_GET['email'] ?? '');
        if ($email === '') {
            $this->json(['error' => 'Email address is required.'], 400);
        }

        try {
            $res = $this->service->checkEmail($email);
            $this->json($res);
        } catch (InvalidArgumentException $e) {
            $this->json(['error' => $e->getMessage()], 400);
        } catch (Throwable $e) {
            $this->json(['error' => 'Failed to query breach intelligence: ' . $e->getMessage()], 502);
        }
    }
}
