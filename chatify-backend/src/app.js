const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const routes = require('./routes');
const { globalLimiter } = require('./middlewares/rateLimiter');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const { env, clientOrigin } = require('./config/env');

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
// app.use(cors({ origin: clientOrigin === '*' ? true : clientOrigin.split(',') }));
app.use(cors({
    origin: process.env.CLIENT_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}))
if (env !== 'test') app.use(morgan(env === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use('/api', globalLimiter);

app.get('/health', (req, res) => res.json({ success: true, status: 'ok' }));
app.use('/api', routes);

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "E-commerce Backend API is running successfully!"
    });
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
