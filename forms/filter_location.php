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

    // Accept category via GET or POST; empty => all
    // NOTE: category strings (e.g., 'Restaurant', 'Church') are expected to
    // match the values used in the client HTML select (`index.html`) and the
    // client JS (`js/map.js`). If you add/remove categories, update those
    // places as well and provide matching icons in `assets/images/`.
    $category = null;
    if (isset($_GET['category'])) $category = $_GET['category'];
    if (isset($_POST['category'])) $category = $_POST['category'];

    // If category is an array, build an IN-clause safely by escaping each value.
    if (is_array($category)) {
        $clean = [];
        foreach ($category as $c) {
            $c = trim($c);
            if ($c === '') continue;
            $clean[] = "'" . $conn->real_escape_string($c) . "'";
        }

        if (count($clean) === 0) {
            $sql = "SELECT latitude, longitude, category, name, description, id FROM locationtagging";
            $stmt = $conn->prepare($sql);
        } else {
            $in = implode(',', $clean);
            $sql = "SELECT latitude, longitude, category, name, description, id FROM locationtagging WHERE category IN ($in)";
            $stmt = $conn->prepare($sql);
        }
    } else {
        $category = trim((string)$category);
        if ($category === null || $category === '') {
            $stmt = $conn->prepare("SELECT latitude, longitude, category, name, description, id FROM locationtagging");
        } else {
            $stmt = $conn->prepare("SELECT latitude, longitude, category, name, description, id FROM locationtagging WHERE category = ?");
            $stmt->bind_param("s", $category);
        }
    }

    if (!$stmt->execute()) {
        echo json_encode(["status" => "error", "message" => "Query failed: " . $stmt->error]);
        $stmt->close();
        $conn->close();
        exit;
    }

    $result = $stmt->get_result();
    $locations = [];
    while ($row = $result->fetch_assoc()) {
        $locations[] = $row;
    }

    echo json_encode(["status" => "success", "data" => $locations]);

    $stmt->close();
    $conn->close();
?>