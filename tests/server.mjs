import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { ExpressPeerServer } from 'peer';

const app = express();
const server = createServer(app);
app.use('/signal', ExpressPeerServer(server, { path: '/', allow_discovery: false }));
app.use('/arcade', express.static(fileURLToPath(new URL('../public/arcade/', import.meta.url))));
app.get('/fixture', (request, response) => response.type('html').send(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Duo Arcade 2</title>
<div id="root"></div><script type="module">
  import { mountArcade } from '/arcade/app.js';
  mountArcade(document.getElementById('root'), { peerOptions: { host: location.hostname, port: Number(location.port), secure: false, path: '/signal', config: { iceServers: [] } } });
</script></html>`));
server.listen(4175, '127.0.0.1');