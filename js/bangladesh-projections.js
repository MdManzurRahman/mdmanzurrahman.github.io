//Script Written By: Md Manzur Rahman, Sub-Divisional Engineer (Civil), Bangladesh Water Development Board, Bangladesh
//Date: 01-February-2022
//Javascript Dependency: proj4js (https://github.com/proj4js/proj4js)



//Geographic Coordinate Systems
var wgs84 = "+proj=longlat +ellps=WGS84 +datum=WGS84 +no_defs"; //epsg4326
var gulshan303 = "+proj=longlat +ellps=evrst30 +towgs84=283.729,735.942,261.143,0,0,0,0 +no_defs"; //epsg4682
var kalianpur1937 = "+proj=longlat +ellps=evrst30 +towgs84=282,726,254,0,0,0,0 +no_defs"; //epsg4144
//Projected Coordinate Systems
//BTM using Local Datum Everest 1930 (1937 Adjustment) EPSG 9678
var proj_name = 'BTM'
var a = 6377276.345
var b = 6356075.413
var f = (a-b)/a
var f_inverse = 1/f
var dx = 283.729
var dy = 735.942
var dz = 261.143
var rx = 0
var ry = 0
var rz = 0
var s = 0
var proj = 'tmerc'  // Transverse Mercator
var fe = 500000     // False Easting
var fn = -2000000   // False Northing
var k = 0.9996      // Scale Factor
var lat_origin = 0  // Central Parallel
var lon_origin = 90 // Central Meridian
var unit = 'm'      // unit in meter
var btm = `+proj=${proj} +lat_0=${lat_origin} +lon_0=${lon_origin} +k=${k} +x_0=${fe} +y_0=${fn} +a=${a} +b=${b} +towgs84=${dx},${dy},${dz},${rx},${ry},${rz},${s} +units=${unit} +no_defs`
//Gulshan 303 / TM 90 NE EPSG3106
var butm1995 = "+proj=tmerc +lat_0=0 +lon_0=90 +k=0.9996 +x_0=500000 +y_0=0  +a=6377276.345 +b=6356075.413 +towgs84=283.729,735.942,261.143,0,0,0,0 +units=m +no_defs"

//using global WGS84 datum
var utm45N = "+proj=utm +zone=45 +datum=WGS84 +units=m +no_defs"; //epsg32645
var utm46N = "+proj=utm +zone=46 +datum=WGS84 +units=m +no_defs"; //epsg32646
var butm2010 = "+proj=tmerc +lat_0=0 +lon_0=90 +k=0.9996 +x_0=500000 +y_0=0 +ellps=WGS84 +datum=WGS84 +units=m +no_defs" //epsg9680


var coordinate_systems = {
	"WGS84":wgs84,
	"GULSHAN303":gulshan303,
	"KALIANPUR1937": kalianpur1937,
	"BTM": btm,
	"BUTM1995":butm1995,
	"BUTM2010":butm2010, 
	"UTM45N":utm45N, 
	"UTM46N":utm46N
}

//General Conversion Function lon,easting = x and lat,northing = y
function convert_coordinate(from,to,x,y){
	var converted_x = proj4(coordinate_systems[from], coordinate_systems[to], [x,y])[0]
	var converted_y = proj4(coordinate_systems[from], coordinate_systems[to], [x,y])[1]
	return [converted_x, converted_y]
}

//Testing
//Easting = 557825m and Northing = 666932m gives Latitude = 24.116377062446542degree and Longitude = 90.5662427832349 respectively
//var lat = convert_coordinate("BTM", "WGS84", 557825, 666932)[1]
//var lon = convert_coordinate("BTM", "WGS84", 557825, 666932)[0]
//console.log(lat, lon);



//Specific Functions just for btm-visualizer
//Function to convert btm projected coordinates to WGS84 geographic coordinates
//Easting = 557825m and Northing = 666932m gives Latitude = 24.116377062446542degree and Longitude = 90.5662427832349 respectively
function btm_to_wgs84(easting, northing){
	var lon = proj4(btm,wgs84,[easting, northing])[0].toFixed(6);
	var lat = proj4(btm,wgs84,[easting, northing])[1].toFixed(6);
	return [lat, lon];
};

//Function to convert from WGS84 geographic coordinates to btm projected coordinates
function wgs84_to_btm(lat, lon){
	var easting = proj4(wgs84,btm,[lon, lat])[0].toFixed(0);
	var northing = proj4(wgs84,btm,[lon, lat])[1].toFixed(0);
	return [easting, northing];
};

//Test BTM to WGS84
//var easting = 557825
//var northing = 666932
//var lat = btm_to_wgs84(easting, northing)[0]
//var lon = btm_to_wgs84(easting, northing)[1]
//console.log(lat, lon);

//Test WGS84 to BTM
//var lat = 24.116377062446542
//var lon = 90.5662427832349
//var easting = wgs84_to_btm(lat , lon)[0]
//var northing = wgs84_to_btm(lat , lon)[1]
//console.log(easting, northing);