//Script Written By: Md Manzur Rahman, Sub-Divisional Engineer (Civil), Bangladesh Water Development Board, Bangladesh
//Date: 14-February-2022
//Javascript Dependency: proj4js (https://github.com/proj4js/proj4js), leafletjs, turfjs, shp-write


var coords = []
var transectLinesJson = null
var transectLabelsLayer = L.layerGroup()
var labelsVisible = true

$(function () {
	$("#upload").bind("click", function () {
		var regex = /^([a-zA-Z0-9\s_\\.\-:])+(.kml)$/;
		if (regex.test($("#fileUpload").val().toLowerCase())) {
			if (typeof (FileReader) != "undefined") {
				var transectIntervalMeters = Number($("#transectInterval").val())
				var transectInterval = transectIntervalMeters / 1000
				var transectLength = $("#transectLength").val()/1000
				var transectSide = $("#transectSide").val()
				var convertFromVal = "WGS84"
				var convertToVal = $("#convertToVal").val()

				
				
				var reader = new FileReader();
				reader.onload = function (e) {
					var xmlDoc = $.parseXML(e.target.result);
					var coordinates = $(xmlDoc).find("coordinates")[0].innerHTML.trim().split(" ");
					//console.log(coordinates)
					for (var i = 0; i < coordinates.length; i++){
						var lat = Number(coordinates[i].split(",")[1])
						var lon = Number(coordinates[i].split(",")[0])
						coords.push([lat,lon])
					}
					//console.log(coords)

					var l = L.polyline(coords).addTo(map)
					var jsonLine=l.toGeoJSON();
					//console.log(jsonLine);
					var length = turf.lineDistance(jsonLine, 'kilometers');
					
					//create a blank intermediate point featurecollection
					var interimPointsJson = {
						"type": "FeatureCollection",
						"features": []
					};
					
					//Create a blank feature collection to store adjacents to the interim point
					var transectPointsJson = {
						"type": "FeatureCollection",
						"features": []
					};
					
					//Create a blank feature collection to store transects 
					transectLinesJson = {
						"type": "FeatureCollection",
						"features": []
					};

					//Clear any previous labels
					transectLabelsLayer.clearLayers();
					
					//Build distances starting at 0 and always including the end of the polyline
					var distances = [];
					for (let i = 0; i * transectInterval <= length; i++) {
						distances.push(i * transectInterval);
					}
					if (distances.length === 0 || (length - distances[distances.length - 1]) > 1e-6) {
						distances.push(length);
					}

					//Create HTML table for visualiztion of Data and download as csv
					console.log("sl","Easting", "Northing", "Location")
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
						var bearing = turf.bearing(backPoint, forePoint)
						
						if (transectSide == "leftTransect") {
							var adjacentLeft = turf.rhumbDestination(interimPoint, transectLength, bearing-90, {units: 'kilometers'});
							var adjacentRight = interimPoint
						} else if (transectSide == "rightTransect") {
							var adjacentLeft = interimPoint
							var adjacentRight = turf.rhumbDestination(interimPoint, transectLength, bearing+90, {units: 'kilometers'});
						} else if (transectSide == "bothTransect") {
							var adjacentLeft = turf.rhumbDestination(interimPoint, transectLength/2, bearing-90, {units: 'kilometers'});
							var adjacentRight = turf.rhumbDestination(interimPoint, transectLength/2, bearing+90, {units: 'kilometers'});
						} else {
							alert("Please Select Side");
							window.location.reload();
						}

						transectPointsJson.features.push(adjacentLeft)
						transectPointsJson.features.push(adjacentRight)
						
						//Left Point
						var lonLeft = adjacentLeft.geometry.coordinates[0] //turfjs lon is in first position
						var latLeft = adjacentLeft.geometry.coordinates[1] //turfjs lat is in second position
						var estLeft = convert_coordinate(convertFromVal, convertToVal, lonLeft, latLeft)[0].toFixed(2)
						var nrtLeft = convert_coordinate(convertFromVal, convertToVal, lonLeft, latLeft)[1].toFixed(2)
						console.log(idx*2+1, estLeft, nrtLeft, "Left")
						table_html += `<tr><td>${idx*2+1}</td><td>${estLeft}</td><td>${nrtLeft}</td><td>Left</td></tr>`;

						
						//Right Point
						var lonRight = adjacentRight.geometry.coordinates[0] //turfjs lon is in first position
						var latRight = adjacentRight.geometry.coordinates[1] //turfjs lat is in second position
						var estRight = convert_coordinate(convertFromVal, convertToVal, lonRight, latRight)[0].toFixed(2)
						var nrtRight = convert_coordinate(convertFromVal, convertToVal, lonRight, latRight)[1].toFixed(2)
						console.log(idx*2+2, estRight, nrtRight, "Right")
						table_html += `<tr><td>${idx*2+2}</td><td>${estRight}</td><td>${nrtRight}</td><td>Right</td></tr>`;
						
						var transectName = "xs" + Math.round(currentDist * 1000);
						var transectLine = turf.lineString(
							[adjacentLeft.geometry.coordinates, adjacentRight.geometry.coordinates],
							{ name: transectName }
						);
						transectLinesJson.features.push(transectLine);

						//Add label tooltip at the centerline point of the transect
						var labelLatLng = getLeafletCoordsFromTurf(interimPoint);
						L.tooltip({ permanent: true, direction: 'center' })
							.setLatLng(labelLatLng)
							.setContent(transectName)
							.addTo(transectLabelsLayer);
					}

					L.geoJson(transectLinesJson).setStyle({color: 'red', weight: 2}).addTo(map);
					if (labelsVisible) {
						transectLabelsLayer.addTo(map);
					}
					map.fitBounds(l.getBounds())
					console.log(transectPointsJson.features)
					
					table_html += '</table>';
					var dvTable = $("#dvTable");
					dvTable.html("");
					dvTable.append(table_html);
					
					
					$('#downloadCSV').removeAttr('disabled');
					$('#downloadTransects').removeAttr('disabled');
					$('#upload').prop('disabled', true);
					
				}
				reader.readAsText($("#fileUpload")[0].files[0]);
			} else {
				alert("This browser does not support HTML5.");
			}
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
	var blob = new Blob([content], {type: mimeType});
	var download_link = document.createElement("a");
	download_link.download = filename;
	download_link.href = window.URL.createObjectURL(blob);
	download_link.style.display = "none";
	document.body.appendChild(download_link);
	download_link.click();
	document.body.removeChild(download_link);
}

function geoJSONToKML(geojson) {
	var kmlParts = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<kml xmlns="http://www.opengis.net/kml/2.2">',
		'<Document>',
		'<name>Transects</name>'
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

function downloadCSVFile(csv, filename) {
	var csv_file, download_link;
	csv_file = new Blob([csv], {type: "text/csv"});
	download_link = document.createElement("a");
	download_link.download = filename;
	download_link.href = window.URL.createObjectURL(csv_file);
	download_link.style.display = "none";
	document.body.appendChild(download_link);
	download_link.click();
	//window.location.reload();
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

	//to remove table heading
	//data.shift()

	downloadCSVFile(data.join("\n"), filename);
}

$( "#downloadCSV" ).click(function(){
	var html = document.querySelector("table").outerHTML;
	htmlToCSV(html, "runline.csv");
});

$("#downloadGeoJSON").click(function(e){
	e.preventDefault();
	if (!transectLinesJson || !transectLinesJson.features.length) return;
	downloadFile(JSON.stringify(transectLinesJson, null, 2), "transects.geojson", "application/geo+json");
});

$("#downloadKML").click(function(e){
	e.preventDefault();
	if (!transectLinesJson || !transectLinesJson.features.length) return;
	var kml = geoJSONToKML(transectLinesJson);
	downloadFile(kml, "transects.kml", "application/vnd.google-earth.kml+xml");
});

$("#downloadShapefile").click(function(e){
	e.preventDefault();
	if (!transectLinesJson || !transectLinesJson.features.length) return;
	var options = {
		folder: 'transects',
		types: {
			line: 'transects'
		}
	};
	shpwrite.download(transectLinesJson, options);
});


$("#btnReset").click(function(){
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

var bounds = new L.LatLngBounds(new L.LatLng(19, 87), new L.LatLng(27, 93));

//Defining a leaflet map object
var map = L.map('mapdiv', {
		center: [defaultLat, defaultLon],
		zoom: defaultZoom,
		zoomControl:true, 
		attributionControl:true,
		maxBounds: bounds,
		maxBoundsViscosity: 0.1
	})
//map.fitWorld();	
//map.fitBounds(bounds)
//map.fitBounds([[20, 88], [26, 92]])

	
//Basemaps xyz services	//https://leaflet-extras.github.io/leaflet-providers/preview/ for more basemaps
var lyrOSM = L.tileLayer('http://{s}.tile.osm.org/{z}/{x}/{y}.png');
var layerCartoDB = L.tileLayer('http://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', {
	attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="http://cartodb.com/attributions">CartoDB</a>'
});//CartoDB layer names: light_all / dark_all / light_nonames / dark_nonames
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