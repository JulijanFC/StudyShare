const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const { MongoClient, ObjectId } = require('mongodb');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const bcrypt = require('bcryptjs');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const port = 3000;

let database;
let client;

//Povezava na lokalno MongoDB
async function zagonBaze() {

  client = new MongoClient(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017');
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
    process.exit(0);
  };
  process.on('SIGINT', ugasni);
  process.on('SIGTERM', ugasni);
}







//Za API poti: vrne JSON napako, če ni prijave
function zahtevajPrijavo(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ napaka: 'Potrebna je prijava' });
  next();
}

//Za strani: preusmeri na prijavo, če ni prijave
function zahtevajStran(req, res, next) {
  if (!req.session.userId) return res.redirect('/');
  next();
}

//Po uspešni prijavi ustvari novo sejo (prepreči prevzem stare seje)
function prijaviUporabnika(req, res, id, username) {
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ napaka: 'Napaka strežnika' });
    req.session.userId = id.toString();
    res.json({ ok: true, uporabnik: { username } });
  });
}

//Zagon: najprej baza, nato seje, poti in strežnik
(async () => {
  try {
    await zagonBaze();

    const sessionMiddleware = session({
      secret: process.env.SESSION_SECRET || 'dev-skrivnost-spremeni-v-produkciji',
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({ client, dbName: 'StudyShare' }),
      cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 7 }, //7 dni
    });

    app.use(sessionMiddleware);
    io.engine.use(sessionMiddleware); //socket.io uporablja isto sejo

    app.use(express.urlencoded({ extended: true }));
    app.use(express.json());
    app.use(express.static(path.join(__dirname, 'public')));

    //STRANI
    app.get('/', (req, res) => {
      if (req.session.userId) return res.redirect('/main');
      res.sendFile(path.join(__dirname, 'public', 'login.html'));
    });

    app.get('/main', zahtevajStran, (req, res) => {
      res.sendFile(path.join(__dirname, 'private', 'main.html'));
    });

    //REGISTRACIJA
    app.post('/api/register', async (req, res) => {
      try {
        const username = (req.body.username || '').trim();
        const email = (req.body.email || '').trim().toLowerCase();
        const geslo = req.body.password || '';

        if (!username || !email || geslo.length < 6) {
          return res.status(400).json({ napaka: 'Vnesite uporabniško ime, e-pošto in geslo (vsaj 6 znakov)' });
        }

        const passwordHash = await bcrypt.hash(geslo, 10);
        const r = await database.collection('Users').insertOne({
          username, email, passwordHash,
          bio: '', following: [], favorites: [],
          createdAt: new Date(),
        });
        prijaviUporabnika(req, res, r.insertedId, username);
      } catch (e) {
        if (e.code === 11000) return res.status(409).json({ napaka: 'E-pošta ali uporabniško ime je že zasedeno' });
        console.error(e);
        res.status(500).json({ napaka: 'Napaka strežnika' });
      }
    });

    //PRIJAVA
    app.post('/api/login', async (req, res) => {
      try {
        const email = (req.body.email || '').trim().toLowerCase();
        const u = await database.collection('Users').findOne({ email });

        //Isto sporočilo za oba primera, da napadalec ne izve, ali e-pošta obstaja
        if (!u || !(await bcrypt.compare(req.body.password || '', u.passwordHash))) {
          return res.status(401).json({ napaka: 'Napačna e-pošta ali geslo' });
        }
        prijaviUporabnika(req, res, u._id, u.username);
      } catch (e) {
        console.error(e);
        res.status(500).json({ napaka: 'Napaka strežnika' });
      }
    });

    //ODJAVA
    app.post('/api/logout', (req, res) => {
      req.session.destroy(() => {
        res.clearCookie('connect.sid');
        res.json({ ok: true });
      });
    });

    //KDO SEM
    app.get('/api/me', zahtevajPrijavo, async (req, res) => {
      const u = await database.collection('Users').findOne(
        { _id: new ObjectId(req.session.userId) },
        { projection: { passwordHash: 0 } }
      );
      if (!u) return res.status(401).json({ napaka: 'Uporabnik ne obstaja' });
      res.json(u);
    });

    //SOCKET.IO: povežejo se lahko samo prijavljeni
    io.use((socket, next) => {
      if (!socket.request.session?.userId) return next(new Error('Potrebna je prijava'));
      next();
    });

    io.on('connection', (socket) => {
      const userId = socket.request.session.userId;
      console.log('Povezan uporabnik:', userId);

      //tu not grejo socket sprejemi

      socket.on('disconnect', () => {
        console.log('Odklopljen uporabnik:', userId);
      });
    });

    server.listen(port, () => {
      console.log(`Server is listening on HTTP port ${port}`);
    });
  } catch (e) {
    console.error('Zagon ni uspel:', e);
    process.exit(1);
  }
})();