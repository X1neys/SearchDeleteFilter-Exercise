<?php
    header('Content-Type: application/json');

    $host = "localhost";
    $user = "root";
    $pass = "";
    $db   = "mappingproject";

    $conn = new mysqli($host, $user, $pass, $db);
    if ($conn->connect_error) {
        echo json_encode(["status" => "error", "message" => "DB connection failed: " . $conn->connect_error]);
        exit;
    }

    // Expecting POST with 'id'
    $id = isset($_POST['id']) ? intval($_POST['id']) : 0;

    if ($id <= 0) {
        echo json_encode(["status" => "error", "message" => "Invalid id provided."]);
        $conn->close();
        exit;
    }

    $stmt = $conn->prepare("DELETE FROM locationtagging WHERE id = ?");
    if (!$stmt) {
        echo json_encode(["status" => "error", "message" => "Prepare failed: " . $conn->error]);
        $conn->close();
        exit;
    }

    $stmt->bind_param("i", $id);
    if ($stmt->execute()) {
        if ($stmt->affected_rows > 0) {
            echo json_encode(["status" => "success", "message" => "Deleted successfully."]);
        } else {
            echo json_encode(["status" => "error", "message" => "No record found to delete."]);
        }
    } else {
        echo json_encode(["status" => "error", "message" => "Delete failed: " . $stmt->error]);
    }

    $stmt->close();
    $conn->close();
?>
