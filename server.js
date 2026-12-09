
const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const { MongoClient, ObjectId } = require('mongodb');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const bcrypt = require('bcryptjs');

const multer = require('multer');
const crypto = require('crypto');
const fakultete = require('./fakultete');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const port = 3000;

let database;
let client;

// ==========================================
// POVEZAVA Z BAZO
// ==========================================

async function zagonBaze() {
  client = new MongoClient(
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017'
  );

  await client.connect();

  database = client.db('StudyShare');

  console.log('MongoDB povezan');

  const imena = ['Users', 'Materials'];

  const obstojece = (
    await database.listCollections().toArray()
  ).map(c => c.name);

  for (const ime of imena) {
    if (!obstojece.includes(ime)) {
      await database.createCollection(ime);
    }
  }

  await database.collection('Users').createIndex(
    { email: 1 },
    { unique: true }
  );

  await database.collection('Users').createIndex(
    { username: 1 },
    { unique: true }
  );

  await database.collection('Materials').createIndex({ userId: 1 });

  await database.collection('Materials').createIndex({
    educationalInstitution: 1,
    institution: 1,
    program: 1,
    year: 1,
    subject: 1
  });

  await database.collection('Materials').createIndex({ tags: 1 });

  await database.collection('Materials').createIndex({
    title: 'text',
    description: 'text'
  });

  console.log('Kolekcije in indeksi pripravljeni');

  const ugasni = async () => {
    await client.close();
    process.exit(0);
  };

  process.on('SIGINT', ugasni);
  process.on('SIGTERM', ugasni);
}

// ==========================================
// PREVERJANJE IZBRANE HIERARHIJE
// ==========================================

// Preveri, ali izbrana kombinacija obstaja v fakultete.js.
function preveriIzbiro(podatki) {
  const {
    zavod,
    fakulteta,
    smer,
    letnik,
    predmet
  } = podatki;

  const z = fakultete.find(x => x.ime === zavod);

  if (!z) return null;

  let ustanova = null;
  let izbranaSmer = null;
  let izbraniLetnik = null;

  // Zavodi z ustanovami.
  if (z.imaUstanovo) {
    ustanova = (z.ustanove || []).find(
      x => x.ime === fakulteta
    );

    if (!ustanova) return null;

    // Zavodi s smermi.
    if (z.imaSmer) {
      izbranaSmer = (ustanova.smeri || []).find(
        x => x.ime === smer
      );

      if (!izbranaSmer) return null;
    }
  }

  // Osnovna šola ima letnike neposredno pod zavodom.
  const letniki = !z.imaUstanovo
    ? z.letniki || []
    : izbranaSmer
      ? izbranaSmer.letniki || []
      : [];

  izbraniLetnik = letniki.find(
    x => x.ime === letnik
  );

  if (!izbraniLetnik) return null;

  if (!(izbraniLetnik.predmeti || []).includes(predmet)) {
    return null;
  }

  return {
    zavod: z,
    ustanova,
    smer: izbranaSmer,
    letnik: izbraniLetnik,
    predmet
  };
}

// ==========================================
// NALAGANJE DATOTEK
// ==========================================

const mapaUploads = path.join(__dirname, 'uploads');

fs.mkdirSync(mapaUploads, { recursive: true });

const DOVOLJENI_TIPI = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png'
};

// Varnostno čiščenje imen map.
function varnoImeMape(ime) {
  return ime
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_');
}

const upload = multer({
  storage: multer.diskStorage({

    destination: (req, file, cb) => {
      try {
        // Preverimo celotno hierarhijo še pred shranjevanjem.
        const izbira = preveriIzbiro(req.body);

        if (!izbira) {
          return cb(
            new Error('Izbrana kombinacija izobraževalnega zavoda ni veljavna.')
          );
        }

        const deliMape = [
          izbira.zavod.ime
        ];

        if (izbira.ustanova) {
          deliMape.push(izbira.ustanova.ime);
        }

        if (izbira.smer) {
          deliMape.push(izbira.smer.ime);
        }

        deliMape.push(izbira.letnik.ime);
        deliMape.push(izbira.predmet);

        const mapa = path.join(
          mapaUploads,
          ...deliMape.map(varnoImeMape)
        );

        fs.mkdirSync(mapa, { recursive: true });

        cb(null, mapa);

      } catch (e) {
        cb(e);
      }
    },

    filename: (req, file, cb) => {
      cb(
        null,
        crypto.randomUUID() +
        path.extname(file.originalname).toLowerCase()
      );
    }
  }),

  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1
  },

  fileFilter: (req, file, cb) => {
    const koncnica = path.extname(
      file.originalname
    ).toLowerCase();

    if (DOVOLJENI_TIPI[koncnica] !== file.mimetype) {
      return cb(new Error('Nedovoljen format datoteke.'));
    }

    cb(null, true);
  }
});

// ==========================================
// MULTER NAPAKE
// ==========================================

function naloziDatoteko(req, res, next) {
  upload.single('datoteka')(req, res, (err) => {
    if (err) {
      let napaka = 'Napaka pri nalaganju datoteke.';

      if (err.code === 'LIMIT_FILE_SIZE') {
        napaka = 'Datoteka je prevelika (največ 20 MB).';
      } else if (err.code === 'LIMIT_FILE_COUNT') {
        napaka = 'Naložite lahko samo eno datoteko.';
      } else if (err.message.includes('kombinacija')) {
        napaka = err.message;
      } else if (err.message.includes('format')) {
        napaka = err.message;
      }

      return res.status(400).json({ napaka });
    }

    next();
  });
}

// ==========================================
// PREVERJANJE PRIJAVE
// ==========================================

function zahtevajPrijavo(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({
      napaka: 'Potrebna je prijava'
    });
  }

  next();
}

function zahtevajStran(req, res, next) {
  if (!req.session.userId) {
    return res.redirect('/');
  }

  next();
}

// ==========================================
// PRIJAVA UPORABNIKA
// ==========================================

function prijaviUporabnika(req, res, id, username) {
  req.session.regenerate((err) => {
    if (err) {
      return res.status(500).json({
        napaka: 'Napaka strežnika'
      });
    }

    req.session.userId = id.toString();

    res.json({
      ok: true,
      uporabnik: { username }
    });
  });
}

// ==========================================
// ZAGON STREŽNIKA
// ==========================================

(async () => {
  try {
    await zagonBaze();

    const sessionMiddleware = session({
      secret: process.env.SESSION_SECRET ||
        'dev-skrivnost-spremeni-v-produkciji',

      resave: false,
      saveUninitialized: false,

      store: MongoStore.create({
        client,
        dbName: 'StudyShare'
      }),

      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24 * 7
      }
    });

    app.use(sessionMiddleware);

    io.engine.use(sessionMiddleware);

    app.use(express.urlencoded({ extended: true }));
    app.use(express.json());

    app.use(express.static(
      path.join(__dirname, 'public')
    ));

    // ==========================================
    // STRANI
    // ==========================================

    app.get('/', (req, res) => {
      if (req.session.userId) {
        return res.redirect('/main');
      }

      res.sendFile(
        path.join(__dirname, 'public', 'login.html')
      );
    });

    app.get('/main', zahtevajStran, (req, res) => {
      res.sendFile(
        path.join(__dirname, 'private', 'main.html')
      );
    });

    // ==========================================
    // REGISTRACIJA
    // ==========================================

    app.post('/api/register', async (req, res) => {
      try {
        const username = (req.body.username || '').trim();
        const email = (req.body.email || '').trim().toLowerCase();
        const geslo = req.body.password || '';

        if (!username || !email || geslo.length < 6) {
          return res.status(400).json({
            napaka: 'Vnesite uporabniško ime, e-pošto in geslo (vsaj 6 znakov)'
          });
        }

        const passwordHash = await bcrypt.hash(geslo, 10);

        const r = await database.collection('Users').insertOne({
          username,
          email,
          passwordHash,
          bio: '',
          following: [],
          favorites: [],
          createdAt: new Date()
        });

        prijaviUporabnika(
          req,
          res,
          r.insertedId,
          username
        );

      } catch (e) {
        if (e.code === 11000) {
          return res.status(409).json({
            napaka: 'E-pošta ali uporabniško ime je že zasedeno'
          });
        }

        console.error(e);

        res.status(500).json({
          napaka: 'Napaka strežnika'
        });
      }
    });

    // ==========================================
    // PRIJAVA
    // ==========================================

    app.post('/api/login', async (req, res) => {
      try {
        const email = (req.body.email || '').trim().toLowerCase();

        const u = await database.collection('Users').findOne({
          email
        });

        if (
          !u ||
          !(await bcrypt.compare(
            req.body.password || '',
            u.passwordHash
          ))
        ) {
          return res.status(401).json({
            napaka: 'Napačna e-pošta ali geslo'
          });
        }

        prijaviUporabnika(
          req,
          res,
          u._id,
          u.username
        );

      } catch (e) {
        console.error(e);

        res.status(500).json({
          napaka: 'Napaka strežnika'
        });
      }
    });

    // ==========================================
    // ODJAVA
    // ==========================================

    app.post('/api/logout', (req, res) => {
      req.session.destroy(() => {
        res.clearCookie('connect.sid');

        res.json({ ok: true });
      });
    });

    // ==========================================
    // KDO SEM
    // ==========================================

    app.get('/api/me', zahtevajPrijavo, async (req, res) => {
      const u = await database.collection('Users').findOne(
        {
          _id: new ObjectId(req.session.userId)
        },
        {
          projection: { passwordHash: 0 }
        }
      );

      if (!u) {
        return res.status(401).json({
          napaka: 'Uporabnik ne obstaja'
        });
      }

      res.json(u);
    });

    // ==========================================
    // IZOBRAŽEVALNI ZAVODI
    // ==========================================

    app.get('/api/fakultete', zahtevajPrijavo, (req, res) => {
      res.json(fakultete);
    });

    // ==========================================
    // NALAGANJE GRADIVA
    // ==========================================

    app.post(
      '/api/gradivo',
      zahtevajPrijavo,
      naloziDatoteko,
      async (req, res) => {

        console.log('--- PREJEM DATOTEKE ---');
        console.log('REQ.BODY:', req.body);
        console.log('REQ.FILE:', req.file);
        console.log('Uporabnik:', req.session.userId);

        try {
          const {
            zavod,
            fakulteta,
            smer,
            letnik,
            predmet
          } = req.body;

          // Ponovno preverimo izbrane podatke.
          const izbira = preveriIzbiro({
            zavod,
            fakulteta,
            smer,
            letnik,
            predmet
          });

          if (!izbira || !req.file) {
            if (req.file) {
              fs.unlink(req.file.path, () => {});
            }

            return res.status(400).json({
              napaka: 'Izberite veljaven izobraževalni zavod, ustanovo, smer, letnik, predmet in datoteko.'
            });
          }

          const uporabnik = await database.collection('Users').findOne({
            _id: new ObjectId(req.session.userId)
          });

          if (!uporabnik) {
            fs.unlink(req.file.path, () => {});

            return res.status(401).json({
              napaka: 'Uporabnik ne obstaja.'
            });
          }

          // Podatki za MongoDB.
          const gradivo = {
            userId: uporabnik._id,
            user: uporabnik.username,

            // Izobraževalni zavod.
            educationalInstitution: izbira.zavod.ime,
            institutionType: izbira.zavod.tip,

            // Ustanova.
            institution: izbira.ustanova
              ? izbira.ustanova.ime
              : null,

            // Staro polje faculty ostane zaradi združljivosti.
            faculty: izbira.ustanova
              ? izbira.ustanova.ime
              : izbira.zavod.ime,

            // Smer.
            program: izbira.smer
              ? izbira.smer.ime
              : null,

            // Letnik oziroma razred.
            year: izbira.letnik.ime,

            // Predmet.
            subject: izbira.predmet,

            originalName: req.file.originalname
              .split('.')
              .slice(0, -1)
              .join('.'),

            fileName: req.file.filename,

            filePath: path.relative(
              __dirname,
              req.file.path
            ).replace(/\\/g, '/'),

            fileType: path.extname(
              req.file.filename
            ).slice(1),

            report: [],
            ratings: [],
            avgRating: 0.0,
            comments: [],

            uploadDate: new Date()
          };

          await database.collection('Materials').insertOne(gradivo);

          console.log('Gradivo uspešno shranjeno.');

          res.json({ ok: true });

        } catch (e) {
          console.error('Napaka pri shranjevanju gradiva:', e);

          if (req.file) {
            fs.unlink(req.file.path, () => {});
          }

          res.status(500).json({
            napaka: 'Napaka strežnika'
          });
        }
      }
    );

    // ==========================================
    // SOCKET.IO
    // ==========================================

    io.use((socket, next) => {
      if (!socket.request.session?.userId) {
        return next(new Error('Potrebna je prijava'));
      }

      next();
    });

    io.on('connection', (socket) => {
      const userId = socket.request.session.userId;

      console.log('Povezan uporabnik:', userId);

      // Tu notri grejo socket sprejemi.

      socket.on('disconnect', () => {
        console.log('Odklopljen uporabnik:', userId);
      });
    });

    // ==========================================
    // ZAGON
    // ==========================================

    server.listen(port, () => {
      console.log(
        `Server is listening on HTTP port ${port}`
      );
    });

  } catch (e) {
    console.error('Zagon ni uspel:', e);
    process.exit(1);
  }
})();
