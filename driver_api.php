<?php
session_start();
require_once 'db.php';

// Set script timeout to unlimited for SSE streaming
set_time_limit(0);

$data = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true) ?? [];
}

// We might want to pass query params for API testing, but default to session or request body
$driver_id = $_SESSION['user_id'] ?? intval($_GET['driver_id'] ?? $data['driver_id'] ?? 0);
$driver_role = $_SESSION['user_role'] ?? ($_GET['role'] ?? $data['role'] ?? '');

$action = $_GET['action'] ?? $data['action'] ?? '';

// Helper to check if driver is authenticated
function checkDriverAuth($driver_id, $driver_role) {
    if (!$driver_id || ($driver_role !== 'driver' && !isset($_GET['driver_id']))) {
        echo json_encode(['success' => false, 'message' => 'Unauthorized driver access']);
        exit;
    }
}

if ($action === 'accept_booking') {
    checkDriverAuth($driver_id, $driver_role);
    $booking_id = intval($data['booking_id'] ?? 0);
    
    if (!$booking_id) {
        echo json_encode(['success' => false, 'message' => 'Invalid booking ID']);
        exit;
    }

    try {
        $pdo->beginTransaction();

        // Check driver's primary key id in drivers table
        $stmtDrv = $pdo->prepare("SELECT id FROM drivers WHERE user_id = ?");
        $stmtDrv->execute([$driver_id]);
        $driver_pk = $stmtDrv->fetchColumn();

        if (!$driver_pk) {
            echo json_encode(['success' => false, 'message' => 'Driver record not found']);
            exit;
        }

        // Check if booking is still pending
        $stmtCheck = $pdo->prepare("SELECT status FROM bookings WHERE id = ? FOR UPDATE");
        $stmtCheck->execute([$booking_id]);
        $status = $stmtCheck->fetchColumn();

        if ($status !== 'pending') {
            echo json_encode(['success' => false, 'message' => 'Booking has already been taken by another driver.']);
            exit;
        }

        // Assign driver and update status to accepted
        $stmtUpdate = $pdo->prepare("UPDATE bookings SET assigned_driver_id = ?, status = 'accepted' WHERE id = ?");
        $stmtUpdate->execute([$driver_pk, $booking_id]);

        $pdo->commit();
        echo json_encode(['success' => true]);
    } catch (PDOException $e) {
        $pdo->rollBack();
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    }
    exit;

} elseif ($action === 'complete_booking') {
    checkDriverAuth($driver_id, $driver_role);
    $booking_id = intval($data['booking_id'] ?? 0);

    if (!$booking_id) {
        echo json_encode(['success' => false, 'message' => 'Invalid booking ID']);
        exit;
    }

    try {
        $stmt = $pdo->prepare("UPDATE bookings SET status = 'completed' WHERE id = ?");
        $success = $stmt->execute([$booking_id]);
        echo json_encode(['success' => $success]);
    } catch (PDOException $e) {
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    }
    exit;

} elseif ($action === 'toggle_status') {
    checkDriverAuth($driver_id, $driver_role);
    $status = trim($data['status'] ?? 'inactive'); // 'active' or 'inactive'

    try {
        $stmt = $pdo->prepare("UPDATE drivers SET status = ? WHERE user_id = ?");
        $success = $stmt->execute([$status, $driver_id]);
        echo json_encode(['success' => $success]);
    } catch (PDOException $e) {
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    }
    exit;

} elseif ($action === 'get_bookings') {
    header('Content-Type: application/json');
    $vehicle_type = trim($_GET['vehicle_type'] ?? '');
    
    if (empty($vehicle_type) && $driver_id) {
        $stmtDrv = $pdo->prepare("SELECT vehicle_type FROM drivers WHERE user_id = ?");
        $stmtDrv->execute([$driver_id]);
        $vehicle_type = $stmtDrv->fetchColumn();
    }

    try {
        $driver_active = false;
        $occupied = false;
        if ($driver_id) {
            $stmtStatus = $pdo->prepare("SELECT id, status FROM drivers WHERE user_id = ?");
            $stmtStatus->execute([$driver_id]);
            $drvRow = $stmtStatus->fetch(PDO::FETCH_ASSOC);
            if ($drvRow) {
                $driver_active = ($drvRow['status'] === 'active');
                $driver_pk = $drvRow['id'];
                
                // Check if driver is occupied (has an active booking in 'accepted' status)
                $stmtOcc = $pdo->prepare("SELECT EXISTS(SELECT 1 FROM bookings WHERE assigned_driver_id = ? AND status = 'accepted')");
                $stmtOcc->execute([$driver_pk]);
                $occupied = (bool)$stmtOcc->fetchColumn();
            }
        }

        $pending = [];
        if ($driver_active && !$occupied && !empty($vehicle_type)) {
            $stmtPend = $pdo->prepare("SELECT id, name, phone, address, waste_type, booking_date, status, latitude, longitude, created_at FROM bookings WHERE status = 'pending' AND vehicle_type = ? ORDER BY created_at DESC");
            $stmtPend->execute([$vehicle_type]);
            $pending = $stmtPend->fetchAll(PDO::FETCH_ASSOC);
        }

        $accepted = [];
        if ($driver_id) {
            $stmtAcc = $pdo->prepare("
                SELECT b.id, b.name, b.phone, b.address, b.waste_type, b.booking_date, b.status, b.latitude, b.longitude, b.created_at 
                FROM bookings b
                JOIN drivers d ON b.assigned_driver_id = d.id
                WHERE d.user_id = ? AND b.status = 'accepted'
                ORDER BY b.created_at DESC
            ");
            $stmtAcc->execute([$driver_id]);
            $accepted = $stmtAcc->fetchAll(PDO::FETCH_ASSOC);
        }

        echo json_encode([
            'driver_active' => $driver_active,
            'vehicle_type' => $vehicle_type,
            'pending' => $pending,
            'accepted' => $accepted
        ]);
    } catch (PDOException $e) {
        echo json_encode(['error' => $e->getMessage()]);
    }
    exit;

} elseif ($action === 'stream_bookings') {
    // Disable PHP output buffering so events are flushed immediately
    while (ob_get_level() > 0) {
        ob_end_flush();
    }
    ob_implicit_flush(true);

    // Server-Sent Events Endpoint
    header('Content-Type: text/event-stream');
    header('Cache-Control: no-cache');
    header('Connection: keep-alive');
    header('X-Accel-Buffering: no'); // Disable buffering on Nginx (e.g. VPS)

    $vehicle_type = trim($_GET['vehicle_type'] ?? '');
    
    if (empty($vehicle_type) && $driver_id) {
        // Fetch driver's vehicle type
        $stmtDrv = $pdo->prepare("SELECT vehicle_type FROM drivers WHERE user_id = ?");
        $stmtDrv->execute([$driver_id]);
        $vehicle_type = $stmtDrv->fetchColumn();
    }

    $last_checksum = '';

    while (true) {
        if (connection_aborted()) {
            break;
        }

        try {
            // Get current driver status and occupied status
            $driver_active = false;
            $occupied = false;
            if ($driver_id) {
                $stmtStatus = $pdo->prepare("SELECT id, status FROM drivers WHERE user_id = ?");
                $stmtStatus->execute([$driver_id]);
                $drvRow = $stmtStatus->fetch(PDO::FETCH_ASSOC);
                if ($drvRow) {
                    $driver_active = ($drvRow['status'] === 'active');
                    $driver_pk = $drvRow['id'];
                    
                    // Check if driver is occupied (has an active booking in 'accepted' status)
                    $stmtOcc = $pdo->prepare("SELECT EXISTS(SELECT 1 FROM bookings WHERE assigned_driver_id = ? AND status = 'accepted')");
                    $stmtOcc->execute([$driver_pk]);
                    $occupied = (bool)$stmtOcc->fetchColumn();
                }
            }

            // Fetch available pending bookings matching vehicle type
            $pending = [];
            if ($driver_active && !$occupied && !empty($vehicle_type)) {
                $stmtPend = $pdo->prepare("SELECT id, name, phone, address, waste_type, booking_date, status, latitude, longitude, created_at FROM bookings WHERE status = 'pending' AND vehicle_type = ? ORDER BY created_at DESC");
                $stmtPend->execute([$vehicle_type]);
                $pending = $stmtPend->fetchAll(PDO::FETCH_ASSOC);
            }

            // Fetch driver's accepted bookings
            $accepted = [];
            if ($driver_id) {
                $stmtAcc = $pdo->prepare("
                    SELECT b.id, b.name, b.phone, b.address, b.waste_type, b.booking_date, b.status, b.latitude, b.longitude, b.created_at 
                    FROM bookings b
                    JOIN drivers d ON b.assigned_driver_id = d.id
                    WHERE d.user_id = ? AND b.status = 'accepted'
                    ORDER BY b.created_at DESC
                ");
                $stmtAcc->execute([$driver_id]);
                $accepted = $stmtAcc->fetchAll(PDO::FETCH_ASSOC);
            }

            $response = [
                'driver_active' => $driver_active,
                'vehicle_type' => $vehicle_type,
                'pending' => $pending,
                'accepted' => $accepted
            ];

            $json_data = json_encode($response);
            $checksum = md5($json_data);

            // Only send event if data has changed
            if ($checksum !== $last_checksum) {
                echo "data: " . $json_data . "\n\n";
                ob_flush();
                flush();
                $last_checksum = $checksum;
            }

        } catch (PDOException $e) {
            echo "event: error\n";
            echo "data: " . json_encode(['error' => $e->getMessage()]) . "\n\n";
            ob_flush();
            flush();
            break;
        }

        sleep(1);
    }
    exit;
} else {
    echo json_encode(['success' => false, 'message' => 'Invalid endpoint action']);
    exit;
}
?>
