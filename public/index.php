<?php

// Simple health check response
if ($_SERVER['REQUEST_URI'] === '/health') {
    header('Content-Type: application/json');
    echo json_encode(['status' => 'healthy']);
    exit;
}

// Simple response for root path
if ($_SERVER['REQUEST_URI'] === '/') {
    header('Content-Type: application/json');
    echo json_encode([
        'status' => 'success',
        'message' => 'Laravel X-Ray Demo is running!',
        'timestamp' => date('c'),
        'php_version' => phpversion()
    ]);
    exit;
}

// For other paths, return 404
header('HTTP/1.0 404 Not Found');
header('Content-Type: application/json');
echo json_encode([
    'status' => 'error',
    'message' => 'Not Found'
]);
?>
