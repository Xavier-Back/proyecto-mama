const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const apiRoutes = require('./router/apiRoutes');

const app = express();
const PORT = 3000;
const HOST = '127.0.0.1';

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, '../public')));

app.use('/api', apiRoutes);

app.listen(PORT, HOST, () => {
    console.log(`Sistema local activo en http://${HOST}:${PORT}`)
})

