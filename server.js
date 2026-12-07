const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const { MongoClient } = require('mongodb');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const port = 3000;

let database;

//Povezava na lokalno MongoDB
async function zagonBaze() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const dbPath = path.join(__dirname, '.data', 'db');
  fs.mkdirSync(dbPath, { recursive: true });

  const mongod = await MongoMemoryServer.create({
    instance: { dbPath, storageEngine: 'wiredTiger', port: 27018 },
  });

  const client = new MongoClient(mongod.getUri());
  await client.connect();
  database = client.db('StudyShare');
  console.log('MongoDB povezan');

}

zagonBaze();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));


app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

server.listen(port, () => {
  console.log(`Server is listening on HTTP port ${port}`);
});