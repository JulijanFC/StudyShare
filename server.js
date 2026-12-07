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

  client = new MongoClient('mongodb://localhost:27017'); 
  await client.connect();
  database = client.db('StudyShare');
  console.log('MongoDB povezan');

  //Ustvari kolekcije in indekse, če še ne obstajajo
  const imena = ['Faculties', 'Subjects', 'Users', 'Materials', 'Comments', 'Ratings'];
  const obstojece = (await database.listCollections().toArray()).map(c => c.name);
  for (const ime of imena) { 
    if (!obstojece.includes(ime)) await database.createCollection(ime);
  }

  await database.collection('Users').createIndex({ email: 1 }, { unique: true });
  await database.collection('Users').createIndex({ username: 1 }, { unique: true });
  await database.collection('Ratings').createIndex({ materialId: 1, userId: 1 }, { unique: true });
  await database.collection('Comments').createIndex({ materialId: 1, createdAt: -1 });
  await database.collection('Materials').createIndex({ subjectId: 1 });
  await database.collection('Materials').createIndex({ tags: 1 });
  await database.collection('Materials').createIndex({ title: 'text', description: 'text' });
  console.log('Kolekcije in indeksi pripravljeni');

  const ugasni = async () => {
    await client.close();
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', ugasni);
  process.on('SIGTERM', ugasni);
}

zagonBaze();



io.on('connection', (socket) => {
  console.log('A client connected');
  socket.emit('connection', null);

    //tu not grejo socket sprejemi

  socket.on('disconnect', () => {
    console.log('Client disconnected');
  });
});





app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));


app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

server.listen(port, () => {
  console.log(`Server is listening on HTTP port ${port}`);
});
