<?php
session_start();
require_once 'db.php';
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    // Both admins and drivers can view bookings
    if (!isset($_SESSION['admin_logged_in']) && (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'driver')) {
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        exit;
    }

    try {
        $stmt = $pdo->query("
            SELECT b.id, b.name, b.phone, b.address, b.waste_type, b.vehicle_type, b.booking_date, b.status, 
                   b.latitude, b.longitude, 
                   b.assigned_driver_id, d_usr.name AS driver_name, b.created_at 
            FROM bookings b 
            LEFT JOIN drivers d ON b.assigned_driver_id = d.id 
            LEFT JOIN users d_usr ON d.user_id = d_usr.id 
            ORDER BY b.created_at DESC
        ");
        $bookings = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode($bookings);
    } catch (PDOException $e) {
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    }

} elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $action = $data['action'] ?? '';

    if ($action === 'update_status') {
        // Only admins or drivers can update booking status
        if (!isset($_SESSION['admin_logged_in']) && (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'driver')) {
            echo json_encode(['success' => false, 'message' => 'Unauthorized']);
            exit;
        }

        $id = $data['id'];
        $status = $data['status'];
        
        try {
            if ($status === 'accepted') {
                // Fetch the booking's vehicle type and current driver
                $stmtBk = $pdo->prepare("SELECT vehicle_type, assigned_driver_id FROM bookings WHERE id = ?");
                $stmtBk->execute([$id]);
                $bk = $stmtBk->fetch();
                
                if ($bk && empty($bk['assigned_driver_id'])) {
                    // Find a driver with matching vehicle type (prefer active ones)
                    $stmtDrv = $pdo->prepare("SELECT id FROM drivers WHERE vehicle_type = ? ORDER BY status = 'active' DESC, id ASC LIMIT 1");
                    $stmtDrv->execute([$bk['vehicle_type']]);
                    $driverId = $stmtDrv->fetchColumn();
                    
                    if ($driverId) {
                        $stmt = $pdo->prepare("UPDATE bookings SET status = ?, assigned_driver_id = ? WHERE id = ?");
                        $success = $stmt->execute([$status, $driverId, $id]);
                    } else {
                        $stmt = $pdo->prepare("UPDATE bookings SET status = ? WHERE id = ?");
                        $success = $stmt->execute([$status, $id]);
                    }
                } else {
                    $stmt = $pdo->prepare("UPDATE bookings SET status = ? WHERE id = ?");
                    $success = $stmt->execute([$status, $id]);
                }
            } else {
                $stmt = $pdo->prepare("UPDATE bookings SET status = ? WHERE id = ?");
                $success = $stmt->execute([$status, $id]);
            }

            if ($success ?? true) {
                echo json_encode(['success' => true]);
            } else {
                echo json_encode(['success' => false]);
            }
        } catch (PDOException $e) {
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }

    } elseif ($action === 'delete') {
        if (!isset($_SESSION['admin_logged_in'])) {
            echo json_encode(['success' => false, 'message' => 'Unauthorized']);
            exit;
        }
        $id = $data['id'];
        try {
            $stmt = $pdo->prepare("DELETE FROM bookings WHERE id = ?");
            if ($stmt->execute([$id])) {
                echo json_encode(['success' => true]);
            } else {
                echo json_encode(['success' => false]);
            }
        } catch (PDOException $e) {
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }

    } elseif ($action === 'create') {
        // Handles client-side booking submission
        $name = trim($data['name'] ?? '');
        $phone = trim($data['phone'] ?? '');
        $address = trim($data['address'] ?? '');
        $wasteType = trim($data['wasteType'] ?? '');
        $vehicleType = trim($data['vehicleType'] ?? '');
        $date = trim($data['date'] ?? '');
        $lat = floatval($data['latitude'] ?? 0);
        $lng = floatval($data['longitude'] ?? 0);

        if (empty($name) || empty($phone) || empty($address) || empty($wasteType) || empty($vehicleType) || empty($date) || $lat === 0.0 || $lng === 0.0) {
            echo json_encode(['success' => false, 'message' => 'All fields, including valid location coordinates, are required.']);
            exit;
        }

        try {
            // Check if user is logged in to associate user_id
            $userId = $_SESSION['user_id'] ?? intval($data['user_id'] ?? 0);
            if ($userId === 0) {
                $userId = null;
            }

            $stmt = $pdo->prepare("INSERT INTO bookings (user_id, name, phone, address, waste_type, vehicle_type, booking_date, latitude, longitude, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')");
            $success = $stmt->execute([
                $userId,
                $name, 
                $phone, 
                $address, 
                $wasteType, 
                $vehicleType, 
                $date,
                $lat,
                $lng
            ]);

            echo json_encode(['success' => $success]);
        } catch (PDOException $e) {
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
    }
}
?>