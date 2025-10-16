$(document).ready(function () {
    var map = L.map('map').setView([10.669644, 122.948844], 17);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    var geocoder = L.Control.Geocoder.photon();

    L.Control.geocoder({
        collapsed: false,
        placeholder: "Search for a place",
        geocoder: geocoder
    }).addTo(map);

    var tempMarker = null;
    var markers = [];         
    var latlngs = [];         
    var polygons = [];        
    var distanceLabels = [];  
    var markerById = {};      // id -> marker
    var nameToId = {};        // nameLower -> id
    var selectedMarkerId = null; // currently selected marker id
    var activeCategories = {}; // category -> true
    var markersByCategory = {}; // category -> { id -> marker }

    function clearForm() {
        $("#lat").val('');
        $("#lng").val('');
        $("#category").val('');
        $("#name").val('');
        $("#description").val('');
    }

    var customControl = L.control({ position: 'topright' });
    customControl.onAdd = function () {
        var div = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
        L.DomEvent.disableClickPropagation(div);

        var resetBtn = L.DomUtil.create('button', '', div);
        resetBtn.innerHTML = "Reset Zoom";
        resetBtn.style.display = "block";
        resetBtn.style.width = "100%";
        resetBtn.onclick = function (e) {
            L.DomEvent.stopPropagation(e);
            map.setView([10.669644, 122.948844], 17);
        };

        var plotBtn = L.DomUtil.create('button', '', div);
        plotBtn.innerHTML = "Plot";
        plotBtn.style.display = "block";
        plotBtn.style.width = "100%";
        plotBtn.onclick = function (e) {
            L.DomEvent.stopPropagation(e);
            clearForm();
            $("#plotForm").show();
        };

        var postBtn = L.DomUtil.create('button', '', div);
        postBtn.innerHTML = "Post";
        postBtn.style.display = "block";
        postBtn.style.width = "100%";
        postBtn.onclick = function (e) {
            L.DomEvent.stopPropagation(e);
            markers.forEach(m => map.removeLayer(m));
            polygons.forEach(p => map.removeLayer(p));
            distanceLabels.forEach(l => map.removeLayer(l));
            markers = [];
            latlngs = [];
            polygons = [];
            distanceLabels = [];
            markerById = {};
            nameToId = {};
            markersByCategory = {};
            activeCategories = {};

            $.ajax({
                url: "forms/fetch_location.php",
                type: "GET",
                success: function (response) {
                    var res = JSON.parse(response);
                    if (res.status === "success") {
                        res.data.forEach(function (loc) {
                            let lat = parseFloat(loc.latitude);
                            let lng = parseFloat(loc.longitude);
                            let category = loc.category;
                            let name = loc.name;
                            let description = loc.description;
                            let id = loc.id;

                            // Category -> icon mapping (same mapping used elsewhere in this file).
                            // Keep these strings in sync with `index.html` filter options.
                            let iconpath = '';
                            if (category === 'Restaurant') {
                                iconpath = 'assets/images/restaurant.png';
                            } else if (category === 'Church') {
                                iconpath = 'assets/images/church.png';
                            } else if (category === 'Mall') {
                                iconpath = 'assets/images/mall.png';
                            } else if (category === 'School') {
                                iconpath = 'assets/images/school.png';
                            } else {
                                iconpath = 'assets/images/park.png';
                            }

                            var customIcon = L.icon({
                                iconUrl: iconpath,
                                iconSize: [50, 50],
                                iconAnchor: [25, 50],
                                popupAnchor: [0, -50]
                            });

                            var marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);

                            marker.bindPopup(
                                "<b>" + name.toUpperCase() + "</b><br>" + category + "<br>" + description,
                                { autoClose: false, closeOnClick: false }
                            ).openPopup();

                                // clicking popup/marker selects it for potential deletion
                                marker.on('click', function () {
                                    // enable delete button and remember selection
                                    $("#deleteBtn").prop('disabled', false);
                                    selectedMarkerId = id;
                                });

                            markers.push(marker);
                            latlngs.push([lat, lng]);

                            markerById[id] = marker;
                            nameToId[name.toLowerCase()] = id;
                            if (!markersByCategory[category]) markersByCategory[category] = {};
                            markersByCategory[category][id] = marker;
                            activeCategories[category] = true;
                        });

                        if (latlngs.length >= 2) {
                            for (let i = 1; i < latlngs.length; i++) {
                                let p1 = latlngs[i - 1];
                                let p2 = latlngs[i];

                                var segment = L.polygon([p1, p2], {
                                    color: 'blue',
                                    weight: 3,
                                    fillColor: 'lightblue',
                                    fillOpacity: 0.3
                                }).addTo(map);
                                polygons.push(segment);
                            }

                            map.fitBounds(L.polyline(latlngs).getBounds());
                        }
                    } else {
                        alert("No locations found.");
                    }
                },
                error: function () {
                    alert("Error fetching locations.");
                }
            });
        };

        var clearBtn = L.DomUtil.create('button', '', div);
        clearBtn.innerHTML = "Clear";
        clearBtn.style.display = "block";
        clearBtn.style.width = "100%";
        clearBtn.onclick = function (e) {
            L.DomEvent.stopPropagation(e);

            markers.forEach(m => map.removeLayer(m));
            markers = [];
            latlngs = [];

            polygons.forEach(p => map.removeLayer(p));
            polygons = [];

            distanceLabels.forEach(l => map.removeLayer(l));
            distanceLabels = [];

            if (tempMarker) {
                map.removeLayer(tempMarker);
                tempMarker = null;
            }

            clearForm();
            map.setView([10.669644, 122.948844], 17);
        };

        return div;
    };

    customControl.addTo(map);

    $("#newBtn").click(function (e) {
        e.stopPropagation();
        clearForm();
        if (tempMarker) {
            map.removeLayer(tempMarker);
            tempMarker = null;
        }
    });

    $("#closeForm").click(function (e) {
        e.stopPropagation();
        $("#plotForm").hide();
        if (tempMarker) {
            map.removeLayer(tempMarker);
            tempMarker = null;
        }
    });

    map.on("movestart", function () {
        if ($("#plotForm").is(":visible")) {
            if (tempMarker) {
                map.removeLayer(tempMarker);
                tempMarker = null;
            }
            $("#plotForm").hide();
        }
    });

    map.on("click", function (e) {
        if ($(e.originalEvent.target).closest("#plotForm, .leaflet-control").length > 0) {
            return;
        }

        var lat = e.latlng.lat.toFixed(6);
        var lng = e.latlng.lng.toFixed(6);

        if (tempMarker) {
            map.removeLayer(tempMarker);
        }

        tempMarker = L.marker([lat, lng]).addTo(map);

        clearForm();
        $("#plotForm").show();
        $("#lat").val(lat);
        $("#lng").val(lng);
    });

    $("#saveBtn").click(function (e) {
        e.stopPropagation();
        var lat = parseFloat($("#lat").val());
        var lng = parseFloat($("#lng").val());
        var category = $("#category").val();
        var name = $("#name").val();
        var description = $("#description").val();

        if (!isNaN(lat) && !isNaN(lng) && category !== "") {
            $.ajax({
                url: "forms/save_location.php",
                type: "POST",
                data: {
                    latitude: lat,
                    longitude: lng,
                    category: category,
                    name: name,
                    description: description
                },
                success: function (response) {
                    var res;
                    try {
                        res = (typeof response === 'string') ? JSON.parse(response) : response;
                    } catch (e) {
                        alert('Invalid response from server.');
                        return;
                    }

                    // Show a clear success/failure message based on server response.
                    if (res.status === "success") {
                        if (res.id) {
                            alert('Saved successfully (id: ' + res.id + ').');
                        } else {
                            alert('Saved successfully.');
                        }

                        if (tempMarker) {
                            map.removeLayer(tempMarker);
                            tempMarker = null;
                        }

                        let iconpath = '';
                        if (category === 'Restaurant') {
                            iconpath = 'assets/images/restaurant.png';
                        } else if (category === 'Church') {
                            iconpath = 'assets/images/church.png';
                        } else if (category === 'Mall') {
                            iconpath = 'assets/images/mall.png';
                        } else if (category === 'School') {
                            iconpath = 'assets/images/school.png';
                        } else {
                            iconpath = 'assets/images/park.png';
                        }

                        var customIcon = L.icon({
                            iconUrl: iconpath,
                            iconSize: [50, 50],
                            iconAnchor: [25, 50],
                            popupAnchor: [0, -50]
                        });

                        var marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);

                        marker.bindPopup(
                            "<b>" + name.toUpperCase() + "</b><br>" + category + "<br>" + description,
                            { autoClose: false, closeOnClick: false }
                        ).openPopup();

                        // register by id returned from server so delete/search works reliably
                        if (res.id) {
                            markerById[res.id] = marker;
                            nameToId[name.toLowerCase()] = res.id;

                            // Ensure category registry exists
                            if (!markersByCategory[category]) markersByCategory[category] = {};
                            markersByCategory[category][res.id] = marker;

                            // Mark category active so this marker is considered visible for future saves
                            if (!activeCategories[category]) activeCategories[category] = true;
                        }

                        // Ensure the marker is present in markers/latlngs (visible if filters allow)
                        if (!markers.includes(marker)) markers.push(marker);
                        if (!latlngs.some(l => l[0] == lat && l[1] == lng)) latlngs.push([lat, lng]);

                        // recompute polylines so new marker is included
                        recomputePolylines();

                        $("#plotForm").hide();
                    } else {
                        // Show the server-provided error message directly so the user
                        // sees the real reason (e.g. DB connection failure, validation).
                        alert('Save failed: ' + (res.message || 'Unknown error'));
                        return;
                    }
                },
                error: function () {
                    alert("Error connecting to server.");
                }
            });
        } else {
            alert("Please enter valid latitude, longitude, and category.");
        }
    });

    // Helper: clear existing markers/polygons from map and internal structures
    function clearAllMarkers() {
        markers.forEach(m => map.removeLayer(m));
        markers = [];
        latlngs = [];
        polygons.forEach(p => map.removeLayer(p));
        polygons = [];
        distanceLabels.forEach(l => map.removeLayer(l));
        distanceLabels = [];
        markerById = {};
        nameToId = {};
        markersByCategory = {};
        activeCategories = {};
        selectedMarkerId = null;
        $("#deleteBtn").prop('disabled', true);
    }

    // Helper: reverse lookup name by id (returns first matching name or null)
    function idToName(id) {
        for (var n in nameToId) {
            if (nameToId[n] === id) return n;
        }
        return null;
    }

    // Helper: render locations array (same shape as fetch/filter returns)
    function renderLocations(locations) {
        // This render is used for full redraw (e.g., when selecting only one category or "All").
        clearAllMarkers();
        locations.forEach(function (loc) {
            let lat = parseFloat(loc.latitude);
            let lng = parseFloat(loc.longitude);
            let category = loc.category;
            let name = loc.name;
            let description = loc.description;
            let id = loc.id;

            // Category -> icon mapping: change these strings and paths as needed.
            // If you add a new category in `index.html`, add the same string here
            // and provide an appropriate icon under `assets/images/`.
            let iconpath = '';
            if (category === 'Restaurant') {
                iconpath = 'assets/images/restaurant.png';
            } else if (category === 'Church') {
                iconpath = 'assets/images/church.png';
            } else if (category === 'Mall') {
                iconpath = 'assets/images/mall.png';
            } else if (category === 'School') {
                iconpath = 'assets/images/school.png';
            } else {
                // Default category/icon for anything else (e.g., Park)
                iconpath = 'assets/images/park.png';
            }

            var customIcon = L.icon({
                iconUrl: iconpath,
                iconSize: [50, 50],
                iconAnchor: [25, 50],
                popupAnchor: [0, -50]
            });

            var marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);

            marker.bindPopup(
                "<b>" + name.toUpperCase() + "</b><br>" + category + "<br>" + description,
                { autoClose: false, closeOnClick: false }
            );

            marker.on('click', function () {
                $("#deleteBtn").prop('disabled', false);
                selectedMarkerId = id;
            });

            markers.push(marker);
            latlngs.push([lat, lng]);
            markerById[id] = marker;
            nameToId[name.toLowerCase()] = id;
            if (!markersByCategory[category]) markersByCategory[category] = {};
            markersByCategory[category][id] = marker;
            // mark this category active so other logic (save/delete) knows what's visible
            activeCategories[category] = true;
        });

        if (latlngs.length >= 2) {
            for (let i = 1; i < latlngs.length; i++) {
                let p1 = latlngs[i - 1];
                let p2 = latlngs[i];

                var segment = L.polygon([p1, p2], {
                    color: 'blue',
                    weight: 3,
                    fillColor: 'lightblue',
                    fillOpacity: 0.3
                }).addTo(map);
                polygons.push(segment);
            }

            map.fitBounds(L.polyline(latlngs).getBounds());
        }
    }

    $("#searchBtn").click(function () {
        var query = $("#searchInput").val().trim().toLowerCase();
        if (query === "") {
            alert("Please enter a location name.");
            return;  
        }

        if (nameToId[query]) {
            $("#deleteBtn").prop('disabled', false);
            // allow deletion immediately after search by selecting the id
            selectedMarkerId = nameToId[query];
            var marker = markerById[nameToId[query]];
            var latlng = marker.getLatLng();

            map.flyTo(latlng, 18, {
                animate: true,       
                duration: 1.5        
            });

            marker.openPopup();
        } else {
            alert("Location not found.");
        }
    });

    $("#deleteBtn").click(function () {
        // -- B O N U S   R O U N D --

        // .. Your coding journey starts here ..  
        // .. You are FREE to add or modify the given code ..  
        // .. You may use the internet, but accessing AI-related websites is strictly prohibited.
              // (0 score for violator)

        // .. Instructions ..  

        // 1.) Write your name, date, and section in a 1/8 crosswise format (per group).   
        // 2.) Please communicate with your group quietly to avoid disturbing others.
        // 3.) One-time checking only — all group members must produce identical output.   
        // 4.) When finished, please remain seated and continue working on your project, or quietly leave the room.

        // Do not erase the provided comment lines.
        // Read all instructions carefully before asking a question.

        // Finished or not – NO INTERACTION with other groups. (-10 pts for violator)
        // NO ROAMING AROUND – stay in your designated area. (-10 pts for violator)
        // Avoid making UNNECESSARY NOISE. (-10 pts for violator)

        // DURATION = 2 Hours
        // By 3:30, stay outside and wait until your group is called for checking."


        // ----------------------------------------------------------
        // [1] DELETE Routine - using id field (+1.5 pts final grade)

        // Get selected marker id
        if (!selectedMarkerId || !markerById[selectedMarkerId]) {
            alert('Please select a marker first (click on its icon).');
            return;
        }

    var idToDelete = selectedMarkerId;
    var entryMarker = markerById[idToDelete] || null;

    // try to get the name to show to the user (reverse lookup)
    var displayName = idToName ? idToName(selectedMarkerId) : null;
    if (!displayName) displayName = selectedMarkerId;
    if (!confirm('Are you sure you want to delete "' + displayName + '"?')) return;

        $.ajax({
            url: 'forms/delete_location.php',
            type: 'POST',
            data: { id: idToDelete },
            success: function (response) {
                var res = typeof response === 'string' ? JSON.parse(response) : response;
                if (res.status === 'success') {
                    // remove marker from map if present
                    if (entryMarker) {
                        try { map.removeLayer(entryMarker); } catch (e) {}
                        // remove from markers array
                        markers = markers.filter(m => m !== entryMarker);
                        // remove latlng entry for this marker
                        try {
                            var pos = entryMarker.getLatLng();
                            latlngs = latlngs.filter(function(l){ return !(l[0] == pos.lat && l[1] == pos.lng); });
                        } catch(e) {}
                    } else {
                        // marker object not present (e.g., not visible) — still remove any stored latlngs by scanning markerById fallback
                        try {
                            // if there is a stored marker in markerById with this id, use it
                            var fallback = markerById[idToDelete];
                            if (fallback) {
                                try { var posf = fallback.getLatLng(); latlngs = latlngs.filter(function(l){ return !(l[0] == posf.lat && l[1] == posf.lng); }); } catch(e){}
                            }
                        } catch(e){}
                    }

                    // remove from markerById and nameToId
                    delete markerById[idToDelete];
                    for (var n in nameToId) { if (nameToId[n] == idToDelete) delete nameToId[n]; }

                    // Also remove from markersByCategory (if present)
                    for (var cat in markersByCategory) {
                        if (markersByCategory[cat] && markersByCategory[cat][idToDelete]) {
                            delete markersByCategory[cat][idToDelete];
                            // if category now empty, remove its registry and active flag
                            if (Object.keys(markersByCategory[cat]).length === 0) {
                                delete markersByCategory[cat];
                                delete activeCategories[cat];
                            }
                            break;
                        }
                    }

                    selectedMarkerId = null;
                    $("#deleteBtn").prop('disabled', true);

                    // Recompute polylines so any segments touching this marker disappear
                    recomputePolylines();

                    // Show popups for remaining markers briefly to indicate alive markers
                    setTimeout(function(){ markers.forEach(function(m){ try { m.openPopup(); } catch(e){} }); }, 100);

                    alert('Deleted successfully.');
                } else {
                    alert(res.message || 'Delete failed.');
                }
            },
            error: function () {
                alert('Server error while deleting.');
            }
        });
    });

    $('#filterCategory').select2({
        placeholder: 'Select category(s)...',
        allowClear: true,
        width: '400px'
    });

    $('#filterCategory').on('change', function() {
        var raw = $(this).val();
        var selected = [];
        if (!raw) selected = [];
        else if (Array.isArray(raw)) selected = raw;
        else selected = [raw];

        // If user cleared all (no selection), treat as show-all (isolate -> render everything)
        if (selected.length === 0 || (selected.length === 1 && selected[0] === '')){
            $.ajax({
                url: 'forms/filter_location.php',
                type: 'GET',
                data: { category: '' },
                success: function (response) {
                    var res = typeof response === 'string' ? JSON.parse(response) : response;
                    if (res.status === 'success') {
                        renderLocations(res.data);
                        recomputePolylines();
                        setTimeout(function(){ markers.forEach(function(m){ try { m.openPopup(); } catch(e){} }); }, 100);
                    } else {
                        alert(res.message || 'No locations found.');
                    }
                },
                error: function () { alert('Error fetching locations.'); }
            });
            return;
        }

        // If exactly one category selected -> isolate (clear and render only that category)
        if (selected.length === 1) {
            $.ajax({
                url: 'forms/filter_location.php',
                type: 'GET',
                data: { category: selected[0] },
                success: function(response) {
                    var res = typeof response === 'string' ? JSON.parse(response) : response;
                    if (res.status === 'success'){
                        renderLocations(res.data);
                        recomputePolylines();
                        setTimeout(function(){ markers.forEach(function(m){ try { m.openPopup(); } catch(e){} }); }, 100);
                    } else {
                        alert(res.message || 'No locations found.');
                    }
                },
                error: function(){ alert('Error fetching filtered locations.'); }
            });
            return;
        }

        // If multiple categories selected -> stack behavior (union)
        // Determine which categories are newly added (toAdd) and which were deselected (toRemove)
        var newSet = {};
        selected.forEach(function(c){ if (c !== '') newSet[c] = true; });

        var toAdd = [];
        for (var c of selected) {
            if (!activeCategories[c]) toAdd.push(c);
        }

        var toRemove = [];
        for (var c in activeCategories) {
            if (!newSet[c]) toRemove.push(c);
        }

        // Remove markers for deselected categories
        toRemove.forEach(function(c){
            if (markersByCategory[c]){
                Object.keys(markersByCategory[c]).forEach(function(id){
                    var m = markersByCategory[c][id];
                    try { map.removeLayer(m); } catch(e){}
                    markers = markers.filter(x => x !== m);
                    delete markerById[id];
                    for (var n in nameToId) { if (nameToId[n] == id) delete nameToId[n]; }
                });
                delete markersByCategory[c];
            }
            delete activeCategories[c];
        });

        // Fetch and add markers for newly selected categories (stack)
        if (toAdd.length > 0) {
            $.ajax({
                url: 'forms/filter_location.php',
                type: 'GET',
                traditional: true,
                data: { category: toAdd },
                success: function(response){
                    var res = typeof response === 'string' ? JSON.parse(response) : response;
                    if (res.status === 'success'){
                        res.data.forEach(function(loc){
                            var lat = parseFloat(loc.latitude);
                            var lng = parseFloat(loc.longitude);
                            var category = loc.category;
                            var name = loc.name;
                            var description = loc.description;
                            var id = loc.id;

                            if (markerById[id]) return; // skip duplicates

                            let iconpath = '';
                            if (category === 'Restaurant') iconpath = 'assets/images/restaurant.png';
                            else if (category === 'Church') iconpath = 'assets/images/church.png';
                            else if (category === 'Mall') iconpath = 'assets/images/mall.png';
                            else if (category === 'School') iconpath = 'assets/images/school.png';
                            else iconpath = 'assets/images/park.png';

                            var customIcon = L.icon({ iconUrl: iconpath, iconSize: [50,50], iconAnchor:[25,50], popupAnchor:[0,-50] });
                            var marker = L.marker([lat,lng], { icon: customIcon }).addTo(map);
                            marker.bindPopup("<b>" + name.toUpperCase() + "</b><br>" + category + "<br>" + description);
                            marker.on('click', function(){ $("#deleteBtn").prop('disabled', false); selectedMarkerId = id; });

                            markers.push(marker);
                            latlngs.push([lat,lng]);
                            markerById[id] = marker;
                            nameToId[name.toLowerCase()] = id;
                            if (!markersByCategory[category]) markersByCategory[category] = {};
                            markersByCategory[category][id] = marker;
                        });

                        // mark added categories active
                        toAdd.forEach(function(c){ activeCategories[c] = true; });

                        recomputePolylines();
                        setTimeout(function(){ markers.forEach(function(m){ try { m.openPopup(); } catch(e){} }); }, 100);
                    } else {
                        alert(res.message || 'No locations found.');
                    }
                },
                error: function(){ alert('Error fetching filtered locations.'); }
            });
        } else {
            // nothing new to add, just recompute and show popups
            recomputePolylines();
            setTimeout(function(){ markers.forEach(function(m){ try { m.openPopup(); } catch(e){} }); }, 100);
        }
    });

    // compute a path using greedy nearest-neighbor ordering then draw polylines
    function recomputePolylines(){
        // remove existing polygons
        polygons.forEach(p => map.removeLayer(p));
        polygons = [];

        // gather visible marker latlngs along with id
        let items = [];
        markers.forEach(function(m){
            try {
                let pos = m.getLatLng();
                items.push({ lat: pos.lat, lng: pos.lng, marker: m });
            } catch(e){}
        });

        if (items.length < 2) return;

        // nearest-neighbor greedy path
        let path = [];
        let remaining = items.slice();
        // start from the first item in the list (arbitrary)
        path.push(remaining.shift());

        while (remaining.length > 0){
            let last = path[path.length - 1];
            // find nearest from remaining
            let bestIdx = 0;
            let bestDist = distanceSq(last, remaining[0]);
            for (let i = 1; i < remaining.length; i++){
                let d = distanceSq(last, remaining[i]);
                if (d < bestDist){ bestDist = d; bestIdx = i; }
            }
            path.push(remaining.splice(bestIdx,1)[0]);
        }

        // draw segments between successive path points
        let latlngPath = path.map(p => [p.lat, p.lng]);
        for (let i = 1; i < latlngPath.length; i++){
            let p1 = latlngPath[i-1];
            let p2 = latlngPath[i];
            var segment = L.polygon([p1,p2], { color:'blue', weight:3, fillColor:'lightblue', fillOpacity:0.3 }).addTo(map);
            polygons.push(segment);
        }

        // fit map bounds to the path
        try { map.fitBounds(L.polyline(latlngPath).getBounds()); } catch(e){}
    }

    function distanceSq(a,b){
        var dx = a.lat - b.lat;
        var dy = a.lng - b.lng;
        return dx*dx + dy*dy;
    }

    $("#searchInput").keypress(function (e) {
        if (e.which === 13) {
            $("#searchBtn").click();
        }
    });
});
