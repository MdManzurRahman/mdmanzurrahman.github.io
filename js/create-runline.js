//Script Written By: Md Manzur Rahman, Sub-Divisional Engineer (Civil), Bangladesh Water Development Board, Bangladesh
//Date: 14-February-2022
//Javascript Dependency: proj4js (https://github.com/proj4js/proj4js), leafletjs, turfjs, @mapbox/shp-write


var coords = []
var drawnCoords = []
var drawnPolyline = null
var uploadedPolyline = null
var vertexMarkers = []
var isDrawing = false
var transectLinesJson = null
var polylineJson = null
var transectLabelsLayer = L.layerGroup()
var labelsVisible = true

var vertexIcon = L.divIcon({
	className: 'vertex-marker',
	iconSize: [14, 14],
	iconAnchor: [7, 7]
});

function updatePolylineGeoJSON(layer) {
	if (!layer) {
		polylineJson = null;
		$('#downloadPolyline').prop('disabled', true);
		return;
	}
	var feature = layer.toGeoJSON();
	feature.properties = { name: "polyline" };
	polylineJson = {
		"type": "FeatureCollection",
		"features": [feature]
	};
	$('#downloadPolyline').removeAttr('disabled');
}

function clearDrawnPolyline() {
	isDrawing = false;
	map.doubleClickZoom.enable();
	map.getContainer().style.cursor = '';
	$("#endDrawBtn").addClass("d-none");

	if (drawnPolyline) {
		map.removeLayer(drawnPolyline);
		drawnPolyline = null;
	}
	vertexMarkers.forEach(function (m) {
		map.removeLayer(m);
	});
	vertexMarkers = [];
	drawnCoords = [];
	updatePolylineGeoJSON(null);
}

function addVertexPoint(latlng) {
	var idx = drawnCoords.length;
	drawnCoords.push([latlng.lat, latlng.lng]);

	if (!drawnPolyline) {
		drawnPolyline = L.polyline(drawnCoords, { color: '#3388ff', weight: 3 }).addTo(map);
	} else {
		drawnPolyline.setLatLngs(drawnCoords);
	}

	var marker = L.marker(latlng, {
		draggable: true,
		icon: vertexIcon
	}).addTo(map);

	// Prevent clicking an existing vertex from adding a new point or ending drawing
	marker.on('click', function (ev) {
		L.DomEvent.stopPropagation(ev);
	});

	// Drag vertex to edit polyline in real time
	marker.on('drag', function (ev) {
		var newPos = ev.target.getLatLng();
		drawnCoords[idx] = [newPos.lat, newPos.lng];
		if (drawnPolyline) {
			drawnPolyline.setLatLngs(drawnCoords);
			if (drawnCoords.length >= 2) {
				updatePolylineGeoJSON(drawnPolyline);
			}
		}
	});

	vertexMarkers.push(marker);
	if (drawnCoords.length >= 2) {
		updatePolylineGeoJSON(drawnPolyline);
	}
	$("#drawStatus").text("Points placed: " + drawnCoords.length + ". Drag any point to adjust, or click End Drawing.");
}

function generateTransectsFromCoords(lineCoords, existingLayer) {
	var transectIntervalMeters = Number($("#transectInterval").val());
	var transectInterval = transectIntervalMeters / 1000;
	var transectLength = $("#transectLength").val() / 1000;
	var transectSide = $("#transectSide").val();
	var convertFromVal = "WGS84";
	var convertToVal = $("#convertToVal").val();

	// Lock vertex editing once computed
	vertexMarkers.forEach(function (m) {
		map.removeLayer(m);
	});
	vertexMarkers = [];

	var l = existingLayer ? existingLayer : L.polyline(lineCoords).addTo(map);
	updatePolylineGeoJSON(l);

	var jsonLine = l.toGeoJSON();
	var length = turf.lineDistance(jsonLine, 'kilometers');

	var interimPointsJson = {
		"type": "FeatureCollection",
		"features": []
	};

	var transectPointsJson = {
		"type": "FeatureCollection",
		"features": []
	};

	transectLinesJson = {
		"type": "FeatureCollection",
		"features": []
	};

	transectLabelsLayer.clearLayers();

	// Build distances starting at 0 and always including the end of the polyline
	var distances = [];
	for (let i = 0; i * transectInterval <= length; i++) {
		distances.push(i * transectInterval);
	}
	if (distances.length === 0 || (length - distances[distances.length - 1]) > 1e-6) {
		distances.push(length);
	}

	console.log("sl", "Easting", "Northing", "Location");
	var table_html = '<table class="table table-bordered table-hover p-2">';
	table_html += '<tr><th>SL</th><th>Easting</th><th>Northing</th><th>Location</th></tr>';

	for (let idx = 0; idx < distances.length; idx++) {
		var currentDist = distances[idx];
		var backDist = Math.max(0, currentDist - (0.01 * transectInterval));
		var foreDist = Math.min(length, currentDist + (0.01 * transectInterval));

		var interimPoint = turf.along(jsonLine, currentDist, 'kilometers');
		interimPointsJson.features.push(interimPoint);

		var backPoint = turf.along(jsonLine, backDist, 'kilometers');
		var forePoint = turf.along(jsonLine, foreDist, 'kilometers');
		var bearing = turf.bearing(backPoint, forePoint);

		var adjacentLeft, adjacentRight;
		if (transectSide == "leftTransect") {
			adjacentLeft = turf.rhumbDestination(interimPoint, transectLength, bearing - 90, { units: 'kilometers' });
			adjacentRight = interimPoint;
		} else if (transectSide == "rightTransect") {
			adjacentLeft = interimPoint;
			adjacentRight = turf.rhumbDestination(interimPoint, transectLength, bearing + 90, { units: 'kilometers' });
		} else if (transectSide == "bothTransect") {
			adjacentLeft = turf.rhumbDestination(interimPoint, transectLength / 2, bearing - 90, { units: 'kilometers' });
			adjacentRight = turf.rhumbDestination(interimPoint, transectLength / 2, bearing + 90, { units: 'kilometers' });
		} else {
			alert("Please Select Side");
			window.location.reload();
			return;
		}

		transectPointsJson.features.push(adjacentLeft);
		transectPointsJson.features.push(adjacentRight);

		// Left Point
		var lonLeft = adjacentLeft.geometry.coordinates[0];
		var latLeft = adjacentLeft.geometry.coordinates[1];
		var estLeft = convert_coordinate(convertFromVal, convertToVal, lonLeft, latLeft)[0].toFixed(2);
		var nrtLeft = convert_coordinate(convertFromVal, convertToVal, lonLeft, latLeft)[1].toFixed(2);
		console.log(idx * 2 + 1, estLeft, nrtLeft, "Left");
		table_html += `<tr><td>${idx * 2 + 1}</td><td>${estLeft}</td><td>${nrtLeft}</td><td>Left</td></tr>`;

		// Right Point
		var lonRight = adjacentRight.geometry.coordinates[0];
		var latRight = adjacentRight.geometry.coordinates[1];
		var estRight = convert_coordinate(convertFromVal, convertToVal, lonRight, latRight)[0].toFixed(2);
		var nrtRight = convert_coordinate(convertFromVal, convertToVal, lonRight, latRight)[1].toFixed(2);
		console.log(idx * 2 + 2, estRight, nrtRight, "Right");
		table_html += `<tr><td>${idx * 2 + 2}</td><td>${estRight}</td><td>${nrtRight}</td><td>Right</td></tr>`;

		var transectName = "xs" + Math.round(currentDist * 1000);
		var transectLine = turf.lineString(
			[adjacentLeft.geometry.coordinates, adjacentRight.geometry.coordinates],
			{ name: transectName }
		);
		transectLinesJson.features.push(transectLine);

		// Compute angle parallel to the transect line and keep text upright
		var transectBearing = turf.bearing(adjacentLeft, adjacentRight);
		var labelAngle = transectBearing - 90;
		while (labelAngle > 90) labelAngle -= 180;
		while (labelAngle < -90) labelAngle += 180;

		// Place transparent halo label at the midpoint of the transect line, parallel to it
		var midPoint = turf.midpoint(adjacentLeft, adjacentRight);
		var labelLatLng = getLeafletCoordsFromTurf(midPoint);

		var labelIcon = L.divIcon({
			className: 'transect-label-icon',
			html: '<span class="transect-label-text" style="transform: translate(-50%, -50%) rotate(' + labelAngle.toFixed(1) + 'deg);">' + transectName + '</span>',
			iconSize: [0, 0],
			iconAnchor: [0, 0]
		});

		L.marker(labelLatLng, {
			icon: labelIcon,
			interactive: false
		}).addTo(transectLabelsLayer);
	}

	L.geoJson(transectLinesJson).setStyle({ color: 'red', weight: 2 }).addTo(map);
	if (labelsVisible) {
		transectLabelsLayer.addTo(map);
	}
	map.fitBounds(l.getBounds());
	console.log(transectPointsJson.features);

	table_html += '</table>';
	var dvTable = $("#dvTable");
	dvTable.html("");
	dvTable.append(table_html);

	$('#downloadCSV').removeAttr('disabled');
	$('#downloadTransects').removeAttr('disabled');
	$('#downloadPolyline').removeAttr('disabled');
	$('#upload').prop('disabled', true);
	$('#startDrawBtn').prop('disabled', true);
	$('#clearDrawBtn').prop('disabled', true);
	$('input[name="inputMode"]').prop('disabled', true);
}

$(function () {
	// Toggle Download Transects menu
	$("#downloadTransects").on("click", function (e) {
		e.preventDefault();
		e.stopPropagation();
		if ($(this).prop("disabled")) return;
		$("#downloadPolylineMenu").removeClass("show");
		$("#downloadTransectsMenu").toggleClass("show");
	});

	// Toggle Download Polyline menu
	$("#downloadPolyline").on("click", function (e) {
		e.preventDefault();
		e.stopPropagation();
		if ($(this).prop("disabled")) return;
		$("#downloadTransectsMenu").removeClass("show");
		$("#downloadPolylineMenu").toggleClass("show");
	});

	// Close menus after clicking any download option
	$("#downloadTransectsMenu .dropdown-item, #downloadPolylineMenu .dropdown-item").on("click", function () {
		$("#downloadTransectsMenu, #downloadPolylineMenu").removeClass("show");
	});

	// Immediately preview and zoom to uploaded KML polyline
	$("#fileUpload").on("change", function () {
		var file = this.files[0];
		if (!file) return;

		if (!file.name.toLowerCase().endsWith(".kml")) {
			alert("Please upload a valid .kml file.");
			return;
		}

		if (typeof FileReader === "undefined") {
			alert("This browser does not support HTML5.");
			return;
		}

		var reader = new FileReader();
		reader.onload = function (e) {
			try {
				var parser = new DOMParser();
				var xmlDoc = parser.parseFromString(e.target.result, "text/xml");

				// Prefer LineString coordinates; fall back to any coordinates tag
				var coordNodes = xmlDoc.querySelectorAll("LineString coordinates");
				if (!coordNodes.length) {
					coordNodes = xmlDoc.getElementsByTagName("coordinates");
				}
				if (!coordNodes.length) {
					alert("No coordinates found in the KML file.");
					return;
				}

				var rawText = coordNodes[0].textContent.trim();
				var rawPoints = rawText.split(/\s+/);
				coords = [];

				for (var i = 0; i < rawPoints.length; i++) {
					var parts = rawPoints[i].split(",");
					if (parts.length >= 2) {
						var lon = parseFloat(parts[0]);
						var lat = parseFloat(parts[1]);
						if (!isNaN(lat) && !isNaN(lon)) {
							coords.push([lat, lon]);
						}
					}
				}

				if (coords.length < 2) {
					alert("Could not find a valid polyline in the KML file.");
					return;
				}

				if (uploadedPolyline) {
					map.removeLayer(uploadedPolyline);
				}

				uploadedPolyline = L.polyline(coords, { color: '#3388ff', weight: 3 }).addTo(map);
				updatePolylineGeoJSON(uploadedPolyline);

				var kmlBounds = uploadedPolyline.getBounds();
				if (kmlBounds.isValid()) {
					map.invalidateSize();
					map.fitBounds(kmlBounds, { padding: [40, 40], maxZoom: 18 });
				}
			} catch (err) {
				console.error("KML parse error:", err);
				alert("Failed to read the KML file.");
			}
		};
		reader.readAsText(file);
	});

	// Toggle between KML upload and Draw on Map
	$('input[name="inputMode"]').change(function () {
		var mode = $(this).val();
		isDrawing = false;
		map.doubleClickZoom.enable();
		map.getContainer().style.cursor = '';
		$("#endDrawBtn").addClass("d-none");

		if (mode === "kml") {
			$("#kmlUploadGroup").removeClass("d-none");
			$("#drawControlsGroup").addClass("d-none");
		} else {
			$("#kmlUploadGroup").addClass("d-none");
			$("#drawControlsGroup").removeClass("d-none");
		}
	});

	// Start drawing polyline on map & collapse side panel
	$("#startDrawBtn").click(function () {
		clearDrawnPolyline();
		isDrawing = true;
		map.doubleClickZoom.disable();
		map.getContainer().style.cursor = 'crosshair';

		$("#sidePanelWrapper").addClass("collapsed");
		$("#endDrawBtn").removeClass("d-none");
		$("#drawStatus").text("Click on the map to place points. Drag points to adjust.");
	});

	// End drawing button
	$("#endDrawBtn").click(function () {
		isDrawing = false;
		map.doubleClickZoom.enable();
		map.getContainer().style.cursor = '';
		$("#endDrawBtn").addClass("d-none");
		$("#sidePanelWrapper").removeClass("collapsed");

		if (drawnCoords.length >= 2) {
			updatePolylineGeoJSON(drawnPolyline);
			$("#drawStatus").text("Polyline ready (" + drawnCoords.length + " points). Drag points to fine-tune or click Compute.");
		} else {
			$("#drawStatus").text("Need at least 2 points. Click Draw Polyline to try again.");
		}
	});

	// Clear drawn polyline
	$("#clearDrawBtn").click(function () {
		clearDrawnPolyline();
		$("#drawStatus").text('Click "Draw Polyline" and click on the map to add points.');
	});

	// Compute button
	$("#upload").bind("click", function () {
		var inputMode = $('input[name="inputMode"]:checked').val();

		if (inputMode === "draw") {
			if (isDrawing) {
				isDrawing = false;
				map.doubleClickZoom.enable();
				map.getContainer().style.cursor = '';
				$("#endDrawBtn").addClass("d-none");
			}
			if (drawnCoords.length < 2) {
				alert("Please draw a polyline with at least 2 points on the map first.");
				return;
			}
			generateTransectsFromCoords(drawnCoords, drawnPolyline);
			return;
		}

		// KML Upload mode
		if (uploadedPolyline && coords.length >= 2) {
			generateTransectsFromCoords(coords, uploadedPolyline);
		} else {
			alert("Please upload a valid KML file.");
		}
	});
});

//Leaflet (like Google Maps) uses the [latitude, longitude] schema, while Turf follows the GeoJSON definition of [longitude, latitude], i.e. the equivalent of [x, y] on a geometrical plane.
function getLeafletCoordsFromTurf(point) {
	return turf.getCoords(point).slice().reverse();
}

function downloadFile(content, filename, mimeType) {
	var blob = (content instanceof Blob)
		? content
		: new Blob([content], { type: mimeType || "application/octet-stream" });
	var url = window.URL.createObjectURL(blob);
	var download_link = document.createElement("a");
	download_link.href = url;
	download_link.download = filename;
	download_link.rel = "noopener";
	download_link.style.display = "none";
	document.body.appendChild(download_link);
	download_link.click();

	// Delay cleanup so mobile browsers have time to initiate the download
	setTimeout(function () {
		document.body.removeChild(download_link);
		window.URL.revokeObjectURL(url);
	}, 1000);
}

function downloadShapefileZip(geojson, name) {
	var options = {
		folder: name,
		types: { line: name },
		outputType: "blob"
	};

	Promise.resolve(shpwrite.zip(geojson, options)).then(function (zipBlob) {
		downloadFile(zipBlob, name + ".zip", "application/zip");
	}).catch(function (err) {
		console.error("Shapefile export failed:", err);
		alert("Could not generate shapefile ZIP.");
	});
}

function geoJSONToKML(geojson, docName) {
	var kmlParts = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<kml xmlns="http://www.opengis.net/kml/2.2">',
		'<Document>',
		'<name>' + (docName || 'Export') + '</name>'
	];

	geojson.features.forEach(function (feature) {
		var name = (feature.properties && feature.properties.name) ? feature.properties.name : '';
		var coordsStr = feature.geometry.coordinates
			.map(function (c) { return c[0] + ',' + c[1] + ',0'; })
			.join(' ');

		kmlParts.push('<Placemark>');
		kmlParts.push('<name>' + name + '</name>');
		kmlParts.push('<LineString><coordinates>' + coordsStr + '</coordinates></LineString>');
		kmlParts.push('</Placemark>');
	});

	kmlParts.push('</Document>', '</kml>');
	return kmlParts.join('\n');
}

function htmlToCSV(html, filename) {
	var data = [];
	var rows = document.querySelectorAll("table tr");
	for (var i = 0; i < rows.length; i++) {
		var row = [], cols = rows[i].querySelectorAll("td, th");
		for (var j = 0; j < cols.length; j++) {
			row.push(cols[j].innerText);
		}
		data.push(row.join(","));
	}
	downloadFile(data.join("\n"), filename, "text/csv");
}

$("#downloadCSV").click(function () {
	var html = document.querySelector("table").outerHTML;
	htmlToCSV(html, "runline.csv");
});

// Transects Downloads
$("#downloadGeoJSON").click(function (e) {
	e.preventDefault();
	if (!transectLinesJson || !transectLinesJson.features.length) return;
	downloadFile(JSON.stringify(transectLinesJson, null, 2), "transects.geojson", "application/geo+json");
});

$("#downloadKML").click(function (e) {
	e.preventDefault();
	if (!transectLinesJson || !transectLinesJson.features.length) return;
	var kml = geoJSONToKML(transectLinesJson, "Transects");
	downloadFile(kml, "transects.kml", "application/vnd.google-earth.kml+xml");
});

$("#downloadShapefile").click(function (e) {
	e.preventDefault();
	if (!transectLinesJson || !transectLinesJson.features.length) return;
	downloadShapefileZip(transectLinesJson, "transects");
});

// Polyline Downloads
$("#downloadPolylineGeoJSON").click(function (e) {
	e.preventDefault();
	if (!polylineJson || !polylineJson.features.length) return;
	downloadFile(JSON.stringify(polylineJson, null, 2), "polyline.geojson", "application/geo+json");
});

$("#downloadPolylineKML").click(function (e) {
	e.preventDefault();
	if (!polylineJson || !polylineJson.features.length) return;
	var kml = geoJSONToKML(polylineJson, "Polyline");
	downloadFile(kml, "polyline.kml", "application/vnd.google-earth.kml+xml");
});

$("#downloadPolylineShapefile").click(function (e) {
	e.preventDefault();
	if (!polylineJson || !polylineJson.features.length) return;
	downloadShapefileZip(polylineJson, "polyline");
});

$("#btnReset").click(function () {
	document.location.reload(true);
});


///////////
//Leaflet//
///////////

//Define Variable
var marker

//Latlon of PaniBhaban
var defaultLat = 23.751304243418687;
var defaultLon = 90.38852600972048;
var defaultZoom = 7;

//Defining a leaflet map object
var map = L.map('mapdiv', {
	center: [defaultLat, defaultLon],
	zoom: defaultZoom,
	zoomControl: true,
	attributionControl: true
});

//Add vertex on map click while drawing
map.on('click', function (e) {
	if (!isDrawing) return;
	addVertexPoint(e.latlng);
});

//Basemaps xyz services
var lyrOSM = L.tileLayer('http://{s}.tile.osm.org/{z}/{x}/{y}.png');
var layerCartoDB = L.tileLayer('http://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', {
	attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="http://cartodb.com/attributions">CartoDB</a>'
});
var esriWorldGray = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
	attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
	maxZoom: 16
});
var Esri_WorldImagery = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
	attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
});
var layerGoogleMap = L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
	attribution: '&copy; Google',
	maxZoom: 20
});
var layerGoogleMapSatelliteHybrid = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
	attribution: '&copy; Google',
	maxZoom: 20
});

//Add Default Basemap to Leaflet Map
map.addLayer(layerGoogleMapSatelliteHybrid);

//Basemap Switcher Control
var baseMaps = {
	"Google Satellite Hybrid": layerGoogleMapSatelliteHybrid,
	"Google Streets": layerGoogleMap,
	"Esri World Imagery": Esri_WorldImagery,
	"Esri World Gray": esriWorldGray,
	"CartoDB Light": layerCartoDB,
	"OpenStreetMap": lyrOSM
};
L.control.layers(baseMaps, null, { position: 'topright' }).addTo(map);

//Leaflet GPS Locate Control (toggles GPS tracking ON/OFF)
var locateControl = L.control.locate({
	position: 'topleft',
	strings: {
		title: 'Toggle GPS Location ON/OFF'
	},
	locateOptions: {
		enableHighAccuracy: true
	}
}).addTo(map);

//Leaflet control to toggle transect labels ON/OFF
var LabelToggleControl = L.Control.extend({
	options: {
		position: 'topright'
	},
	onAdd: function (map) {
		var container = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
		var btn = L.DomUtil.create('a', '', container);
		btn.href = '#';
		btn.title = 'Toggle Transect Labels';
		btn.style.width = 'auto';
		btn.style.padding = '0 10px';
		btn.style.fontWeight = 'bold';
		btn.innerHTML = 'Labels: ON';

		L.DomEvent.disableClickPropagation(container);
		L.DomEvent.on(btn, 'click', function (e) {
			L.DomEvent.preventDefault(e);
			labelsVisible = !labelsVisible;
			if (labelsVisible) {
				transectLabelsLayer.addTo(map);
				btn.innerHTML = 'Labels: ON';
			} else {
				map.removeLayer(transectLabelsLayer);
				btn.innerHTML = 'Labels: OFF';
			}
		});

		return container;
	}
});

map.addControl(new LabelToggleControl());