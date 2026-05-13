const express = require('express');
const cors = require('cors');
const apiRoutes = require('./src/routes/api');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Pendaftaran Rute API
app.use('/api', apiRoutes);

// Menjalankan Server
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server Backend berjalan di http://localhost:${PORT}`);
});