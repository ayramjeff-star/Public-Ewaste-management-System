<?php
$host = getenv('DB_HOST') ?: 'localhost';
$port = getenv('DB_PORT') ?: '5432'; // Default to PostgreSQL port 5432
$db   = getenv('DB_NAME') ?: 'ewaste_db'; 
$user = getenv('DB_USER') ?: 'postgres';
$pass = getenv('DB_PASS') ?: 'postgres';

$dbType = getenv('DB_TYPE') ?: 'mongodb';
$organizationName = getenv('ORG_NAME') ?: getenv('ORGANIZATION_NAME') ?: 'Master E Waste Collections';
$mongoOrgId = getenv('MONGO_ORG_ID') ?: '69dd5dc463b513e109c19572';
$mongoUri = getenv('MONGO_URI') ?: 'mongodb://127.0.0.1:27017';
$mongoDbName = getenv('MONGO_DB') ?: $mongoOrgId;
$mongoOptions = [
    'retryWrites' => true,
    'w' => 'majority'
];

// Always keep PostgreSQL available as a fallback.
$pdo = null;
try {
     $dsn = "pgsql:host=$host;port=$port;dbname=$db";
     $pdo = new PDO($dsn, $user, $pass, [
         PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
         PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
     ]);
} catch (\PDOException $e) {
     if ($dbType !== 'pgsql') {
         // Delay fatal error until MongoDB fallback is attempted.
         $pdo = null;
     } else {
         die(json_encode([
             'success' => false,
             'message' => "PostgreSQL connection failed: " . $e->getMessage()
         ]));
     }
}

$mongoClient = null;
$mongoManager = null;
$mongoDb = null;
$mongoError = null;
$mongoExtensionAvailable = class_exists('MongoDB\\Client') || class_exists('MongoDB\\Driver\\Manager');

if ($dbType === 'mongodb') {
    if ($mongoExtensionAvailable) {
        try {
            if (class_exists('MongoDB\\Client')) {
                $mongoClient = new MongoDB\Client($mongoUri, $mongoOptions);
                $mongoDb = $mongoClient->{$mongoDbName};
            } else {
                $mongoManager = new MongoDB\Driver\Manager($mongoUri);
            }
        } catch (Exception $e) {
            $mongoError = $e->getMessage();
            trigger_error("MongoDB connection failed: " . $mongoError, E_USER_WARNING);
        }
    } else {
        $mongoError = 'MongoDB PHP extension is not installed.';
        trigger_error($mongoError, E_USER_WARNING);
    }
}

function mongoCollection($name) {
    global $mongoDb;
    return $mongoDb ? $mongoDb->{$name} : null;
}

function mongoPing() {
    global $mongoDb, $mongoManager, $mongoError, $mongoDbName;
    if ($mongoDb) {
        try {
            return $mongoDb->command(['ping' => 1])->toArray()[0];
        } catch (Exception $e) {
            return ['ok' => 0, 'error' => $e->getMessage()];
        }
    }
    if ($mongoManager) {
        try {
            $command = new MongoDB\Driver\Command(['ping' => 1]);
            $cursor = $mongoManager->executeCommand($mongoDbName, $command);
            return $cursor->toArray()[0] ?? ['ok' => 0, 'error' => 'No response'];
        } catch (Exception $e) {
            return ['ok' => 0, 'error' => $e->getMessage()];
        }
    }
    return ['ok' => 0, 'error' => $mongoError ?: 'MongoDB not initialized'];
}
?>