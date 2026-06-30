<?php
require_once 'db.php';
header('Content-Type: application/json');

try {
    // Test PostgreSQL connection
    $stmt = $pdo->query("SELECT version()");
    $version = $stmt->fetchColumn();

    // Test tables existence
    $tables = [];
    $stmt3 = $pdo->query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'");
    while ($row = $stmt3->fetch()) {
        $tables[] = $row['table_name'];
    }

    $mongoStatus = [
        'connected' => false,
        'mongo_db' => getenv('MONGO_DB') ?: getenv('MONGO_ORG_ID') ?: '69dd5dc463b513e109c19572',
        'organization_name' => getenv('ORG_NAME') ?: getenv('ORGANIZATION_NAME') ?: 'Master E Waste Collections',
        'extension_installed' => class_exists('MongoDB\\Client') || class_exists('MongoDB\\Driver\\Manager'),
        'message' => 'MongoDB connection not tested.'
    ];

    if (function_exists('mongoPing')) {
        $pingResult = mongoPing();
        if (isset($pingResult['ok']) && $pingResult['ok'] == 1) {
            $mongoStatus['connected'] = true;
            $mongoStatus['message'] = 'MongoDB ping successful.';
        } else {
            $mongoStatus['message'] = 'MongoDB ping failed: ' . ($pingResult['error'] ?? json_encode($pingResult));
        }
    } elseif (!$mongoStatus['extension_installed']) {
        $mongoStatus['message'] = 'MongoDB PHP extension is not installed.';
    }

    echo json_encode([
        'success' => true,
        'message' => 'Database connection successful!',
        'version' => $version,
        'tables' => $tables,
        'db_type' => getenv('DB_TYPE') ?: 'mongodb',
        'mongo' => $mongoStatus
    ], JSON_PRETTY_PRINT);

} catch (PDOException $e) {
    echo json_encode([
        'success' => false,
        'message' => 'Connection failed: ' . $e->getMessage()
    ], JSON_PRETTY_PRINT);
}
?>
