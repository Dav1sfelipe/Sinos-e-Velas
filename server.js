const express = require('express');
const { rateLimit } = require('express-rate-limit');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const app = express();
const port = Number(process.env.PORT || 3000);
const railwayVolumePath = process.env.RAILWAY_VOLUME_MOUNT_PATH;
const databasePath = path.resolve(
  process.env.DATABASE_PATH ||
    (railwayVolumePath
      ? path.join(railwayVolumePath, 'database.db')
      : path.join(__dirname, 'database.db')),
);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT deve ser um número entre 1 e 65535');
}

if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_PATH && !railwayVolumePath) {
  throw new Error(
    'Configure DATABASE_PATH ou conecte um volume persistente do Railway em produção',
  );
}

if (process.env.TRUST_PROXY_HOPS !== undefined) {
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS deve ser um número inteiro não negativo');
  }
  app.set('trust proxy', trustProxyHops);
}

app.disable('x-powered-by');
app.use((req, res, next) => {
  const isCarouselDocument =
    req.path === '/animation/carrossel' || req.path === '/animation/carrossel/index.html';
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', isCarouselDocument ? 'SAMEORIGIN' : 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      isCarouselDocument ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
      "object-src 'none'",
      "img-src 'self' data: https:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
      "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com",
      isCarouselDocument
        ? "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com"
        : "script-src 'self' https://cdnjs.cloudflare.com",
      "media-src 'self' https://assets.mixkit.co",
      "connect-src 'self'",
    ].join('; '),
  );
  next();
});
app.use(express.json({ limit: '10kb' }));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get(['/index.html', '/colecao.html', '/styless.css', '/script.js'], (req, res) =>
  res.sendFile(path.join(__dirname, req.path.slice(1))),
);
app.get('/animation/carrossel', (req, res) =>
  res.sendFile(path.join(__dirname, 'ANIMAÇÃO', 'Sinos Velas · Carrossel.html')),
);
app.use(
  '/assets',
  express.static(path.join(__dirname, 'assets'), { dotfiles: 'deny', index: false }),
);
app.use(
  '/animation',
  express.static(path.join(__dirname, 'ANIMAÇÃO', 'animation'), {
    dotfiles: 'deny',
    index: false,
  }),
);

const subscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Tente novamente mais tarde.' },
});

app.get('/healthz', (req, res) => {
  req.app.locals.db.get('SELECT 1', (err) => {
    if (err) {
      console.error('Falha ao verificar o banco de dados:', err);
      return res.status(503).json({ status: 'unavailable' });
    }
    return res.json({ status: 'ok' });
  });
});

app.post('/subscribe', subscribeLimiter, (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Informe um email válido' });
  }

  req.app.locals.db.run('INSERT INTO newsletter (email) VALUES (?)', [email], function (err) {
    if (err && err.code === 'SQLITE_CONSTRAINT') {
      return res.status(409).json({ error: 'Este email já está inscrito' });
    }
    if (err) {
      console.error('Falha ao salvar inscrição na newsletter:', err);
      return res.status(500).json({ error: 'Não foi possível concluir a inscrição' });
    }
    return res.status(201).json({ message: 'Inscrito com sucesso!' });
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Não encontrado' });
});

app.use((err, req, res, next) => {
  const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
  if (status === 500) {
    console.error('Falha ao processar requisição:', err);
  }
  if (res.headersSent) {
    return next(err);
  }
  return res
    .status(status)
    .json({ error: status === 413 ? 'Requisição muito grande' : 'Requisição inválida' });
});

function openDatabase(filename) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(filename, (err) => {
      if (err) {
        return reject(err);
      }
      return resolve(db);
    });
  });
}

function runDatabaseStatement(db, statement) {
  return new Promise((resolve, reject) => {
    db.run(statement, (err) => (err ? reject(err) : resolve()));
  });
}

async function start() {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const db = await openDatabase(databasePath);
  await runDatabaseStatement(
    db,
    `CREATE TABLE IF NOT EXISTS newsletter (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      data_inscricao DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
  );
  app.locals.db = db;

  app.listen(port, () => {
    console.log(`Servidor rodando na porta ${port}`);
  });
}

start().catch((err) => {
  console.error('Falha ao iniciar o servidor:', err);
  process.exit(1);
});
