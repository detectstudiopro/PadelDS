/* PadelDS — servidor local de desarrollo.
 * Solo escucha en localhost: no publica nada en Internet, no abre puertos.
 *
 *   node servidor.js          (o: npm start)
 *
 * Abre http://localhost:8585 en el navegador.
 */
"use strict";

var http = require("http");
var fs = require("fs");
var path = require("path");

var PUERTO = 8585;
var RAIZ = __dirname;

var TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  /* Modelos 3D de los personajes (v0.5.0): glTF binario. */
  ".glb": "model/gltf-binary",
  ".fbx": "application/octet-stream",
  ".bin": "application/octet-stream"
};

http.createServer(function (peticion, respuesta) {
  var ruta = decodeURIComponent(peticion.url.split("?")[0]);
  if (ruta === "/") ruta = "/index.html";

  var fichero = path.normalize(path.join(RAIZ, ruta));
  if (fichero.indexOf(RAIZ) !== 0) {
    respuesta.writeHead(403); return respuesta.end("Prohibido");
  }

  fs.stat(fichero, function (error, datos) {
    if (error || !datos.isFile()) {
      console.log("404  " + ruta);
      respuesta.writeHead(404, { "content-type": "text/plain" });
      return respuesta.end("No encontrado: " + ruta);
    }
    console.log("200  " + ruta);
    respuesta.writeHead(200, {
      "content-type": TIPOS[path.extname(fichero).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store"
    });
    fs.createReadStream(fichero).pipe(respuesta);
  });
}).listen(PUERTO, "127.0.0.1", function () {
  console.log("PadelDS sirviendo en http://localhost:" + PUERTO + "/");
  console.log("(solo en este equipo; no abre puertos al exterior)");
  console.log("Ctrl+C para parar.");
});
